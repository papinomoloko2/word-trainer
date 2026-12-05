import type { Progress } from "../types";

interface ProgressSummaryProps {
  progress: Progress;
}

function FlameIcon() {
  return (
    <svg
      className="flame-icon"
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id="flame-gradient" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0%" stopColor="#5b8cff" />
          <stop offset="55%" stopColor="#7c5cf6" />
          <stop offset="100%" stopColor="#9a5cf5" />
        </linearGradient>
      </defs>
      <path
        fill="url(#flame-gradient)"
        d="M12.6 1.6c.3 2.2-.5 3.7-1.6 5.1-1 1.3-2.2 2.4-3 3.9-.9 1.6-1.3 3.2-.9 5 .5 2.2 2.1 3.9 4.2 4.5 2.5.7 5.1-.3 6.5-2.3 1.6-2.2 1.6-5.1.3-7.4-.6-1.1-1.5-2-2.2-3-.5-.7-.8-1.5-.8-2.4 0-1.2.4-2.3 1.1-3.3-2 .3-3.3 1.3-4.1 2.6-.4-1-.4-2-.2-3z"
      />
    </svg>
  );
}

function ProgressSummary({ progress }: ProgressSummaryProps) {
  return (
    <section className="progress-grid" aria-label="Прогресс обучения">
      <div className="stat">
        <span className="stat-value">
          {progress.studied_words}/{progress.total_words}
        </span>
        <span
          className="stat-label"
          title={`Правильных ответов не меньше ${progress.mastery_threshold}`}
        >
          Изучено слов
        </span>
        <span className="stat-streak">
          <FlameIcon />
          Серия: {progress.current_streak} дн.
        </span>
      </div>

      <div className="stat">
        <span className="stat-value">{progress.percent}%</span>
        <span className="stat-label">Прогресс</span>
        <span className="stat-streak stat-streak-muted">
          {progress.correct_answers} верных ответов
        </span>
      </div>
    </section>
  );
}

export default ProgressSummary;
