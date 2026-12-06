import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

import { generatePractice } from "../api";
import type { AgentExercise } from "../types";
import ExerciseTask from "./ExerciseTask";
import { ArrowLeftIcon, CheckIcon, SparklesIcon } from "./Icons";

type PracticeStatus = "loading" | "ready" | "error";

const SESSION_SIZE = 10;

function PracticeScreen() {
  const [tasks, setTasks] = useState<AgentExercise[]>([]);
  const [status, setStatus] = useState<PracticeStatus>("loading");
  const [error, setError] = useState<string | null>(null);
  const [index, setIndex] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [finished, setFinished] = useState(false);
  const requestId = useRef(0);

  const loadSession = useCallback(async () => {
    const request = requestId.current + 1;
    requestId.current = request;
    setStatus("loading");
    setError(null);
    setIndex(0);
    setCorrectCount(0);
    setFinished(false);

    try {
      const session = await generatePractice(SESSION_SIZE);
      if (requestId.current !== request) {
        return;
      }
      setTasks(session.tasks);
      setStatus("ready");
    } catch (requestError) {
      if (requestId.current !== request) {
        return;
      }
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Не удалось получить задания.",
      );
      setStatus("error");
    }
  }, []);

  useEffect(() => {
    void loadSession();
  }, [loadSession]);

  const total = tasks.length;
  const current = tasks[index];
  const progress = total > 0 ? Math.round((index / total) * 100) : 0;

  const handleAnswered = useCallback((correct: boolean) => {
    if (correct) {
      setCorrectCount((count) => count + 1);
    }
  }, []);

  const handleNext = useCallback(() => {
    if (index + 1 >= total) {
      setFinished(true);
      return;
    }
    setIndex((value) => value + 1);
  }, [index, total]);

  if (status === "loading") {
    return (
      <div className="page practice-page">
        <div className="practice-top">
          <Link className="icon-button" to="/" aria-label="На главную">
            <ArrowLeftIcon />
          </Link>
          <span className="practice-top-label">Практика</span>
        </div>
        <section className="focus-card practice-loading">
          <span className="loading-orb">
            <SparklesIcon />
          </span>
          <h1>Собираем задания</h1>
          <p>
            AI-агент подбирает упражнения под ваш уровень. Первая сессия может
            занять до 10 секунд.
          </p>
          <div className="skeleton-lines" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
        </section>
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className="page practice-page">
        <div className="practice-top">
          <Link className="icon-button" to="/" aria-label="На главную">
            <ArrowLeftIcon />
          </Link>
          <span className="practice-top-label">Практика</span>
        </div>
        <section className="focus-card empty-card">
          <p className="error">{error}</p>
          <div className="summary-actions">
            <button
              className="primary"
              type="button"
              onClick={() => void loadSession()}
            >
              Повторить
            </button>
            <Link className="secondary" to="/">
              На главную
            </Link>
          </div>
        </section>
      </div>
    );
  }

  if (finished) {
    const percent = total > 0 ? Math.round((correctCount / total) * 100) : 0;
    return (
      <div className="page practice-page">
        <section className="session-summary practice-summary">
          <div
            className="summary-ring"
            style={{ ["--summary-value" as string]: `${percent}` }}
            aria-label={`Точность ${percent}%`}
          >
            <div className="summary-ring-inner">
              <strong>{percent}%</strong>
              <span>точность</span>
            </div>
          </div>
          <div className="summary-copy">
            <span className="eyebrow">Практика завершена</span>
            <h1>{percent >= 80 ? "Отличный результат" : "Есть над чем поработать"}</h1>
            <p>
              {percent >= 80
                ? "Задания этого уровня идут уверенно. Можно переходить к новой сессии."
                : percent >= 50
                  ? "Хороший прогресс. Повторите сессию, чтобы закрепить материал."
                  : "Загляните в словарь и попробуйте ещё раз — станет заметно легче."}
            </p>
          </div>

          <div className="summary-stats">
            <div>
              <strong>{correctCount}</strong>
              <span>верно</span>
            </div>
            <div>
              <strong>{total - correctCount}</strong>
              <span>ошибок</span>
            </div>
            <div>
              <strong>{total}</strong>
              <span>заданий</span>
            </div>
          </div>

          <div className="summary-actions">
            <button
              className="primary"
              type="button"
              onClick={() => void loadSession()}
            >
              Ещё сессия
            </button>
            <Link className="secondary" to="/">
              На главную
            </Link>
          </div>
        </section>
      </div>
    );
  }

  if (!current) {
    return (
      <div className="page practice-page">
        <section className="focus-card empty-card">
          <p>Задания не сгенерировались.</p>
          <div className="summary-actions">
            <button
              className="primary"
              type="button"
              onClick={() => void loadSession()}
            >
              Попробовать снова
            </button>
            <Link className="secondary" to="/">
              На главную
            </Link>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="page practice-page">
      <div className="practice-top">
        <Link className="icon-button" to="/" aria-label="Выйти из практики">
          <ArrowLeftIcon />
        </Link>
        <div className="practice-top-meta">
          <span className="practice-top-label">Практика</span>
          <span className="practice-top-count">
            {index + 1} из {total}
          </span>
        </div>
        <span className="practice-score-badge">
          <CheckIcon /> {correctCount}
        </span>
      </div>

      <div
        className="session-progress practice-progress"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={index + 1}
        aria-label="Прогресс практики"
      >
        <div className="session-progress-bar" style={{ width: `${progress}%` }} />
      </div>

      <section className="focus-card practice-card">
        <ExerciseTask
          key={index}
          task={current}
          isLast={index + 1 >= total}
          onAnswered={handleAnswered}
          onNext={handleNext}
        />
      </section>
    </div>
  );
}

export default PracticeScreen;
