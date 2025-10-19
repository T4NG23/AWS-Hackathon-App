import React from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { Loader2, PhoneCall, PhoneOff, Info } from "lucide-react";
import logoImg from "../logo.png";
import idleImg from "../idle.png";
import speakingImg from "../speaking.png";
import thinkingImg from "../thinking.png";

// --- Constants ---
const DEFAULT_INSTRUCTIONS =
  "You are a supportive dementia care voice assistant. Be calm, reassuring, and concise. " +
  "Use scheduling tools for plans, appointments, chores; ask one gentle clarifying question if details missing. " +
  "Record brief behavior notes for mood, confusion, agitation, sleep, or routine changes. Still answer generic questions normally.";
const DEFAULT_REALTIME_MODEL = "gpt-4o-realtime-preview-2024-12-17";

// --- Types ---
type LogRole = "assistant" | "user" | "system";
interface LogEntry { id: string; role: LogRole; text: string; }
interface RealtimeContentPart { type?: string; text?: string; transcript?: string; }
interface RealtimeItem { id?: string; type?: string; status?: string; call_id?: string; name?: string; arguments?: unknown; content?: RealtimeContentPart[]; output?: unknown; }
interface RealtimeResponse { id?: string; output?: RealtimeItem[]; }
interface RealtimeErrorPayload { message?: string; }
interface RealtimeSession { model?: string; client_secret?: { value?: string }; user_id?: number; }
interface RealtimeEventBase { type: string; item_id?: string; response_id?: string; delta?: string; transcript?: string; part?: RealtimeContentPart | null; item?: RealtimeItem | null; response?: RealtimeResponse | null; error?: RealtimeErrorPayload | null; }

