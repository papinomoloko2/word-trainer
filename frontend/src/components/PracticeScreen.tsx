import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

import { generatePractice } from "../api";
import type { AgentExercise } from "../types";
import ExerciseTask from "./ExerciseTask";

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

  function handleAnswered(correct: boolean) {
    if (correct) {
      setCorrectCount((count) => count + 1);
    }
  }

  function handleNext() {
    if (index + 1 >= total) {
      setFinished(true);
      return;
    }
    setIndex((value) => value + 1);
  }

  if (status === "loading") {
    return (
      <section className="card practice-card">
        <p className="exercise-title">Практика</p>
        <p className="muted">AI-агент готовит задания...</p>
        <p className="exercise-hint">
          Первая сессия может занять до 10 секунд: агент составляет банк
          упражнений, дальше они берутся из кэша.
        </p>
      </section>
    );
  }

  if (status === "error") {
    return (
      <section className="card practice-card">
        <p className="error">{error}</p>
        <div className="exercise-actions">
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
    );
  }

  if (finished) {
    const percent = total > 0 ? Math.round((correctCount / total) * 100) : 0;
    return (
      <section className="card practice-card practice-summary">
        <p className="exercise-title">Практика завершена</p>
        <p className="practice-score">
          {correctCount} из {total}
        </p>
        <div className="practice-progress" aria-hidden="true">
          <div
            className="practice-progress-bar"
            style={{ width: `${percent}%` }}
          />
        </div>
        <p className="muted">
          {percent >= 80
            ? "Отличный результат — задания этого уровня уже уверенно идут."
            : percent >= 50
              ? "Хороший прогресс. Повторите сессию, чтобы закрепить."
              : "Есть над чем поработать: попробуйте ещё раз и загляните в словарь."}
        </p>
        <div className="exercise-actions practice-summary-actions">
          <button
            className="primary"
            type="button"
            onClick={() => void loadSession()}
          >
            Ещё раз
          </button>
          <Link className="secondary" to="/">
            На главную
          </Link>
        </div>
      </section>
    );
  }

  if (!current) {
    return (
      <section className="card practice-card">
        <p className="muted">Задания не сгенерировались.</p>
        <div className="exercise-actions">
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
    );
  }

  return (
    <section className="card practice-card">
      <div className="practice-meta">
        <span>
          Задание {index + 1} из {total}
        </span>
        <span>Верно: {correctCount}</span>
      </div>

      <div
        className="practice-progress"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={index}
        aria-label="Прогресс практики"
      >
        <div className="practice-progress-bar" style={{ width: `${progress}%` }} />
      </div>

      <ExerciseTask
        key={index}
        task={current}
        isLast={index + 1 >= total}
        onAnswered={handleAnswered}
        onNext={handleNext}
      />
    </section>
  );
}

export default PracticeScreen;
