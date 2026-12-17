import type { LocalizedText, RarityId, ThemePack } from '@/src/core';
import type { DinosaurMetadata, DinosaurQuestion, EstimatedRange } from './types';

export const EXPECTED_DINOSAUR_TOTAL = 100;

export const EXPECTED_RARITY_DISTRIBUTION: Readonly<Record<RarityId, number>> = {
  common: 35,
  uncommon: 25,
  rare: 18,
  epic: 12,
  legendary: 7,
  mythic: 3,
};

const FORBIDDEN_NON_DINOSAUR_TERMS = [
  'pteranodon',
  'quetzalcoatlus',
  'dimorphodon',
  'rhamphorhynchus',
  'mosasaurus',
  'plesiosaurus',
  'ichthyosaurus',
  'elasmosaurus',
  'liopleurodon',
  'dimetrodon',
  'edaphosaurus',
  'deinosuchus',
  'sarcosuchus',
] as const;

export interface CatalogValidationReport {
  isValid: boolean;
  totalCards: number;
  totalQuestions: number;
  rarityCounts: Record<RarityId, number>;
  errors: string[];
}

function isNonEmptyText(value: string | undefined | null): boolean {
  return typeof value === 'string' && value.trim().length > 0;
}

function hasAllTranslations(text: LocalizedText | undefined, fieldLabel: string, errors: string[]): void {
  if (!text) {
    errors.push(`${fieldLabel}: missing LocalizedText object`);
    return;
  }
  if (!isNonEmptyText(text.es)) {
    errors.push(`${fieldLabel}: missing Spanish ("es") text`);
  }
  if (!isNonEmptyText(text.fr)) {
    errors.push(`${fieldLabel}: missing French ("fr") text`);
  }
  if (!isNonEmptyText(text.en)) {
    errors.push(`${fieldLabel}: missing English ("en") text`);
  }
}

function validateEstimatedRange(
  range: EstimatedRange | null,
  fieldLabel: string,
  errors: string[],
): void {
  if (range === null) {
    return;
  }
  if (!Number.isFinite(range.min) || !Number.isFinite(range.max) || range.min <= 0 || range.max < range.min) {
    errors.push(`${fieldLabel}: invalid numeric range (${range.min}..${range.max})`);
  }
  if (!range.isApproximate) {
    errors.push(`${fieldLabel}: Mesozoic measurements must be marked isApproximate=true`);
  }
}

