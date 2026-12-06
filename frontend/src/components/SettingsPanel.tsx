import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";

import {
  useSettings,
  type ThemePreference,
  type UiSize,
} from "../hooks/useSettings";
import { CloseIcon, GearIcon } from "./Icons";

interface SettingsPanelProps {
  open: boolean;
  onClose: () => void;
}

const THEME_OPTIONS: Array<{ value: ThemePreference; label: string }> = [
  { value: "system", label: "Системная" },
  { value: "light", label: "Светлая" },
  { value: "dark", label: "Тёмная" },
];

const SIZE_OPTIONS: Array<{ value: UiSize; label: string; sample: string }> = [
  { value: "compact", label: "Компактный", sample: "Aa" },
  { value: "normal", label: "Обычный", sample: "Aa" },
  { value: "large", label: "Крупный", sample: "Aa" },
];

function SettingsPanel({ open, onClose }: SettingsPanelProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const { theme, size, setTheme, setSize, reset } = useSettings();

  useEffect(() => {
    if (!open) {
      return;
    }

    const previousFocus = document.activeElement as HTMLElement | null;
    const panel = panelRef.current;
    const focusable = panel?.querySelectorAll<HTMLElement>(
      'button, input, [href], [tabindex]:not([tabindex="-1"])',
    );
    focusable?.[0]?.focus();

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }

      if (event.key !== "Tab" || !panel) {
        return;
      }

      const items = Array.from(
        panel.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), [href], [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((item) => item.offsetParent !== null);

      if (items.length === 0) {
        return;
      }

      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus();
    };
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  return createPortal(
    <div className="settings-layer">
      <button
        className="settings-backdrop"
        type="button"
        aria-label="Закрыть настройки"
        onClick={onClose}
      />
      <div
        className="settings-panel"
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
      >
        <div className="settings-head">
          <div className="settings-heading">
            <span className="settings-icon" aria-hidden="true">
              <GearIcon />
            </span>
            <div>
              <h2 id="settings-title">Настройки</h2>
              <p>Сохранены на этом устройстве</p>
            </div>
          </div>
          <button
            className="icon-button settings-close"
            type="button"
            onClick={onClose}
            aria-label="Закрыть настройки"
          >
            <CloseIcon />
          </button>
        </div>

        <fieldset className="settings-group">
          <legend>Оформление</legend>
          <div className="segmented">
            {THEME_OPTIONS.map((option) => (
              <label
                key={option.value}
                className={`segment ${
                  theme === option.value ? "segment-active" : ""
                }`}
              >
                <input
                  type="radio"
                  name="theme"
                  value={option.value}
                  checked={theme === option.value}
                  onChange={() => setTheme(option.value)}
                />
                <span>{option.label}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="settings-group">
          <legend>Размер интерфейса</legend>
          <div className="segmented segmented-size">
            {SIZE_OPTIONS.map((option) => (
              <label
                key={option.value}
                className={`segment segment-size ${
                  size === option.value ? "segment-active" : ""
                }`}
              >
                <input
                  type="radio"
                  name="size"
                  value={option.value}
                  checked={size === option.value}
                  onChange={() => setSize(option.value)}
                />
                <span
                  className={`size-sample size-sample-${option.value}`}
                  aria-hidden="true"
                >
                  {option.sample}
                </span>
                <span className="size-label">{option.label}</span>
              </label>
            ))}
          </div>
          <div className="settings-preview" aria-hidden="true">
            <span className="settings-preview-dot" />
            <span>Пример текста в выбранном размере</span>
          </div>
        </fieldset>

        <button
          className="settings-reset"
          type="button"
          onClick={reset}
          disabled={theme === "system" && size === "normal"}
        >
          Сбросить настройки
        </button>
      </div>
    </div>,
    document.body,
  );
}

export default SettingsPanel;
