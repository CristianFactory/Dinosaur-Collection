import type { LocalizedText, QuizOptionIndex } from '@/src/core';
import { DINOSAUR_CATALOG_QUESTIONS } from './dinosaurs.data';
import type { DinosaurQuestion, QuestionDifficulty } from './types';

export interface DinosaurQuestionEvaluation {
  questionId: string;
  dinosaurId: string;
  selectedIndex: QuizOptionIndex;
  correctIndex: QuizOptionIndex;
  isCorrect: boolean;
  explanation: LocalizedText;
}

export const DINOSAUR_QUESTIONS: readonly DinosaurQuestion[] =
  DINOSAUR_CATALOG_QUESTIONS;

const QUESTIONS_BY_ID = new Map<string, DinosaurQuestion>(
  DINOSAUR_QUESTIONS.map((question) => [question.id, question]),
);

const QUESTIONS_BY_DINOSAUR_ID = new Map<string, DinosaurQuestion>(
  DINOSAUR_QUESTIONS.map((question) => [question.dinosaurId, question]),
);

export function getDinosaurQuestionById(
  questionId: string,
): DinosaurQuestion | undefined {
  return QUESTIONS_BY_ID.get(questionId);
}

export function getQuestionForDinosaur(
  dinosaurId: string,
): DinosaurQuestion | undefined {
  return QUESTIONS_BY_DINOSAUR_ID.get(dinosaurId);
}

export function getDinosaurQuestionsByDifficulty(
  difficulty: QuestionDifficulty,
): readonly DinosaurQuestion[] {
  return DINOSAUR_QUESTIONS.filter(
    (question) => question.difficulty === difficulty,
  );
}

/**
 * Pure offline answer evaluator for v1 educational quiz mode.
 * Intentionally grants zero economic/credit rewards.
 */
export function checkDinosaurQuestionAnswer(
  questionId: string,
  selectedIndex: QuizOptionIndex,
): DinosaurQuestionEvaluation {
  const question = QUESTIONS_BY_ID.get(questionId);
  if (!question) {
    throw new Error(`Unknown dinosaur question id: "${questionId}"`);
  }

  return {
    questionId: question.id,
    dinosaurId: question.dinosaurId,
    selectedIndex,
    correctIndex: question.correctIndex,
    isCorrect: selectedIndex === question.correctIndex,
    explanation: question.explanation,
  };
}
