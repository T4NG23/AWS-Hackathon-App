# Realtime Voice Assistant

A minimal FastAPI + vanilla JavaScript demo that provisions OpenAI Realtime sessions and connects to them over WebRTC for two-way voice conversations.

## Prerequisites

- Python 3.10+
- Node.js 18+
- An OpenAI API key with access to Realtime models stored in `.env` as `OPENAI_API_KEY="sk-..."`
- Modern browser with WebRTC and microphone support (Chrome, Edge, or Safari recommended)

## Installation

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

## Running the app

### Backend API

```bash
uvicorn backend.main:app --reload
```

The server exposes `/session` for provisioning realtime credentials and `/tool-call` for executing assistant function calls.

### React + shadcn/ui frontend

The repository now includes a modern React experience in `frontend-react/` that mirrors the vanilla demo while adding richer UI primitives and live tool-call diagnostics.

```bash
cd frontend-react
npm install
npm run dev
```

The Vite dev server proxies API requests to the FastAPI backend. Visit the printed local URL (typically [http://localhost:5173](http://localhost:5173)) once both the backend and frontend servers are running.

### Vanilla JS frontend

If you prefer the minimal HTML + JavaScript demo, continue opening [http://localhost:8000/](http://localhost:8000/) directly after starting the backend.

## Usage

1. Click **Start Call** to request an ephemeral session token from the backend and begin the WebRTC negotiation with GPT Realtime.
2. Allow microphone access when prompted so your audio can be streamed to the model.
3. Speak naturally. The assistant audio will play automatically while the conversation log shows live transcripts for both sides.
4. Press **Hang Up** to end the session and release resources.

### Function calling

- The realtime session is configured with callable tools so the assistant can enrich answers beyond the model context.
- Built-in tools include `get_current_time` (looks up the current time in a requested timezone) and `get_city_highlights` (returns curated talking points for a few major cities).
- When the model decides to call a tool, the frontend invokes the FastAPI `/tool-call` endpoint, relays the result back to OpenAI, and the assistant weaves the response into the conversation.
- Extend `backend/app/services/tools.py` to register additional tools. Add the function implementation in `TOOL_REGISTRY` and describe the schema in `TOOL_DEFINITIONS` so the model knows how to call it.

### Notes

- The backend issues short-lived client secrets directly from OpenAI and never exposes the permanent API key to the browser.
- You can tweak the default instructions from the UI before starting a call. The realtime model is chosen server-side via environment configuration.
- This demo focuses on basic signaling; for production use you may want to add authentication, logging, and UI polish.
