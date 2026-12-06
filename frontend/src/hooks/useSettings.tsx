import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export type ThemePreference = "system" | "light" | "dark";
export type UiSize = "compact" | "normal" | "large";

export interface Settings {
  theme: ThemePreference;
  size: UiSize;
}

interface SettingsContextValue extends Settings {
  resolvedTheme: "light" | "dark";
  setTheme: (theme: ThemePreference) => void;
  setSize: (size: UiSize) => void;
  reset: () => void;
}

const STORAGE_KEY = "word-trainer:settings:v1";
const DEFAULT_SETTINGS: Settings = { theme: "system", size: "normal" };
const THEME_COLORS = { light: "#f4f6fb", dark: "#080b16" } as const;

const SettingsContext = createContext<SettingsContextValue | null>(null);

function isTheme(value: unknown): value is ThemePreference {
  return value === "system" || value === "light" || value === "dark";
}

function isSize(value: unknown): value is UiSize {
  return value === "compact" || value === "normal" || value === "large";
}

function readSettings(): Settings {
  if (typeof window === "undefined") {
    return DEFAULT_SETTINGS;
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return DEFAULT_SETTINGS;
    }
    const parsed = JSON.parse(raw) as Partial<Settings>;
    return {
      theme: isTheme(parsed.theme) ? parsed.theme : DEFAULT_SETTINGS.theme,
      size: isSize(parsed.size) ? parsed.size : DEFAULT_SETTINGS.size,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function systemTheme(): "light" | "dark" {
  if (typeof window === "undefined" || !window.matchMedia) {
    return "light";
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function resolveTheme(theme: ThemePreference): "light" | "dark" {
  return theme === "system" ? systemTheme() : theme;
}

function applyToDocument(settings: Settings, resolved: "light" | "dark") {
  if (typeof document === "undefined") {
    return;
  }

  const root = document.documentElement;
  root.dataset.theme = resolved;
  root.dataset.size = settings.size;
  root.style.colorScheme = resolved;

  const meta = document.querySelector<HTMLMetaElement>(
    'meta[name="theme-color"]',
  );
  if (meta) {
    meta.content = THEME_COLORS[resolved];
  }
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(readSettings);
  const [resolvedTheme, setResolvedTheme] = useState<"light" | "dark">(() =>
    resolveTheme(settings.theme),
  );

  useEffect(() => {
    const nextResolved = resolveTheme(settings.theme);
    setResolvedTheme(nextResolved);
    applyToDocument(settings, nextResolved);

    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Storage can be unavailable in private mode; the app still works.
    }
  }, [settings]);

  useEffect(() => {
    if (settings.theme !== "system" || !window.matchMedia) {
      return;
    }

    const query = window.matchMedia("(prefers-color-scheme: dark)");
    const handleChange = () => {
      const next = query.matches ? "dark" : "light";
      setResolvedTheme(next);
      applyToDocument(settings, next);
    };

    query.addEventListener("change", handleChange);
    return () => query.removeEventListener("change", handleChange);
  }, [settings]);

  const setTheme = useCallback((theme: ThemePreference) => {
    setSettings((current) => ({ ...current, theme }));
  }, []);

  const setSize = useCallback((size: UiSize) => {
    setSettings((current) => ({ ...current, size }));
  }, []);

  const reset = useCallback(() => {
    setSettings(DEFAULT_SETTINGS);
  }, []);

  const value = useMemo<SettingsContextValue>(
    () => ({
      ...settings,
      resolvedTheme,
      setTheme,
      setSize,
      reset,
    }),
    [settings, resolvedTheme, setTheme, setSize, reset],
  );

  return (
    <SettingsContext.Provider value={value}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings(): SettingsContextValue {
  const context = useContext(SettingsContext);
  if (!context) {
    throw new Error("useSettings must be used inside SettingsProvider");
  }
  return context;
}
