import { useEffect, useState } from "react";

import { fetchOnboardingQuestions, submitOnboarding } from "../api";
import type {
  OnboardingAnswer,
  OnboardingQuestion,
  OnboardingResult,
} from "../types";

interface OnboardingScreenProps {
  onComplete: (result: OnboardingResult) => Promise<void>;
}

function OnboardingScreen({ onComplete }: OnboardingScreenProps) {
  const [questions, setQuestions] = useState<OnboardingQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<OnboardingResult | null>(null);
  const [starting, setStarting] = useState(false);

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
          : "Не удалось получить вопросы AI-агента.",
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadQuestions();
  }, []);

  const currentQuestion = questions[currentIndex];
  const selectedOptionId = currentQuestion
    ? answers[currentQuestion.id]
    : undefined;
  const isLastQuestion = questions.length > 0 && currentIndex === questions.length - 1;
  const progress = questions.length
    ? ((currentIndex + 1) / questions.length) * 100
    : 0;

  function handleSelect(optionId: string) {
    if (!currentQuestion) {
      return;
    }
    setAnswers((previous) => ({
      ...previous,
      [currentQuestion.id]: optionId,
    }));
    setError(null);
  }

  function handleBack() {
    if (currentIndex === 0 || submitting) {
      return;
    }
    setError(null);
    setCurrentIndex((index) => index - 1);
  }

  async function handleNext() {
    if (!currentQuestion || submitting) {
      return;
    }
    if (!selectedOptionId) {
      setError("Выберите вариант ответа.");
      return;
    }

    setError(null);

    if (!isLastQuestion) {
      setCurrentIndex((index) => index + 1);
      return;
    }

    const payload: OnboardingAnswer[] = questions.map((question) => ({
      question_id: question.id,
      option_id: answers[question.id] ?? "",
    }));
    if (payload.some((answer) => !answer.option_id)) {
      setError("Ответьте на все вопросы, чтобы определить уровень.");
      return;
    }

    setSubmitting(true);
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
      <section className="card onboarding-card">
        <div className="onboarding-head">
          <span className="badge">AI-агент · знакомство</span>
        </div>
        <p className="muted">AI-агент готовит вопросы...</p>
      </section>
    );
  }

  if (error && questions.length === 0) {
    return (
      <section className="card onboarding-card">
        <div className="onboarding-head">
          <span className="badge">AI-агент · знакомство</span>
        </div>
        <p className="error">{error}</p>
        <button className="primary" type="button" onClick={() => void loadQuestions()}>
          Повторить
        </button>
      </section>
    );
  }

  if (result) {
    return (
      <section className="card onboarding-card" aria-live="polite">
        <div className="onboarding-result">
          <span className="badge">AI-агент · результат</span>
          <p className="muted">Ваш стартовый уровень</p>
          <p className="result-level">{result.level}</p>
          <p>{result.message}</p>
          <p className="muted">
            Правильных ответов: {result.score} из {result.total}
          </p>
          {error && <p className="error">{error}</p>}
          <button
            className="primary"
            type="button"
            onClick={() => void handleStart()}
            disabled={starting}
          >
            {starting ? "Загрузка..." : "Начать обучение"}
          </button>
        </div>
      </section>
    );
  }

  if (!currentQuestion) {
    return (
      <section className="card onboarding-card">
        <p className="error">AI-агент не вернул вопросы.</p>
        <button className="primary" type="button" onClick={() => void loadQuestions()}>
          Повторить
        </button>
      </section>
    );
  }

  return (
    <section className="card onboarding-card">
      <div className="onboarding-head">
        <div>
          <span className="badge">AI-агент · знакомство</span>
          <h1>Определим ваш уровень</h1>
        </div>
        <span className="muted">
          {currentIndex + 1} / {questions.length}
        </span>
      </div>

      <p className="muted">
        Ответьте на несколько вопросов — агент подберёт слова под ваш уровень.
      </p>

      <div
        className="onboarding-progress"
        role="progressbar"
        aria-label="Прогресс онбординга"
        aria-valuemin={1}
        aria-valuemax={questions.length}
        aria-valuenow={currentIndex + 1}
      >
        <div
          className="onboarding-progress-bar"
          style={{ width: `${progress}%` }}
        />
      </div>

      <p className="onboarding-question">{currentQuestion.prompt}</p>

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
              className={`option${isSelected ? " option-selected" : ""}`}
              type="button"
              role="radio"
              aria-checked={isSelected}
              onClick={() => handleSelect(option.id)}
            >
              {option.text}
            </button>
          );
        })}
      </div>

      {error && <p className="error">{error}</p>}

      <div className="onboarding-actions">
        <button
          className="secondary"
          type="button"
          onClick={handleBack}
          disabled={currentIndex === 0 || submitting}
        >
          Назад
        </button>
        <button
          className="primary"
          type="button"
          onClick={() => void handleNext()}
          disabled={!selectedOptionId || submitting}
        >
          {submitting
            ? "Определяем..."
            : isLastQuestion
              ? "Определить уровень"
              : "Далее"}
        </button>
      </div>
    </section>
  );
}

export default OnboardingScreen;
