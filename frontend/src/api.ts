import type {
  AgentExercise,
  AgentGenerateRequest,
  AnswerResponse,
  DictionaryEntry,
  OnboardingAnswer,
  OnboardingQuestionsResponse,
  OnboardingResult,
  PracticeSession,
  Progress,
  Word,
} from "./types";

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? "/api").replace(
  /\/$/,
  "",
);

export function apiUrl(path: string): string {
  return `${API_BASE_URL}${path}`;
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options?.headers,
    },
  });

  if (!response.ok) {
    let message = `Ошибка запроса: ${response.status}`;
    try {
      const data = (await response.json()) as {
        detail?: string | Array<{ msg?: string }>;
      };
      if (typeof data.detail === "string") {
        message = data.detail;
      } else if (Array.isArray(data.detail) && data.detail[0]?.msg) {
        message = data.detail[0].msg;
      }
    } catch {
      // Keep the status-based message when the body is not JSON.
    }
    throw new Error(message);
  }

  return response.json() as Promise<T>;
}

export function fetchWords(): Promise<Word[]> {
  return request<Word[]>("/words");
}

export function fetchProgress(): Promise<Progress> {
  return request<Progress>("/progress");
}

export function searchDictionary(
  query: string,
  signal?: AbortSignal,
): Promise<DictionaryEntry[]> {
  const trimmed = query.trim();
  const path = trimmed
    ? `/dictionary?q=${encodeURIComponent(trimmed)}`
    : "/dictionary";
  return request<DictionaryEntry[]>(path, { signal });
}

export function submitAnswer(
  wordId: number,
  answer: string,
): Promise<AnswerResponse> {
  return request<AnswerResponse>("/answer", {
    method: "POST",
    body: JSON.stringify({ word_id: wordId, answer }),
  });
}

export function generateAgentExercise(
  payload: AgentGenerateRequest,
): Promise<AgentExercise> {
  return request<AgentExercise>("/agent/generate", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function generatePractice(count = 10): Promise<PracticeSession> {
  return request<PracticeSession>("/agent/practice", {
    method: "POST",
    body: JSON.stringify({ count }),
  });
}

export function fetchOnboardingQuestions(): Promise<OnboardingQuestionsResponse> {
  return request<OnboardingQuestionsResponse>("/agent/onboarding");
}

export function submitOnboarding(
  answers: OnboardingAnswer[],
): Promise<OnboardingResult> {
  return request<OnboardingResult>("/agent/onboarding", {
    method: "POST",
    body: JSON.stringify({ answers }),
  });
}
