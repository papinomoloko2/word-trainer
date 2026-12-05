from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import get_current_user
from app.models import Mistake, Progress, User, Word
from app.schemas import AnswerRequest, AnswerResponse
from app.services.learning import is_answer_correct, update_streak

router = APIRouter(tags=["answers"])


@router.post("/answer", response_model=AnswerResponse)
def submit_answer(
    payload: AnswerRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> AnswerResponse:
    word = db.get(Word, payload.word_id)
    if word is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Word not found",
        )

    now = datetime.now(timezone.utc)
    correct = is_answer_correct(payload.answer, word.ru)

    progress = db.scalar(
        select(Progress).where(
            Progress.user_id == user.id,
            Progress.word_id == word.id,
        )
    )
    if progress is None:
        progress = Progress(
            user_id=user.id,
            word_id=word.id,
            correct_count=0,
            wrong_count=0,
            last_seen=now,
        )
        db.add(progress)

    if correct:
        progress.correct_count += 1
    else:
        progress.wrong_count += 1
        db.add(
            Mistake(
                user_id=user.id,
                word_id=word.id,
                wrong_answer=payload.answer[:255],
                created_at=now,
            )
        )

    progress.last_seen = now
    update_streak(user, now.date())
    db.commit()

    return AnswerResponse(
        word_id=word.id,
        correct=correct,
        correct_answer=word.ru,
    )
