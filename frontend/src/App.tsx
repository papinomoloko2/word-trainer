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
import AppShell from "./components/AppShell";
import DictionaryScreen from "./components/DictionaryScreen";
import HomeScreen from "./components/HomeScreen";
import OnboardingScreen from "./components/OnboardingScreen";
import PracticeScreen from "./components/PracticeScreen";
import TrainingScreen from "./components/TrainingScreen";
import type { OnboardingResult, Progress, Word } from "./types";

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
    window.scrollTo(0, 0);
  }, [location.pathname]);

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
    <AppShell progress={progress}>
      {loading ? (
        <div className="page app-loading">
          <div className="skeleton-hero" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
          <span className="sr-only">Загрузка...</span>
        </div>
      ) : error ? (
        <div className="page">
          <section className="focus-card empty-card">
            <p className="error">{error}</p>
            <button
              className="primary"
              type="button"
              onClick={() => void loadData()}
            >
              Повторить
            </button>
          </section>
        </div>
      ) : !progress ? (
        <div className="page">
          <section className="focus-card empty-card">
            <p>Нет данных о прогрессе.</p>
          </section>
        </div>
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
            element={<OnboardingScreen onComplete={handleOnboardingComplete} />}
          />
          <Route
            path="/"
            element={
              <HomeScreen
                progress={progress}
                words={words}
                canStart={words.length > 0}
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
                onExit={() => navigate("/")}
              />
            }
          />
          <Route
            path="*"
            element={
              <div className="page">
                <section className="focus-card empty-card">
                  <p>Страница не найдена.</p>
                  <Link className="primary" to="/">
                    На главную
                  </Link>
                </section>
              </div>
            }
          />
        </Routes>
      )}
    </AppShell>
  );
}

export default App;
