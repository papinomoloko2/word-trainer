from __future__ import annotations

import asyncio
import hashlib
import os
import re
from pathlib import Path

import edge_tts

from app.config import TTS_CACHE_DIR, TTS_RATE, TTS_VOICE

MAX_TEXT_LENGTH = 300
DEFAULT_VOICE = "en-US-AvaNeural"
DEFAULT_RATE = "-5%"

_VOICE_RE = re.compile(r"^en-[A-Z]{2}-[A-Za-z0-9]+Neural$")
_RATE_RE = re.compile(r"^[+-]\d{1,2}%$")
_WHITESPACE_RE = re.compile(r"\s+")

_locks: dict[str, asyncio.Lock] = {}


class TTSError(Exception):
    """Raised when speech synthesis cannot produce audio."""


def normalize_text(text: str) -> str:
    value = _WHITESPACE_RE.sub(" ", text).strip()
    if not value:
        raise ValueError("Text must not be empty")
    if len(value) > MAX_TEXT_LENGTH:
        raise ValueError(f"Text must be at most {MAX_TEXT_LENGTH} characters")
    return value


def resolve_voice(voice: str | None) -> str:
    candidate = (voice or TTS_VOICE or DEFAULT_VOICE).strip()
    if not _VOICE_RE.match(candidate):
        return DEFAULT_VOICE
    return candidate


def resolve_rate(rate: str | None) -> str:
    candidate = (rate or TTS_RATE or DEFAULT_RATE).strip()
    if not _RATE_RE.match(candidate):
        return DEFAULT_RATE
    value = int(candidate[:-1])
    clamped = max(-50, min(50, value))
    sign = "+" if clamped >= 0 else "-"
    return f"{sign}{abs(clamped)}%"


def _cache_path(voice: str, rate: str, text: str) -> Path:
    digest = hashlib.sha256(f"{voice}|{rate}|{text}".encode("utf-8")).hexdigest()
    return Path(TTS_CACHE_DIR) / f"{digest}.mp3"


def _write_atomic(path: Path, audio: bytes) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_suffix(".tmp")
    temporary.write_bytes(audio)
    os.replace(temporary, path)


async def _synthesize_edge(text: str, voice: str, rate: str) -> bytes:
    communicate = edge_tts.Communicate(
        text,
        voice,
        rate=rate,
        connect_timeout=10,
        receive_timeout=40,
        max_retries=1,
    )

    chunks: list[bytes] = []
    try:
        async with asyncio.timeout(45):
            async for chunk in communicate.stream():
                if chunk["type"] == "audio":
                    chunks.append(chunk["data"])
    except TimeoutError as exc:
        raise TTSError("Speech synthesis timed out") from exc
    except Exception as exc:  # edge-tts raises several transport errors
        raise TTSError("Speech synthesis failed") from exc

    audio = b"".join(chunks)
    if not audio:
        raise TTSError("Speech service returned no audio")
    return audio


async def synthesize(
    text: str,
    voice: str | None = None,
    rate: str | None = None,
) -> tuple[bytes, bool]:
    """Return (mp3 bytes, from_cache)."""
    value = normalize_text(text)
    selected_voice = resolve_voice(voice)
    selected_rate = resolve_rate(rate)
    path = _cache_path(selected_voice, selected_rate, value)

    if path.is_file():
        return path.read_bytes(), True

    lock = _locks.setdefault(path.name, asyncio.Lock())
    async with lock:
        if path.is_file():
            return path.read_bytes(), True

        audio = await _synthesize_edge(value, selected_voice, selected_rate)
        _write_atomic(path, audio)
        return audio, False
