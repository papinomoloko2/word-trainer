from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import get_current_user
from app.models import User, Word
from app.schemas import (
    AgentExercise,
    AgentGenerateRequest,
    OnboardingQuestionsOut,
    OnboardingResult,
    OnboardingSubmitRequest,
    PracticeRequest,
    PracticeSessionOut,
)
from app.services.agent import (
    evaluate_onboarding,
    generate_exercise,
    generate_practice,
    get_onboarding_questions,
)
from app.services.learning import allowed_levels

router = APIRouter(prefix="/agent", tags=["agent"])


@router.get("/onboarding", response_model=OnboardingQuestionsOut)
def onboarding_questions() -> OnboardingQuestionsOut:
    return get_onboarding_questions()


@router.post("/onboarding", response_model=OnboardingResult)
def submit_onboarding(
    payload: OnboardingSubmitRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> OnboardingResult:
    try:
        result = evaluate_onboarding(payload.answers)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc

    user.level = result.level
    user.onboarding_completed = True
    db.commit()
    return result


@router.post("/generate", response_model=AgentExercise)
def generate_agent_exercise(payload: AgentGenerateRequest) -> AgentExercise:
    return generate_exercise(
        word=payload.word,
        level=payload.level,
        mistakes=payload.mistakes,
    )


@router.post("/practice", response_model=PracticeSessionOut)
def practice_session(
    payload: PracticeRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> PracticeSessionOut:
    query = select(Word)
    levels = allowed_levels(user)
    if levels is not None:
        query = query.where(Word.level.in_(levels))
    words = list(db.scalars(query.order_by(Word.id)).all())
    return generate_practice(db, words, payload.count)
