import type {
  DinosaurDiet,
  FossilContinent,
  GeologicalPeriod,
  QuestionDifficulty,
  ScientificEvidenceStatus,
} from '../types';

export interface DinosaurThemeLabels {
  appName: string;
  collectionName: string;
  collectionDescription: string;
  milestoneHalfTitle: string;
  milestoneHalfDescription: string;
  milestoneCompleteTitle: string;
  milestoneCompleteDescription: string;
  periods: Record<GeologicalPeriod, string>;
  diets: Record<DinosaurDiet, string>;
  continents: Record<FossilContinent, string>;
  evidenceStatuses: Record<ScientificEvidenceStatus, string>;
  questionDifficulties: Record<QuestionDifficulty, string>;
}

export const dinosaurLabelsEs: DinosaurThemeLabels = {
  appName: 'Dinosaur Collection',
  collectionName: 'Dinosaurios del Mesozoico',
  collectionDescription:
    'Colección científica de 100 dinosaurios del Triásico, Jurásico y Cretácico basada en el registro fósil.',
  milestoneHalfTitle: 'Paleontólogo de campo',
  milestoneHalfDescription: 'Has descubierto 50 especies diferentes de dinosaurios.',
  milestoneCompleteTitle: 'Archivo Mesozoico completo',
  milestoneCompleteDescription: 'Has descubierto los 100 dinosaurios de la colección.',
  periods: {
    triassic: 'Triásico',
    jurassic: 'Jurásico',
    cretaceous: 'Cretácico',
  },
  diets: {
    carnivore: 'Carnívoro',
    herbivore: 'Herbívoro',
    omnivore: 'Omnívoro',
    piscivore: 'Piscívoro',
    insectivore: 'Insectívoro',
  },
  continents: {
    north_america: 'Norteamérica',
    south_america: 'Sudamérica',
    europe: 'Europa',
    africa: 'África',
    asia: 'Asia',
    oceania: 'Oceanía',
    antarctica: 'Antártida',
  },
  evidenceStatuses: {
    fossil_direct: 'Respaldado por fósiles directos',
    estimated_partial: 'Estimación científica (restos parciales)',
    active_debate: 'Aspecto en debate científico',
  },
  questionDifficulties: {
    easy: 'Fácil',
    medium: 'Media',
    hard: 'Difícil',
  },
};
