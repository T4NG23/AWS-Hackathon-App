/* global document, fetch, RTCPeerConnection, navigator, RTCSessionDescription, window, console */

const startButton = document.querySelector("#start");
const hangupButton = document.querySelector("#hangup");
const statusEl = document.querySelector("#status");
const logEl = document.querySelector("#log");
const instructionsField = document.querySelector("#instructions");
const assistantAudio = document.querySelector("#assistant-audio");

let peerConnection = null;
let dataChannel = null;
let localStream = null;
const responseTextBuffer = new Map();
const streamingEntries = new Map();
const finalizedEntries = new Set();
const processedFunctionCalls = new Set();
const SpeechRecognitionCtor =
  typeof globalThis === "object"
    ? globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition || null
    : null;
let speechRecognition = null;
let userTranscriptId = null;
let warnedAboutTranscriptionSupport = false;
let announcedUserTranscription = false;

function formatPayload(payload) {
  if (payload instanceof Blob) {
    return `[Blob ${payload.size} bytes]`;
  }
  if (payload instanceof ArrayBuffer) {
    return `[ArrayBuffer ${payload.byteLength} bytes]`;
  }
  if (typeof payload === "string") {
    return payload;
  }
  try {
    return JSON.stringify(payload);
  } catch (error) {
    console.warn("Failed to stringify payload", error, payload);
    return String(payload);
  }
}

function logTransport(direction, payload, label = "oai-events") {
  const summary = formatPayload(payload);
  const text = `[RTC ${direction} @ ${label}] ${summary}`;
  console.debug(text);
}

