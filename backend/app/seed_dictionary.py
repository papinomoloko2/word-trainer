"""Seed the offline dictionary table from the bundled gzip TSV."""

from __future__ import annotations

import gzip
from pathlib import Path

from sqlalchemy import func, select

from app.database import SessionLocal
from app.models import DictionaryEntry

DICTIONARY_PATH = Path(__file__).resolve().parent / "data" / "dictionary.tsv.gz"


def normalize(value: str) -> str:
    return value.strip().lower().replace("ё", "е")


def load_rows(path: Path) -> list[DictionaryEntry]:
    rows: list[DictionaryEntry] = []
    with gzip.open(path, "rt", encoding="utf-8") as handle:
        for line in handle:
            line = line.rstrip("\n")
            if not line:
                continue
            parts = line.split("\t")
            if len(parts) < 4:
                continue
            en, ru, pos, transcription = parts[0], parts[1], parts[2], parts[3]
            rows.append(
                DictionaryEntry(
                    en=en,
                    ru=ru,
                    pos=pos,
                    transcription=transcription,
                    en_norm=normalize(en),
                    ru_norm=normalize(ru),
                )
            )
    return rows


def seed_dictionary() -> None:
    if not DICTIONARY_PATH.exists():
        return

    with SessionLocal() as db:
        existing = db.scalar(select(func.count(DictionaryEntry.id))) or 0
        if existing:
            return

        rows = load_rows(DICTIONARY_PATH)
        db.add_all(rows)
        db.commit()
