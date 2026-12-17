import type { CardDefinition, RarityId } from '@/src/core';
import { buildDinosaurEntry, type DinosaurCatalogSeed } from './data/builder';
import { COMMON_DINOSAURS } from './data/common.data';
import { EPIC_DINOSAURS } from './data/epic.data';
import { LEGENDARY_DINOSAURS } from './data/legendary.data';
import { MYTHIC_DINOSAURS } from './data/mythic.data';
import { RARE_DINOSAURS } from './data/rare.data';
import { UNCOMMON_DINOSAURS } from './data/uncommon.data';
import type { DinosaurMetadata, DinosaurQuestion, GeologicalPeriod } from './types';

export const DINOSAUR_SEEDS: readonly DinosaurCatalogSeed[] = [
  ...COMMON_DINOSAURS,
  ...UNCOMMON_DINOSAURS,
  ...RARE_DINOSAURS,
  ...EPIC_DINOSAURS,
  ...LEGENDARY_DINOSAURS,
  ...MYTHIC_DINOSAURS,
].sort((a, b) => a.cardNumber - b.cardNumber);

const BUILT_DINOSAUR_ENTRIES = DINOSAUR_SEEDS.map(buildDinosaurEntry);

export const DINOSAUR_CARDS: readonly CardDefinition<DinosaurMetadata>[] =
  BUILT_DINOSAUR_ENTRIES.map((entry) => entry.card);

export const DINOSAUR_CATALOG_QUESTIONS: readonly DinosaurQuestion[] =
  BUILT_DINOSAUR_ENTRIES.map((entry) => entry.question);

const CARDS_BY_ID = new Map<string, CardDefinition<DinosaurMetadata>>(
  DINOSAUR_CARDS.map((card) => [card.id, card]),
);

export function getDinosaurById(
  id: string,
): CardDefinition<DinosaurMetadata> | undefined {
  return CARDS_BY_ID.get(id);
}

export function getDinosaurByCardNumber(
  cardNumber: number,
): CardDefinition<DinosaurMetadata> | undefined {
  return DINOSAUR_CARDS.find((card) => card.cardNumber === cardNumber);
}

export function getDinosaursByRarity(
  rarity: RarityId,
): readonly CardDefinition<DinosaurMetadata>[] {
  return DINOSAUR_CARDS.filter((card) => card.rarity === rarity);
}

export function getDinosaursByPeriod(
  period: GeologicalPeriod,
): readonly CardDefinition<DinosaurMetadata>[] {
  return DINOSAUR_CARDS.filter(
    (card) => card.metadata.geologicalPeriod === period,
  );
}
