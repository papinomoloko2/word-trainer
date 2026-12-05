from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import get_current_user
from app.models import User
from app.schemas import (
    AgentExercise,
    AgentGenerateRequest,
    OnboardingQuestionsOut,
    OnboardingResult,
    OnboardingSubmitRequest,
)
from app.services.agent import (
    evaluate_onboarding,
    generate_exercise,
    get_onboarding_questions,
)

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
