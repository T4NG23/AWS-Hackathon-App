# Voice Assistant Reminder MVP Plan

## Architecture Overview

- **Database**: Local SQLite file with minimal tables for users, tasks/reminders, and behavioral notes.
- **Backend**: FastAPI app handling realtime token issuance, task/note CRUD, and tool webhooks. Data validation via Pydantic models.
- **AI Integration**: OpenAI Realtime session for voice assistant; background sub-agent (chat completion) normalizes scheduling requests.
- **Frontend**: Minimal UI to request realtime tokens, capture manual task input, and display confirmations.

## Data Model

1. **users**
   - `id`, `name`, `device_contact`
2. **tasks**
   - `id`, `user_id`, `type` ("event" | "reminder"), `title`, `due_at`, `priority`, `label`, `raw_request_payload`
3. **behavior_notes**
   - `id`, `user_id`, `note_text`, `created_at`

> Optional: store reminder schedule details either inline JSON (`reminders`) or separate table if time permits.

## Backend Endpoints

- `POST /sessions/token`: request OpenAI Realtime ephemeral key.
- `POST /tasks`: create task from assistant tool call or manual form.
- `GET /tasks`: list tasks for a user/device.
- `GET /contacts/{device_id}`: fetch user metadata.
- `POST /notes`: persist behavioral note.

## Services & Agents

- `services/realtime.py`: helper to request ephemeral token, assemble assistant context (recent tasks + notes).
- `services/tools.py`: three tool handlers (`schedule_event`, `schedule_reminder`, `take_behavior_note`) validating payloads and persisting to DB.
- `services/sub_agents.py`: orchestrates GPT-5 chat completion enforcing function call schema to normalize scheduling details.

## Scheduling Logic

- On schedule tool call, persist task record and compute reminder cadence based on priority (e.g., High: hourly day-of, Medium: daily, Low: single reminder).
- Keep logic synchronous for MVP; background scheduler can be stubbed.

## Frontend Tasks

- Add button/workflow to call `POST /sessions/token` and initialize OpenAI Realtime WebRTC client.
- Provide simple form to submit new task via `POST /tasks` and list tasks.
- Surface confirmations returned by backend/tool handlers.

## Testing Strategy

- Unit tests for Pydantic schemas and DB helpers using in-memory SQLite.
- Manual end-to-end tests with curl + frontend to verify realtime session and tool loop.

## Implementation Order

1. Scaffold SQLite setup + migration helper and Pydantic schemas.
2. Implement FastAPI routes + services for tasks, notes, token issuance.
3. Integrate OpenAI sub-agent and tool schemas.
4. Update frontend to consume new APIs and wire realtime assistant.
5. Smoke-test end-to-end voice interaction.

## Execution Tasks (Saved Plan)

Priority Focus (in order):

1. Working realtime chat with function calls (schedule_event, schedule_reminder, take_behavior_note).
2. Mobile-style UI left third (phone-like conversation + mic control).
3. Demo visualizers for agent flows & tool calls (timeline, JSON payload viewer).

Detailed Task Breakdown:

- Persist minimal tool schemas already defined in `backend/app/services/tools.py` (TOOL_DEFINITIONS) and ensure they match assistant requirements.
- Session handshake: `POST /session` returns ephemeral OpenAI realtime credentials plus enriched context (recent tasks + behavior notes capped to 5 each).
- Frontend: Implement WebRTC offer/answer flow using returned `client_secret`. Maintain a data channel for realtime events and audio element for assistant voice.
- Function/tool call loop: On `function_call` item finalize locally, POST `/tool-call`, then send `function_call_output` followed by `response.create` to continue assistant turn.
- User context resolution: Supply `device_contact` (stable UUID stored in localStorage) to backend for implicit user creation if `user_id` absent.
- Scheduling heuristic: Use synchronous `build_reminder_schedule` for now; defer advanced sub-agent normalization until base flow stable.
- Mobile UI: Left pane ~33% width (max ~420px), rounded container, scrollable conversation list, prominent mic button, status indicator, minimal theming.
- Visualization: Right area split into (a) Agent Timeline card (events: session start, function_call, tool output, task/note persisted) and (b) Data Overview card (current tasks & notes). Extend logs state to emit structured events consumed by timeline component.
- Error Handling: Graceful messages for microphone permission denial, network errors (session/tool) with retry button.
- Persistence: Tasks and notes stored in SQLite via existing repository helpers; ensure only essential columns used (title, due_at, priority, label, type, note_text).
- Testing: Add minimal unit tests for tool handlers and integration test for `/session` provisioning; optional Vitest smoke test for timeline component.
- Documentation: Update `README.md` with quick start (backend uvicorn, frontend Vite, initiating session, known limitations).

Assumptions:

- `device_contact` acts as stable device/user key if no `user_id` provided.
- OpenAI realtime model identifier remains `settings.realtime_model` (default may evolve).
- Advanced scheduling sub-agent can be a single future Chat Completion enforcing `NormalisedSchedule` schema.

Next Step: Implement React session handshake and layout refactor.
