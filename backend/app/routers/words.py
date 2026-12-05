from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import get_current_user
from app.models import User, Word
from app.schemas import WordOut
from app.services.learning import allowed_levels

router = APIRouter(prefix="/words", tags=["words"])


@router.get("", response_model=list[WordOut])
def list_words(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> list[Word]:
    query = select(Word)
    levels = allowed_levels(user)
    if levels is not None:
        query = query.where(Word.level.in_(levels))
    return list(db.scalars(query.order_by(Word.id)).all())
