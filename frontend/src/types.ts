export type Level = "A1" | "A2" | "B1";

export interface Word {
  id: number;
  en: string;
  ru: string;
  level: Level;
}

export interface AnswerResponse {
  word_id: number;
  correct: boolean;
  correct_answer: string;
}

export interface Progress {
  studied_words: number;
  total_words: number;
  percent: number;
  current_streak: number;
  last_study_date: string | null;
  correct_answers: number;
  wrong_answers: number;
  mastery_threshold: number;
  onboarding_completed: boolean;
  level: Level | null;
}

export type AgentExerciseType =
  | "sentence"
  | "fill_blank"
  | "translation"
  | "multiple_choice"
  | "meaning_context"
  | "translate_choice";

export interface AgentExercise {
  type: AgentExerciseType;
  prompt: string;
  word: string | null;
  sentence: string | null;
  phrase: string | null;
  options: string[];
  tiles: string[];
  answer: string | null;
  hint: string | null;
  explanation: string | null;
  source: "mock" | "llm";
}

export interface PracticeSession {
  tasks: AgentExercise[];
  source: "llm" | "mock" | "mixed";
}

export interface AgentGenerateRequest {
  word: string;
  level: string;
  mistakes: string[];
}

export interface OnboardingOption {
  id: string;
  text: string;
}

export interface OnboardingQuestion {
  id: string;
  prompt: string;
  options: OnboardingOption[];
}

export interface OnboardingQuestionsResponse {
  questions: OnboardingQuestion[];
  source: "mock" | "llm";
}

export interface OnboardingAnswer {
  question_id: string;
  option_id: string;
}

export interface OnboardingResult {
  level: Level;
  score: number;
  total: number;
  message: string;
  source: "mock" | "llm";
}

export interface DictionaryEntry {
  en: string;
  ru: string;
  pos: string;
  transcription: string;
  level: Level | null;
}
