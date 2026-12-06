import { useEffect, useRef, useState } from "react";

import { fetchOnboardingQuestions, submitOnboarding } from "../api";
import type {
  Level,
  OnboardingAnswer,
  OnboardingQuestion,
  OnboardingResult,
} from "../types";
import { ArrowLeftIcon, SparklesIcon } from "./Icons";

interface OnboardingScreenProps {
  onComplete: (result: OnboardingResult) => Promise<void>;
}

const LEVEL_DESCRIPTIONS: Record<Level, string> = {
  A1: "Вы только начинаете: простые слова, базовые фразы и короткие вопросы.",
  A2: "Вы понимаете повседневные фразы и можете поддержать простой разговор.",
  B1: "Вы уверенно чувствуете себя в знакомых темах и можете объяснить мысль.",
};

const AUTO_ADVANCE_DELAY = 420;

function OnboardingScreen({ onComplete }: OnboardingScreenProps) {
  const [questions, setQuestions] = useState<OnboardingQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<OnboardingResult | null>(null);
  const [starting, setStarting] = useState(false);
  const advanceTimer = useRef<number | null>(null);

  function clearAdvance() {
    if (advanceTimer.current !== null) {
      window.clearTimeout(advanceTimer.current);
      advanceTimer.current = null;
    }
  }

  async function loadQuestions() {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchOnboardingQuestions();
      setQuestions(data.questions);
      setCurrentIndex(0);
      setAnswers({});
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Не удалось получить вопросы.",
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadQuestions();
    return clearAdvance;
  }, []);

  const currentQuestion = questions[currentIndex];
  const selectedOptionId = currentQuestion
    ? answers[currentQuestion.id]
    : undefined;
  const isLastQuestion =
    questions.length > 0 && currentIndex === questions.length - 1;
  const progress = questions.length
    ? ((currentIndex + 1) / questions.length) * 100
    : 0;

  async function submitAnswers(nextAnswers: Record<string, string>) {
    const payload: OnboardingAnswer[] = questions.map((question) => ({
      question_id: question.id,
      option_id: nextAnswers[question.id] ?? "",
    }));

    if (payload.some((answer) => !answer.option_id)) {
      setError("Ответьте на все вопросы, чтобы определить уровень.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      setResult(await submitOnboarding(payload));
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Не удалось определить уровень.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  function selectAndAdvance(optionId: string) {
    if (!currentQuestion || submitting) {
      return;
    }

    const nextAnswers = {
      ...answers,
      [currentQuestion.id]: optionId,
    };
    setAnswers(nextAnswers);
    setError(null);
    clearAdvance();

    advanceTimer.current = window.setTimeout(() => {
      advanceTimer.current = null;
      if (isLastQuestion) {
        void submitAnswers(nextAnswers);
      } else {
        setCurrentIndex((index) => index + 1);
      }
    }, AUTO_ADVANCE_DELAY);
  }

  function handleBack() {
    if (currentIndex === 0 || submitting) {
      return;
    }
    clearAdvance();
    setError(null);
    setCurrentIndex((index) => index - 1);
  }

  function handleNext() {
    if (!currentQuestion || submitting) {
      return;
    }
    if (!selectedOptionId) {
      setError("Выберите вариант ответа.");
      return;
    }

    clearAdvance();
    setError(null);

    if (!isLastQuestion) {
      setCurrentIndex((index) => index + 1);
      return;
    }

    void submitAnswers(answers);
  }

  async function handleStart() {
    if (!result || starting) {
      return;
    }
    setStarting(true);
    setError(null);
    try {
      await onComplete(result);
    } catch (startError) {
      setError(
        startError instanceof Error
          ? startError.message
          : "Не удалось начать обучение.",
      );
      setStarting(false);
    }
  }

  if (loading) {
    return (
      <div className="page onboarding-page">
        <section className="focus-card onboarding-card">
          <span className="loading-orb">
            <SparklesIcon />
          </span>
          <h1>Знакомимся</h1>
          <p className="muted">Готовим пять коротких вопросов...</p>
          <div className="skeleton-lines" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
        </section>
      </div>
    );
  }

  if (error && questions.length === 0) {
    return (
      <div className="page onboarding-page">
        <section className="focus-card onboarding-card">
          <p className="error">{error}</p>
          <button
            className="primary"
            type="button"
            onClick={() => void loadQuestions()}
          >
            Повторить
          </button>
        </section>
      </div>
    );
  }

  if (result) {
    return (
      <div className="page onboarding-page">
        <section className="focus-card onboarding-card onboarding-result" aria-live="polite">
          <div className="result-orbit" aria-hidden="true">
            <SparklesIcon />
          </div>
          <span className="eyebrow">Уровень определён</span>
          <div className="result-level">{result.level}</div>
          <h1>{LEVEL_DESCRIPTIONS[result.level]}</h1>
          <p>{result.message}</p>

          <div className="level-scale" aria-label={`Ваш уровень ${result.level}`}>
            {(["A1", "A2", "B1"] as Level[]).map((level) => (
              <span
                key={level}
                className={`level-scale-item ${
                  level === result.level ? "level-scale-active" : ""
                } ${
                  (["A1", "A2", "B1"] as Level[]).indexOf(level) <=
                  (["A1", "A2", "B1"] as Level[]).indexOf(result.level)
                    ? "level-scale-passed"
                    : ""
                }`}
              >
                {level}
              </span>
            ))}
          </div>

          <p className="muted result-score">
            Правильных ответов: {result.score} из {result.total}
          </p>
          {error && <p className="error">{error}</p>}
          <button
            className="primary onboarding-start"
            type="button"
            onClick={() => void handleStart()}
            disabled={starting}
          >
            {starting ? "Загружаем слова..." : "Начать обучение"}
          </button>
        </section>
      </div>
    );
  }

  if (!currentQuestion) {
    return (
      <div className="page onboarding-page">
        <section className="focus-card onboarding-card">
          <p className="error">Не получили вопросы. Попробуйте ещё раз.</p>
          <button
            className="primary"
            type="button"
            onClick={() => void loadQuestions()}
          >
            Повторить
          </button>
        </section>
      </div>
    );
  }

  return (
    <div className="page onboarding-page">
      <section className="focus-card onboarding-card">
        <div className="onboarding-top">
          <span className="eyebrow">
            <SparklesIcon /> Знакомство
          </span>
          <span className="onboarding-count">
            {currentIndex + 1} / {questions.length}
          </span>
        </div>

        <div
          className="onboarding-progress"
          role="progressbar"
          aria-label="Прогресс знакомства"
          aria-valuemin={1}
          aria-valuemax={questions.length}
          aria-valuenow={currentIndex + 1}
        >
          <div
            className="onboarding-progress-bar"
            style={{ width: `${progress}%` }}
          />
        </div>

        <h1 className="onboarding-question">{currentQuestion.prompt}</h1>

        <div
          className="onboarding-options"
          role="radiogroup"
          aria-label="Варианты ответа"
        >
          {currentQuestion.options.map((option) => {
            const isSelected = selectedOptionId === option.id;
            return (
              <button
                key={option.id}
                className={`option onboarding-option ${
                  isSelected ? "option-selected" : ""
                }`}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => selectAndAdvance(option.id)}
                disabled={submitting}
              >
                <span>{option.text}</span>
                {isSelected && <span className="onboarding-check">✓</span>}
              </button>
            );
          })}
        </div>

        <p className="onboarding-auto-hint">
          Выберите ответ — перейдём дальше автоматически.
        </p>

        {error && <p className="error">{error}</p>}

        <div className="onboarding-actions">
          <button
            className="secondary"
            type="button"
            onClick={handleBack}
            disabled={currentIndex === 0 || submitting}
          >
            <ArrowLeftIcon /> Назад
          </button>
          <button
            className="primary"
            type="button"
            onClick={handleNext}
            disabled={!selectedOptionId || submitting}
          >
            {submitting
              ? "Определяем..."
              : isLastQuestion
                ? "Определить уровень"
                : "Дальше"}
          </button>
        </div>
      </section>
    </div>
  );
}

export default OnboardingScreen;