// --- Utility ---
const generateEntryId = (prefix: string) => (
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? `${prefix}-${crypto.randomUUID()}`
    : `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
);
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const instrumentedDataChannels = new WeakSet<RTCDataChannel>();

// --- Component ---
const App: React.FC = () => {
  // Refs
  const peerConnectionRef = React.useRef<RTCPeerConnection | null>(null);
  const dataChannelRef = React.useRef<RTCDataChannel | null>(null);
  const localStreamRef = React.useRef<MediaStream | null>(null);
  const assistantAudioRef = React.useRef<HTMLAudioElement | null>(null);
  const responseBufferRef = React.useRef(new Map<string, string>());
  const finalizedEntriesRef = React.useRef(new Set<string>());
  const processedFunctionCallsRef = React.useRef(new Set<string>());
  const deviceContactRef = React.useRef<string | null>(null);

  // State
  const [logs, setLogs] = React.useState<LogEntry[]>([]);
  const [status, setStatus] = React.useState("Idle");
  // (Sprite state moved below after all useState declarations)
  let spriteSrc = idleImg; // placeholder until proper calculation below

  // Autoscroll transcripts
  const transcriptsRef = React.useRef<HTMLDivElement | null>(null);
  React.useEffect(() => {
    const el = transcriptsRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [logs]);
  // System instructions now internal only; not shown in UI.
  const [instructions] = React.useState(DEFAULT_INSTRUCTIONS);
  const [isConnecting, setIsConnecting] = React.useState(false);
  const [isConnected, setIsConnected] = React.useState(false);
  const [speaking, setSpeaking] = React.useState(false);
  const [isToolRunning, setIsToolRunning] = React.useState(false);
  const speakingTimeoutRef = React.useRef<number | null>(null);

  const selectSprite = React.useCallback((): string => {
    if (isConnecting || isToolRunning) return "thinking";
    if (speaking) return "speaking";
    return "idle";
  }, [isConnecting, isToolRunning, speaking]);

  const spriteState = selectSprite();
  if (spriteState === "speaking") {
    spriteSrc = speakingImg;
  } else if (spriteState === "thinking") {
    spriteSrc = thinkingImg;
  } else {
    spriteSrc = idleImg;
  }
  const [userId, setUserId] = React.useState<number | null>(null);
  const [tasks, setTasks] = React.useState<any[]>([]);
  const [notes, setNotes] = React.useState<any[]>([]);
  const [events, setEvents] = React.useState<{ ts: number; type: string; detail: string }[]>([]);

  // --- Device Contact ---
  const getDeviceContact = React.useCallback((): string => {
    if (deviceContactRef.current) return deviceContactRef.current;
    const KEY = "device_contact";
    let existing: string | undefined = undefined;
    try { existing = localStorage.getItem(KEY) || undefined; } catch {}
    if (!existing) {
      existing = (crypto?.randomUUID ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`);
      try { localStorage.setItem(KEY, existing); } catch {}
    }
    deviceContactRef.current = existing;
    return existing;
  }, []);

  // --- Logging ---
  const appendLog = React.useCallback((role: LogRole, text: string, id?: string) => {
    if (role === "system" || role === "assistant") {
      const lowered = text.toLowerCase();
      let evtType: string | null = null;
      if (lowered.includes("calling tool")) evtType = "tool_call";
      else if (lowered.includes("completed") && lowered.includes("tool")) evtType = "tool_result";
      else if (lowered.includes("failed") && lowered.includes("tool")) evtType = "tool_error";
      if (evtType) {
        setEvents((prev) => [...prev, { ts: Date.now(), type: evtType, detail: text }]);
        if (evtType === "tool_call") setIsToolRunning(true);
        if (evtType === "tool_result" || evtType === "tool_error") setIsToolRunning(false);
      }
    }
    setLogs((prev) => {
      if (id) {
        const existing = prev.find((e) => e.id === id);
        if (existing) return prev.map((e) => e.id === id ? { ...e, text } : e);
      }
      return [...prev, { id: id ?? generateEntryId(role), role, text }];
    });
  }, []);

  const applyAssistantDelta = React.useCallback((entryId: string | null, delta: string) => {
    if (!entryId || !delta) return;
    finalizedEntriesRef.current.delete(entryId);
    const prev = responseBufferRef.current.get(entryId) ?? "";
    const next = prev + delta;
    responseBufferRef.current.set(entryId, next);
    setLogs((prev) => prev.some((e) => e.id === entryId)
      ? prev.map((e) => e.id === entryId ? { ...e, text: next } : e)
      : [...prev, { id: entryId, role: "assistant", text: next }]);
    // Speaking state refresh
    setSpeaking(true);
  if (speakingTimeoutRef.current) globalThis.clearTimeout(speakingTimeoutRef.current);
  speakingTimeoutRef.current = globalThis.setTimeout(() => setSpeaking(false), 1200) as unknown as number;
  }, []);

  const finalizeAssistantEntry = React.useCallback((entryId: string | null, text?: string, fallback = "[voice response]") => {
    if (!entryId || finalizedEntriesRef.current.has(entryId)) return;
    const content = text?.trim() || responseBufferRef.current.get(entryId) || fallback;
    setLogs((prev) => prev.some((e) => e.id === entryId)
      ? prev.map((e) => e.id === entryId ? { ...e, text: content } : e)
      : [...prev, { id: entryId, role: "assistant", text: content }]);
    responseBufferRef.current.delete(entryId);
    finalizedEntriesRef.current.add(entryId);
  }, []);

  // --- Data Fetchers ---
  const fetchPulse = React.useCallback(async () => {
    if (!userId && !deviceContactRef.current) return;
    const params = new URLSearchParams();
    if (userId) params.set("user_id", String(userId)); else params.set("device_contact", getDeviceContact());
    params.set("limit", "10");
    try {
      const r = await fetch(`/pulse?${params.toString()}`);
      if (r.ok) {
        const data = await r.json();
        const all = Array.isArray(data.tasks) ? data.tasks : [];
        const now = Date.now();
        const upcoming = all.filter((t: any) => t.due_at && new Date(t.due_at).getTime() >= now);
        const rest = all.filter((t: any) => !t.due_at || new Date(t.due_at).getTime() < now);
        setTasks([...upcoming, ...rest]);
        if (Array.isArray(data.notes)) setNotes(data.notes);
      }
    } catch (e) { console.error(e); }
  }, [userId, getDeviceContact]);
  const handleDeleteTask = React.useCallback(async (id: number) => {
    if (!userId) return;
    try {
      const r = await fetch(`/tasks/${id}?${new URLSearchParams({ user_id: String(userId) })}`, { method: "DELETE" });
      if (r.ok) {
        appendLog("system", `Deleted task ${id}`);
  fetchPulse();
      } else {
        appendLog("system", `Failed to delete task ${id}`);
      }
    } catch (e) {
      console.error(e);
      appendLog("system", `Error deleting task ${id}`);
    }
  }, [appendLog, fetchPulse, userId]);

  // --- Tool Execution ---
  const buildToolArgs = React.useCallback((raw: unknown): Record<string, unknown> => {
    let args: Record<string, unknown> = {};
    if (typeof raw === "string") { try { args = JSON.parse(raw); } catch {} } else if (isRecord(raw)) args = raw;
    if (userId != null && args.user_id == null) args.user_id = userId;
    args.device_contact ??= getDeviceContact();
    return args;
  }, [getDeviceContact, userId]);
  const sendRealtimeEvent = React.useCallback((payload: Record<string, unknown>) => {
    const ch = dataChannelRef.current;
    if (!ch || ch.readyState !== "open") return false;
    try {
      ch.send(JSON.stringify(payload));
      return true;
    } catch {
      return false;
    }
  }, []);
  const executeFunctionCall = React.useCallback(async (item: RealtimeItem) => {
    const callId = item.call_id; const name = item.name;
    if (!callId || !name) return;
    if (processedFunctionCallsRef.current.has(callId)) return;
    processedFunctionCallsRef.current.add(callId);
    const args = buildToolArgs(item.arguments);
    appendLog("system", `Calling tool “${name}”…`);
    let result: any = null; let error: Error | null = null;
    try {
      const resp = await fetch("/tool-call", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, arguments: args }) });
      if (!resp.ok) throw new Error(await resp.text());
      result = await resp.json();
      appendLog("system", `Tool “${name}” completed.`);
  if (["schedule_event", "schedule_reminder", "delete_task", "take_behavior_note"].includes(name)) fetchPulse();
    } catch (e) { error = e instanceof Error ? e : new Error(String(e)); appendLog("system", `Tool “${name}” failed: ${error.message}`); }
    let normalized: any;
    if (error) {
      normalized = { error: error.message };
    } else if (isRecord(result) && "result" in result) {
      normalized = (result as any).result ?? result;
    } else {
      normalized = result;
    }
    sendRealtimeEvent({ type: "conversation.item.create", item: { type: "function_call_output", call_id: callId, output: JSON.stringify(normalized, null, 2) } });
    sendRealtimeEvent({ type: "response.create" });
  }, [appendLog, buildToolArgs, fetchPulse, sendRealtimeEvent]);

  // --- Transcript Helpers ---
  const extractTranscriptFromContent = React.useCallback((content: RealtimeContentPart[] | null | undefined): string => {
    if (!Array.isArray(content)) return "";
    return content.map((p) => p?.transcript?.trim() || p?.text?.trim() || "").filter(Boolean).join("\n");
  }, []);
  const deriveEntryId = React.useCallback((m: RealtimeEventBase) => m.item_id ?? m.response_id ?? null, []);

  // --- Event Handlers ---
  const handleTranscriptDelta = React.useCallback((m: RealtimeEventBase) => {
    if (m.type !== "response.output_text.delta" && m.type !== "response.audio_transcript.delta") return false;
    applyAssistantDelta(deriveEntryId(m), typeof m.delta === "string" ? m.delta : "");
    return true;
  }, [applyAssistantDelta, deriveEntryId]);
  const handleTranscriptDone = React.useCallback((m: RealtimeEventBase) => {
    if (m.type === "response.output_text.done") { finalizeAssistantEntry(deriveEntryId(m)); return true; }
    if (m.type === "response.audio_transcript.done") { finalizeAssistantEntry(deriveEntryId(m), m.transcript); return true; }
    return false;
  }, [deriveEntryId, finalizeAssistantEntry]);
  const handleContentPartDone = React.useCallback((m: RealtimeEventBase) => {
    if (m.type !== "response.content_part.done") return false;
    const part = m.part; if (part?.type === "audio") { finalizeAssistantEntry(deriveEntryId(m), part.transcript); return true; }
    return false;
  }, [deriveEntryId, finalizeAssistantEntry]);
  const handleOutputItemDone = React.useCallback((m: RealtimeEventBase) => {
    if (m.type !== "response.output_item.done") return false;
    const it = m.item;
    if (!it) return true;
    if (it.type === "function_call" && it.status === "completed") {
      executeFunctionCall(it);
      return true;
    }
    const id = it.id ?? deriveEntryId(m);
    const tr = extractTranscriptFromContent(it.content);
    if (id && tr) finalizeAssistantEntry(id, tr);
    return true;
  }, [deriveEntryId, executeFunctionCall, extractTranscriptFromContent, finalizeAssistantEntry]);
  const handleResponseDone = React.useCallback((m: RealtimeEventBase) => {
    if (m.type !== "response.done") return false;
    const items = m.response?.output || [];
    for (const it of items) {
      if (!it) continue;
      const id = it.id ?? m.response?.id ?? null;
      const tr = extractTranscriptFromContent(it.content);
      if (id && tr) finalizeAssistantEntry(id, tr);
    }
    return true;
  }, [extractTranscriptFromContent, finalizeAssistantEntry]);

  const processFunctionCallOutput = React.useCallback((m: RealtimeEventBase) => {
    if ((m.type === "conversation.item.created" || m.type === "conversation.item.create") && isRecord(m.item) && (m.item as RealtimeItem).type === "function_call_output") {
      const fc = m.item as RealtimeItem; let parsed: any = null;
      if (typeof fc.output === "string") { try { parsed = JSON.parse(fc.output); } catch { parsed = fc.output; } } else if (isRecord(fc.output)) parsed = fc.output;
      const normalised = isRecord(parsed) && isRecord((parsed as any).normalised) ? (parsed as any).normalised : null;
      const titleVal = isRecord(parsed) && typeof (parsed as any).title === "string" ? (parsed as any).title : fc.call_id || fc.id || "tool";
      const sf = (v: unknown) => {
        if (v == null) return "?";
        if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") return String(v);
        if (isRecord(v)) {
          const sorted = Object.keys(v).sort((a, b) => a.localeCompare(b)).reduce<Record<string, unknown>>((acc, k) => {
            acc[k] = (v as any)[k];
            return acc;
          }, {});
          try { return JSON.stringify(sorted); } catch { /* noop */ }
        }
        try { return JSON.stringify(v); } catch { return "[object]"; }
      };
      setEvents((prev) => {
        const base = { ts: Date.now(), type: "tool_output", detail: `${titleVal}${normalised ? " (normalised)" : ""}` };
        if (!normalised) return [...prev, base];
        const normEvt = { ts: Date.now(), type: "normalisation_success", detail: `title=${sf(normalised.title)} due_at=${sf(normalised.due_at)} priority=${sf(normalised.priority)} label=${sf(normalised.label)}` };
        return [...prev, base, normEvt];
      });
      return true;
    }
    return false;
  }, []);

  const handleTranscriptEvent = React.useCallback((m: RealtimeEventBase) => (
    handleTranscriptDelta(m) || handleTranscriptDone(m) || handleContentPartDone(m) || handleOutputItemDone(m) || handleResponseDone(m)
  ), [handleTranscriptDelta, handleTranscriptDone, handleContentPartDone, handleOutputItemDone, handleResponseDone]);
  const handleRealtimeEvent = React.useCallback((m: RealtimeEventBase) => {
    if (handleTranscriptEvent(m) || processFunctionCallOutput(m)) return;
    switch (m.type) {
      case "response.error": appendLog("system", `Assistant error: ${m.error?.message ?? "Unknown"}`); break;
      case "response.completed": setStatus("Assistant response completed"); break;
      case "session.updated": setStatus("Session updated"); break;
      case "conversation.item.input_audio_transcription.completed": {
        const tr = m.transcript;
        if (typeof tr === "string" && tr.trim()) {
          appendLog("user", tr.trim(), m.item_id ?? undefined);
        }
        break;
      }
      default: break;
    }
  }, [appendLog, handleTranscriptEvent, processFunctionCallOutput]);
  const handleRealtimeMessage = React.useCallback((evt: MessageEvent) => {
    if (!evt.data) return;
    try { typeof evt.data === "string" ? handleRealtimeEvent(JSON.parse(evt.data)) : appendLog("assistant", String(evt.data)); }
    catch { appendLog("assistant", String(evt.data)); }
  }, [appendLog, handleRealtimeEvent]);

  // --- Connection Management ---
  const instrumentDataChannel = React.useCallback((dc: RTCDataChannel | null) => {
    if (!dc || instrumentedDataChannels.has(dc)) return;
    instrumentedDataChannels.add(dc);
    dc.addEventListener("message", handleRealtimeMessage);
    dc.addEventListener("open", () => setStatus("Data channel ready"));
    dc.addEventListener("close", () => setStatus("Data channel closed"));
  }, [handleRealtimeMessage]);
  const clearConnection = React.useCallback(() => {
    dataChannelRef.current?.close(); dataChannelRef.current = null;
    const pc = peerConnectionRef.current;
    if (pc) {
      for (const s of pc.getSenders()) {
        s.track?.stop();
      }
      pc.close();
    }
    peerConnectionRef.current = null;
    if (localStreamRef.current) {
      for (const t of localStreamRef.current.getTracks()) {
        t.stop();
      }
    }
    localStreamRef.current = null;
    if (assistantAudioRef.current) assistantAudioRef.current.srcObject = null;
    responseBufferRef.current.clear(); finalizedEntriesRef.current.clear(); processedFunctionCallsRef.current.clear();
    setIsConnected(false); setIsConnecting(false); setStatus("Call ended");
  }, []);
  const setupPeerConnection = React.useCallback(async (session: RealtimeSession, ephemeralKey: string) => {
    const pc = new RTCPeerConnection({ iceServers: [{ urls: "stun:stun.l.google.com:19302" }] });
    peerConnectionRef.current = pc;
    pc.addEventListener("connectionstatechange", () => { const s = pc.connectionState; setStatus(`Connection: ${s}`); if (["failed", "disconnected", "closed"].includes(s)) clearConnection(); });
    pc.addEventListener("iceconnectionstatechange", () => { if (pc.iceConnectionState === "failed") clearConnection(); });
    pc.addEventListener("track", (e) => { const [stream] = e.streams; if (assistantAudioRef.current && stream) assistantAudioRef.current.srcObject = stream; });
    const dc = pc.createDataChannel("oai-events"); dataChannelRef.current = dc; instrumentDataChannel(dc);
    pc.addEventListener("datachannel", (e) => { dataChannelRef.current = e.channel; instrumentDataChannel(e.channel); });
    const localStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    localStreamRef.current = localStream;
    for (const t of localStream.getTracks()) {
      pc.addTrack(t, localStream);
    }
    const offer = await pc.createOffer(); await pc.setLocalDescription(offer);
    const baseUrl = "https://api.openai.com/v1/realtime"; const model = session.model?.length ? session.model : DEFAULT_REALTIME_MODEL;
    const r = await fetch(`${baseUrl}?model=${encodeURIComponent(model)}`, { method: "POST", body: offer.sdp, headers: { Authorization: `Bearer ${ephemeralKey}`, "Content-Type": "application/sdp", "OpenAI-Beta": "realtime=v1" } });
    if (!r.ok) {
      throw new Error(await r.text());
    }
    const answer = await r.text();
    await pc.setRemoteDescription(new RTCSessionDescription({ type: "answer", sdp: answer }));
  }, [clearConnection, instrumentDataChannel]);
  const startCall = React.useCallback(async () => {
  if (isConnecting || isConnected) return;
  setIsConnecting(true);
  setStatus("Creating session…");
    try {
      const r = await fetch("/session", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ instructions, device_contact: getDeviceContact() }) });
      if (!r.ok) throw new Error(await r.text());
      const session = await r.json() as RealtimeSession; const key = session.client_secret?.value; if (!key) throw new Error("Missing ephemeral key");
      if (typeof session.user_id === "number") setUserId(session.user_id);
      await setupPeerConnection(session, key);
      setIsConnected(true); setStatus("Connected — streaming audio"); appendLog("assistant", "Connected to GPT Realtime session.");
  fetchPulse();
    } catch (e) { appendLog("system", `Failed to create session: ${(e as Error).message}`); clearConnection(); }
    finally { setIsConnecting(false); }
  }, [appendLog, clearConnection, instructions, isConnected, isConnecting, setupPeerConnection, getDeviceContact, fetchPulse]);
  const hangUp = React.useCallback(() => clearConnection(), [clearConnection]);
  React.useEffect(() => { const h = () => clearConnection(); window.addEventListener("beforeunload", h); return () => window.removeEventListener("beforeunload", h); }, [clearConnection]);
  React.useEffect(() => {
    if (!userId && !deviceContactRef.current) return;
    fetchPulse();
    const interval = setInterval(fetchPulse, 1000);
    return () => clearInterval(interval);
  }, [userId, fetchPulse]);

  // --- Render ---
  return (
    <div className="min-h-screen bg-background">
      <audio ref={assistantAudioRef} autoPlay className="hidden">
        <track kind="captions" label="assistant" />
      </audio>
      <div className="mx-auto flex max-w-[1600px] flex-col gap-6 p-4 lg:flex-row lg:gap-8">
        <div className="mx-auto w-full max-w-[420px] flex-shrink-0 rounded-3xl border bg-card shadow-sm lg:sticky lg:top-4 lg:h-[calc(100vh-2rem)] lg:flex lg:flex-col">
          <header className="flex items-center justify-center px-6 pt-6">
            <img src={logoImg} alt="Assistant" className="h-14" />
          </header>
          <div className="flex flex-col gap-4 px-6 pb-4">
            <div className="rounded-lg border p-4">
              <div className="flex flex-wrap gap-2">
                <Button onClick={startCall} disabled={isConnecting || isConnected} size="sm" className="gap-2">
                  {isConnecting ? <Loader2 className="h-4 w-4 animate-spin" /> : <PhoneCall className="h-4 w-4" />}
                  Start
                </Button>
                <Button variant="outline" onClick={hangUp} disabled={!isConnected} size="sm" className="gap-2">
                  <PhoneOff className="h-4 w-4" /> End
                </Button>
                <Badge variant={isConnected ? "default" : "secondary"} className="ml-auto">{status}</Badge>
              </div>
              <p className="mt-2 text-[10px] text-muted-foreground">{userId === null ? "User pending" : `User ${userId}`} • Device {deviceContactRef.current || getDeviceContact()}</p>
              <div className="mt-4 flex items-center justify-center">
                <img src={spriteSrc} alt={spriteState} className="h-24 w-24" />
              </div>
            </div>
            <div className="flex-1 overflow-hidden rounded-lg border bg-background">
              <div ref={transcriptsRef} className="h-[320px] overflow-y-auto px-3 py-2 space-y-2 text-xs">
                {logs.filter(l => l.role !== "system").map(entry => (
                  <div key={entry.id} className={cn("flex items-start gap-2", entry.role === "assistant" ? "text-primary" : "")}>
                    <span className="font-semibold uppercase text-[10px] opacity-60">{entry.role}</span>
                    <span className="whitespace-pre-wrap leading-relaxed flex-1">{entry.text}</span>
                  </div>
                ))}
                {logs.filter(l => l.role !== "system").length === 0 && (
                  <div className="text-muted-foreground">Start the call and speak to see live transcripts.</div>
                )}
              </div>
            </div>
          </div>
        </div>
        <div className="flex w-full flex-col gap-6 lg:flex-1">
          <Card className="min-h-[260px] flex flex-col">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-lg"><Info className="h-5 w-5 text-primary" /> Agent & Tool Timeline</CardTitle>
              <CardDescription className="text-xs">Structured timeline of tool calls & normalization results.</CardDescription>
            </CardHeader>
            <CardContent className="flex-1">
              {events.length === 0 && <div className="text-xs text-muted-foreground">No events yet. Start a call and invoke tools.</div>}
              <ul className="space-y-2 text-xs">
                {events.slice(-50).map((e) => (
                  <li key={e.ts + e.type} className="flex items-start gap-2">
                    <span className="rounded-sm bg-muted px-1 py-0.5 font-mono text-[10px]">{new Date(e.ts).toLocaleTimeString()}</span>
                    <span className="font-semibold">{e.type}</span>
                    <span className="text-muted-foreground truncate max-w-[420px]" title={e.detail}>{e.detail}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-lg">Tasks</CardTitle>
                <CardDescription className="text-xs">Recent scheduled events & reminders.</CardDescription>
              </CardHeader>
              <CardContent>
                {tasks.length === 0 && <div className="text-xs text-muted-foreground">No tasks yet.</div>}
                {tasks.length > 0 && (
                  <>
                    <h4 className="mb-1 mt-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Upcoming</h4>
                    <ul className="space-y-2 mb-4">
                      {tasks.filter(t => t.due_at && new Date(t.due_at).getTime() >= Date.now()).map((t) => (
                        <li key={t.id} className="flex items-center gap-2 rounded border px-2 py-1 bg-muted/40">
                          <div className="flex-1">
                            <div className="text-xs font-medium">{t.title}</div>
                            <div className="text-[10px] text-muted-foreground">{t.type} • {new Date(t.due_at).toLocaleString()}</div>
                          </div>
                          <Button size="sm" variant="ghost" onClick={() => handleDeleteTask(t.id)} className="text-xs px-2">Delete</Button>
                        </li>
                      ))}
                    </ul>
                    <h4 className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Other</h4>
                    <ul className="space-y-2">
                      {tasks.filter(t => !t.due_at || new Date(t.due_at).getTime() < Date.now()).map((t) => (
                        <li key={t.id} className="flex items-center gap-2 rounded border px-2 py-1">
                          <div className="flex-1">
                            <div className="text-xs font-medium">{t.title}</div>
                            <div className="text-[10px] text-muted-foreground">{t.type} • {t.due_at ? new Date(t.due_at).toLocaleString() : "unscheduled"}</div>
                          </div>
                          <Button size="sm" variant="ghost" onClick={() => handleDeleteTask(t.id)} className="text-xs px-2">Delete</Button>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-lg">Behavior Notes</CardTitle>
                <CardDescription className="text-xs">Recent observations logged.</CardDescription>
              </CardHeader>
              <CardContent>
                {notes.length === 0 && <div className="text-xs text-muted-foreground">No notes yet.</div>}
                {notes.length > 0 && (
                  <ul className="space-y-2">
                    {notes.map((n) => (
                      <li key={n.id} className="rounded border px-2 py-1 text-xs bg-muted/30">
                        <div>{n.note_text}</div>
                        <div className="text-[10px] text-muted-foreground">{new Date(n.created_at).toLocaleString()}</div>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
};

export default App;