function normalizeForUniqueness(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

function containsExternalUrl(value: string): boolean {
  return /https?:\/\//i.test(value);
}

export function validateDinosaurCatalog(
  themePack: ThemePack<DinosaurMetadata>,
  questions: readonly DinosaurQuestion[],
): CatalogValidationReport {
  const errors: string[] = [];
  const rarityCounts: Record<RarityId, number> = {
    common: 0,
    uncommon: 0,
    rare: 0,
    epic: 0,
    legendary: 0,
    mythic: 0,
  };

  if (themePack.cards.length !== EXPECTED_DINOSAUR_TOTAL) {
    errors.push(
      `Expected ${EXPECTED_DINOSAUR_TOTAL} dinosaur cards, found ${themePack.cards.length}`,
    );
  }

  if (questions.length !== EXPECTED_DINOSAUR_TOTAL) {
    errors.push(
      `Expected ${EXPECTED_DINOSAUR_TOTAL} dinosaur questions, found ${questions.length}`,
    );
  }

  const collectionIds = new Set(themePack.collections.map((c) => c.id));
  const seenCardIds = new Set<string>();
  const seenCardNumbers = new Set<number>();
  const seenScientificNames = new Set<string>();

  for (const card of themePack.cards) {
    if (seenCardIds.has(card.id)) {
      errors.push(`Duplicate card id: "${card.id}"`);
    }
    seenCardIds.add(card.id);

    if (!collectionIds.has(card.collectionId)) {
      errors.push(`Card "${card.id}" references unknown collection "${card.collectionId}"`);
    }

    if (
      !Number.isInteger(card.cardNumber) ||
      card.cardNumber < 1 ||
      card.cardNumber > EXPECTED_DINOSAUR_TOTAL
    ) {
      errors.push(`Card "${card.id}" has invalid cardNumber: ${card.cardNumber}`);
    } else if (seenCardNumbers.has(card.cardNumber)) {
      errors.push(`Duplicate cardNumber: ${card.cardNumber}`);
    }
    seenCardNumbers.add(card.cardNumber);

    rarityCounts[card.rarity] = (rarityCounts[card.rarity] ?? 0) + 1;

    const meta = card.metadata;
    if (!isNonEmptyText(meta.scientificName)) {
      errors.push(`Card "${card.id}" missing scientificName`);
    } else {
      const normalizedScientific = normalizeForUniqueness(meta.scientificName);
      if (seenScientificNames.has(normalizedScientific)) {
        errors.push(`Duplicate scientificName: "${meta.scientificName}"`);
      }
      seenScientificNames.add(normalizedScientific);

      for (const forbidden of FORBIDDEN_NON_DINOSAUR_TERMS) {
        if (normalizedScientific.includes(forbidden)) {
          errors.push(`Non-dinosaur taxon detected in "${card.id}": "${meta.scientificName}"`);
        }
      }
    }

    hasAllTranslations(card.title, `${card.id}.title`, errors);
    hasAllTranslations(card.subtitle, `${card.id}.subtitle`, errors);
    hasAllTranslations(card.educationalSummary, `${card.id}.educationalSummary`, errors);
    hasAllTranslations(card.extendedInfo, `${card.id}.extendedInfo`, errors);
    hasAllTranslations(card.curiosity, `${card.id}.curiosity`, errors);

    hasAllTranslations(meta.commonName, `${card.id}.metadata.commonName`, errors);
    hasAllTranslations(meta.epochDetail, `${card.id}.metadata.epochDetail`, errors);
    hasAllTranslations(meta.habitat, `${card.id}.metadata.habitat`, errors);
    hasAllTranslations(meta.geographicRegion, `${card.id}.metadata.geographicRegion`, errors);
    hasAllTranslations(
      meta.physicalCharacteristics,
      `${card.id}.metadata.physicalCharacteristics`,
      errors,
    );
    hasAllTranslations(
      meta.scientificUncertaintyNote,
      `${card.id}.metadata.scientificUncertaintyNote`,
      errors,
    );

    if (!isNonEmptyText(meta.ageMillionYears)) {
      errors.push(`${card.id}: missing ageMillionYears`);
    }

    if (meta.continents.length === 0) {
      errors.push(`${card.id}: must specify at least one continent`);
    }

    if (!Number.isInteger(meta.descriptionYear) || meta.descriptionYear < 1824 || meta.descriptionYear > 2026) {
      errors.push(`${card.id}: invalid descriptionYear ${meta.descriptionYear}`);
    }

    if (meta.scientificSources.length === 0) {
      errors.push(`${card.id}: must cite at least one scientific source`);
    } else {
      for (const source of meta.scientificSources) {
        if (!isNonEmptyText(source)) {
          errors.push(`${card.id}: empty scientificSource entry`);
        }
      }
    }

    validateEstimatedRange(meta.lengthMeters, `${card.id}.lengthMeters`, errors);
    validateEstimatedRange(meta.heightMeters, `${card.id}.heightMeters`, errors);
    validateEstimatedRange(meta.weightKg, `${card.id}.weightKg`, errors);

    if (containsExternalUrl(card.imageAsset) || !isNonEmptyText(card.imageAsset)) {
      errors.push(`${card.id}: imageAsset must be a valid offline local asset path`);
    }
  }

  for (const [rarity, expectedCount] of Object.entries(EXPECTED_RARITY_DISTRIBUTION) as Array<
    [RarityId, number]
  >) {
    if (rarityCounts[rarity] !== expectedCount) {
      errors.push(
        `Rarity "${rarity}" count mismatch: expected ${expectedCount}, got ${rarityCounts[rarity]}`,
      );
    }
  }

  const seenQuestionIds = new Set<string>();
  const seenQuestionDinosaurs = new Set<string>();
  const seenQuestionTextsEs = new Set<string>();
  const seenQuestionTextsFr = new Set<string>();
  const seenQuestionTextsEn = new Set<string>();
  const questionsByDinoId = new Map<string, DinosaurQuestion>();

  for (const question of questions) {
    if (seenQuestionIds.has(question.id)) {
      errors.push(`Duplicate question id: "${question.id}"`);
    }
    seenQuestionIds.add(question.id);

    if (!seenCardIds.has(question.dinosaurId)) {
      errors.push(`Dangling question "${question.id}" references missing dinosaur "${question.dinosaurId}"`);
    }

    if (seenQuestionDinosaurs.has(question.dinosaurId)) {
      errors.push(`Multiple questions assigned to dinosaur "${question.dinosaurId}"`);
    }
    seenQuestionDinosaurs.add(question.dinosaurId);
    questionsByDinoId.set(question.dinosaurId, question);

    hasAllTranslations(question.question, `${question.id}.question`, errors);
    hasAllTranslations(question.explanation, `${question.id}.explanation`, errors);

    const esNorm = normalizeForUniqueness(question.question.es);
    const frNorm = normalizeForUniqueness(question.question.fr ?? '');
    const enNorm = normalizeForUniqueness(question.question.en ?? '');

    if (seenQuestionTextsEs.has(esNorm)) {
      errors.push(`Duplicate Spanish question text on "${question.id}"`);
    }
    if (seenQuestionTextsFr.has(frNorm)) {
      errors.push(`Duplicate French question text on "${question.id}"`);
    }
    if (seenQuestionTextsEn.has(enNorm)) {
      errors.push(`Duplicate English question text on "${question.id}"`);
    }
    seenQuestionTextsEs.add(esNorm);
    seenQuestionTextsFr.add(frNorm);
    seenQuestionTextsEn.add(enNorm);

    if (question.options.length !== 4) {
      errors.push(`Question "${question.id}" must have exactly 4 options`);
    } else {
      const optionSetEs = new Set<string>();
      const optionSetFr = new Set<string>();
      const optionSetEn = new Set<string>();
      question.options.forEach((opt, idx) => {
        hasAllTranslations(opt, `${question.id}.options[${idx}]`, errors);
        optionSetEs.add(normalizeForUniqueness(opt.es));
        optionSetFr.add(normalizeForUniqueness(opt.fr ?? ''));
        optionSetEn.add(normalizeForUniqueness(opt.en ?? ''));
      });
      if (optionSetEs.size !== 4 || optionSetFr.size !== 4 || optionSetEn.size !== 4) {
        errors.push(`Question "${question.id}" contains duplicate answer options`);
      }
    }

    if (![0, 1, 2, 3].includes(question.correctIndex)) {
      errors.push(`Question "${question.id}" has invalid correctIndex: ${question.correctIndex}`);
    }

    if (
      containsExternalUrl(question.question.es) ||
      containsExternalUrl(question.explanation.es)
    ) {
      errors.push(`Question "${question.id}" must remain 100% offline without external URLs`);
    }
  }

  for (const card of themePack.cards) {
    const linked = questionsByDinoId.get(card.id);
    if (!linked) {
      errors.push(`Dinosaur "${card.id}" has no associated question in DINOSAUR_QUESTIONS`);
    } else if (linked.id !== card.quiz.id) {
      errors.push(
        `Question mismatch on "${card.id}": card.quiz.id="${card.quiz.id}" vs "${linked.id}"`,
      );
    }
  }

  return {
    isValid: errors.length === 0,
    totalCards: themePack.cards.length,
    totalQuestions: questions.length,
    rarityCounts,
    errors,
  };
}
