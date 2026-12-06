from __future__ import annotations

from datetime import date, datetime, timezone

from sqlalchemy import (
    Boolean,
    Date,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    password_hash: Mapped[str | None] = mapped_column(String(255), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=utc_now,
    )
    current_streak: Mapped[int] = mapped_column(Integer, default=0)
    last_study_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    level: Mapped[str | None] = mapped_column(String(10), nullable=True)
    onboarding_completed: Mapped[bool] = mapped_column(
        Boolean,
        default=False,
        nullable=False,
    )

    progress: Mapped[list[Progress]] = relationship(back_populates="user")
    mistakes: Mapped[list[Mistake]] = relationship(back_populates="user")


class Word(Base):
    __tablename__ = "words"

    id: Mapped[int] = mapped_column(primary_key=True)
    en: Mapped[str] = mapped_column(String(100), unique=True, index=True)
    ru: Mapped[str] = mapped_column(String(255))
    level: Mapped[str] = mapped_column(String(10))

    progress: Mapped[list[Progress]] = relationship(back_populates="word")
    mistakes: Mapped[list[Mistake]] = relationship(back_populates="word")


class DictionaryEntry(Base):
    __tablename__ = "dictionary_entries"

    id: Mapped[int] = mapped_column(primary_key=True)
    en: Mapped[str] = mapped_column(String(100), unique=True, index=True)
    ru: Mapped[str] = mapped_column(String(255))
    pos: Mapped[str] = mapped_column(String(40), default="")
    transcription: Mapped[str] = mapped_column(String(100), default="")
    # Pre-normalised copies: SQLite lower() does not handle Cyrillic.
    en_norm: Mapped[str] = mapped_column(String(100), index=True)
    ru_norm: Mapped[str] = mapped_column(String(255), index=True)


class Progress(Base):
    __tablename__ = "progress"
    __table_args__ = (
        UniqueConstraint("user_id", "word_id", name="uq_progress_user_word"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    word_id: Mapped[int] = mapped_column(ForeignKey("words.id"), index=True)
    correct_count: Mapped[int] = mapped_column(Integer, default=0)
    wrong_count: Mapped[int] = mapped_column(Integer, default=0)
    last_seen: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=utc_now,
    )

    user: Mapped[User] = relationship(back_populates="progress")
    word: Mapped[Word] = relationship(back_populates="progress")


class Mistake(Base):
    __tablename__ = "mistakes"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    word_id: Mapped[int] = mapped_column(ForeignKey("words.id"), index=True)
    wrong_answer: Mapped[str] = mapped_column(String(255))
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=utc_now,
    )

    user: Mapped[User] = relationship(back_populates="mistakes")
    word: Mapped[Word] = relationship(back_populates="mistakes")


class AgentExerciseCache(Base):
    """Generated practice task kept between sessions to spare the LLM quota."""

    __tablename__ = "agent_exercises"
    __table_args__ = (
        UniqueConstraint(
            "word",
            "level",
            "exercise_type",
            "prompt_version",
            name="uq_agent_exercise",
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    word: Mapped[str] = mapped_column(String(100), index=True)
    level: Mapped[str] = mapped_column(String(10))
    exercise_type: Mapped[str] = mapped_column(String(30))
    prompt_version: Mapped[int] = mapped_column(Integer, default=1)
    payload: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=utc_now,
    )
