import { useState, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";

import type { Progress } from "../types";
import SettingsPanel from "./SettingsPanel";
import {
  BookIcon,
  FlameIcon,
  GearIcon,
  HomeIcon,
  PracticeIcon,
} from "./Icons";

interface AppShellProps {
  children: ReactNode;
  progress: Progress | null;
}

const NAV_ITEMS = [
  { to: "/", label: "Главная", icon: HomeIcon },
  { to: "/practice", label: "Практика", icon: PracticeIcon },
  { to: "/dictionary", label: "Словарь", icon: BookIcon },
];

function isActive(pathname: string, to: string): boolean {
  return to === "/" ? pathname === "/" : pathname.startsWith(to);
}

function AppShell({ children, progress }: AppShellProps) {
  const location = useLocation();
  const [settingsOpen, setSettingsOpen] = useState(false);

  const isOnboarding = location.pathname === "/onboarding";
  const isHome = location.pathname === "/";
  const isFocusMode =
    location.pathname === "/train" || location.pathname === "/practice";
  const showNavigation = !isOnboarding && !isFocusMode;

  return (
    <div className="app">
      <header className={`app-header ${isHome ? "app-header-home" : ""}`}>
        <div className="header-inner">
          <Link className="brand" to="/" aria-label="Word Trainer — на главную">
            <span className="brand-mark" aria-hidden="true">
              W
            </span>
            <span className="brand-copy">
              <span className="brand-name">Word Trainer</span>
              <span className="brand-caption">английский каждый день</span>
            </span>
          </Link>

          {showNavigation && (
            <nav className="desktop-nav" aria-label="Основная навигация">
              {NAV_ITEMS.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`nav-link ${
                    isActive(location.pathname, item.to)
                      ? "nav-link-active"
                      : ""
                  }`}
                  aria-current={
                    isActive(location.pathname, item.to) ? "page" : undefined
                  }
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          )}

          <div className="header-actions">
            {progress && !isHome && (
              <span
                className="header-progress"
                aria-label={`Прогресс ${progress.percent}%`}
              >
                <span className="header-progress-track" aria-hidden="true">
                  <span
                    className="header-progress-fill"
                    style={{ width: `${progress.percent}%` }}
                  />
                </span>
                <span className="header-progress-value">
                  {progress.percent}%
                </span>
              </span>
            )}
            {progress?.level && (
              <span
                className={`level-chip level-${progress.level.toLowerCase()}`}
                title="Ваш уровень"
              >
                {progress.level}
              </span>
            )}
            {progress && progress.current_streak > 0 && (
              <span className="streak-chip" title="Серия дней подряд">
                <FlameIcon />
                {progress.current_streak}
              </span>
            )}
            <button
              className={`icon-button settings-button ${
                settingsOpen ? "icon-button-active" : ""
              }`}
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="Настройки"
              aria-expanded={settingsOpen}
              aria-haspopup="dialog"
            >
              <GearIcon />
            </button>
          </div>
        </div>
      </header>

      <main className={`app-main ${isFocusMode ? "app-main-focus" : ""}`}>
        {children}
      </main>

      {showNavigation && (
        <nav className="mobile-nav" aria-label="Мобильная навигация">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActive(location.pathname, item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`mobile-nav-link ${
                  active ? "mobile-nav-link-active" : ""
                }`}
                aria-current={active ? "page" : undefined}
              >
                <span className="mobile-nav-icon">
                  <Icon />
                </span>
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      )}

      <SettingsPanel
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  );
}

export default AppShell;
