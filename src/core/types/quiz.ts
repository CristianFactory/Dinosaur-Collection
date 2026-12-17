import type { LocalizedText } from './i18n';

export type QuizOptionIndex = 0 | 1 | 2 | 3;

export interface CardQuizQuestion {
  id: string;
  question: LocalizedText;
  options: readonly [LocalizedText, LocalizedText, LocalizedText, LocalizedText];
  correctIndex: QuizOptionIndex;
  explanation: LocalizedText;
}

export interface QuizProgressEntry {
  cardId: string;
  answeredCorrectly: boolean;
  attempts: number;
  lastAttemptedAt: number;
}
