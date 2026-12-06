import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { generateAgentExercise, submitAnswer } from "../api";
import type { AgentExercise, AnswerResponse, Word } from "../types";
import SpeakerButton from "./SpeakerButton";
import { CheckIcon, CloseIcon, SparklesIcon } from "./Icons";

interface TrainingScreenProps {
  words: Word[];
  onFinished: () => Promise<void>;
  onExit: () => void;
}

type AgentStatus = "idle" | "loading" | "error";

interface AnswerOption {
  id: number;
  text: string;
}

const SESSION_SIZE = 10;
const CORRECT_DELAY = 900;
const WRONG_DELAY = 2400;

function shuffle<T>(items: T[]): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [result[index], result[swapIndex]] = [result[swapIndex], result[index]];
  }
  return result;
}

function buildAnswerOptions(word: Word, words: Word[]): AnswerOption[] {
  const usedTranslations = new Set([word.ru]);
  const sameLevel: Word[] = [];
  const otherLevels: Word[] = [];

  for (const candidate of shuffle(words)) {
    if (candidate.id === word.id || usedTranslations.has(candidate.ru)) {
      continue;
    }

    usedTranslations.add(candidate.ru);
    if (candidate.level === word.level) {
      sameLevel.push(candidate);
    } else {
      otherLevels.push(candidate);
    }
  }

  const distractors = [...sameLevel, ...otherLevels].slice(0, 3);

  return shuffle([
    { id: word.id, text: word.ru },
    ...distractors.map((item) => ({ id: item.id, text: item.ru })),
  ]);
}

