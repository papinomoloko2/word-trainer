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
  TargetIcon,
} from "./Icons";

interface HomeScreenProps {
  progress: Progress;
  words: Word[];
  canStart: boolean;
}

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 6) return "Доброй ночи";
  if (hour < 12) return "Доброе утро";
  if (hour < 18) return "Добрый день";
  return "Добрый вечер";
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
            <span>{greeting()}</span>
            {progress.level && (
              <span
                className={`level-pill level-${progress.level.toLowerCase()}`}
              >
                Уровень {progress.level}
              </span>
            )}
          </div>

          <h1 className="home-title">
            Продолжим
            <br />
            <em>английский?</em>
          </h1>
          <p className="home-lead">
            Короткая сессия на 10 слов — около двух минут. Прогресс сохраняется
            после каждого ответа, а сложные слова возвращаются в практику.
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
              <PracticeIcon />
              Практика
            </Link>
          </div>

          <div className="home-progress-strip">
            <div className="home-progress-meta">
              <span>
                Изучено {progress.studied_words} из {progress.total_words} слов
              </span>
              <strong>{progress.percent}%</strong>
            </div>
            <div className="home-progress-track" aria-hidden="true">
              <span
                className="home-progress-fill"
                style={{ width: `${progress.percent}%` }}
              />
            </div>
          </div>
        </div>

        {wordOfDay && (
          <aside className="word-of-day-card" aria-label="Слово дня">
            <div className="word-of-day-top">
              <span className="quick-kicker">Слово дня</span>
              <span
                className={`level-pill level-${wordOfDay.level.toLowerCase()}`}
              >
                {wordOfDay.level}
              </span>
            </div>
            <div className="word-of-day-body">
              <div className="word-of-day-row">
                <strong>{wordOfDay.en}</strong>
                <SpeakerButton
                  size="sm"
                  text={wordOfDay.en}
                  label={`Прослушать ${wordOfDay.en}`}
                />
              </div>
              <p className="word-of-day-translation">{wordOfDay.ru}</p>
            </div>
            <div className="word-of-day-footer">
              <Link className="word-of-day-link" to="/dictionary">
                Открыть в словаре
                <ArrowRightIcon />
              </Link>
            </div>
          </aside>
        )}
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

      <section className="quick-grid" aria-label="Разделы">
        <Link className="quick-card quick-card-practice" to="/practice">
          <div className="quick-card-head">
            <span className="quick-icon">
              <PracticeIcon />
            </span>
            <span className="quick-kicker">ИИ-агент</span>
            <ArrowRightIcon className="quick-arrow" />
          </div>
          <div className="quick-copy">
            <strong>Практика в контексте</strong>
            <span>10 заданий: пропуски, сборка перевода и смысл по контексту</span>
          </div>
        </Link>

        <Link className="quick-card" to="/dictionary">
          <div className="quick-card-head">
            <span className="quick-icon">
              <BookIcon />
            </span>
            <span className="quick-kicker">20 000 слов</span>
            <ArrowRightIcon className="quick-arrow" />
          </div>
          <div className="quick-copy">
            <strong>Словарь</strong>
            <span>Поиск по-русски и по-английски, транскрипция и озвучка</span>
          </div>
        </Link>
      </section>
    </div>
  );
}

export default HomeScreen;
