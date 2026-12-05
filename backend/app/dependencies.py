from __future__ import annotations

from fastapi import Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import DEMO_USER_EMAIL
from app.database import get_db
from app.models import User


def get_current_user(db: Session = Depends(get_db)) -> User:
    """Single-user MVP seam: replace this with JWT lookup later."""
    user = db.scalar(select(User).where(User.email == DEMO_USER_EMAIL))
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Demo user is not initialized",
        )
    return user
