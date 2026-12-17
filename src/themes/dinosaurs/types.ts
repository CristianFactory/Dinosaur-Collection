import type { CardQuizQuestion, LocalizedText } from '@/src/core';

export type GeologicalPeriod = 'triassic' | 'jurassic' | 'cretaceous';

export type DinosaurDiet =
  | 'carnivore'
  | 'herbivore'
  | 'omnivore'
  | 'piscivore'
  | 'insectivore';

export type FossilContinent =
  | 'north_america'
  | 'south_america'
  | 'europe'
  | 'africa'
  | 'asia'
  | 'oceania'
  | 'antarctica';

export type ScientificEvidenceStatus =
  | 'fossil_direct'
  | 'estimated_partial'
  | 'active_debate';

export type QuestionDifficulty = 'easy' | 'medium' | 'hard';

export interface EstimatedRange {
  min: number;
  max: number;
  isApproximate: boolean;
}

export interface DinosaurMetadata {
  scientificName: string;
  commonName: LocalizedText;
  geologicalPeriod: GeologicalPeriod;
  epochDetail: LocalizedText;
  ageMillionYears: string;
  diet: DinosaurDiet;
  lengthMeters: EstimatedRange | null;
  heightMeters: EstimatedRange | null;
  weightKg: EstimatedRange | null;
  habitat: LocalizedText;
  geographicRegion: LocalizedText;
  continents: readonly FossilContinent[];
  physicalCharacteristics: LocalizedText;
  descriptionYear: number;
  scientificSources: readonly string[];
  evidenceStatus: ScientificEvidenceStatus;
  scientificUncertaintyNote: LocalizedText;
}

export interface DinosaurQuestion extends CardQuizQuestion {
  dinosaurId: string;
  difficulty: QuestionDifficulty;
}
