from __future__ import annotations

from fastapi import APIRouter, HTTPException, Query, Response, status

from app.config import TTS_RATE, TTS_VOICE
from app.services.tts import TTSError, normalize_text, resolve_rate, resolve_voice, synthesize

router = APIRouter(prefix="/speech", tags=["speech"])

_CACHE_HEADERS = {
    "Cache-Control": "public, max-age=31536000, immutable",
}


@router.get("/status")
def speech_status() -> dict[str, str | bool]:
    return {
        "available": True,
        "provider": "edge",
        "voice": resolve_voice(TTS_VOICE),
        "rate": resolve_rate(TTS_RATE),
    }


@router.get("")
async def speak(
    text: str = Query(min_length=1, max_length=300),
    voice: str | None = Query(default=None, max_length=64),
    rate: str | None = Query(default=None, max_length=8),
) -> Response:
    try:
        normalize_text(text)
        audio, cached = await synthesize(text, voice=voice, rate=rate)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc
    except TTSError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Speech synthesis is temporarily unavailable",
        ) from exc

    headers = {
        **_CACHE_HEADERS,
        "X-TTS-Cache": "hit" if cached else "miss",
    }
    return Response(content=audio, media_type="audio/mpeg", headers=headers)