function TrainingScreen({ words, onFinished, onExit }: TrainingScreenProps) {
  const [round, setRound] = useState(0);
  const queue = useMemo(
    () => shuffle(words).slice(0, SESSION_SIZE),
    [words, round],
  );
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answer, setAnswer] = useState("");
  const [feedback, setFeedback] = useState<AnswerResponse | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [agentExercise, setAgentExercise] = useState<AgentExercise | null>(
    null,
  );
  const [agentStatus, setAgentStatus] = useState<AgentStatus>("idle");
  const [finished, setFinished] = useState(false);
  const [correctCount, setCorrectCount] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [wrongWords, setWrongWords] = useState<Word[]>([]);
  const mistakesRef = useRef<string[]>([]);
  const agentRequestId = useRef(0);
  const handleAnswerRef = useRef<(value: string) => void>(() => undefined);

  const currentWord = queue[currentIndex];
  const isLastWord = currentIndex === queue.length - 1;
  const answerOptions = useMemo(
    () => (currentWord ? buildAnswerOptions(currentWord, queue) : []),
    [currentWord, queue],
  );

  const advance = useCallback(() => {
    setCurrentIndex((index) => {
      if (index + 1 >= queue.length) {
        setFinished(true);
        return index;
      }
      return index + 1;
    });

    agentRequestId.current += 1;
    setAnswer("");
    setFeedback(null);
    setError(null);
    setAgentExercise(null);
    setAgentStatus("idle");
  }, [queue.length]);

  async function loadAgentExercise(word: Word): Promise<void> {
    const requestId = agentRequestId.current + 1;
    agentRequestId.current = requestId;
    setAgentStatus("loading");
    setAgentExercise(null);

    try {
      const exercise = await generateAgentExercise({
        word: word.en,
        level: word.level,
        mistakes: [...mistakesRef.current],
      });
      if (agentRequestId.current === requestId) {
        setAgentExercise(exercise);
        setAgentStatus("idle");
      }
    } catch {
      if (agentRequestId.current === requestId) {
        setAgentStatus("error");
      }
    }
  }

  async function handleAnswer(selectedAnswer: string) {
    if (!currentWord || feedback || submitting) {
      return;
    }

    setAnswer(selectedAnswer);
    setSubmitting(true);
    setError(null);

    try {
      const result = await submitAnswer(currentWord.id, selectedAnswer);
      setFeedback(result);

      if (result.correct) {
        setCorrectCount((count) => count + 1);
      } else {
        setWrongCount((count) => count + 1);
        setWrongWords((current) =>
          current.some((item) => item.id === currentWord.id)
            ? current
            : [...current, currentWord],
        );
        mistakesRef.current = [...mistakesRef.current, selectedAnswer];
        void loadAgentExercise(currentWord);
      }
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Не удалось проверить ответ.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  handleAnswerRef.current = (value) => {
    void handleAnswer(value);
  };

  useEffect(() => {
    if (!feedback) {
      return;
    }

    const delay = feedback.correct ? CORRECT_DELAY : WRONG_DELAY;
    const timer = window.setTimeout(advance, delay);
    return () => window.clearTimeout(timer);
  }, [feedback, advance]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }

      if (!feedback && !submitting) {
        const index = Number.parseInt(event.key, 10) - 1;
        const option = answerOptions[index];
        if (option) {
          event.preventDefault();
          handleAnswerRef.current(option.text);
        }
        return;
      }

      if (feedback && (event.key === "Enter" || event.key === " ")) {
        event.preventDefault();
        advance();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [answerOptions, feedback, submitting, advance]);

  async function handleFinish() {
    await onFinished();
  }

  function restart() {
    agentRequestId.current += 1;
    setRound((value) => value + 1);
    setCurrentIndex(0);
    setAnswer("");
    setFeedback(null);
    setSubmitting(false);
    setError(null);
    setAgentExercise(null);
    setAgentStatus("idle");
    setFinished(false);
    setCorrectCount(0);
    setWrongCount(0);
    setWrongWords([]);
    mistakesRef.current = [];
  }

  if (finished) {
    const total = correctCount + wrongCount;
    const percent = total > 0 ? Math.round((correctCount / total) * 100) : 0;

    return (
      <div className="page training-page">
        <section className="session-summary">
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
            <span className="eyebrow">Сессия завершена</span>
            <h1>{percent >= 80 ? "Отличная работа" : "Хороший шаг вперёд"}</h1>
            <p>
              Верно {correctCount} из {total}. Прогресс и ошибки уже сохранены.
            </p>
          </div>

          <div className="summary-stats">
            <div>
              <strong>{correctCount}</strong>
              <span>верно</span>
            </div>
            <div>
              <strong>{wrongCount}</strong>
              <span>ошибок</span>
            </div>
            <div>
              <strong>{queue.length}</strong>
              <span>слов</span>
            </div>
          </div>

          {wrongWords.length > 0 && (
            <div className="mistake-list">
              <div className="section-heading">
                <h2>Стоит повторить</h2>
                <span>{wrongWords.length}</span>
              </div>
              <ul>
                {wrongWords.map((word) => (
                  <li key={word.id}>
                    <div>
                      <strong>{word.en}</strong>
                      <span>{word.ru}</span>
                    </div>
                    <SpeakerButton
                      size="sm"
                      text={word.en}
                      label={`Прослушать ${word.en}`}
                    />
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="summary-actions">
            <button className="primary" type="button" onClick={restart}>
              Ещё 10 слов
            </button>
            <button
              className="secondary"
              type="button"
              onClick={() => void handleFinish()}
            >
              На главную
            </button>
          </div>
        </section>
      </div>
    );
  }

  if (!currentWord) {
    return (
      <div className="page training-page">
        <section className="focus-card empty-card">
          <p>Нет слов для тренировки.</p>
          <button
            className="primary"
            type="button"
            onClick={() => void handleFinish()}
          >
            На главную
          </button>
        </section>
      </div>
    );
  }

  const answered = Boolean(feedback);
  const progress = ((currentIndex + (answered ? 1 : 0)) / queue.length) * 100;

  return (
    <div className="page training-page">
      <div className="session-top">
        <button
          className="icon-button session-exit"
          type="button"
          onClick={onExit}
          aria-label="Выйти из тренировки"
        >
          <CloseIcon />
        </button>
        <div
          className="session-progress"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={queue.length}
          aria-valuenow={currentIndex + (answered ? 1 : 0)}
          aria-label="Прогресс тренировки"
        >
          <div className="session-progress-bar" style={{ width: `${progress}%` }} />
        </div>
        <span className="session-counter">
          {currentIndex + 1} / {queue.length}
        </span>
      </div>

      <section className="focus-card training-card">
        <div className="training-score">
          <span className="score-correct">
            <CheckIcon /> {correctCount}
          </span>
          <span className="score-wrong">× {wrongCount}</span>
        </div>

        <div className="word-block">
          <p className="word-label">Выберите перевод</p>
          <div className="word-row">
            <h1 className="word-display">{currentWord.en}</h1>
            <SpeakerButton
              text={currentWord.en}
              label="Прослушать слово"
              showLabel
              labelText="Прослушать"
              className="speaker-word"
            />
          </div>
        </div>

        <div className="answer-options" role="group" aria-label="Варианты перевода">
          {answerOptions.map((option, index) => {
            const pending = submitting && answer === option.text;
            const optionClassName = [
              "option",
              "answer-option",
              answered && answer === option.text ? "option-selected" : "",
              pending ? "option-pending" : "",
              feedback && option.text === feedback.correct_answer
                ? "option-correct"
                : "",
              feedback && answer === option.text && !feedback.correct
                ? "option-wrong"
                : "",
            ]
              .filter(Boolean)
              .join(" ");

            return (
              <button
                key={option.id}
                className={optionClassName}
                type="button"
                aria-pressed={answer === option.text}
                aria-keyshortcuts={`${index + 1}`}
                aria-busy={pending}
                disabled={answered || submitting}
                onClick={() => void handleAnswer(option.text)}
              >
                <span className="option-number">
                  {pending ? (
                    <span className="option-spinner" aria-hidden="true" />
                  ) : (
                    index + 1
                  )}
                </span>
                <span>{option.text}</span>
              </button>
            );
          })}
        </div>

        {error && <p className="error">{error}</p>}

        {feedback?.correct && (
          <p className="sr-only" role="status" aria-live="polite">
            Верно
          </p>
        )}

        {feedback && !feedback.correct && (
          <div className="feedback-toast" role="status" aria-live="polite">
            <span className="feedback-mark feedback-mark-wrong" aria-hidden="true">
              <CloseIcon />
            </span>
            <div className="feedback-copy">
              <strong>Неверно</strong>
              <span>Правильный ответ: {feedback.correct_answer}</span>
            </div>
            <button className="feedback-next" type="button" onClick={advance}>
              {isLastWord ? "Итоги" : "Дальше"}
            </button>
          </div>
        )}

        {agentStatus === "loading" && (
          <div className="agent-tip agent-tip-loading">
            <SparklesIcon />
            <span>AI-агент готовит подсказку...</span>
          </div>
        )}

        {agentStatus === "error" && (
          <div className="agent-tip">
            <SparklesIcon />
            <span>Подсказка агента сейчас недоступна.</span>
          </div>
        )}

        {agentExercise && (
          <div className="agent-tip">
            <SparklesIcon />
            <div>
              <strong>AI-агент</strong>
              <span>{agentExercise.prompt}</span>
              {agentExercise.hint && <small>{agentExercise.hint}</small>}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

export default TrainingScreen;
