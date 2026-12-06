import { useCallback, useEffect, useRef, useState } from "react";

const ENGLISH_LANG = "en-US";

function speechSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    "SpeechSynthesisUtterance" in window
  );
}

let resolveActive: (() => void) | null = null;

function finishActive() {
  const resolve = resolveActive;
  resolveActive = null;
  resolve?.();
}

function pickEnglishVoice(): SpeechSynthesisVoice | null {
  if (!speechSupported()) {
    return null;
  }

  const voices = window.speechSynthesis.getVoices();
  const english = voices.filter((voice) =>
    voice.lang.toLowerCase().startsWith("en"),
  );
  if (english.length === 0) {
    return null;
  }

  const rank = (voice: SpeechSynthesisVoice): number => {
    const lang = voice.lang.toLowerCase().replace("_", "-");
    if (lang === "en-us" && voice.localService) {
      return 0;
    }
    if (lang === "en-us") {
      return 1;
    }
    if (lang.startsWith("en-gb") && voice.localService) {
      return 2;
    }
    if (lang.startsWith("en-gb")) {
      return 3;
    }
    return 4;
  };

  return [...english].sort((left, right) => rank(left) - rank(right))[0] ?? null;
}

export function stopSpeaking() {
  if (!speechSupported()) {
    return;
  }
  window.speechSynthesis.cancel();
  finishActive();
}

export function speakEnglish(text: string): Promise<void> {
  const value = text.trim();
  if (!speechSupported() || !value) {
    return Promise.resolve();
  }

  return new Promise((resolve) => {
    stopSpeaking();

    const utterance = new SpeechSynthesisUtterance(value);
    utterance.lang = ENGLISH_LANG;
    utterance.rate = 0.95;
    utterance.pitch = 1;

    const voice = pickEnglishVoice();
    if (voice) {
      utterance.voice = voice;
    }

    const done = () => {
      if (resolveActive === resolve) {
        resolveActive = null;
      }
      resolve();
    };

    resolveActive = resolve;
    utterance.onend = done;
    utterance.onerror = done;

    window.speechSynthesis.speak(utterance);
  });
}

export function useSpeech() {
  const [speaking, setSpeaking] = useState(false);
  const activeRef = useRef(false);

  useEffect(
    () => () => {
      if (activeRef.current) {
        stopSpeaking();
      }
    },
    [],
  );

  const speak = useCallback(async (text: string) => {
    if (!speechSupported()) {
      return;
    }
    activeRef.current = true;
    setSpeaking(true);
    try {
      await speakEnglish(text);
    } finally {
      activeRef.current = false;
      setSpeaking(false);
    }
  }, []);

  const stop = useCallback(() => {
    stopSpeaking();
  }, []);

  return { speak, stop, speaking, supported: speechSupported() };
}
