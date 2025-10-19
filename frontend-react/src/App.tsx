import React from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  Loader2,
  Mic,
  PhoneCall,
  PhoneOff,
  Wand2,
  Bot,
  User,
  Info,
} from "lucide-react";

const DEFAULT_INSTRUCTIONS =
  "You are an engaging, helpful assistant. Keep responses concise unless asked to elaborate.";
const DEFAULT_REALTIME_MODEL = "gpt-4o-realtime-preview-2024-12-17";

type LogRole = "assistant" | "user" | "system";
interface LogEntry {
  id: string;
  role: LogRole;
  text: string;
}

interface RealtimeContentPart {
  type?: string;
  text?: string;
  transcript?: string;
}

interface RealtimeItem {
  id?: string;
  type?: string;
  status?: string;
  call_id?: string;
  name?: string;
  arguments?: unknown;
  content?: RealtimeContentPart[];
}

interface RealtimeResponse {
  id?: string;
  output?: RealtimeItem[];
}

interface RealtimeErrorPayload {
  message?: string;
}

type RealtimeEvent = {
  type: string;
  item_id?: string;
  response_id?: string;
  delta?: string;
  transcript?: string;
  part?: RealtimeContentPart | null;
  item?: RealtimeItem | null;
  response?: RealtimeResponse | null;
  error?: RealtimeErrorPayload | null;
} & Record<string, unknown>;

interface RealtimeSession {
  model?: string;
  client_secret?: {
    value?: string;
  };
}


function generateEntryId(prefix: string): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  const timePart = Date.now().toString(36);
  const randomPart = Math.random().toString(36).slice(2, 10);
  return `${prefix}-${timePart}-${randomPart}`;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const instrumentedDataChannels = new WeakSet<RTCDataChannel>();

