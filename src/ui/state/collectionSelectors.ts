import type {
  CardDefinition,
  CollectionEngine,
  CollectionProgressStats,
  QuizProgressEntry,
  RarityId,
  UserCollectionEntry,
} from '@/src/core';
import type { AppLocale, AppPreferences } from '@/src/platform';
import { hasDinosaurCardImage, type DinosaurMetadata } from '@/src/themes/dinosaurs';

export type CollectionStatusFilter = 'all' | 'unlocked' | 'locked' | 'duplicates';
export type CollectionRarityFilter = 'all' | RarityId;
export type CollectionSortBy = 'number' | 'name' | 'rarity' | 'discoveryDate';

export interface CollectionQueryOptions {
  search: string;
  statusFilter: CollectionStatusFilter;
  rarityFilter: CollectionRarityFilter;
  sortBy: CollectionSortBy;
  locale: AppLocale;
}

const RARITY_RANK: Record<RarityId, number> = {
  mythic: 6,
  legendary: 5,
  epic: 4,
  rare: 3,
  uncommon: 2,
  common: 1,
};

function normalizeSearchText(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function filterAndSortDinosaurs(
  cards: readonly CardDefinition<DinosaurMetadata>[],
  inventory: Readonly<Record<string, UserCollectionEntry>>,
  options: CollectionQueryOptions,
): CardDefinition<DinosaurMetadata>[] {
  const normalizedQuery = normalizeSearchText(options.search);

  const filtered = cards.filter((card) => {
    const entry = inventory[card.id];
    const isUnlocked = Boolean(entry && entry.count > 0);
    const hasDuplicates = Boolean(entry && entry.count > 1);

    if (options.statusFilter === 'unlocked' && !isUnlocked) {
      return false;
    }
    if (options.statusFilter === 'locked' && isUnlocked) {
      return false;
    }
    if (options.statusFilter === 'duplicates' && !hasDuplicates) {
      return false;
    }
    if (options.rarityFilter !== 'all' && card.rarity !== options.rarityFilter) {
      return false;
    }

    if (normalizedQuery.length > 0) {
      const commonLocal = normalizeSearchText(
        card.metadata.commonName[options.locale] ?? card.metadata.commonName.es,
      );
      const commonEs = normalizeSearchText(card.metadata.commonName.es);
      const scientific = normalizeSearchText(card.metadata.scientificName);
      const formattedNumber = String(card.cardNumber).padStart(3, '0');
      if (
        !commonLocal.includes(normalizedQuery) &&
        !commonEs.includes(normalizedQuery) &&
        !scientific.includes(normalizedQuery) &&
        !formattedNumber.includes(normalizedQuery)
      ) {
        return false;
      }
    }

    return true;
  });

  return filtered.slice().sort((a, b) => {
    if (options.sortBy === 'name') {
      const aUnlocked = Boolean(inventory[a.id]?.count);
      const bUnlocked = Boolean(inventory[b.id]?.count);
      if (aUnlocked !== bUnlocked) {
        return aUnlocked ? -1 : 1;
      }
      if (aUnlocked && bUnlocked) {
        const nameA = a.metadata.commonName[options.locale] ?? a.metadata.commonName.es;
        const nameB = b.metadata.commonName[options.locale] ?? b.metadata.commonName.es;
        const cmp = nameA.localeCompare(nameB, options.locale);
        if (cmp !== 0) {
          return cmp;
        }
      }
      return a.cardNumber - b.cardNumber;
    }

    if (options.sortBy === 'rarity') {
      const rarityDiff = RARITY_RANK[b.rarity] - RARITY_RANK[a.rarity];
      if (rarityDiff !== 0) {
        return rarityDiff;
      }
      return a.cardNumber - b.cardNumber;
    }

    if (options.sortBy === 'discoveryDate') {
      const entryA = inventory[a.id];
      const entryB = inventory[b.id];
      const aUnlocked = Boolean(entryA && entryA.count > 0);
      const bUnlocked = Boolean(entryB && entryB.count > 0);
      if (aUnlocked !== bUnlocked) {
        return aUnlocked ? -1 : 1;
      }
      if (aUnlocked && bUnlocked && entryA && entryB) {
        const timeDiff = entryB.firstUnlockedAt - entryA.firstUnlockedAt;
        if (timeDiff !== 0) {
          return timeDiff;
        }
      }
      return a.cardNumber - b.cardNumber;
    }

    return a.cardNumber - b.cardNumber;
  });
}

export type CollectorRankKey =
  | 'rankTier0'
  | 'rankTier1'
  | 'rankTier2'
  | 'rankTier3'
  | 'rankTier4'
  | 'rankTier5';

export function getCollectorRankKey(uniqueUnlocked: number): CollectorRankKey {
  if (uniqueUnlocked >= 100) {
    return 'rankTier5';
  }
  if (uniqueUnlocked >= 75) {
    return 'rankTier4';
  }
  if (uniqueUnlocked >= 50) {
    return 'rankTier3';
  }
  if (uniqueUnlocked >= 25) {
    return 'rankTier2';
  }
  if (uniqueUnlocked >= 10) {
    return 'rankTier1';
  }
  return 'rankTier0';
}

export function getTodayDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDailyQuestionCardId(
  cards: readonly CardDefinition<DinosaurMetadata>[],
  date: Date = new Date(),
): string {
  if (cards.length === 0) {
    return '';
  }
  const daySeed =
    date.getFullYear() * 372 + (date.getMonth() + 1) * 31 + date.getDate();
  const index = Math.abs(daySeed) % cards.length;
  return cards[index].id;
}

export function selectFeaturedCardId(
  cards: readonly CardDefinition<DinosaurMetadata>[],
  inventory: Readonly<Record<string, UserCollectionEntry>>,
  currentFeaturedId: string | null = null,
  rng: () => number = Math.random,
): { cardId: string; mode: 'last_unlocked' | 'random_unlocked' | 'catalog_preview' } {
  const unlockedEntries = Object.values(inventory)
    .filter((entry) => entry.count > 0)
    .sort((a, b) => b.firstUnlockedAt - a.firstUnlockedAt);

  if (unlockedEntries.length === 1) {
    return {
      cardId: unlockedEntries[0].cardId,
      mode: 'last_unlocked',
    };
  }

  if (unlockedEntries.length > 1) {
    if (!currentFeaturedId) {
      return {
        cardId: unlockedEntries[0].cardId,
        mode: 'last_unlocked',
      };
    }
    const alternatives = unlockedEntries.filter(
      (entry) => entry.cardId !== currentFeaturedId,
    );
    const pool = alternatives.length > 0 ? alternatives : unlockedEntries;
    const chosen = pool[Math.floor(rng() * pool.length) % pool.length];
    return {
      cardId: chosen.cardId,
      mode: 'random_unlocked',
    };
  }

  const illustratedCards = cards.filter((card) => hasDinosaurCardImage(card.id));
  const previewBase = illustratedCards.length > 0 ? illustratedCards : cards;
  const catalogAlternatives = currentFeaturedId
    ? previewBase.filter((card) => card.id !== currentFeaturedId)
    : previewBase;
  const pool = catalogAlternatives.length > 0 ? catalogAlternatives : previewBase;
  const chosen = pool[Math.floor(rng() * pool.length) % pool.length];
  return {
    cardId: chosen?.id ?? '',
    mode: 'catalog_preview',
  };
}

export interface ComputedAppStats {
  progress: CollectionProgressStats;
  currentBalance: number;
  creditsEarned: number;
  creditsSpent: number;
  adsCompleted: number;
  questionsAnswered: number;
  correctAnswers: number;
  correctPercentage: number;
  failedQuestionIds: string[];
  masteredQuestionIds: string[];
}

export function computeAppStatistics(
  engine: CollectionEngine<DinosaurMetadata>,
  preferences: AppPreferences,
  quizProgress: Readonly<Record<string, QuizProgressEntry>>,
): ComputedAppStats {
  const progress = engine.getCollectionProgress();
  const creditTotals = engine.getCreditTotals();
  const transactions = engine.getTransactions();

  let adsCompleted = 0;
  for (const tx of transactions) {
    if (tx.type === 'AD_REWARD') {
      adsCompleted += 1;
    }
  }

  let storedAttemptSum = 0;
  let storedCorrectSpeciesCount = 0;
  const failedQuestionIds: string[] = [];
  const masteredQuestionIds: string[] = [];

  for (const entry of Object.values(quizProgress)) {
    storedAttemptSum += entry.attempts;
    if (entry.answeredCorrectly) {
      storedCorrectSpeciesCount += 1;
      masteredQuestionIds.push(entry.cardId);
    } else if (entry.attempts > 0) {
      failedQuestionIds.push(entry.cardId);
    }
  }

  const questionsAnswered = Math.max(
    preferences.totalQuizAttempts,
    storedAttemptSum,
  );
  const correctAnswers = Math.min(
    questionsAnswered,
    Math.max(preferences.correctQuizAttempts, storedCorrectSpeciesCount),
  );
  const correctPercentage =
    questionsAnswered === 0
      ? 0
      : Math.round((correctAnswers / questionsAnswered) * 1000) / 10;

  return {
    progress,
    currentBalance: creditTotals.balance,
    creditsEarned: creditTotals.earned,
    creditsSpent: creditTotals.spent,
    adsCompleted,
    questionsAnswered,
    correctAnswers,
    correctPercentage,
    failedQuestionIds,
    masteredQuestionIds,
  };
}
