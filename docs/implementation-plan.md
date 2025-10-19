# Dementia Voice Assistant Implementation Plan

## Product Vision

The application supports dementia patients by acting as a conversational companion that schedules tasks, sets reminders, and captures behavioral notes. Voice interactions flow through the realtime assistant, while a dedicated sub-agent evaluates priority, patient history, and context before finalizing schedules or reminder cadences.

## Architecture Overview

- **Backend (FastAPI)**: Provides realtime session initialization, tool endpoints, data services, and an async sub-agent worker.
- **Frontend (React + voice UI)**: Captures microphone input, displays upcoming reminders, and shows behavioral history.
- **Data Storage (SQLite)**: Persists patients, events, reminders, behavioral notes, and queued sub-agent tasks.
- **OpenAI Services**: Realtime model handles conversations; a secondary model powers the sub-agent's scheduling logic.

## Phase 1 – Foundations

1. **Database Setup**
   - Introduce `backend/app/db` package using SQLAlchemy or SQLModel.
   - Tables: `patients`, `events`, `reminders`, `behavioral_notes`, `agent_tasks`.
   - Provide lightweight migration or bootstrap script to initialize schema.
2. **Configuration Enhancements**
   - Extend `Settings` with `database_url`, sub-agent model name, and reminder heuristics.
   - Centralize parsing for priority defaults and cadence limits.
3. **Core Services & APIs**
   - Service modules: `event_service`, `reminder_service`, `note_service`, `agent_task_service`.
   - REST endpoints for creating events, reminders, and notes plus `/context` to gather patient info for sessions.

## Phase 2 – Voice Assistant Tools

1. **Tool Handlers**
   - `schedule_event_tool` enqueues agent task with event payload.
   - `schedule_reminder_tool` enqueues reminder payload for sub-agent tuning.
   - `take_behavioral_note_tool` stores note immediately; optional sentiment analysis task.
2. **Request Validation**
   - Pydantic schemas normalizing titles, time expressions, and priority keywords.
3. **Session Context Composition**
   - On session creation, inject upcoming reminders and recent behavioral notes into instructions or memory to ground conversations.

## Phase 3 – Async Sub-Agent

1. **Worker Execution Model**
   - Start with FastAPI `BackgroundTasks` or an `asyncio` queue; consider separate worker script later.
2. **Scheduling Intelligence**
   - For each queued task, gather patient history, existing events, and heuristics.
   - Invoke an OpenAI model with scheduling prompt; persist resulting event/reminder records.
3. **Result Propagation**
   - Update `agent_tasks` status/result JSON.
   - Notify clients via WebSocket or store confirmation messages for the assistant's next interaction.

## Phase 4 – Frontend UX

1. **Caregiver Dashboard**
   - Timeline/calendar of upcoming reminders and events.
   - Log of sub-agent decisions with ability to edit or cancel.
2. **Assistant Messaging**
   - Update voice prompts so users know they can schedule events, reminders, and notes.
   - Provide verbal confirmations using data returned from backend services.

## Phase 5 – Quality & Operations

1. **Automated Testing**
   - Unit tests for service layers and agent queue logic.
   - Integration test covering tool invocation through SQLite in-memory DB.
2. **Seeding & Migrations**
   - CLI helper to bootstrap default patient and sample data.
3. **Documentation**
   - README sections for database setup, sub-agent workflow, and failure recovery.
4. **Monitoring & Limits**
   - Track failed tasks, expose retry endpoint, enforce reminder frequency caps.
5. **Advanced Request Parsing (Optional)**
   - Natural-language cleanup via OpenAI function calling before queuing tasks to the sub-agent.

## Phase 6 – Pilot Enhancements

- Collect caregiver feedback and iterate on reminder cadences.
- Add analytics around reminder adherence and snooze frequency.
- Explore sentiment analysis on behavioral notes to enrich context.

## Milestone Sequencing

1. **Sprint 1**: Phase 1 (data + APIs).
2. **Sprint 2**: Phase 2 (tooling + context).
3. **Sprint 3**: Phase 3 (sub-agent worker).
4. **Sprint 4**: Phase 4 & 5 (frontend polish, tests, docs).
5. **Sprint 5**: Phase 6 (pilot insights & advanced analytics).

## Acceptance Checklist

- [ ] Database schema capturing patients, events, reminders, notes, and agent tasks.
- [ ] Voice tools enqueue tasks and store behavioral notes.
- [ ] Async worker finalizes schedules with priority-aware logic.
- [ ] Assistant session includes contextual reminders and notes.
- [ ] Frontend displays caregiver dashboard and voice confirmations.
- [ ] Test suite covers services and end-to-end flows.
- [ ] Documentation explains setup, operations, and future extensions.
