# S.H.I.E.L.D — Backend

FastAPI security gateway powered by Groq.

## Quick start

```bash
# 1. Go into the backend folder
cd backend

# 2. Create and activate a virtual environment
python -m venv venv
source venv/bin/activate      # Windows: venv\Scripts\activate

# 3. Install dependencies
pip install -r requirements.txt

# 4. Configure environment
cp .env.example .env
# Open .env and paste your Groq API key (https://console.groq.com/keys)

# 5. Run the server
uvicorn main:app --reload --port 8000
```

The API is now live at **http://localhost:8000**  
Interactive docs: **http://localhost:8000/docs**

## Running both servers (frontend + backend)

Open **two terminals**:

```bash
# Terminal 1 — backend
cd backend && uvicorn main:app --reload --port 8000

# Terminal 2 — frontend
cd ../ && npm run dev
```

## API endpoints

| Method | Path | Description |
|--------|------|-------------|
| `POST` | `/api/chat` | Analyze prompt + get LLM response |
| `DELETE` | `/api/session/{id}` | Clear session memory (Reset button) |
| `GET` | `/api/logs` | Recent threat log entries |
| `GET` | `/api/stats` | Aggregate dashboard statistics |
| `GET` | `/api/health` | Server health + model config |

## Security pipeline stages

```
User Prompt
    ↓
[1] Security Gateway       — route + orchestrate
    ↓
[2] Input Engine           — Groq analyzes prompt (SECURITY_MODEL)
    ↓  block if score ≥ BLOCK_THRESHOLD (default 45)
[3] Threat Classifier      — maps to SAFE / JAILBREAK / INJECTION / PHISHING / SOCIAL_ENGINEERING
    ↓
[4] LLM API                — Groq generates response (CHAT_MODEL)
    ↓
[5] Output Engine          — Groq inspects response for compliance
    ↓
Safe response returned to user
```

## Environment variables

| Variable | Default | Description |
|----------|---------|-------------|
| `GROQ_API_KEY` | *(required)* | Your Groq API key |
| `SECURITY_MODEL` | `llama-3.3-70b-versatile` | Model used for threat analysis |
| `CHAT_MODEL` | `llama-3.1-8b-instant` | Model used for chat responses |
| `BLOCK_THRESHOLD` | `45` | Risk score at which prompts are hard-blocked |