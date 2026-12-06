from __future__ import annotations

import re
from collections import Counter
from datetime import date
from typing import Annotated, Literal

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    field_validator,
    model_validator,
)

MistakeAnswer = Annotated[str, Field(max_length=200)]
AgentExerciseType = Literal[
    "sentence",
    "fill_blank",
    "translation",
    "multiple_choice",
    "meaning_context",
    "translate_choice",
]
OnboardingLevel = Literal["A1", "A2", "B1"]

_TOKEN_RE = re.compile(r"[0-9a-zа-яё-]+")


def _word_tokens(value: str) -> list[str]:
    return _TOKEN_RE.findall(value.lower().replace("ё", "е"))


def _clean_text_list(values: list[str]) -> list[str]:
    cleaned: list[str] = []
    for value in values:
        text = " ".join(str(value).split())
        if text:
            cleaned.append(text)
    return cleaned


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
    prompt: str = Field(min_length=1, max_length=300)
    word: str | None = Field(default=None, max_length=100)
    sentence: str | None = Field(default=None, max_length=300)
    phrase: str | None = Field(default=None, max_length=80)
    options: list[str] = Field(default_factory=list, max_length=6)
    tiles: list[str] = Field(default_factory=list, max_length=16)
    answer: str | None = Field(default=None, max_length=300)
    hint: str | None = Field(default=None, max_length=300)
    explanation: str | None = Field(default=None, max_length=400)
    source: Literal["mock", "llm"] = "mock"

    @field_validator("options", "tiles")
    @classmethod
    def clean_choices(cls, values: list[str]) -> list[str]:
        return _clean_text_list(values)

    @model_validator(mode="after")
    def validate_type_shape(self) -> AgentExercise:
        if self.type == "fill_blank":
            _require(self.sentence, "fill_blank: нет sentence")
            _require("___" in (self.sentence or ""), "fill_blank: нет пропуска ___")
            _require(len(self.options) == 3, "fill_blank: нужно ровно 3 варианта")
            _require(self.answer in self.options, "fill_blank: answer вне options")

        elif self.type == "translation":
            _require(self.sentence, "translation: нет sentence")
            _require(self.answer, "translation: нет answer")
            _require(len(self.tiles) >= 3, "translation: слишком мало плиток")

            answer_tokens = Counter(_word_tokens(self.answer or ""))
            tile_tokens = Counter(_word_tokens(" ".join(self.tiles)))
            missing = answer_tokens - tile_tokens
            _require(not missing, "translation: в плитках нет слов ответа")

        elif self.type == "meaning_context":
            _require(self.sentence, "meaning_context: нет sentence")
            _require(self.phrase, "meaning_context: нет phrase")
            _require(
                (self.phrase or "").lower() in (self.sentence or "").lower(),
                "meaning_context: phrase не встречается в sentence",
            )
            _require(len(self.options) == 3, "meaning_context: нужно 3 варианта")
            _require(self.answer in self.options, "meaning_context: answer вне options")

        elif self.type == "translate_choice":
            _require(len(self.options) >= 2, "translate_choice: нужно 2+ варианта")
            _require(self.answer in self.options, "translate_choice: answer вне options")

        elif self.type == "multiple_choice":
            _require(len(self.options) >= 3, "multiple_choice: нужно 3+ варианта")
            if self.answer is not None:
                _require(
                    self.answer in self.options,
                    "multiple_choice: answer вне options",
                )

        return self


def _require(condition: object, message: str) -> None:
    if not condition:
        raise ValueError(message)


class PracticeRequest(BaseModel):
    count: int = Field(default=10, ge=1, le=20)


class PracticeSessionOut(BaseModel):
    tasks: list[AgentExercise]
    source: Literal["llm", "mock", "mixed"] = "mock"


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
