# Progress Log

## Current State (Backend Branch)

- Added implementation plan (`docs/implementation-plan.md`).
- Integrated SQLite migrations (`backend/app/db/migrations.py`) with tables: `users`, `tasks`, `behavioral_notes`.
- Added Pydantic schemas in `backend/app/models/schemas.py`.
- Created repository helpers (`repository.py`) for CRUD operations.
- Extended session provisioning to include user context (`services/realtime.py`) and simple user resolution (`services/users.py`).
- Added scheduling heuristics (`services/scheduling.py`) and sub-agent scaffold (`services/sub_agents.py`) though config fields for planner model are pending.
- Domain tool handlers wired (`services/tools.py`).
- Added REST endpoints for tasks, notes, contacts (`backend/app/api/routes/*`).

## Simplification Targets

1. Strip non-essential columns: `raw_request_payload`, `reminder_schedule` (store only core fields: user_id, type, title, due_at, priority, label).
2. Remove sub-agent complexity until basic flow works; optionally keep a single normalisation step.
3. Provide minimal API routes: `/tasks` (POST, GET), `/notes` (POST, GET), `/contacts/{device_contact}`.
4. Tool definitions map directly to these routes.

## Next Priority Steps

1. Simplify DB schema & repository accordingly.
2. Implement bare API routes & capture API spec.
3. Update realtime tools to new set.
4. Implement sub-agent (single chat completion) for scheduling if time allows.

## Open Items

- Add planner model + completions URL to settings.
- Replace demo tool registry.
- Regenerate migrations after simplification (or patch existing table with unused columns tolerated for now if speed is critical).
- Integrate demo device contact via `DEMO_DEVICE_CONTACT` env var (added to settings).
- Generate concise API spec (added `docs/api-spec.md`).

