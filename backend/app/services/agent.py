from __future__ import annotations

import json
import logging
import random
import time

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import LLM_API_KEY, LLM_BASE_URL, LLM_MODEL, LLM_TIMEOUT
from app.models import AgentExerciseCache, Word
from app.schemas import (
    AgentExercise,
    OnboardingAnswer,
    OnboardingLevel,
    OnboardingOption,
    OnboardingQuestion,
    OnboardingQuestionsOut,
    OnboardingResult,
    PracticeSessionOut,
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


# ---------------------------------------------------------------------------
# Practice sessions: mixed Duolingo-style tasks
# ---------------------------------------------------------------------------

PRACTICE_TYPES: tuple[str, ...] = ("fill_blank", "translation", "meaning_context")
PRACTICE_PROMPT_VERSION = 1

_PRACTICE_SYSTEM_PROMPT = (
    "Ты — методист и автор упражнений по английскому для русскоязычных "
    "учеников в стиле Duolingo. Тебе дают список заданий: слово, уровень и "
    "тип. Верни ровно столько же заданий, сколько пришло. "
    "Ответь строго одним JSON-объектом без markdown и без пояснений: "
    '{"tasks": [...]}. Каждое задание — объект с полями: '
    '"word" (целевое слово из запроса), "type" (тип из запроса), '
    '"prompt" (короткая инструкция на русском), '
    '"sentence" (английское предложение), '
    '"phrase" (только для meaning_context), '
    '"options" (варианты на английском), '
    '"tiles" (плитки русского перевода), '
    '"answer" (правильный ответ), '
    '"hint" (короткая подсказка на русском), '
    '"explanation" (пояснение на русском). '
    "Правила по типам. "
    "fill_blank: sentence — одно естественное предложение 8–16 слов, вместо "
    'целевого слова ровно один пропуск "___"; options — ровно 3 английских '
    "варианта одной части речи, только один верный; answer — верный вариант, "
    "дословно совпадающий с одним из options. "
    "translation: sentence — простое английское предложение 5–14 слов с "
    "целевым словом; tiles — 6–9 отдельных русских слов: все слова эталонного "
    "перевода с повторами плюс 2–3 правдоподобные ловушки, порядок перемешан; "
    "answer — естественный русский перевод; options — пустой список. "
    "meaning_context: sentence — английское предложение 8–16 слов с целевым "
    "словом; phrase — точная подстрока sentence с этим словом; options — "
    "ровно 3 английских определения или перефраза, только одно верное; "
    "answer — верный вариант, дословно из options. "
    "Общие правила: sentence до 220 символов, phrase до 60, вариант до 60, "
    "answer до 200; без имён собственных, кавычек внутри строк и переводов "
    "строк; A1 — Present Simple и самые простые слова, A2 — проще, но "
    "разнообразнее, B1 — естественнее и сложнее. Все английские тексты — "
    "естественный современный английский, русские — живой русский."
)


def _contains_word(text: str, word: str) -> bool:
    """Allow simple inflections: school → schools, health → healthy."""
    haystack = text.lower()
    needle = word.lower().strip()
    if not needle:
        return False
    if needle in haystack:
        return True
    stem = needle[: max(3, len(needle) - 2)]
    return len(stem) >= 3 and stem in haystack


def _validate_practice_slot(
    exercise: AgentExercise,
    word: str,
    exercise_type: str,
) -> AgentExercise:
    if exercise.type != exercise_type:
        raise ValueError("LLM вернул не тот тип задания")

    if exercise.word and exercise.word.strip().lower() != word.lower():
        raise ValueError("LLM перепутал целевое слово")

    if exercise_type == "fill_blank":
        if not _contains_word(exercise.answer or "", word):
            raise ValueError("в пропуске нет целевого слова")
    elif exercise_type == "translation":
        if not _contains_word(exercise.sentence or "", word):
            raise ValueError("в предложении нет целевого слова")
    elif exercise_type == "meaning_context":
        if not _contains_word(exercise.phrase or "", word):
            raise ValueError("во фразе нет целевого слова")

    return exercise.model_copy(update={"word": word, "source": "llm"})


def _call_llm_practice(
    items: list[tuple[str, str, str]],
) -> dict[tuple[str, str], AgentExercise]:
    """
    Ask for all missing tasks in one request.

    Returns a map keyed by (word_lower, type). Invalid items are skipped: the
    caller fills the gaps with deterministic choice tasks.
    """
    import httpx

    requested = {(word.lower(), exercise_type) for word, _, exercise_type in items}
    payload = {
        "model": LLM_MODEL,
        "messages": [
            {"role": "system", "content": _PRACTICE_SYSTEM_PROMPT},
            {
                "role": "user",
                "content": json.dumps(
                    {
                        "tasks": [
                            {
                                "word": word,
                                "level": level,
                                "type": exercise_type,
                            }
                            for word, level, exercise_type in items
                        ]
                    },
                    ensure_ascii=False,
                ),
            },
        ],
        "temperature": 0.8,
        "max_tokens": 2600,
        "response_format": {"type": "json_object"},
    }
    url = f"{LLM_BASE_URL}/chat/completions"
    headers = {"Authorization": f"Bearer {LLM_API_KEY}"}
    timeout = max(float(LLM_TIMEOUT), 30.0)

    with httpx.Client(timeout=timeout) as client:
        response = client.post(url, json=payload, headers=headers)

        if response.status_code in (400, 404, 422):
            payload.pop("response_format", None)
            response = client.post(url, json=payload, headers=headers)

        if response.status_code == 429 or response.status_code >= 500:
            time.sleep(1.0)
            response = client.post(url, json=payload, headers=headers)

        response.raise_for_status()

    data = response.json()
    content = data["choices"][0]["message"]["content"]
    parsed = _parse_json_object(content)
    raw_tasks = parsed.get("tasks")
    if not isinstance(raw_tasks, list):
        raise ValueError("LLM не вернул список tasks")

    result: dict[tuple[str, str], AgentExercise] = {}
    for item in raw_tasks:
        if not isinstance(item, dict):
            continue
        word = str(item.get("word") or "").strip()
        exercise_type = str(item.get("type") or "").strip()
        key = (word.lower(), exercise_type)
        if key not in requested:
            continue
        try:
            exercise = AgentExercise.model_validate(item)
            exercise = _validate_practice_slot(exercise, word, exercise_type)
        except Exception as exc:  # noqa: BLE001 - one bad task must not kill the batch
            logger.warning("Skipping invalid LLM task %s/%s: %s", word, exercise_type, exc)
            continue
        result[key] = exercise

    return result


def _load_cached_exercise(
    db: Session,
    word: str,
    level: str,
    exercise_type: str,
) -> AgentExercise | None:
    row = db.scalars(
        select(AgentExerciseCache).where(
            AgentExerciseCache.word == word.lower(),
            AgentExerciseCache.level == level,
            AgentExerciseCache.exercise_type == exercise_type,
            AgentExerciseCache.prompt_version == PRACTICE_PROMPT_VERSION,
        )
    ).first()
    if row is None:
        return None

    try:
        return AgentExercise.model_validate_json(row.payload)
    except Exception:  # noqa: BLE001 - stale payload format
        db.delete(row)
        db.commit()
        return None


def _save_cached_exercise(
    db: Session,
    word: str,
    level: str,
    exercise_type: str,
    exercise: AgentExercise,
) -> None:
    db.add(
        AgentExerciseCache(
            word=word.lower(),
            level=level,
            exercise_type=exercise_type,
            prompt_version=PRACTICE_PROMPT_VERSION,
            payload=exercise.model_dump_json(),
        )
    )


def _choice_exercise(word: Word, pool: list[Word]) -> AgentExercise:
    """Deterministic fallback: a four-choice translation task."""
    translations: list[str] = []
    for candidate in pool:
        if candidate.ru == word.ru:
            continue
        if candidate.ru not in translations:
            translations.append(candidate.ru)
    random.shuffle(translations)

    options = [word.ru, *translations[:3]]
    random.shuffle(options)

    return AgentExercise(
        type="translate_choice",
        prompt=f"Выберите перевод слова «{word.en}»",
        word=word.en,
        options=options,
        answer=word.ru,
        hint=f"Уровень {word.level}.",
        source="mock",
    )


def _build_practice_slots(
    words: list[Word],
    count: int,
) -> list[tuple[Word, str]]:
    shuffled = list(words)
    random.shuffle(shuffled)

    slots: list[tuple[Word, str]] = []
    used: set[tuple[str, str]] = set()

    for index in range(count):
        word = shuffled[index % len(shuffled)]
        for offset in range(len(PRACTICE_TYPES)):
            exercise_type = PRACTICE_TYPES[(index + offset) % len(PRACTICE_TYPES)]
            key = (word.en.lower(), exercise_type)
            if key not in used:
                used.add(key)
                slots.append((word, exercise_type))
                break
        else:
            exercise_type = random.choice(PRACTICE_TYPES)
            slots.append((word, exercise_type))

    return slots


def generate_practice(
    db: Session,
    words: list[Word],
    count: int,
) -> PracticeSessionOut:
    """
    Build a mixed practice session from cached and freshly generated tasks.

    One batch request covers every missing task. If the provider fails, the
    session still works: each missing slot becomes a deterministic choice task.
    """
    count = max(1, min(count, 20))
    if not words:
        return PracticeSessionOut(tasks=[], source="mock")

    slots = _build_practice_slots(words, count)

    tasks: list[AgentExercise | None] = [None] * len(slots)
    missing: list[tuple[int, Word, str]] = []

    for index, (word, exercise_type) in enumerate(slots):
        cached = _load_cached_exercise(db, word.en, word.level, exercise_type)
        if cached is not None:
            tasks[index] = cached
        else:
            missing.append((index, word, exercise_type))

    generated: dict[tuple[str, str], AgentExercise] = {}
    if missing and LLM_API_KEY:
        try:
            generated = _call_llm_practice(
                [
                    (word.en, word.level, exercise_type)
                    for _, word, exercise_type in missing
                ]
            )
        except Exception as exc:  # noqa: BLE001 - fall back to choice tasks
            logger.warning("Practice batch failed, using fallback tasks: %s", exc)

    new_cache_rows = 0
    for index, word, exercise_type in missing:
        exercise = generated.get((word.en.lower(), exercise_type))
        if exercise is not None:
            tasks[index] = exercise
            _save_cached_exercise(db, word.en, word.level, exercise_type, exercise)
            new_cache_rows += 1
        else:
            tasks[index] = _choice_exercise(word, words)

    if new_cache_rows:
        try:
            db.commit()
        except Exception as exc:  # noqa: BLE001 - cache is best-effort
            logger.warning("Could not cache practice tasks: %s", exc)
            db.rollback()

    final_tasks = [task for task in tasks if task is not None]
    random.shuffle(final_tasks)

    generated_count = sum(1 for task in final_tasks if task.source == "llm")
    fallback_count = sum(1 for task in final_tasks if task.source == "mock")

    if fallback_count == 0:
        source = "llm"
    elif generated_count == 0:
        source = "mock"
    else:
        source = "mixed"

    return PracticeSessionOut(tasks=final_tasks, source=source)
