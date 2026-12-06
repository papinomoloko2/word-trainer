import { useMemo, useRef, useState } from "react";

import { generateAgentExercise, submitAnswer } from "../api";
import type { AgentExercise, AnswerResponse, Word } from "../types";
import SpeakerButton from "./SpeakerButton";

interface TrainingScreenProps {
  words: Word[];
  onFinished: () => Promise<void>;
}

type AgentStatus = "idle" | "loading" | "error";

interface AnswerOption {
  id: number;
  text: string;
}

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

function TrainingScreen({ words, onFinished }: TrainingScreenProps) {
  const [queue] = useState(() => shuffle(words));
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
  const mistakesRef = useRef<string[]>([]);
  const agentRequestId = useRef(0);

  const currentWord = queue[currentIndex];
  const isLastWord = currentIndex === queue.length - 1;
  const answerOptions = useMemo(
    () => (currentWord ? buildAnswerOptions(currentWord, queue) : []),
    [currentWord, queue],
  );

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

  function handleNext() {
    if (isLastWord) {
      setFinished(true);
      return;
    }

    agentRequestId.current += 1;
    setCurrentIndex((index) => index + 1);
    setAnswer("");
    setFeedback(null);
    setError(null);
    setAgentExercise(null);
    setAgentStatus("idle");
  }

  async function handleFinish() {
    await onFinished();
  }

  if (finished) {
    return (
      <section className="card summary">
        <h1>Тренировка завершена</h1>
        <p className="muted">
          Верно: {correctCount} · Ошибок: {wrongCount}
        </p>
        <div className="summary-actions">
          <button
            className="primary"
            type="button"
            onClick={() => void handleFinish()}
          >
            На главную
          </button>
        </div>
      </section>
    );
  }

  if (!currentWord) {
    return (
      <section className="card">
        <p>Нет слов для тренировки.</p>
        <button
          className="primary"
          type="button"
          onClick={() => void handleFinish()}
        >
          На главную
        </button>
      </section>
    );
  }

  return (
    <section className="card training-card">
      <div className="training-meta">
        <span>
          Слово {currentIndex + 1} из {queue.length}
        </span>
        <span>
          Верно: {correctCount} · Ошибок: {wrongCount}
        </span>
      </div>

      <div className="prompt-row">
        <p className="prompt">{currentWord.en}</p>
        <SpeakerButton text={currentWord.en} label="Прослушать слово" />
      </div>
      <p className="muted">Выберите перевод на русский.</p>

      <div className="answer-form">
        <div className="answer-options" role="group" aria-label="Варианты перевода">
          {answerOptions.map((option) => {
            const optionClassName = [
              "option",
              "answer-option",
              answer === option.text ? "option-selected" : "",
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
                disabled={Boolean(feedback) || submitting}
                onClick={() => void handleAnswer(option.text)}
              >
                {option.text}
              </button>
            );
          })}
        </div>

        {submitting && (
          <p className="muted" role="status">
            Проверяем...
          </p>
        )}

        {error && <p className="error">{error}</p>}
      </div>

      {feedback && (
        <div
          className={`feedback ${
            feedback.correct ? "feedback-correct" : "feedback-wrong"
          }`}
        >
          <strong>{feedback.correct ? "Верно!" : "Неверно."}</strong>
          <span>
            {feedback.correct
              ? `Перевод: ${feedback.correct_answer}`
              : `Правильный ответ: ${feedback.correct_answer}`}
          </span>
        </div>
      )}

      {agentStatus === "loading" && (
        <div className="agent-card">
          <p className="muted">AI-агент готовит упражнение...</p>
        </div>
      )}

      {agentStatus === "error" && (
        <div className="agent-card">
          <p className="error">
            Не удалось получить упражнение от AI-агента. Тренировка продолжится.
          </p>
        </div>
      )}

      {agentExercise && (
        <div className="agent-card">
          <div className="section-header">
            <h2>Упражнение от AI-агента</h2>
            <span className="badge">{agentExercise.source}</span>
          </div>
          <p>{agentExercise.prompt}</p>
          {agentExercise.hint && (
            <p className="muted">{agentExercise.hint}</p>
          )}
        </div>
      )}

      {feedback && (
        <div className="training-actions">
          <button className="primary" type="button" onClick={handleNext}>
            {isLastWord ? "Завершить" : "Следующее"}
          </button>
        </div>
      )}
    </section>
  );
}

export default TrainingScreen;