function generateEntryId(prefix) {
  const hasCrypto = typeof globalThis === "object" && globalThis.crypto?.randomUUID;
  if (hasCrypto) {
    return `${prefix}-${globalThis.crypto.randomUUID()}`;
  }

  const timePart = Date.now().toString(36);
  const randomPart = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${timePart}-${randomPart}`;
}

function updateStatus(text) {
  statusEl.textContent = text;
}

function toggleInteraction(connected) {
  startButton.disabled = connected;
  hangupButton.disabled = !connected;
}

toggleInteraction(false);

function appendLog(role, text, id) {
  const entry = document.createElement("div");
  entry.className = `log-entry ${role}`;
  entry.textContent = text;
  if (id) {
    entry.dataset.responseId = id;
    streamingEntries.set(id, entry);
  }
  logEl.appendChild(entry);
  logEl.scrollTop = logEl.scrollHeight;
  return entry;
}

function updateLog(id, text) {
  const entry = streamingEntries.get(id);
  if (entry) {
    entry.textContent = text;
  }
}

function applyAssistantDelta(entryId, delta) {
  if (!entryId || typeof delta !== "string" || delta.length === 0) {
    return;
  }

  finalizedEntries.delete(entryId);
  const previous = responseTextBuffer.get(entryId) ?? "";
  const next = previous + delta;
  responseTextBuffer.set(entryId, next);

  if (streamingEntries.has(entryId)) {
    updateLog(entryId, next);
  } else {
    appendLog("assistant", next || "\u2026", entryId);
  }
}

function finalizeAssistantEntry(entryId, text, fallback = "[voice response]") {
  if (!entryId || finalizedEntries.has(entryId)) {
    return;
  }

  const contentSource =
    typeof text === "string" && text.trim().length > 0
      ? text.trim()
      : responseTextBuffer.get(entryId) ?? fallback;

  if (streamingEntries.has(entryId)) {
    updateLog(entryId, contentSource);
  } else {
    appendLog("assistant", contentSource, entryId);
  }

  streamingEntries.delete(entryId);
  responseTextBuffer.delete(entryId);
  finalizedEntries.add(entryId);
}

function extractTranscriptFromContent(content) {
  if (!Array.isArray(content)) {
    return "";
  }

  const combined = content
    .map((part) => {
      if (typeof part !== "object" || part === null) {
        return "";
      }
      if (typeof part.transcript === "string" && part.transcript.trim().length > 0) {
        return part.transcript.trim();
      }
      if (typeof part.text === "string" && part.text.trim().length > 0) {
        return part.text.trim();
      }
      return "";
    })
    .filter((segment) => segment.length > 0);

  return combined.join("\n");
}

function instrumentDataChannel(channel) {
  if (!channel || channel.__instrumented) {
    return;
  }

  channel.__instrumented = true;

  const originalSend = channel.send.bind(channel);
  channel.send = (data) => {
    logTransport("send", data, channel.label);
    originalSend(data);
  };

  channel.addEventListener("message", (event) => {
    logTransport("recv", event.data, channel.label);
    handleRealtimeMessage(event);
  });

  channel.addEventListener("open", () => {
    updateStatus("Data channel ready");
  });

  channel.addEventListener("close", () => {
    updateStatus("Data channel closed");
  });
}

function sendRealtimeEvent(message, channel = dataChannel) {
  if (!channel || channel.readyState !== "open") {
    console.warn("Data channel is not ready to send events", message);
    return false;
  }

  try {
    const payload = JSON.stringify(message);
    channel.send(payload);
    return true;
  } catch (error) {
    console.error("Failed to send realtime event", error, message);
    return false;
  }
}

function stopUserTranscription() {
  if (speechRecognition) {
    speechRecognition.onend = null;
    try {
      speechRecognition.stop();
    } catch (error) {
      console.warn("Failed to stop speech recognition", error);
    }
    speechRecognition = null;
  }

  if (userTranscriptId) {
    streamingEntries.delete(userTranscriptId);
    userTranscriptId = null;
  }

  announcedUserTranscription = false;
}

function startUserTranscription() {
  if (SpeechRecognitionCtor === null) {
    if (warnedAboutTranscriptionSupport === false) {
      warnedAboutTranscriptionSupport = true;
    }
    return false;
  }

  if (speechRecognition) {
    return true;
  }

  speechRecognition = new SpeechRecognitionCtor();
  speechRecognition.continuous = true;
  speechRecognition.interimResults = true;
  speechRecognition.maxAlternatives = 1;

  speechRecognition.onstart = () => {
    if (announcedUserTranscription === false) {
      announcedUserTranscription = true;
    }
  };

  speechRecognition.onresult = (event) => {
    for (let i = event.resultIndex; i < event.results.length; i += 1) {
      const result = event.results[i];
      const raw = result[0]?.transcript ?? "";
      const transcript = raw.trim();
      if (transcript.length === 0) {
        continue;
      }

      if (userTranscriptId === null) {
        userTranscriptId = generateEntryId("user");
        appendLog("user", transcript, userTranscriptId);
      } else {
        updateLog(userTranscriptId, transcript);
      }

      if (result.isFinal) {
        streamingEntries.delete(userTranscriptId);
        userTranscriptId = null;
      }
    }
  };

  speechRecognition.onerror = (event) => {
    console.warn("Speech recognition error", event.error);
    if (event.error === "not-allowed" || event.error === "service-not-allowed") {
      stopUserTranscription();
    }
  };

  speechRecognition.onend = () => {
    if (speechRecognition && peerConnection) {
      try {
        speechRecognition.start();
      } catch (error) {
        console.warn("Failed to restart speech recognition", error);
      }
    }
  };

  try {
    speechRecognition.start();
  } catch (error) {
    console.warn("Speech recognition start failed", error);
    stopUserTranscription();
    return false;
  }

  return true;
}

function clearConnection() {
  if (dataChannel && dataChannel.readyState === "open") {
    dataChannel.close();
  }
  dataChannel = null;

  if (peerConnection) {
    for (const sender of peerConnection.getSenders()) {
      sender.track?.stop();
    }
    peerConnection.close();
  }
  peerConnection = null;

  if (localStream) {
    for (const track of localStream.getTracks()) {
      track.stop();
    }
  }
  localStream = null;

  assistantAudio.srcObject = null;
  responseTextBuffer.clear();
  streamingEntries.clear();
  finalizedEntries.clear();
  processedFunctionCalls.clear();
  stopUserTranscription();
  toggleInteraction(false);
  updateStatus("Call ended");
}

async function startCall() {
  updateStatus("Creating session...");
  startButton.disabled = true;

  const transcriptionAttempted = startUserTranscription();

  const requestBody = {
    instructions: instructionsField.value?.trim() || undefined,
  };

  let session;
  try {
    const response = await fetch("/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(requestBody),
    });
    if (!response.ok) {
      throw new Error(await response.text());
    }
    session = await response.json();
  } catch (error) {
    console.error("Failed to create session", error);
    updateStatus("Failed to create session. See console for details.");
    startButton.disabled = false;
    if (transcriptionAttempted) {
      stopUserTranscription();
    }
    return;
  }

  const ephemeralKey = session?.client_secret?.value;
  if (!ephemeralKey) {
    updateStatus("Session response missing credentials.");
    startButton.disabled = false;
    return;
  }

  try {
    await setupPeerConnection(session, ephemeralKey);
    toggleInteraction(true);
    appendLog("assistant", "Connected to GPT Realtime session.");
    const transcriptionActive = speechRecognition !== null;
    updateStatus(transcriptionActive ? "Connected — transcribing your voice" : "Connected");
    if (transcriptionActive === false && transcriptionAttempted === false) {
      const retrySucceeded = startUserTranscription();
      if (retrySucceeded) {
        updateStatus("Connected — transcribing your voice");
      }
    }
  } catch (error) {
    console.error("Failed to establish WebRTC session", error);
    updateStatus("Failed to establish WebRTC session. See console for details.");
    clearConnection();
  }
}

async function setupPeerConnection(session, ephemeralKey) {
  peerConnection = new RTCPeerConnection({
    iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
  });

  peerConnection.addEventListener("connectionstatechange", () => {
    updateStatus(`Connection: ${peerConnection.connectionState}`);
    if (["failed", "disconnected", "closed"].includes(peerConnection.connectionState)) {
      clearConnection();
    }
  });

  peerConnection.addEventListener("iceconnectionstatechange", () => {
    if (peerConnection.iceConnectionState === "failed") {
      clearConnection();
    }
  });

  peerConnection.addEventListener("track", (event) => {
    const [stream] = event.streams;
    if (stream) {
      assistantAudio.srcObject = stream;
    }
  });

  dataChannel = peerConnection.createDataChannel("oai-events");
  instrumentDataChannel(dataChannel);

  peerConnection.addEventListener("datachannel", (event) => {
    const channel = event.channel;
    instrumentDataChannel(channel);
  });

  localStream = await navigator.mediaDevices.getUserMedia({ audio: true });

  for (const track of localStream.getTracks()) {
    peerConnection.addTrack(track, localStream);
  }

  const offer = await peerConnection.createOffer();
  await peerConnection.setLocalDescription(offer);

  const baseUrl = "https://api.openai.com/v1/realtime";
  const response = await fetch(`${baseUrl}?model=${encodeURIComponent(session.model)}`, {
    method: "POST",
    body: offer.sdp,
    headers: {
      Authorization: `Bearer ${ephemeralKey}`,
      "Content-Type": "application/sdp",
      "OpenAI-Beta": "realtime=v1",
    },
  });

  if (!response.ok) {
    throw new Error(await response.text());
  }

  const answer = await response.text();
  const remoteDesc = new RTCSessionDescription({ type: "answer", sdp: answer });
  await peerConnection.setRemoteDescription(remoteDesc);
}

function handleRealtimeMessage(event) {
  if (!event?.data) {
    return;
  }

  try {
    const message = JSON.parse(event.data);
    handleRealtimeEvent(message);
  } catch (error) {
    console.warn("Non-JSON realtime payload", error, event.data);
    appendLog("assistant", event.data);
  }
}

function deriveEntryId(message) {
  return message.item_id || message.response_id || null;
}

function handleTranscriptDelta(message) {
  if (
    message.type !== "response.output_text.delta" &&
    message.type !== "response.audio_transcript.delta"
  ) {
    return false;
  }

  const entryId = deriveEntryId(message);
  applyAssistantDelta(entryId, message.delta);
  return true;
}

function handleTranscriptCompletion(message) {
  if (message.type === "response.output_text.done") {
    finalizeAssistantEntry(deriveEntryId(message));
    return true;
  }

  if (message.type === "response.audio_transcript.done") {
    finalizeAssistantEntry(deriveEntryId(message), message.transcript);
    return true;
  }

  return false;
}

function handleContentPartCompletion(message) {
  if (message.type !== "response.content_part.done") {
    return false;
  }

  const part = message.part;
  if (part && typeof part === "object" && part.type === "audio") {
    finalizeAssistantEntry(deriveEntryId(message), part.transcript);
    return true;
  }

  return false;
}

function handleOutputItemCompletion(message) {
  if (message.type !== "response.output_item.done") {
    return false;
  }

  const item = message.item;
  if (item && typeof item === "object") {
    if (item.type === "function_call") {
      if (item.status === "completed") {
        void executeFunctionCall(item);
      }
      return true;
    }

    const entryId = item.id || deriveEntryId(message);
    const transcript = extractTranscriptFromContent(item.content);
    if (entryId && transcript) {
      finalizeAssistantEntry(entryId, transcript);
    }
  }
  return true;
}

function handleResponseCompletion(message) {
  if (message.type !== "response.done") {
    return false;
  }

  const response = message.response;
  const outputItems = Array.isArray(response?.output) ? response.output : [];
  let handled = false;
  for (const item of outputItems) {
    if (!item || typeof item !== "object") {
      continue;
    }
    const entryId = item.id || response?.id;
    const transcript = extractTranscriptFromContent(item.content);
    if (entryId && transcript) {
      finalizeAssistantEntry(entryId, transcript);
      handled = true;
    }
  }
  return handled;
}

function handleTranscriptEvent(message) {
  return (
    handleTranscriptDelta(message) ||
    handleTranscriptCompletion(message) ||
    handleContentPartCompletion(message) ||
    handleOutputItemCompletion(message) ||
    handleResponseCompletion(message)
  );
}

function handleRealtimeEvent(message) {
  if (handleTranscriptEvent(message)) {
    return;
  }

  const { type } = message;

  switch (type) {
    case "response.error": {
      const { error } = message;
      appendLog("system", `Assistant error: ${error?.message ?? "Unknown error"}`);
      break;
    }
    case "response.completed": {
      updateStatus("Assistant response completed");
      break;
    }
    case "session.updated": {
      updateStatus("Session settings updated");
      break;
    }
    default:
      // Uncomment for debugging specific realtime events.
      // console.debug("Unhandled realtime event", message);
      break;
  }
}

async function executeFunctionCall(item) {
  const callId = item?.call_id;
  const functionName = item?.name;

  if (!callId || !functionName) {
    console.warn("Received malformed function call item", item);
    return;
  }

  if (processedFunctionCalls.has(callId)) {
    return;
  }
  processedFunctionCalls.add(callId);

  let parsedArguments = {};
  if (typeof item.arguments === "string" && item.arguments.length > 0) {
    try {
      parsedArguments = JSON.parse(item.arguments);
    } catch (error) {
      console.warn("Failed to parse tool arguments", error, item.arguments);
    }
  } else if (item.arguments && typeof item.arguments === "object") {
    parsedArguments = item.arguments;
  }

  appendLog("system", `Calling tool “${functionName}”...`);

  let toolResult;
  let toolError = null;

  try {
    const response = await fetch("/tool-call", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: functionName, arguments: parsedArguments }),
    });

    if (!response.ok) {
      throw new Error(await response.text());
    }

    toolResult = await response.json();
    appendLog("system", `Tool “${functionName}” completed.`);
  } catch (error) {
    toolError = error instanceof Error ? error : new Error(String(error));
    appendLog("system", `Tool “${functionName}” failed: ${toolError.message}`);
  }

  const outputPayload = toolError
    ? { error: toolError.message }
    : toolResult?.result ?? toolResult;

  const sendSucceeded = sendRealtimeEvent({
    type: "conversation.item.create",
    item: {
      type: "function_call_output",
      call_id: callId,
      output: JSON.stringify(outputPayload, null, 2),
    },
  });

  if (!sendSucceeded) {
    console.warn("Failed to emit function call output to Realtime API", {
      functionName,
      callId,
    });
  }

  sendRealtimeEvent({ type: "response.create" });
}

function hangup() {
  clearConnection();
}

startButton.addEventListener("click", startCall);
hangupButton.addEventListener("click", hangup);

window.addEventListener("beforeunload", () => {
  clearConnection();
});
