import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { searchDictionary } from "../api";
import type { DictionaryEntry } from "../types";
import SpeakerButton from "./SpeakerButton";
import {
  BookIcon,
  CloseIcon,
  SearchIcon,
  SparklesIcon,
} from "./Icons";

const RECENT_KEY = "word-trainer:recent-searches:v1";
const SUGGESTIONS = ["яблоко", "apple", "дом", "friend", "вода"];

function readRecent(): string[] {
  try {
    const raw = window.localStorage.getItem(RECENT_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed
      .filter(
        (item): item is string =>
          typeof item === "string" && Boolean(item.trim()),
      )
      .slice(0, 5);
  } catch {
    return [];
  }
}

function EntrySheet({
  entry,
  onClose,
}: {
  entry: DictionaryEntry;
  onClose: () => void;
}) {
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [onClose]);

  return createPortal(
    <div className="entry-sheet-layer">
      <button
        className="sheet-backdrop"
        type="button"
        aria-label="Закрыть карточку слова"
        onClick={onClose}
      />
      <aside
        className="entry-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="entry-title"
      >
        <div className="entry-sheet-top">
          <span className="entry-sheet-kicker">
            <BookIcon /> Словарь
          </span>
          <button
            className="icon-button"
            type="button"
            onClick={onClose}
            aria-label="Закрыть"
            autoFocus
          >
            <CloseIcon />
          </button>
        </div>

        <div className="entry-sheet-word">
          <h2 id="entry-title">{entry.en}</h2>
          <SpeakerButton
            text={entry.en}
            label={`Прослушать ${entry.en}`}
            showLabel
            labelText="Прослушать"
          />
        </div>

        <div className="entry-sheet-meta">
          {entry.transcription && (
            <span className="transcription">{entry.transcription}</span>
          )}
          {entry.level && (
            <span className={`level-pill level-${entry.level.toLowerCase()}`}>
              {entry.level}
            </span>
          )}
          {entry.pos && <span className="pos">{entry.pos}</span>}
        </div>

        <p className="entry-sheet-translation">{entry.ru}</p>

        <button className="secondary entry-sheet-close" type="button" onClick={onClose}>
          Закрыть
        </button>
      </aside>
    </div>,
    document.body,
  );
}

function DictionaryScreen() {
  const [query, setQuery] = useState("");
  const [entries, setEntries] = useState<DictionaryEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [recent, setRecent] = useState<string[]>(readRecent);
  const [selected, setSelected] = useState<DictionaryEntry | null>(null);
  const requestId = useRef(0);

  const trimmedQuery = query.trim();

  function remember(value: string) {
    const term = value.trim();
    if (!term) {
      return;
    }
    setRecent((current) => {
      const next = [term, ...current.filter((item) => item !== term)].slice(0, 5);
      try {
        window.localStorage.setItem(RECENT_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage failures.
      }
      return next;
    });
  }

  function chooseQuery(value: string) {
    remember(value);
    setQuery(value);
  }

  useEffect(() => {
    if (!trimmedQuery) {
      requestId.current += 1;
      setEntries([]);
      setError(null);
      setLoading(false);
      return;
    }

    const currentRequest = requestId.current + 1;
    requestId.current = currentRequest;
    setLoading(true);

    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      searchDictionary(trimmedQuery, controller.signal)
        .then((result) => {
          if (requestId.current !== currentRequest) {
            return;
          }
          setEntries(result);
          setError(null);
        })
        .catch((requestError: unknown) => {
          if (controller.signal.aborted || requestId.current !== currentRequest) {
            return;
          }
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Не удалось загрузить словарь.",
          );
        })
        .finally(() => {
          if (requestId.current === currentRequest) {
            setLoading(false);
          }
        });
    }, 250);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [trimmedQuery]);

  return (
    <div className="page dictionary-page">
      <section className="dictionary-header">
        <span className="eyebrow">
          <BookIcon /> 20 000 слов офлайн
        </span>
        <h1 className="dictionary-title">Словарь</h1>
        <p className="dictionary-lead">
          Ищите по-русски или по-английски. Озвучка — по кнопке, без
          автозапуска.
        </p>

        <div className="search-field">
          <SearchIcon className="search-icon" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                remember(query);
              }
            }}
            placeholder="Яблоко, apple, friend..."
            aria-label="Поиск по словарю"
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
          />
          {query && (
            <button
              className="search-clear"
              type="button"
              onClick={() => setQuery("")}
              aria-label="Очистить поиск"
            >
              <CloseIcon />
            </button>
          )}
        </div>

        {!trimmedQuery && (
          <div className="dictionary-chips">
            {recent.length > 0 && (
              <div className="chip-group">
                <span className="chip-label">Недавние</span>
                <div className="chip-row">
                  {recent.map((item) => (
                    <button
                      key={item}
                      className="suggestion"
                      type="button"
                      onClick={() => chooseQuery(item)}
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <div className="chip-group">
              <span className="chip-label">Попробуйте</span>
              <div className="chip-row">
                {SUGGESTIONS.map((item) => (
                  <button
                    key={item}
                    className="suggestion"
                    type="button"
                    onClick={() => chooseQuery(item)}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </section>

      <section className="dictionary-results" aria-live="polite">
        {!trimmedQuery ? (
          <div className="dictionary-empty">
            <span className="empty-icon">
              <SparklesIcon />
            </span>
            <h2>Начните вводить слово</h2>
            <p>
              Поиск понимает оба языка. Можно искать перевод, часть речи или
              просто вспомнить слово.
            </p>
          </div>
        ) : (
          <>
            <div className="section-heading">
              <h2>Результаты</h2>
              <span>{loading ? "Ищем..." : `${entries.length} слов`}</span>
            </div>

            {error ? (
              <p className="error">{error}</p>
            ) : loading && entries.length === 0 ? (
              <div className="dictionary-skeleton" aria-hidden="true">
                {[0, 1, 2].map((item) => (
                  <div className="skeleton-row" key={item}>
                    <span />
                    <span />
                  </div>
                ))}
              </div>
            ) : entries.length === 0 ? (
              <div className="dictionary-empty dictionary-empty-small">
                <h2>Ничего не нашли</h2>
                <p>
                  По запросу «{trimmedQuery}» пусто. Попробуйте другое слово или
                  проверьте раскладку.
                </p>
              </div>
            ) : (
              <ul className="dictionary-list">
                {entries.map((entry) => (
                  <li className="dict-row" key={entry.en}>
                    <button
                      className="dict-row-main"
                      type="button"
                      onClick={() => {
                        remember(trimmedQuery);
                        setSelected(entry);
                      }}
                    >
                      <span className="dict-word-line">
                        <strong>{entry.en}</strong>
                        {entry.transcription && (
                          <span className="transcription">
                            {entry.transcription}
                          </span>
                        )}
                        {entry.level && (
                          <span
                            className={`level-pill level-${entry.level.toLowerCase()}`}
                          >
                            {entry.level}
                          </span>
                        )}
                      </span>
                      <span className="dict-translation">{entry.ru}</span>
                      {entry.pos && <span className="pos">{entry.pos}</span>}
                    </button>
                    <SpeakerButton
                      size="sm"
                      text={entry.en}
                      label={`Прослушать ${entry.en}`}
                    />
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </section>

      {selected && (
        <EntrySheet entry={selected} onClose={() => setSelected(null)} />
      )}
    </div>
  );
}

export default DictionaryScreen;
