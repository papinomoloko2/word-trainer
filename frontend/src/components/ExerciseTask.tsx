import { useEffect, useRef, useState } from "react";

import type { AgentExercise } from "../types";
import SpeakerButton from "./SpeakerButton";
import { CheckIcon, CloseIcon } from "./Icons";

const TITLES: Record<string, string> = {
  fill_blank: "Заполните пропуск",
  translation: "Соберите перевод",
  meaning_context: "Что это значит?",
  translate_choice: "Выберите перевод",
  multiple_choice: "Выберите ответ",
  sentence: "Упражнение",
};

const CORRECT_DELAY = 950;
const WRONG_DELAY = 2400;
const AUTO_CHECK_DELAY = 350;

function normalize(value: string): string {
  return value
    .toLowerCase()
    .replace(/ё/g, "е")
    .replace(/[^0-9a-zа-я]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function renderBlank(sentence: string) {
  const parts = sentence.split("___");
  return parts.map((part, index) => (
    <span key={index}>
      {part}
      {index < parts.length - 1 && (
        <span className="exercise-blank" aria-label="пропуск" />
      )}
    </span>
  ));
}

function renderPhrase(sentence: string, phrase: string | null) {
  if (!phrase) {
    return sentence;
  }

  const index = sentence.toLowerCase().indexOf(phrase.toLowerCase());
  if (index === -1) {
    return sentence;
  }

  return (
    <>
      {sentence.slice(0, index)}
      <mark className="phrase-highlight">
        {sentence.slice(index, index + phrase.length)}
      </mark>
      {sentence.slice(index + phrase.length)}
    </>
  );
}

interface ExerciseTaskProps {
  task: AgentExercise;
  isLast: boolean;
  onAnswered: (correct: boolean) => void;
  onNext: () => void;
}

function ExerciseTask({
  task,
  isLast,
  onAnswered,
  onNext,
}: ExerciseTaskProps) {
  const [selected, setSelected] = useState<string | null>(null);
  const [picked, setPicked] = useState<number[]>([]);
  const [checked, setChecked] = useState(false);
  const [correct, setCorrect] = useState(false);
  const onAnsweredRef = useRef(onAnswered);
  const onNextRef = useRef(onNext);

  onAnsweredRef.current = onAnswered;
  onNextRef.current = onNext;

  const expected = normalize(task.answer ?? "");
  const hasOptions = task.options.length > 0;
  const isTranslation = task.type === "translation";
  const title = TITLES[task.type] ?? "Упражнение";
  const builtTranslation = picked.map((index) => task.tiles[index]).join(" ");

  function handleOption(option: string) {
    if (checked) {
      return;
    }
    const isCorrect = normalize(option) === expected;
    setSelected(option);
    setChecked(true);
    setCorrect(isCorrect);
    onAnsweredRef.current(isCorrect);
  }

  function checkTranslation() {
    if (checked || picked.length === 0) {
      return;
    }
    const isCorrect = normalize(builtTranslation) === expected;
    setChecked(true);
    setCorrect(isCorrect);
    onAnsweredRef.current(isCorrect);
  }

  function pickTile(index: number) {
    if (checked || picked.includes(index)) {
      return;
    }
    setPicked((current) => [...current, index]);
  }

  function removeTile(index: number) {
    if (checked) {
      return;
    }
    setPicked((current) => current.filter((item) => item !== index));
  }

  useEffect(() => {
    if (!isTranslation || checked || picked.length === 0) {
      return;
    }
    if (normalize(builtTranslation) !== expected) {
      return;
    }

    const timer = window.setTimeout(() => {
      setChecked(true);
      setCorrect(true);
      onAnsweredRef.current(true);
    }, AUTO_CHECK_DELAY);

    return () => window.clearTimeout(timer);
  }, [isTranslation, checked, picked, builtTranslation, expected]);

  useEffect(() => {
    if (!checked) {
      return;
    }

    const delay = correct ? CORRECT_DELAY : WRONG_DELAY;
    const timer = window.setTimeout(() => onNextRef.current(), delay);
    return () => window.clearTimeout(timer);
  }, [checked, correct]);

  return (
    <div className="exercise-task">
      <div className="exercise-heading">
        <div>
          <span className="exercise-type">{title}</span>
          {task.hint && <p className="exercise-hint">{task.hint}</p>}
        </div>
        <span className="exercise-auto-hint">дальше автоматически</span>
      </div>

      {task.type === "translate_choice" && task.word && (
        <div className="exercise-word-row">
          <span className="exercise-word">{task.word}</span>
          <SpeakerButton
            text={task.word}
            label="Прослушать слово"
            showLabel
            labelText="Прослушать"
          />
        </div>
      )}

      {task.sentence && (
        <div className="exercise-sentence-row">
          <p className="exercise-sentence">
            {task.type === "fill_blank"
              ? renderBlank(task.sentence)
              : task.type === "meaning_context"
                ? renderPhrase(task.sentence, task.phrase)
                : task.sentence}
          </p>
          <SpeakerButton
            size="sm"
            text={task.sentence.replace(/_{2,}/g, ", ")}
            label="Прослушать предложение"
          />
        </div>
      )}

      {hasOptions && (
        <div
          className="exercise-options"
          role="group"
          aria-label="Варианты ответа"
        >
          {task.options.map((option, index) => {
            const isCorrect = normalize(option) === expected;
            const isPicked = selected === option;
            const className = [
              "option",
              "exercise-option",
              !checked && isPicked ? "option-selected" : "",
              checked && isCorrect ? "option-correct" : "",
              checked && isPicked && !correct ? "option-wrong" : "",
            ]
              .filter(Boolean)
              .join(" ");

            return (
              <button
                key={`${option}-${index}`}
                className={className}
                type="button"
                disabled={checked}
                onClick={() => handleOption(option)}
              >
                <span className="option-number">{index + 1}</span>
                <span>{option}</span>
              </button>
            );
          })}
        </div>
      )}

      {isTranslation && (
        <div className="word-builder">
          <div className="answer-line" aria-label="Собранный перевод">
            {picked.length === 0 ? (
              <span className="answer-line-placeholder">
                Нажимайте на слова ниже
              </span>
            ) : (
              picked.map((tileIndex) => (
                <button
                  key={`${tileIndex}-${task.tiles[tileIndex]}`}
                  className="tile tile-picked"
                  type="button"
                  onClick={() => removeTile(tileIndex)}
                  disabled={checked}
                >
                  {task.tiles[tileIndex]}
                </button>
              ))
            )}
          </div>

          <div className="word-bank">
            {task.tiles.map((tile, index) => {
              const used = picked.includes(index);
              return (
                <button
                  key={`${tile}-${index}`}
                  className={`tile ${used ? "tile-used" : ""}`}
                  type="button"
                  disabled={checked || used}
                  onClick={() => pickTile(index)}
                >
                  {tile}
                </button>
              );
            })}
          </div>

          {!checked && (
            <>
              <p className="translation-note">
                Соберите правильный порядок — проверка сработает сама.
              </p>
              <div className="exercise-actions">
                <button
                  className="secondary check-button"
                  type="button"
                  disabled={picked.length === 0}
                  onClick={checkTranslation}
                >
                  Проверить сейчас
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {checked && (
        <div
          className={`feedback-panel ${
            correct ? "feedback-panel-correct" : "feedback-panel-wrong"
          }`}
          role="status"
          aria-live="polite"
        >
          <span className="feedback-mark" aria-hidden="true">
            {correct ? <CheckIcon /> : <CloseIcon />}
          </span>
          <div className="feedback-copy">
            <strong>{correct ? "Верно!" : "Неверно"}</strong>
            {!correct && task.answer && (
              <span>Правильный ответ: {task.answer}</span>
            )}
            {task.explanation && <small>{task.explanation}</small>}
          </div>
          <button className="feedback-next" type="button" onClick={onNext}>
            {isLast ? "Итоги" : "Дальше"}
          </button>
        </div>
      )}

      {task.type === "sentence" && (
        <div className="exercise-actions">
          <button
            className="primary"
            type="button"
            onClick={() => {
              onAnsweredRef.current(true);
              onNextRef.current();
            }}
          >
            {isLast ? "Завершить" : "Дальше"}
          </button>
        </div>
      )}
    </div>
  );
}

export default ExerciseTask;
