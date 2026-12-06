from __future__ import annotations

import json
import logging
import time

from app.config import LLM_API_KEY, LLM_BASE_URL, LLM_MODEL, LLM_TIMEOUT
from app.schemas import (
    AgentExercise,
    OnboardingAnswer,
    OnboardingLevel,
    OnboardingOption,
    OnboardingQuestion,
    OnboardingQuestionsOut,
    OnboardingResult,
)

# ---------------------------------------------------------------------------
# Mock agent
#
# This module is the single seam for the future real agent. The frontend and
# API contracts must stay the same when the mock is replaced with an LLM.
# See docs/AGENT.md for the replacement instructions and prompt examples.
# ---------------------------------------------------------------------------

ONBOARDING_QUESTIONS: list[OnboardingQuestion] = [
    OnboardingQuestion(
        id="q1",
        prompt="Как переводится слово «apple»?",
        options=[
            OnboardingOption(id="apple", text="яблоко"),
            OnboardingOption(id="book", text="книга"),
            OnboardingOption(id="house", text="дом"),
            OnboardingOption(id="water", text="вода"),
        ],
    ),
    OnboardingQuestion(
        id="q2",
        prompt="Что означает слово «friend»?",
        options=[
            OnboardingOption(id="friend", text="друг"),
            OnboardingOption(id="work", text="работа"),
            OnboardingOption(id="city", text="город"),
            OnboardingOption(id="family", text="семья"),
        ],
    ),
    OnboardingQuestion(
        id="q3",
        prompt="Выберите перевод слова «improve».",
        options=[
            OnboardingOption(id="improve", text="улучшать"),
            OnboardingOption(id="cook", text="готовить"),
            OnboardingOption(id="travel", text="путешествовать"),
            OnboardingOption(id="forget", text="забывать"),
        ],
    ),
    OnboardingQuestion(
        id="q4",
        prompt="Что означает слово «although»?",
        options=[
            OnboardingOption(id="although", text="хотя"),
            OnboardingOption(id="therefore", text="поэтому"),
            OnboardingOption(id="always", text="всегда"),
            OnboardingOption(id="never", text="никогда"),
        ],
    ),
    OnboardingQuestion(
        id="q5",
        prompt="Выберите значение слова «reliable».",
        options=[
            OnboardingOption(id="reliable", text="надёжный"),
            OnboardingOption(id="rare", text="редкий"),
            OnboardingOption(id="funny", text="весёлый"),
            OnboardingOption(id="difficult", text="сложный"),
        ],
    ),
]

ONBOARDING_CORRECT_OPTIONS: dict[str, str] = {
    "q1": "apple",
    "q2": "friend",
    "q3": "improve",
    "q4": "although",
    "q5": "reliable",
}

LEVEL_MESSAGES: dict[OnboardingLevel, str] = {
    "A1": "Начнём с базовых слов уровня A1.",
    "A2": "Подберём слова уровней A1–A2: база плюс немного нового.",
    "B1": "Откроем все слова, включая уровень B1.",
}


def get_onboarding_questions() -> OnboardingQuestionsOut:
    """Return the questions the mock agent asks on the first visit."""
    return OnboardingQuestionsOut(
        questions=[question.model_copy(deep=True) for question in ONBOARDING_QUESTIONS],
        source="mock",
    )


def evaluate_onboarding(answers: list[OnboardingAnswer]) -> OnboardingResult:
    """
    Score the onboarding answers and choose a starting level.

    The mock uses five multiple-choice questions. A real agent can ask open
    questions instead, but it must return the same OnboardingResult contract.
    """
    expected_ids = set(ONBOARDING_CORRECT_OPTIONS)
    answers_by_id = {answer.question_id: answer.option_id for answer in answers}

    if set(answers_by_id) != expected_ids:
        raise ValueError("Ответьте на все вопросы онбординга.")

    score = 0
    for question in ONBOARDING_QUESTIONS:
        selected = answers_by_id[question.id]
        valid_options = {option.id for option in question.options}
        if selected not in valid_options:
            raise ValueError(f"Некорректный вариант ответа на вопрос «{question.id}».")
        if selected == ONBOARDING_CORRECT_OPTIONS[question.id]:
            score += 1

    level: OnboardingLevel
    if score <= 2:
        level = "A1"
    elif score <= 4:
        level = "A2"
    else:
        level = "B1"

    return OnboardingResult(
        level=level,
        score=score,
        total=len(ONBOARDING_QUESTIONS),
        message=LEVEL_MESSAGES[level],
        source="mock",
    )


logger = logging.getLogger(__name__)

_EXERCISE_CACHE: dict[tuple[str, str], AgentExercise] = {}

