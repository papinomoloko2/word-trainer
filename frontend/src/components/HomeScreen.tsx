import { useMemo } from "react";
import { Link } from "react-router-dom";

import type { Progress, Word } from "../types";
import SpeakerButton from "./SpeakerButton";
import {
  ArrowRightIcon,
  BookIcon,
  ChartIcon,
  FlameIcon,
  PracticeIcon,
  SparklesIcon,
  TargetIcon,
} from "./Icons";

interface HomeScreenProps {
  progress: Progress;
  words: Word[];
  canStart: boolean;
}

const RADIUS = 54;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 6) return "Доброй ночи";
  if (hour < 12) return "Доброе утро";
  if (hour < 18) return "Добрый день";
  return "Добрый вечер";
}

function ProgressRing({ percent }: { percent: number }) {
  const offset = CIRCUMFERENCE * (1 - Math.min(100, Math.max(0, percent)) / 100);

  return (
    <div className="progress-ring" aria-label={`Прогресс ${percent}%`}>
      <svg viewBox="0 0 128 128" aria-hidden="true">
        <circle
          className="progress-ring-track"
          cx="64"
          cy="64"
          r={RADIUS}
          fill="none"
        />
        <circle
          className="progress-ring-value"
          cx="64"
          cy="64"
          r={RADIUS}
          fill="none"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={offset}
        />
      </svg>
      <div className="progress-ring-copy">
        <strong>{percent}%</strong>
        <span>прогресс</span>
      </div>
    </div>
  );
}

function HomeScreen({ progress, words, canStart }: HomeScreenProps) {
  const wordOfDay = useMemo(() => {
    if (words.length === 0) {
      return null;
    }
    const day = Math.floor(Date.now() / 86_400_000);
    return words[day % words.length];
  }, [words]);

  return (
    <div className="page home-page">
      <section className="home-hero">
        <div className="home-hero-copy">
          <div className="home-eyebrow">
            <span className="eyebrow-dot" />
            {greeting()}
            {progress.level && (
              <span
                className={`level-pill level-${progress.level.toLowerCase()}`}
              >
                уровень {progress.level}
              </span>
            )}
          </div>

          <h1 className="home-title">
            Продолжим
            <br />
            английский?
          </h1>
          <p className="home-lead">
            Короткая сессия на 10 слов — это примерно две минуты. Прогресс
            сохраняется после каждого ответа.
          </p>

          <div className="home-actions">
            {canStart ? (
              <Link className="primary" to="/train">
                Продолжить обучение
                <ArrowRightIcon />
              </Link>
            ) : (
              <button className="primary" type="button" disabled>
                Продолжить обучение
              </button>
            )}
            <Link className="secondary" to="/practice">
              <SparklesIcon />
              Практика
            </Link>
          </div>

          <div className="home-footnote">
            <TargetIcon />
            <span>
              Изучено {progress.studied_words} из {progress.total_words} слов
            </span>
          </div>
        </div>

        <div className="home-hero-side">
          <ProgressRing percent={progress.percent} />
          <div className="home-goal">
            <span className="home-goal-label">Серия</span>
            <span className="home-goal-value">
              <FlameIcon />
              {progress.current_streak} дн.
            </span>
          </div>
        </div>
      </section>

      <section className="stats-row" aria-label="Краткая статистика">
        <article className="stat-card">
          <span className="stat-icon stat-icon-accent">
            <TargetIcon />
          </span>
          <div>
            <strong>
              {progress.studied_words}
              <span className="stat-total">/{progress.total_words}</span>
            </strong>
            <span className="stat-label">изучено слов</span>
          </div>
        </article>

        <article className="stat-card">
          <span className="stat-icon stat-icon-streak">
            <FlameIcon />
          </span>
          <div>
            <strong>{progress.current_streak}</strong>
            <span className="stat-label">
              {progress.current_streak === 1 ? "день подряд" : "дней подряд"}
            </span>
          </div>
        </article>

        <article className="stat-card">
          <span className="stat-icon stat-icon-success">
            <ChartIcon />
          </span>
          <div>
            <strong>{progress.correct_answers}</strong>
            <span className="stat-label">верных ответов</span>
          </div>
        </article>
      </section>

      <section className="quick-grid" aria-label="Быстрые действия">
        <Link className="quick-card quick-card-practice" to="/practice">
          <span className="quick-icon">
            <PracticeIcon />
          </span>
          <span className="quick-copy">
            <span className="quick-kicker">AI-агент</span>
            <strong>Практика</strong>
            <span>10 заданий: пропуски, перевод и смысл</span>
          </span>
          <ArrowRightIcon className="quick-arrow" />
        </Link>

        <Link className="quick-card" to="/dictionary">
          <span className="quick-icon">
            <BookIcon />
          </span>
          <span className="quick-copy">
            <span className="quick-kicker">20 000 слов</span>
            <strong>Словарь</strong>
            <span>Поиск по-русски и по-английски, озвучка</span>
          </span>
          <ArrowRightIcon className="quick-arrow" />
        </Link>

        {wordOfDay && (
          <article className="quick-card word-of-day">
            <div className="word-of-day-top">
              <span className="quick-kicker">Слово дня</span>
              <span
                className={`level-pill level-${wordOfDay.level.toLowerCase()}`}
              >
                {wordOfDay.level}
              </span>
            </div>
            <div className="word-of-day-row">
              <strong>{wordOfDay.en}</strong>
              <SpeakerButton
                size="sm"
                text={wordOfDay.en}
                label={`Прослушать ${wordOfDay.en}`}
              />
            </div>
            <span className="word-of-day-translation">{wordOfDay.ru}</span>
          </article>
        )}
      </section>
    </div>
  );
}

export default HomeScreen;
