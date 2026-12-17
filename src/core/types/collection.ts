import type { LocalizedText } from './i18n';
import type { RarityId } from './rarity';

export interface CollectionMilestone {
  id: string;
  collectionId: string;
  requiredUniqueCount: number;
  title: LocalizedText;
  description: LocalizedText;
  rewardCredits: number;
}

export interface CollectionConfig {
  id: string;
  name: LocalizedText;
  description: LocalizedText;
  totalExpectedCards: number;
  rarityWeightsOverride?: Partial<Record<RarityId, number>>;
  milestones: readonly CollectionMilestone[];
}

export interface RarityProgressBreakdown {
  rarity: RarityId;
  unlockedUnique: number;
  totalAvailable: number;
  totalDuplicates: number;
}

export interface CollectionProgressStats {
  collectionId: string;
  totalCards: number;
  uniqueUnlocked: number;
  completionPercentage: number;
  totalCopiesObtained: number;
  totalDuplicates: number;
  byRarity: Record<RarityId, RarityProgressBreakdown>;
}

export interface ClaimedMilestone {
  milestoneId: string;
  collectionId: string;
  claimedAt: number;
}
