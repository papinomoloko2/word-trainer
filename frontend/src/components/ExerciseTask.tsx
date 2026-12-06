import { useState } from "react";

import type { AgentExercise } from "../types";
import SpeakerButton from "./SpeakerButton";

const TITLES: Record<string, string> = {
  fill_blank: "Заполните пропуск",
  translation: "Напишите на русском",
  meaning_context: "Прочитайте и выберите ответ",
  translate_choice: "Выберите перевод",
  multiple_choice: "Выберите ответ",
  sentence: "Упражнение",
};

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

  const expected = normalize(task.answer ?? "");
  const hasOptions = task.options.length > 0;
  const isTranslation = task.type === "translation";
  const title = TITLES[task.type] ?? "Упражнение";

  function handleOption(option: string) {
    if (checked) {
      return;
    }
    const isCorrect = normalize(option) === expected;
    setSelected(option);
    setChecked(true);
    setCorrect(isCorrect);
    onAnswered(isCorrect);
  }

  function checkTranslation() {
    if (checked || picked.length === 0) {
      return;
    }
    const built = picked.map((index) => task.tiles[index]).join(" ");
    const isCorrect = normalize(built) === expected;
    setChecked(true);
    setCorrect(isCorrect);
    onAnswered(isCorrect);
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

  return (
    <div className="exercise-task">
      <h2 className="exercise-title">{title}</h2>

      {task.type === "translate_choice" && task.word && (
        <div className="exercise-word-row">
          <span className="exercise-word">{task.word}</span>
          <SpeakerButton text={task.word} label="Прослушать слово" />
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
            text={task.sentence.replace(/_{2,}/g, ", ")}
            label="Прослушать предложение"
          />
        </div>
      )}

      {task.hint && <p className="exercise-hint">{task.hint}</p>}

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
              <span className="muted">Нажимайте на слова ниже</span>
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
            <div className="exercise-actions">
              <button
                className="primary"
                type="button"
                disabled={picked.length === 0}
                onClick={checkTranslation}
              >
                Проверить
              </button>
            </div>
          )}
        </div>
      )}

      {checked && (
        <div
          className={`feedback ${
            correct ? "feedback-correct" : "feedback-wrong"
          }`}
        >
          <strong>{correct ? "Верно!" : "Неверно."}</strong>
          {!correct && task.answer && (
            <span>Правильный ответ: {task.answer}</span>
          )}
          {task.explanation && <span>{task.explanation}</span>}
        </div>
      )}

      {task.type === "sentence" && (
        <div className="exercise-actions">
          <button
            className="primary"
            type="button"
            onClick={() => {
              onAnswered(true);
              onNext();
            }}
          >
            {isLast ? "Завершить" : "Дальше"}
          </button>
        </div>
      )}

      {checked && (
        <div className="exercise-actions">
          <button className="primary" type="button" onClick={onNext}>
            {isLast ? "Завершить" : "Дальше"}
          </button>
        </div>
      )}
    </div>
  );
}

export default ExerciseTask;
