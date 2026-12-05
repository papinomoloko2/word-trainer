from __future__ import annotations

from sqlalchemy import func, select

from app.config import DEMO_USER_EMAIL
from app.database import SessionLocal
from app.models import User, Word

SEED_WORDS: list[dict[str, str]] = [
    {"en": "apple", "ru": "яблоко", "level": "A1"},
    {"en": "book", "ru": "книга", "level": "A1"},
    {"en": "house", "ru": "дом", "level": "A1"},
    {"en": "water", "ru": "вода", "level": "A1"},
    {"en": "friend", "ru": "друг", "level": "A1"},
    {"en": "school", "ru": "школа", "level": "A1"},
    {"en": "family", "ru": "семья", "level": "A1"},
    {"en": "city", "ru": "город", "level": "A1"},
    {"en": "food", "ru": "еда", "level": "A1"},
    {"en": "work", "ru": "работа", "level": "A1"},
    {"en": "time", "ru": "время", "level": "A1"},
    {"en": "day", "ru": "день", "level": "A1"},
    {"en": "night", "ru": "ночь", "level": "A1"},
    {"en": "week", "ru": "неделя", "level": "A1"},
    {"en": "month", "ru": "месяц", "level": "A1"},
    {"en": "year", "ru": "год", "level": "A1"},
    {"en": "money", "ru": "деньги", "level": "A1"},
    {"en": "car", "ru": "машина", "level": "A1"},
    {"en": "road", "ru": "дорога", "level": "A2"},
    {"en": "country", "ru": "страна", "level": "A2"},
    {"en": "language", "ru": "язык", "level": "A2"},
    {"en": "question", "ru": "вопрос", "level": "A2"},
    {"en": "answer", "ru": "ответ", "level": "A2"},
    {"en": "world", "ru": "мир", "level": "A2"},
    {"en": "idea", "ru": "идея", "level": "A2"},
    {"en": "problem", "ru": "проблема", "level": "A2"},
    {"en": "story", "ru": "история", "level": "A2"},
    {"en": "music", "ru": "музыка", "level": "A2"},
    {"en": "movie", "ru": "фильм", "level": "A2"},
    {"en": "game", "ru": "игра", "level": "A2"},
    {"en": "health", "ru": "здоровье", "level": "B1"},
    {"en": "love", "ru": "любовь", "level": "A2"},
    {"en": "study", "ru": "учиться", "level": "A2"},
    {"en": "learn", "ru": "учить", "level": "A2"},
    {"en": "understand", "ru": "понимать", "level": "A2"},
    {"en": "remember", "ru": "помнить", "level": "B1"},
    {"en": "choose", "ru": "выбирать", "level": "A2"},
    {"en": "travel", "ru": "путешествовать", "level": "A2"},
    {"en": "important", "ru": "важный", "level": "B1"},
    {"en": "difficult", "ru": "сложный", "level": "B1"},
]


def seed_database() -> None:
    with SessionLocal() as db:
        demo_user = db.scalar(select(User).where(User.email == DEMO_USER_EMAIL))
        if demo_user is None:
            db.add(User(email=DEMO_USER_EMAIL, password_hash=None))

        word_count = db.scalar(select(func.count(Word.id))) or 0
        if word_count == 0:
            db.add_all(Word(**word) for word in SEED_WORDS)

        db.commit()
