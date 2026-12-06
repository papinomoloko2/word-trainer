import { useEffect, useRef, useState } from "react";

import { searchDictionary } from "../api";
import type { DictionaryEntry } from "../types";
import SpeakerButton from "./SpeakerButton";

function SearchIcon() {
  return (
    <svg
      className="search-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.6-3.6" />
    </svg>
  );
}

function DictionaryScreen() {
  const [query, setQuery] = useState("");
  const [entries, setEntries] = useState<DictionaryEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);

  const trimmedQuery = query.trim();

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
    <div className="page">
      <section className="dictionary-hero">
        <h1>Словарь</h1>
        <p className="muted">
          Англо-русский словарь на 20 000 слов. Ищите по-русски или
          по-английски — например, «яблоко» или «apple».
        </p>

        <div className="search-field">
          <SearchIcon />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Введите слово на русском или английском"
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
              ×
            </button>
          )}
        </div>
      </section>

      <section className="card dictionary-card" aria-live="polite">
        {!trimmedQuery && !loading ? (
          <div className="dictionary-empty">
            <h2>Начните вводить слово</h2>
            <p className="muted">
              Поиск понимает оба языка. Попробуйте:
            </p>
            <div className="dictionary-suggestions">
              {["яблоко", "apple", "дом", "friend", "вода"].map((sample) => (
                <button
                  key={sample}
                  className="suggestion"
                  type="button"
                  onClick={() => setQuery(sample)}
                >
                  {sample}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <>
            <div className="section-header">
              <h2>Результаты поиска</h2>
              <span className="muted">
                {loading ? "Ищем..." : `${entries.length} слов`}
              </span>
            </div>

            {error ? (
              <p className="error">{error}</p>
            ) : loading && entries.length === 0 ? (
              <p className="muted">Загрузка...</p>
            ) : entries.length === 0 ? (
              <p className="muted">
                Ничего не найдено по запросу «{trimmedQuery}». Попробуйте другое
                слово.
              </p>
            ) : (
              <ul className="word-list dictionary-list">
                {entries.map((entry) => (
                  <li className="word-row dictionary-row" key={entry.en}>
                    <div className="dictionary-main">
                      <div className="dictionary-headword">
                        <strong>{entry.en}</strong>
                        <SpeakerButton
                          size="sm"
                          text={entry.en}
                          label={`Прослушать ${entry.en}`}
                        />
                        {entry.transcription && (
                          <span className="transcription">
                            {entry.transcription}
                          </span>
                        )}
                        {entry.level && (
                          <span
                            className={`level level-${entry.level.toLowerCase()}`}
                          >
                            {entry.level}
                          </span>
                        )}
                      </div>
                      <span className="dictionary-translation">
                        {entry.ru}
                      </span>
                    </div>
                    {entry.pos && <span className="pos">{entry.pos}</span>}
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </section>
    </div>
  );
}

export default DictionaryScreen;
