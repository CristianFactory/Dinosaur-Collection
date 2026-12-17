import type { CardDefinition, QuizOptionIndex, RarityId } from '@/src/core';
import type {
  DinosaurDiet,
  DinosaurMetadata,
  DinosaurQuestion,
  EstimatedRange,
  FossilContinent,
  GeologicalPeriod,
  QuestionDifficulty,
  ScientificEvidenceStatus,
} from '../types';

export type TrilingualText = {
  es: string;
  fr: string;
  en: string;
};

export interface DinosaurCatalogSeed {
  id: string;
  cardNumber: number;
  rarity: RarityId;
  scientificName: string;
  commonName: TrilingualText;
  geologicalPeriod: GeologicalPeriod;
  epochDetail: TrilingualText;
  ageMillionYears: string;
  diet: DinosaurDiet;
  lengthMeters: EstimatedRange | null;
  heightMeters: EstimatedRange | null;
  weightKg: EstimatedRange | null;
  habitat: TrilingualText;
  geographicRegion: TrilingualText;
  continents: readonly FossilContinent[];
  educationalSummary: TrilingualText;
  physicalCharacteristics: TrilingualText;
  extendedInfo: TrilingualText;
  curiosity: TrilingualText;
  descriptionYear: number;
  scientificSources: readonly string[];
  evidenceStatus: ScientificEvidenceStatus;
  scientificUncertaintyNote: TrilingualText;
  quiz: {
    difficulty: QuestionDifficulty;
    question: TrilingualText;
    options: readonly [
      TrilingualText,
      TrilingualText,
      TrilingualText,
      TrilingualText,
    ];
    correctIndex: QuizOptionIndex;
    explanation: TrilingualText;
  };
}

export const DINOSAUR_COLLECTION_ID = 'mesozoic_dinosaurs_01';

export function buildDinosaurEntry(seed: DinosaurCatalogSeed): {
  card: CardDefinition<DinosaurMetadata>;
  question: DinosaurQuestion;
} {
  const question: DinosaurQuestion = {
    id: `quiz_${seed.id}`,
    dinosaurId: seed.id,
    difficulty: seed.quiz.difficulty,
    question: seed.quiz.question,
    options: seed.quiz.options,
    correctIndex: seed.quiz.correctIndex,
    explanation: seed.quiz.explanation,
  };

  const card: CardDefinition<DinosaurMetadata> = {
    id: seed.id,
    collectionId: DINOSAUR_COLLECTION_ID,
    cardNumber: seed.cardNumber,
    rarity: seed.rarity,
    title: {
      es: seed.scientificName,
      fr: seed.scientificName,
      en: seed.scientificName,
    },
    subtitle: seed.commonName,
    imageAsset: `src/themes/dinosaurs/assets/cards/${seed.id}.webp`,
    educationalSummary: seed.educationalSummary,
    extendedInfo: seed.extendedInfo,
    curiosity: seed.curiosity,
    quiz: question,
    metadata: {
      scientificName: seed.scientificName,
      commonName: seed.commonName,
      geologicalPeriod: seed.geologicalPeriod,
      epochDetail: seed.epochDetail,
      ageMillionYears: seed.ageMillionYears,
      diet: seed.diet,
      lengthMeters: seed.lengthMeters,
      heightMeters: seed.heightMeters,
      weightKg: seed.weightKg,
      habitat: seed.habitat,
      geographicRegion: seed.geographicRegion,
      continents: seed.continents,
      physicalCharacteristics: seed.physicalCharacteristics,
      descriptionYear: seed.descriptionYear,
      scientificSources: seed.scientificSources,
      evidenceStatus: seed.evidenceStatus,
      scientificUncertaintyNote: seed.scientificUncertaintyNote,
    },
  };

  return { card, question };
}