const App: React.FC = () => {
  const peerConnectionRef = React.useRef<RTCPeerConnection | null>(null);
  const dataChannelRef = React.useRef<RTCDataChannel | null>(null);
  const localStreamRef = React.useRef<MediaStream | null>(null);
  const assistantAudioRef = React.useRef<HTMLAudioElement | null>(null);

  const responseBufferRef = React.useRef(new Map<string, string>());
  const finalizedEntriesRef = React.useRef(new Set<string>());
  const processedFunctionCallsRef = React.useRef(new Set<string>());

  const [logs, setLogs] = React.useState<LogEntry[]>([]);
  const [status, setStatus] = React.useState<string>("Idle");
  const [instructions, setInstructions] = React.useState<string>(DEFAULT_INSTRUCTIONS);
  const [isConnecting, setIsConnecting] = React.useState(false);
  const [isConnected, setIsConnected] = React.useState(false);

  const appendLog = React.useCallback((role: LogRole, text: string, id?: string) => {
    setLogs((prev: LogEntry[]) => {
      if (id) {
        const existing = prev.find((entry: LogEntry) => entry.id === id);
        if (existing) {
          return prev.map((entry: LogEntry) => (entry.id === id ? { ...entry, text } : entry));
        }
      }
      return [...prev, { id: id ?? generateEntryId(role), role, text }];
    });
  }, []);

  const applyAssistantDelta = React.useCallback(
    (entryId: string | null, delta: string) => {
      if (!entryId || delta.length === 0) {
        return;
      }

      finalizedEntriesRef.current.delete(entryId);
      const previous = responseBufferRef.current.get(entryId) ?? "";
      const next = previous + delta;
      responseBufferRef.current.set(entryId, next);

      setLogs((prev: LogEntry[]) => {
        const existing = prev.find((entry) => entry.id === entryId);
        if (existing) {
          return prev.map((entry: LogEntry) => (entry.id === entryId ? { ...entry, text: next } : entry));
        }
        return [...prev, { id: entryId, role: "assistant", text: next || "…" }];
      });
    },
    []
  );

  const finalizeAssistantEntry = React.useCallback(
    (entryId: string | null, text?: string, fallback = "[voice response]") => {
      if (!entryId || finalizedEntriesRef.current.has(entryId)) {
        return;
      }

      const content = text?.trim().length ? text.trim() : responseBufferRef.current.get(entryId) ?? fallback;

      setLogs((prev: LogEntry[]) => {
        const existing = prev.find((entry) => entry.id === entryId);
        if (existing) {
          return prev.map((entry: LogEntry) => (entry.id === entryId ? { ...entry, text: content } : entry));
        }
        return [...prev, { id: entryId, role: "assistant", text: content }];
      });

      responseBufferRef.current.delete(entryId);
      finalizedEntriesRef.current.add(entryId);
    },
    []
  );

  const extractTranscriptFromContent = React.useCallback(
    (content: RealtimeContentPart[] | null | undefined): string => {
      if (!Array.isArray(content)) {
        return "";
      }

      const combined = content
        .map((part) => {
          if (!part) {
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
    },
    []
  );

  const deriveEntryId = React.useCallback((message: RealtimeEvent): string | null => {
    return message.item_id ?? message.response_id ?? null;
  }, []);

  const handleTranscriptDelta = React.useCallback(
    (message: RealtimeEvent) => {
      if (
        message.type !== "response.output_text.delta" &&
        message.type !== "response.audio_transcript.delta"
      ) {
        return false;
      }
      const delta = typeof message.delta === "string" ? message.delta : "";
      applyAssistantDelta(deriveEntryId(message), delta);
      return true;
    },
    [applyAssistantDelta, deriveEntryId]
  );

  const handleTranscriptCompletion = React.useCallback(
    (message: RealtimeEvent) => {
      if (message.type === "response.output_text.done") {
        finalizeAssistantEntry(deriveEntryId(message));
        return true;
      }
      if (message.type === "response.audio_transcript.done") {
        const transcript = typeof message.transcript === "string" ? message.transcript : undefined;
        finalizeAssistantEntry(deriveEntryId(message), transcript);
        return true;
      }
      return false;
    },
    [deriveEntryId, finalizeAssistantEntry]
  );

  const handleContentPartCompletion = React.useCallback(
    (message: RealtimeEvent) => {
      if (message.type !== "response.content_part.done") {
        return false;
      }
      const part = message.part;
      if (part && part.type === "audio") {
        finalizeAssistantEntry(deriveEntryId(message), part.transcript);
        return true;
      }
      return false;
    },
    [deriveEntryId, finalizeAssistantEntry]
  );

  const sendRealtimeEvent = React.useCallback((payload: Record<string, unknown>) => {
    const channel = dataChannelRef.current;
    if (!channel || channel.readyState !== "open") {
      console.warn("Data channel not ready", payload);
      return false;
    }
    try {
      channel.send(JSON.stringify(payload));
      return true;
    } catch (error) {
      console.error("Failed to send realtime event", error, payload);
      return false;
    }
  }, []);

  const executeFunctionCall = React.useCallback(
    async (item: RealtimeItem) => {
      const callId = item.call_id;
      const functionName = item.name;
      if (!callId || !functionName) {
        console.warn("Malformed function call item", item);
        return;
      }
      if (processedFunctionCallsRef.current.has(callId)) {
        return;
      }
      processedFunctionCallsRef.current.add(callId);

      let parsedArguments: Record<string, unknown> = {};
      const rawArguments = item.arguments;
      if (typeof rawArguments === "string") {
        try {
          parsedArguments = JSON.parse(rawArguments) as Record<string, unknown>;
        } catch (error) {
          console.warn("Failed to parse tool arguments", error, rawArguments);
        }
      } else if (isRecord(rawArguments)) {
        parsedArguments = rawArguments;
      }

  appendLog("system", `Calling tool “${functionName}”…`);

      let toolResult: unknown = null;
      let toolError: Error | null = null;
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

      let normalizedResult: unknown;
      if (toolError) {
        normalizedResult = { error: toolError.message };
      } else if (isRecord(toolResult) && "result" in toolResult) {
        normalizedResult = toolResult.result ?? toolResult;
      } else {
        normalizedResult = toolResult;
      }

      const sendOk = sendRealtimeEvent({
        type: "conversation.item.create",
        item: {
          type: "function_call_output",
          call_id: callId,
          output: JSON.stringify(normalizedResult ?? null, null, 2),
        },
      });
      if (!sendOk) {
        console.warn("Failed to send function output to realtime API", { functionName, callId });
      }
      sendRealtimeEvent({ type: "response.create" });
    },
    [appendLog, sendRealtimeEvent]
  );

  const handleOutputItemCompletion = React.useCallback(
    (message: RealtimeEvent) => {
      if (message.type !== "response.output_item.done") {
        return false;
      }

      const item = message.item;
      if (!item) {
        return true;
      }

      if (item.type === "function_call") {
        if (item.status === "completed") {
          executeFunctionCall(item).catch((error: unknown) =>
            console.error("Failed to execute function call", error, item)
          );
        }
        return true;
      }

      const entryId = item.id ?? deriveEntryId(message);
      const transcript = extractTranscriptFromContent(item.content);
      if (entryId && transcript) {
        finalizeAssistantEntry(entryId, transcript);
      }
      return true;
    },
    [deriveEntryId, executeFunctionCall, extractTranscriptFromContent, finalizeAssistantEntry]
  );

  const handleResponseCompletion = React.useCallback(
    (message: RealtimeEvent) => {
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
        const entryId = item.id ?? response?.id ?? null;
        const transcript = extractTranscriptFromContent(item.content);
        if (entryId && transcript) {
          finalizeAssistantEntry(entryId, transcript);
          handled = true;
        }
      }
      return handled;
    },
    [extractTranscriptFromContent, finalizeAssistantEntry]
  );

  const handleTranscriptEvent = React.useCallback(
    (message: RealtimeEvent) => {
      return (
        handleTranscriptDelta(message) ||
        handleTranscriptCompletion(message) ||
        handleContentPartCompletion(message) ||
        handleOutputItemCompletion(message) ||
        handleResponseCompletion(message)
      );
    },
    [
      handleTranscriptDelta,
      handleTranscriptCompletion,
      handleContentPartCompletion,
      handleOutputItemCompletion,
      handleResponseCompletion,
    ]
  );

  const handleRealtimeEvent = React.useCallback(
    (message: RealtimeEvent) => {
      if (handleTranscriptEvent(message)) {
        return;
      }

      switch (message.type) {
        case "response.error": {
          const detail = message.error?.message ?? "Unknown error";
          appendLog("system", `Assistant error: ${detail}`);
          break;
        }
        case "response.completed": {
          setStatus("Assistant response completed");
          break;
        }
        case "session.updated": {
          setStatus("Session settings updated");
          break;
        }
        case "conversation.item.input_audio_transcription.completed": {
          const transcript = message.transcript;
          if (typeof transcript === "string" && transcript.trim().length > 0) {
            appendLog("user", transcript.trim(), message.item_id ?? undefined);
          }
          break;
        }
        default:
          break;
      }
    },
    [appendLog, handleTranscriptEvent]
  );

  const handleRealtimeMessage = React.useCallback(
    (event: MessageEvent) => {
      if (!event.data) {
        return;
      }
      try {
        if (typeof event.data === "string") {
          const parsed = JSON.parse(event.data);
          handleRealtimeEvent(parsed as RealtimeEvent);
        } else {
          appendLog("assistant", String(event.data));
        }
      } catch (error) {
        console.warn("Non-JSON realtime payload", error, event.data);
        appendLog("assistant", String(event.data));
      }
    },
    [appendLog, handleRealtimeEvent]
  );

  const instrumentDataChannel = React.useCallback(
    (channel: RTCDataChannel | null) => {
      if (!channel || instrumentedDataChannels.has(channel)) {
        return;
      }
      instrumentedDataChannels.add(channel);
      channel.addEventListener("message", handleRealtimeMessage);
      channel.addEventListener("open", () => setStatus("Data channel ready"));
      channel.addEventListener("close", () => setStatus("Data channel closed"));
    },
    [handleRealtimeMessage]
  );

  const clearConnection = React.useCallback(() => {
    const channel = dataChannelRef.current;
    if (channel) {
      channel.close();
    }
    dataChannelRef.current = null;

    const peerConnection = peerConnectionRef.current;
    if (peerConnection) {
      for (const sender of peerConnection.getSenders()) {
        sender.track?.stop();
      }
      peerConnection.close();
    }
    peerConnectionRef.current = null;

    const localStream = localStreamRef.current;
    if (localStream) {
      for (const track of localStream.getTracks()) {
        track.stop();
      }
    }
    localStreamRef.current = null;

    if (assistantAudioRef.current) {
      assistantAudioRef.current.srcObject = null;
    }

    responseBufferRef.current.clear();
    finalizedEntriesRef.current.clear();
    processedFunctionCallsRef.current.clear();

    setIsConnected(false);
    setIsConnecting(false);
    setStatus("Call ended");
  }, []);

  const setupPeerConnection = React.useCallback(
    async (session: RealtimeSession, ephemeralKey: string) => {
      const peerConnection = new RTCPeerConnection({
        iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
      });
      peerConnectionRef.current = peerConnection;

      peerConnection.addEventListener("connectionstatechange", () => {
        const state = peerConnection.connectionState;
        setStatus(`Connection: ${state}`);
        if (["failed", "disconnected", "closed"].includes(state)) {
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
        if (assistantAudioRef.current && stream) {
          assistantAudioRef.current.srcObject = stream;
        }
      });

      const dataChannel = peerConnection.createDataChannel("oai-events");
      dataChannelRef.current = dataChannel;
      instrumentDataChannel(dataChannel);

      peerConnection.addEventListener("datachannel", (event) => {
        dataChannelRef.current = event.channel;
        instrumentDataChannel(event.channel);
      });

      const localStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      localStreamRef.current = localStream;
      for (const track of localStream.getTracks()) {
        peerConnection.addTrack(track, localStream);
      }

      const offer = await peerConnection.createOffer();
      await peerConnection.setLocalDescription(offer);

      const baseUrl = "https://api.openai.com/v1/realtime";
      const realtimeModel =
        typeof session.model === "string" && session.model.length > 0
          ? session.model
          : DEFAULT_REALTIME_MODEL;
      const response = await fetch(`${baseUrl}?model=${encodeURIComponent(realtimeModel)}`, {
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
    },
    [clearConnection, instrumentDataChannel]
  );

  const startCall = React.useCallback(async () => {
    if (isConnecting || isConnected) {
      return;
    }
    setIsConnecting(true);
    setStatus("Creating session…");

    try {
      const response = await fetch("/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ instructions }),
      });
      if (!response.ok) {
        throw new Error(await response.text());
      }
  const session = (await response.json()) as RealtimeSession;
      const ephemeralKey = session?.client_secret?.value;
      if (!ephemeralKey) {
        throw new Error("Session response missing credentials.");
      }

      await setupPeerConnection(session, ephemeralKey);
      setIsConnected(true);
      setStatus("Connected — streaming audio");
      appendLog("assistant", "Connected to GPT Realtime session.");
    } catch (error) {
      console.error(error);
      appendLog("system", `Failed to create session: ${(error as Error).message}`);
      clearConnection();
    } finally {
      setIsConnecting(false);
    }
  }, [appendLog, clearConnection, instructions, isConnected, isConnecting, setupPeerConnection]);

  const hangUp = React.useCallback(() => {
    clearConnection();
  }, [clearConnection]);

  React.useEffect(() => {
    const handleBeforeUnload = () => {
      clearConnection();
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [clearConnection]);

  return (
    <div className="min-h-screen bg-background">
      <audio ref={assistantAudioRef} autoPlay className="hidden">
        <track kind="captions" />
      </audio>
      <div className="container mx-auto max-w-5xl space-y-8 py-10">
        <header className="space-y-2 text-center">
          <Badge variant="secondary" className="px-3 py-1">
            <Wand2 className="mr-2 h-4 w-4" /> React + shadcn/ui Frontend
          </Badge>
          <h1 className="text-3xl font-semibold tracking-tight">Realtime Voice Assistant</h1>
          <p className="text-muted-foreground">
            Start a WebRTC call to OpenAI&apos;s Realtime API, hear spoken answers, and follow along with
            live transcripts and tool-call activity.
          </p>
        </header>

        <Card>
          <CardHeader className="gap-2">
            <CardTitle className="flex items-center justify-between text-2xl">
              <span className="flex items-center gap-2">
                <Mic className="h-5 w-5 text-primary" /> Voice Session Controls
              </span>
              <Badge variant={isConnected ? "default" : "secondary"}>{status}</Badge>
            </CardTitle>
            <CardDescription>
              Configure the session prompt, then start a call to open the realtime connection.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <label className="flex flex-col gap-2">
              <span className="text-sm font-medium">System instructions</span>
              <textarea
                className="min-h-[120px] rounded-md border border-input bg-background p-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                value={instructions}
                onChange={(event: React.ChangeEvent<HTMLTextAreaElement>) =>
                  setInstructions(event.target.value)
                }
                disabled={isConnecting || isConnected}
              />
            </label>
          </CardContent>
          <CardFooter className="flex flex-wrap items-center gap-3">
            <Button onClick={startCall} disabled={isConnecting || isConnected} className="gap-2">
              {isConnecting ? <Loader2 className="h-4 w-4 animate-spin" /> : <PhoneCall className="h-4 w-4" />}
              Start Call
            </Button>
            <Button
              variant="outline"
              onClick={hangUp}
              disabled={!isConnected}
              className="gap-2"
            >
              <PhoneOff className="h-4 w-4" />
              Hang Up
            </Button>
            <span className="text-sm text-muted-foreground">
              Status: <span className="font-medium text-foreground">{status}</span>
            </span>
          </CardFooter>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Info className="h-5 w-5 text-primary" /> Conversation Log
            </CardTitle>
            <CardDescription>
              Live feed of user transcripts, assistant responses, and function-call diagnostics.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ScrollArea className="max-h-[470px] rounded-md border">
              <ul className="divide-y divide-border">
                {logs.length === 0 && (
                  <li className="p-4 text-sm text-muted-foreground">
                    Start a call to view transcript events in real time.
                  </li>
                )}
                {logs.map((entry) => (
                  <li key={entry.id} className="flex gap-3 p-4 text-sm">
                    <span
                      className={cn(
                        "mt-0.5 flex h-7 w-7 items-center justify-center rounded-full border text-xs font-medium",
                        entry.role === "assistant" && "bg-primary text-primary-foreground",
                        entry.role === "user" && "bg-secondary text-secondary-foreground",
                        entry.role === "system" && "bg-muted text-muted-foreground"
                      )}
                    >
                      {entry.role === "assistant" && <Bot className="h-4 w-4" />}
                      {entry.role === "user" && <User className="h-4 w-4" />}
                      {entry.role === "system" && <Info className="h-4 w-4" />}
                    </span>
                    <div className="whitespace-pre-wrap leading-relaxed">{entry.text}</div>
                  </li>
                ))}
              </ul>
            </ScrollArea>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default App;