_SYSTEM_PROMPT = (
    "Ты — преподаватель английского для русскоязычных учеников. "
    "Составь одно короткое упражнение с заданным словом. "
    "Ответь строго одним JSON-объектом без markdown и без пояснений. "
    'Поля: "type" (всегда "sentence"), "prompt" (задание на русском), '
    '"answer" (пример английского предложения с этим словом), '
    '"hint" (короткая подсказка на русском). '
    "Учитывай уровень: A1 — Present Simple и простые слова, "
    "A2 — проще, но разнообразнее, B1 — сложнее и естественнее."
)


def _unique_mistakes(mistakes: list[str]) -> list[str]:
    unique: list[str] = []
    for mistake in mistakes:
        cleaned = mistake.strip()
        if cleaned and cleaned not in unique:
            unique.append(cleaned)
    return unique


def _mock_exercise(
    word: str,
    level: str,
    unique_mistakes: list[str],
) -> AgentExercise:
    mistakes_note = ""
    if unique_mistakes:
        mistakes_note = f" Недавние ошибки: {', '.join(unique_mistakes[:3])}."

    return AgentExercise(
        type="sentence",
        prompt=f"Составьте предложение на английском со словом «{word}».",
        answer=None,
        hint=f"Уровень {level}.{mistakes_note}",
        source="mock",
    )


def _parse_json_object(content: str) -> dict:
    text = content.strip()
    if text.startswith("```"):
        text = text.split("\n", 1)[1] if "\n" in text else ""
        if text.rstrip().endswith("```"):
            text = text.rstrip()[:-3].rstrip()

    try:
        return json.loads(text)
    except json.JSONDecodeError:
        start = text.find("{")
        end = text.rfind("}")
        if start == -1 or end <= start:
            raise
        return json.loads(text[start : end + 1])


def _call_llm(word: str, level: str, unique_mistakes: list[str]) -> AgentExercise:
    import httpx

    payload = {
        "model": LLM_MODEL,
        "messages": [
            {"role": "system", "content": _SYSTEM_PROMPT},
            {
                "role": "user",
                "content": json.dumps(
                    {
                        "word": word,
                        "level": level,
                        "recent_mistakes": unique_mistakes[:3],
                    },
                    ensure_ascii=False,
                ),
            },
        ],
        "temperature": 0.7,
        "max_tokens": 400,
        "response_format": {"type": "json_object"},
    }
    url = f"{LLM_BASE_URL}/chat/completions"
    headers = {"Authorization": f"Bearer {LLM_API_KEY}"}

    with httpx.Client(timeout=LLM_TIMEOUT) as client:
        response = client.post(url, json=payload, headers=headers)

        # Some OpenAI-compatible providers reject response_format: retry once.
        if response.status_code in (400, 404, 422):
            payload.pop("response_format", None)
            response = client.post(url, json=payload, headers=headers)

        # Free tiers throttle often: one short retry, then let the caller fall back.
        if response.status_code == 429 or response.status_code >= 500:
            time.sleep(1.0)
            response = client.post(url, json=payload, headers=headers)

        response.raise_for_status()

    data = response.json()
    content = data["choices"][0]["message"]["content"]
    exercise = AgentExercise.model_validate(_parse_json_object(content))

    if not exercise.prompt.strip():
        raise ValueError("LLM вернул пустой prompt")

    answer = (exercise.answer or "").strip()
    if not answer or word.lower() not in answer.lower():
        raise ValueError("LLM не использовал целевое слово в примере")

    return exercise.model_copy(update={"source": "llm"})


def generate_exercise(
    word: str,
    level: str,
    mistakes: list[str],
) -> AgentExercise:
    """
    Generate one exercise with the real LLM when configured.

    The provider is OpenAI-compatible, so switching from Gemini to DeepSeek,
    Groq or OpenRouter only requires LLM_BASE_URL / LLM_MODEL / LLM_API_KEY.
    Any provider failure (timeout, quota, bad JSON, missing word) falls back
    to the deterministic mock so training never breaks.
    """
    unique_mistakes = _unique_mistakes(mistakes)
    if not LLM_API_KEY:
        return _mock_exercise(word, level, unique_mistakes)

    cache_key = (word.strip().lower(), level.strip().upper())
    cached = _EXERCISE_CACHE.get(cache_key)
    if cached is not None:
        return cached.model_copy(deep=True)

    try:
        exercise = _call_llm(word, level, unique_mistakes)
    except Exception as exc:  # noqa: BLE001 - every provider error means fallback
        logger.warning("LLM unavailable, using mock exercise: %s", exc)
        return _mock_exercise(word, level, unique_mistakes)

    _EXERCISE_CACHE[cache_key] = exercise
    return exercise.model_copy(deep=True)
