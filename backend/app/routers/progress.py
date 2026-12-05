from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import MASTERY_THRESHOLD
from app.database import get_db
from app.dependencies import get_current_user
from app.models import Progress, User, Word
from app.schemas import ProgressOut
from app.services.learning import allowed_levels, effective_streak

router = APIRouter(tags=["progress"])


@router.get("/progress", response_model=ProgressOut)
def get_progress(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> ProgressOut:
    words_query = select(Word.id)
    levels = allowed_levels(user)
    if levels is not None:
        words_query = words_query.where(Word.level.in_(levels))
    available_word_ids = list(db.scalars(words_query).all())
    total_words = len(available_word_ids)

    if available_word_ids:
        progress_rows = list(
            db.scalars(
                select(Progress).where(
                    Progress.user_id == user.id,
                    Progress.word_id.in_(available_word_ids),
                )
            ).all()
        )
    else:
        progress_rows = []

    studied_words = sum(
        1 for row in progress_rows if row.correct_count >= MASTERY_THRESHOLD
    )
    correct_answers = sum(row.correct_count for row in progress_rows)
    wrong_answers = sum(row.wrong_count for row in progress_rows)
    percent = round(studied_words / total_words * 100, 1) if total_words else 0.0
    today = datetime.now(timezone.utc).date()

    return ProgressOut(
        studied_words=studied_words,
        total_words=total_words,
        percent=percent,
        current_streak=effective_streak(user, today),
        last_study_date=user.last_study_date,
        correct_answers=correct_answers,
        wrong_answers=wrong_answers,
        mastery_threshold=MASTERY_THRESHOLD,
        onboarding_completed=user.onboarding_completed,
        level=user.level,
    )
