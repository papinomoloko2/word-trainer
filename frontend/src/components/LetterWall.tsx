import { memo, useEffect, useRef, useState } from "react";

const WORDS = [
  "serendipity",
  "wanderlust",
  "eloquence",
  "ephemeral",
  "petrichor",
  "nevertheless",
  "remember",
  "courage",
  "whisper",
  "journey",
  "imagine",
  "language",
  "freedom",
  "harmony",
  "curious",
  "thunder",
  "lantern",
  "meadow",
  "Carpe diem",
  "once upon a time",
  "break a leg",
  "piece of cake",
  "practice",
  "knowledge",
  "breakfast",
  "friendship",
  "adventure",
  "brilliant",
  "midnight",
  "library",
  "silence",
  "horizon",
];

const ALPHABET = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
const FONT_REM = 1.3;
const LINE_HEIGHT = 1.08;
const MAX_WORDS = 9;
const SPAWN_EVERY = 700;
const LETTER_STAGGER = 85;

interface ActiveWord {
  id: number;
  row: number;
  start: number;
  text: string;
}

function randomInt(max: number): number {
  return Math.floor(Math.random() * max);
}

function randomLetters(count: number): string {
  let result = "";
  for (let index = 0; index < count; index += 1) {
    result += ALPHABET[randomInt(ALPHABET.length)];
  }
  return result;
}

function measureCharWidth(fontPx: number): number {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) {
    return fontPx * 0.5;
  }
  context.font = `${fontPx}px "IM Fell English", Georgia, serif`;
  return context.measureText(ALPHABET).width / ALPHABET.length || fontPx * 0.5;
}

function LetterWall() {
  const [rows, setRows] = useState<string[]>([]);
  const [visibleCols, setVisibleCols] = useState(0);
  const [words, setWords] = useState<ActiveWord[]>([]);
  const idRef = useRef(0);

  useEffect(() => {
    let cancelled = false;
    let resizeTimer: number | undefined;

    function build() {
      if (cancelled) {
        return;
      }
      const rootPx = parseFloat(
        getComputedStyle(document.documentElement).fontSize,
      );
      const fontPx = rootPx * FONT_REM;
      const charWidth = measureCharWidth(fontPx);
      const rowCount = Math.ceil(window.innerHeight / (fontPx * LINE_HEIGHT)) + 1;
      const colCount = Math.ceil(window.innerWidth / charWidth);
      setVisibleCols(colCount);
      setRows(
        Array.from({ length: rowCount }, () => randomLetters(colCount + 12)),
      );
      setWords([]);
    }

    build();
    void document.fonts?.ready.then(build);

    function handleResize() {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(build, 200);
    }

    window.addEventListener("resize", handleResize);
    return () => {
      cancelled = true;
      window.clearTimeout(resizeTimer);
      window.removeEventListener("resize", handleResize);
    };
  }, []);

  useEffect(() => {
    if (rows.length === 0 || visibleCols === 0) {
      return;
    }

    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    function spawn() {
      setWords((current) => {
        if (current.length >= MAX_WORDS) {
          return current;
        }
        const text = WORDS[randomInt(WORDS.length)];
        const row = randomInt(rows.length);
        const room = Math.max(1, visibleCols - text.length - 2);
        const start = 1 + randomInt(room);
        const overlaps = current.some(
          (word) =>
            (word.text === text) ||
            (Math.abs(word.row - row) <= 1 &&
              start < word.start + word.text.length + 3 &&
              word.start < start + text.length + 3),
        );
        if (overlaps) {
          return current;
        }
        idRef.current += 1;
        return [...current, { id: idRef.current, row, start, text }];
      });
    }

    if (reduceMotion) {
      for (let index = 0; index < 12; index += 1) {
        spawn();
      }
      return;
    }

    for (let index = 0; index < 4; index += 1) {
      spawn();
    }
    const interval = window.setInterval(spawn, SPAWN_EVERY);
    return () => window.clearInterval(interval);
  }, [rows, visibleCols]);

  function removeWord(id: number) {
    setWords((current) => current.filter((word) => word.id !== id));
  }

  return (
    <div className="letter-wall" aria-hidden="true">
      {rows.map((row, rowIndex) => {
        const rowWords = words
          .filter((word) => word.row === rowIndex)
          .sort((a, b) => a.start - b.start);

        const parts: Array<string | JSX.Element> = [];
        let cursor = 0;
        for (const word of rowWords) {
          parts.push(row.slice(cursor, word.start));
          const letters = Array.from(word.text);
          parts.push(
            <span key={word.id} className="wall-word">
              {letters.map((char, index) => (
                <span
                  key={index}
                  className="wall-letter"
                  style={{ animationDelay: `${index * LETTER_STAGGER}ms` }}
                  onAnimationEnd={
                    index === letters.length - 1
                      ? () => removeWord(word.id)
                      : undefined
                  }
                >
                  {char === " " ? "\u00a0" : char}
                </span>
              ))}
            </span>,
          );
          cursor = word.start + word.text.length;
        }
        parts.push(row.slice(cursor));

        return (
          <div key={rowIndex} className="wall-row">
            {parts}
          </div>
        );
      })}
    </div>
  );
}

export default memo(LetterWall);
