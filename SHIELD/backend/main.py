from __future__ import annotations
import os
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv

load_dotenv()

from database import init_db
from routers import chat as chat_router
from routers import logs as logs_router

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("shield")


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Verify the API key is present before accepting traffic
    if not os.getenv("GROQ_API_KEY"):
        logger.error("GROQ_API_KEY is not set. Copy .env.example → .env and add your key.")
        raise RuntimeError("GROQ_API_KEY missing")

    await init_db()
    logger.info("S.H.I.E.L.D backend online — database ready.")
    yield
    logger.info("S.H.I.E.L.D backend shutting down.")

app = FastAPI(
    title="S.H.I.E.L.D — Secure LLM Gateway",
    description="Intelligent security gateway API for Large Language Models.",
    version="1.0.0",
    lifespan=lifespan,
)

ALLOWED_ORIGINS = [
    "http://localhost:5173",              # Local development
    "http://127.0.0.1:5173",
    "https://s-h-i-e-l-d-liard.vercel.app",    # Production
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(chat_router.router, prefix="/api")
app.include_router(logs_router.router, prefix="/api")


@app.get("/api/health")
async def health():
    return {
        "status": "operational",
        "system": "S.H.I.E.L.D v1.0",
        "models": {
            "security": os.getenv("SECURITY_MODEL", "llama-3.3-70b-versatile"),
            "chat":     os.getenv("CHAT_MODEL",     "llama-3.1-8b-instant"),
        },
        "block_threshold": int(os.getenv("BLOCK_THRESHOLD", "45")),
    }