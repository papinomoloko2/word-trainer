from __future__ import annotations

from datetime import date
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

MistakeAnswer = Annotated[str, Field(max_length=200)]
AgentExerciseType = Literal["sentence", "fill_blank", "translation", "multiple_choice"]
OnboardingLevel = Literal["A1", "A2", "B1"]


class WordOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    en: str
    ru: str
    level: str


class DictionaryEntryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    en: str
    ru: str
    pos: str
    transcription: str
    level: OnboardingLevel | None = None


class AnswerRequest(BaseModel):
    word_id: int = Field(gt=0)
    answer: str = Field(min_length=1, max_length=200)

    @field_validator("answer")
    @classmethod
    def strip_answer(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Ответ не может быть пустым")
        return value


class AnswerResponse(BaseModel):
    word_id: int
    correct: bool
    correct_answer: str


class ProgressOut(BaseModel):
    studied_words: int
    total_words: int
    percent: float
    current_streak: int
    last_study_date: date | None
    correct_answers: int
    wrong_answers: int
    mastery_threshold: int
    onboarding_completed: bool
    level: OnboardingLevel | None


class AgentGenerateRequest(BaseModel):
    word: str = Field(min_length=1, max_length=100)
    level: str = Field(min_length=1, max_length=20)
    mistakes: list[MistakeAnswer] = Field(default_factory=list)

    @field_validator("word", "level")
    @classmethod
    def strip_required_text(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Поле не может быть пустым")
        return value

    @field_validator("mistakes")
    @classmethod
    def clean_mistakes(cls, values: list[str]) -> list[str]:
        return [value.strip() for value in values if value.strip()]


class AgentExercise(BaseModel):
    type: AgentExerciseType
    prompt: str
    answer: str | None = None
    hint: str | None = None
    source: Literal["mock", "llm"] = "mock"


class OnboardingOption(BaseModel):
    id: str
    text: str


class OnboardingQuestion(BaseModel):
    id: str
    prompt: str
    options: list[OnboardingOption]


class OnboardingQuestionsOut(BaseModel):
    questions: list[OnboardingQuestion]
    source: Literal["mock", "llm"] = "mock"


class OnboardingAnswer(BaseModel):
    question_id: str = Field(min_length=1, max_length=50)
    option_id: str = Field(min_length=1, max_length=50)


class OnboardingSubmitRequest(BaseModel):
    answers: list[OnboardingAnswer] = Field(min_length=1, max_length=20)


class OnboardingResult(BaseModel):
    level: OnboardingLevel
    score: int
    total: int
    message: str
    source: Literal["mock", "llm"] = "mock"
