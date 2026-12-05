from __future__ import annotations

import re
from datetime import date, timedelta

from app.models import User

_WHITESPACE_RE = re.compile(r"\s+")
_ANSWER_SEPARATORS_RE = re.compile(r"[,/;]")
_TRIM_CHARS = " \t\n\r.,!?;:"
LEVEL_ORDER = ("A1", "A2", "B1")


def allowed_levels(user: User) -> list[str] | None:
    """
    Return the levels available to the user.

    A1 -> A1 words, A2 -> A1/A2 words, B1 -> all words. Before onboarding the
    filter is disabled, so the API keeps returning the full list.
    """
    if not user.onboarding_completed or user.level not in LEVEL_ORDER:
        return None
    return list(LEVEL_ORDER[: LEVEL_ORDER.index(user.level) + 1])


def normalize_answer(value: str) -> str:
    normalized = value.strip().lower().replace("ё", "е")
    normalized = normalized.strip(_TRIM_CHARS)
    return _WHITESPACE_RE.sub(" ", normalized)


def is_answer_correct(answer: str, expected: str) -> bool:
    normalized_answer = normalize_answer(answer)
    if not normalized_answer:
        return False

    variants: set[str] = set()
    for part in _ANSWER_SEPARATORS_RE.split(expected):
        normalized_part = normalize_answer(part)
        if normalized_part:
            variants.add(normalized_part)

    return normalized_answer in variants


def update_streak(user: User, today: date) -> None:
    if user.last_study_date == today:
        return
    if user.last_study_date == today - timedelta(days=1):
        user.current_streak += 1
    else:
        user.current_streak = 1
    user.last_study_date = today


def effective_streak(user: User, today: date) -> int:
    if user.last_study_date is None:
        return 0
    if user.last_study_date < today - timedelta(days=1):
        return 0
    return user.current_streak
