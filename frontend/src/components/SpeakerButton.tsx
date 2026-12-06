import { useSpeech } from "../hooks/useSpeech";

interface SpeakerButtonProps {
  text: string;
  label?: string;
  size?: "sm" | "md";
  className?: string;
  showLabel?: boolean;
  labelText?: string;
}

function SpeakerButton({
  text,
  label = "Прослушать",
  size = "md",
  className = "",
  showLabel = false,
  labelText,
}: SpeakerButtonProps) {
  const { speak, speaking, supported } = useSpeech();

  if (!supported || !text.trim()) {
    return null;
  }

  return (
    <button
      className={[
        "speaker-button",
        `speaker-${size}`,
        showLabel ? "speaker-labeled" : "",
        speaking ? "speaker-active" : "",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      type="button"
      aria-label={label}
      title={label}
      onClick={() => void speak(text)}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M4 9.5v5a1 1 0 0 0 1 1h2.6L12 19V5L7.6 8.5H5a1 1 0 0 0-1 1Z" />
        <path d="M15.5 9a4.2 4.2 0 0 1 0 6" />
        <path d="M18.3 6.4a8 8 0 0 1 0 11.2" />
      </svg>
      {showLabel && <span>{labelText ?? "Прослушать"}</span>}
    </button>
  );
}

export default SpeakerButton;
