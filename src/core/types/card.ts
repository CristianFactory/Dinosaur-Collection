import type { LocalizedText } from './i18n';
import type { CardQuizQuestion } from './quiz';
import type { RarityId } from './rarity';

export interface CardDefinition<TMetadata> {
  id: string;
  collectionId: string;
  cardNumber: number;
  rarity: RarityId;
  title: LocalizedText;
  subtitle?: LocalizedText;
  imageAsset: string;
  educationalSummary: LocalizedText;
  extendedInfo: LocalizedText;
  curiosity: LocalizedText;
  quiz: CardQuizQuestion;
  metadata: TMetadata;
}

export interface UserCollectionEntry {
  cardId: string;
  collectionId: string;
  firstUnlockedAt: number;
  /** Total copies obtained. Duplicates in v1 are (count - 1). */
  count: number;
}

export interface UnlockResult<TMetadata> {
  card: CardDefinition<TMetadata>;
  isNew: boolean;
  totalOwnedCount: number;
  duplicateCount: number;
  remainingBalance: number;
  transactionId: string;
}
