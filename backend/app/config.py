from __future__ import annotations

import os
from pathlib import Path

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
ENV_FILE = BASE_DIR / ".env"
load_dotenv(ENV_FILE)

DEFAULT_DB_PATH = BASE_DIR / "words.db"
DATABASE_URL = os.getenv(
    "DATABASE_URL",
    f"sqlite:///{DEFAULT_DB_PATH.as_posix()}",
)

FRONTEND_ORIGINS = [
    origin.strip()
    for origin in os.getenv(
        "FRONTEND_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173",
    ).split(",")
    if origin.strip()
]

DEMO_USER_EMAIL = os.getenv("DEMO_USER_EMAIL", "demo@example.com")
MASTERY_THRESHOLD = int(os.getenv("MASTERY_THRESHOLD", "3"))

LLM_API_KEY = os.getenv("LLM_API_KEY", "").strip()
LLM_BASE_URL = os.getenv(
    "LLM_BASE_URL",
    "https://generativelanguage.googleapis.com/v1beta/openai",
).rstrip("/")
LLM_MODEL = os.getenv("LLM_MODEL", "gemini-3.5-flash-lite")
LLM_TIMEOUT = float(os.getenv("LLM_TIMEOUT", "12"))

TTS_VOICE = os.getenv("TTS_VOICE", "en-US-AvaNeural").strip()
TTS_RATE = os.getenv("TTS_RATE", "-5%").strip()
TTS_CACHE_DIR = Path(
    os.getenv("TTS_CACHE_DIR", str(BASE_DIR / ".cache" / "tts"))
)
