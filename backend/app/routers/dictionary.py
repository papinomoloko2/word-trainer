from __future__ import annotations

import re

from fastapi import APIRouter, Depends, Query
from sqlalchemy import case, or_, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import get_current_user
from app.models import DictionaryEntry, User, Word
from app.schemas import DictionaryEntryOut

router = APIRouter(prefix="/dictionary", tags=["dictionary"])

_WHITESPACE_RE = re.compile(r"\s+")


def normalize_query(value: str) -> str:
    normalized = value.strip().lower().replace("ё", "е")
    return _WHITESPACE_RE.sub(" ", normalized)


@router.get("", response_model=list[DictionaryEntryOut])
def search_dictionary(
    q: str = Query(default="", max_length=100),
    limit: int = Query(default=40, ge=1, le=100),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> list[DictionaryEntryOut]:
    """Search the offline EN-RU dictionary by an English or Russian query."""
    query = normalize_query(q)

    statement = select(DictionaryEntry)
    if query:
        statement = statement.where(
            or_(
                DictionaryEntry.en_norm.like(f"%{query}%"),
                DictionaryEntry.ru_norm.like(f"%{query}%"),
            )
        )
        rank = case(
            (DictionaryEntry.en_norm == query, 0),
            (DictionaryEntry.en_norm.like(f"{query}%"), 1),
            (DictionaryEntry.ru_norm == query, 2),
            (DictionaryEntry.ru_norm.like(f"{query},%"), 3),
            (DictionaryEntry.ru_norm.like(f"{query}%"), 4),
            else_=5,
        )
        statement = statement.order_by(rank, DictionaryEntry.en)
    else:
        statement = statement.order_by(DictionaryEntry.en)

    entries = list(db.scalars(statement.limit(limit)).all())
    if not entries:
        return []

    # Attach the CEFR level for words that are part of the training deck.
    names = [entry.en for entry in entries]
    levels = dict(
        db.execute(select(Word.en, Word.level).where(Word.en.in_(names))).all()
    )

    return [
        DictionaryEntryOut(
            en=entry.en,
            ru=entry.ru,
            pos=entry.pos,
            transcription=entry.transcription,
            level=levels.get(entry.en),
        )
        for entry in entries
    ]
