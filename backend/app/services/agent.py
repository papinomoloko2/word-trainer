from __future__ import annotations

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


def generate_exercise(
    word: str,
    level: str,
    mistakes: list[str],
) -> AgentExercise:
    """
    Mock AI-agent.

    TODO: Replace this mock with a real LLM call.
    1. Read the provider key from the LLM_API_KEY environment variable.
    2. Call the provider with httpx and a reasonable timeout.
    3. Validate the model response with the AgentExercise schema.
    4. On provider errors, fall back to this mock implementation.
    """
    unique_mistakes: list[str] = []
    for mistake in mistakes:
        cleaned = mistake.strip()
        if cleaned and cleaned not in unique_mistakes:
            unique_mistakes.append(cleaned)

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
