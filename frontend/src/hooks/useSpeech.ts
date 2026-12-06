import { useCallback, useEffect, useRef, useState } from "react";

import { apiUrl } from "../api";

const ENGLISH_LANG = "en-US";
const SPEECH_ENDPOINT = apiUrl("/speech");

type ServerSpeechResult = "done" | "failed" | "cancelled";

interface ActiveSpeech {
  stop: () => void;
}

let active: ActiveSpeech | null = null;
let serverAvailable = true;

function browserSpeechSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    "SpeechSynthesisUtterance" in window
  );
}

function audioSupported(): boolean {
  return typeof Audio !== "undefined";
}

function finishActive() {
  const current = active;
  active = null;
  current?.stop();
}

if (typeof window !== "undefined") {
  void fetch(`${SPEECH_ENDPOINT}/status`)
    .then((response) => (response.ok ? response.json() : null))
    .then((data: { available?: boolean } | null) => {
      serverAvailable = Boolean(data?.available);
    })
    .catch(() => {
      serverAvailable = false;
    });
}

function pickEnglishVoice(): SpeechSynthesisVoice | null {
  if (!browserSpeechSupported()) {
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

function speakWithBrowser(value: string): Promise<void> {
  return new Promise((resolve) => {
    if (!browserSpeechSupported()) {
      resolve();
      return;
    }

    const utterance = new SpeechSynthesisUtterance(value);
    utterance.lang = ENGLISH_LANG;
    utterance.rate = 0.95;
    utterance.pitch = 1;

    const voice = pickEnglishVoice();
    if (voice) {
      utterance.voice = voice;
    }

    let settled = false;
    const settle = () => {
      if (settled) {
        return;
      }
      settled = true;
      if (active?.stop === stop) {
        active = null;
      }
      resolve();
    };
    const stop = () => {
      window.speechSynthesis.cancel();
      settle();
    };

    active = { stop };
    utterance.onend = settle;
    utterance.onerror = settle;

    window.speechSynthesis.speak(utterance);
  });
}

function speakWithServer(value: string): Promise<ServerSpeechResult> {
  return new Promise((resolve) => {
    if (!audioSupported()) {
      resolve("failed");
      return;
    }

    const audio = new Audio();
    audio.preload = "auto";
    audio.src = `${SPEECH_ENDPOINT}?text=${encodeURIComponent(value)}`;

    let settled = false;
    const settle = (result: ServerSpeechResult) => {
      if (settled) {
        return;
      }
      settled = true;
      if (active?.stop === stop) {
        active = null;
      }
      resolve(result);
    };
    const stop = () => {
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
      settle("cancelled");
    };

    active = { stop };
    audio.onended = () => settle("done");
    audio.onerror = () => settle("failed");

    // Called synchronously inside the click handler so mobile browsers keep
    // the user gesture while the MP3 is being fetched.
    void audio.play().catch(() => settle("failed"));
  });
}

export function stopSpeaking() {
  finishActive();
  if (browserSpeechSupported()) {
    window.speechSynthesis.cancel();
  }
}

export async function speakEnglish(text: string): Promise<void> {
  const value = text.trim();
  if (!value) {
    return;
  }

  stopSpeaking();

  if (serverAvailable && audioSupported()) {
    const result = await speakWithServer(value);
    if (result !== "failed") {
      return;
    }
    serverAvailable = false;
  }

  await speakWithBrowser(value);
}

export function useSpeech() {
  const [speaking, setSpeaking] = useState(false);
  const activeRef = useRef(false);
  const runRef = useRef(0);

  useEffect(
    () => () => {
      if (activeRef.current) {
        stopSpeaking();
      }
    },
    [],
  );

  const speak = useCallback(async (text: string) => {
    const run = ++runRef.current;
    activeRef.current = true;
    setSpeaking(true);
    try {
      await speakEnglish(text);
    } finally {
      if (runRef.current === run) {
        activeRef.current = false;
        setSpeaking(false);
      }
    }
  }, []);

  const stop = useCallback(() => {
    stopSpeaking();
  }, []);

  return {
    speak,
    stop,
    speaking,
    supported: audioSupported() || browserSpeechSupported(),
  };
}
