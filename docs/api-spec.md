# API Specification (MVP)

Base URL: `/`

## Session

- **POST `/session`** – Provision an ephemeral OpenAI Realtime session.
  - Request body: `SessionRequest`
  - Response: `SessionResponse`

## Tasks

- **POST `/tasks`** – Create an event or reminder task.
  - Request body fields: `title` (string, required), `type` ("event" | "reminder", default "event"), `due_at` (ISO timestamp, optional), `priority` ("high" | "medium" | "low"), `label` (string), `user_id`, `device_contact`, `user_name`.
  - Response: `Task`

- **GET `/tasks`** – List tasks for a user.
  - Query params: `user_id`, `device_contact`; falls back to `DEMO_DEVICE_CONTACT` when omitted.
  - Response: `Task[]`

## Notes

- **POST `/notes`** – Append a behavioral note.
  - Request body fields: `note_text` (string, required), `user_id`, `device_contact`, `user_name`.
  - Response: `BehaviorNote`

- **GET `/notes`** – List recent behavioral notes.
  - Query params: `user_id`, `device_contact`, `limit` (default 10).
  - Response: `BehaviorNote[]`

## Contacts

- **GET `/contacts/{device_contact}`** – Ensure a user record exists for the provided phone number and return it.
  - Query param: `name` (optional display name used when creating record).
  - Response: `User`

## Tools Webhook

- **POST `/tool-call`** – Internal endpoint used by the Realtime assistant to execute registered tools.

## Health

- **GET `/health`** – Service health probe.
