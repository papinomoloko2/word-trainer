import { useCallback, useEffect, useRef, useState } from "react";
import {
  Link,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";

import { fetchProgress, fetchWords } from "./api";
import DictionaryScreen from "./components/DictionaryScreen";
import OnboardingScreen from "./components/OnboardingScreen";
import PracticeScreen from "./components/PracticeScreen";
import ProgressSummary from "./components/ProgressSummary";
import TrainingScreen from "./components/TrainingScreen";
import type { OnboardingResult, Progress, Word } from "./types";

interface HomeScreenProps {
  progress: Progress;
  canStart: boolean;
  onStart: () => void;
}

function HomeScreen({ progress, canStart, onStart }: HomeScreenProps) {
  return (
    <div className="page">
      <section className="hero hero-main">
        <div className="hero-copy">
          <h1>Учите английские слова</h1>
          <p>
            Короткие тренировки, прогресс и дополнительные упражнения от
            AI-агента.
          </p>
          {progress.level && (
            <div className="hero-level">
              <span
                className={`level level-${progress.level.toLowerCase()}`}
              >
                Ваш уровень: {progress.level}
              </span>
            </div>
          )}

          <div className="hero-actions">
            <button
              className="primary"
              type="button"
              onClick={onStart}
              disabled={!canStart}
            >
              Учить
            </button>
            <Link to="/practice" className="secondary hero-secondary">
              Практика
            </Link>
            <Link to="/dictionary" className="secondary hero-secondary">
              Словарь
            </Link>
          </div>
        </div>

        <ProgressSummary progress={progress} />
      </section>
    </div>
  );
}

function App() {
  const [words, setWords] = useState<Word[]>([]);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();
  const location = useLocation();
  const firstRender = useRef(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [nextWords, nextProgress] = await Promise.all([
        fetchWords(),
        fetchProgress(),
      ]);
      setWords(nextWords);
      setProgress(nextProgress);
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Не удалось загрузить данные.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshProgress = useCallback(async () => {
    try {
      setProgress(await fetchProgress());
    } catch {
      // The training screen remains usable even if the summary refresh fails.
    }
  }, []);

  const handleOnboardingComplete = useCallback(
    async (_result: OnboardingResult) => {
      await loadData();
      navigate("/", { replace: true });
    },
    [loadData, navigate],
  );

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    if (location.pathname === "/") {
      void refreshProgress();
    }
  }, [location.pathname, refreshProgress]);

  return (
    <div className="app">
      <header className="app-header">
        <Link to="/" className="brand">
          Word Trainer
        </Link>
        <nav className="app-nav" aria-label="Основная навигация">
          <Link
            to="/"
            className={`nav-pill ${
              location.pathname === "/" ? "nav-pill-active" : ""
            }`}
          >
            Главная
          </Link>
          <Link
            to="/practice"
            className={`nav-pill ${
              location.pathname === "/practice" ? "nav-pill-active" : ""
            }`}
          >
            Практика
          </Link>
          <Link
            to="/dictionary"
            className={`nav-pill ${
              location.pathname === "/dictionary" ? "nav-pill-active" : ""
            }`}
          >
            Словарь
          </Link>
        </nav>
        <span className="badge">MVP · AI-агент</span>
      </header>

      <main>
        {loading ? (
          <p className="muted">Загрузка...</p>
        ) : error ? (
          <div className="card">
            <p className="error">{error}</p>
            <button
              className="primary"
              type="button"
              onClick={() => void loadData()}
            >
              Повторить
            </button>
          </div>
        ) : !progress ? (
          <p className="muted">Нет данных о прогрессе.</p>
        ) : !progress.onboarding_completed &&
          location.pathname !== "/onboarding" ? (
          <Navigate to="/onboarding" replace />
        ) : progress.onboarding_completed &&
          location.pathname === "/onboarding" ? (
          <Navigate to="/" replace />
        ) : (
          <Routes>
            <Route
              path="/onboarding"
              element={
                <OnboardingScreen onComplete={handleOnboardingComplete} />
              }
            />
            <Route
              path="/"
              element={
                <HomeScreen
                  progress={progress}
                  canStart={words.length > 0}
                  onStart={() => navigate("/train")}
                />
              }
            />
            <Route path="/dictionary" element={<DictionaryScreen />} />
            <Route path="/practice" element={<PracticeScreen />} />
            <Route
              path="/train"
              element={
                <TrainingScreen
                  words={words}
                  onFinished={async () => {
                    await refreshProgress();
                    navigate("/");
                  }}
                />
              }
            />
            <Route
              path="*"
              element={
                <p>
                  Страница не найдена. <Link to="/">На главную</Link>
                </p>
              }
            />
          </Routes>
        )}
      </main>
    </div>
  );
}

export default App;
