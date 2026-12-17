import type { StoragePort, UserProgressSnapshot } from '../ports/StoragePort';
import type {
  CardDefinition,
  UnlockResult,
  UserCollectionEntry,
} from '../types/card';
import type {
  ClaimedMilestone,
  CollectionConfig,
  CollectionProgressStats,
  RarityProgressBreakdown,
} from '../types/collection';
import type { CreditTransaction, WalletState } from '../types/credits';
import type { RarityId } from '../types/rarity';
import type { ThemePack } from '../types/theme';
import { CreditLedger, type GrantCreditsResult } from './CreditLedger';
import { EngineError } from './errors';
import {
  ProbabilityEngine,
  type EffectiveRarityProbability,
  type RandomGenerator,
} from './ProbabilityEngine';

export interface CollectionEngineOptions<TMetadata> {
  theme: ThemePack<TMetadata>;
  storage: StoragePort;
  rng?: RandomGenerator;
}

const ALL_RARITIES: readonly RarityId[] = [
  'common',
  'uncommon',
  'rare',
  'epic',
  'legendary',
  'mythic',
];

function createUnlockIdempotencyKey(): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return `unlock:${globalThis.crypto.randomUUID()}`;
  }
  return `unlock:${Date.now()}:${Math.random().toString(16).slice(2)}`;
}

export class CollectionEngine<TMetadata> {
  private readonly theme: ThemePack<TMetadata>;
  private readonly storage: StoragePort;
  private readonly creditLedger: CreditLedger;
  private readonly probabilityEngine: ProbabilityEngine;

  private readonly collectionsById = new Map<string, CollectionConfig>();
  private readonly cardsById = new Map<string, CardDefinition<TMetadata>>();
  private readonly cardsByCollection = new Map<
    string,
    CardDefinition<TMetadata>[]
  >();

  private initialized = false;
  private unlockInFlight = false;
  private inventory: Record<string, UserCollectionEntry> = {};
  private claimedMilestones: Record<string, ClaimedMilestone> = {};
  private quizProgress: UserProgressSnapshot['quizProgress'] = {};

  constructor(options: CollectionEngineOptions<TMetadata>) {
    this.theme = options.theme;
    this.storage = options.storage;
    this.creditLedger = new CreditLedger(options.storage);
    this.probabilityEngine = new ProbabilityEngine(options.rng);

    this.validateAndIndexTheme();
  }

  private validateAndIndexTheme(): void {
    const { creditRules, collections, cards, rarities } = this.theme;

    if (!Number.isInteger(creditRules.unlockCost) || creditRules.unlockCost < 0) {
      throw new EngineError(
        'INVALID_THEME_CONFIG',
        `Invalid unlockCost: ${creditRules.unlockCost}`,
      );
    }

    if (
      !Number.isInteger(creditRules.rewardPerAd) ||
      creditRules.rewardPerAd <= 0
    ) {
      throw new EngineError(
        'INVALID_THEME_CONFIG',
        `Invalid rewardPerAd: ${creditRules.rewardPerAd}`,
      );
    }

    if (collections.length === 0) {
      throw new EngineError(
        'INVALID_THEME_CONFIG',
        'ThemePack must define at least one collection',
      );
    }

    for (const collection of collections) {
      if (this.collectionsById.has(collection.id)) {
        throw new EngineError(
          'INVALID_THEME_CONFIG',
          `Duplicate collection id "${collection.id}"`,
        );
      }
      this.collectionsById.set(collection.id, collection);
      this.cardsByCollection.set(collection.id, []);
    }

    for (const card of cards) {
      if (this.cardsById.has(card.id)) {
        throw new EngineError(
          'INVALID_THEME_CONFIG',
          `Duplicate card id "${card.id}"`,
        );
      }
      if (!this.collectionsById.has(card.collectionId)) {
        throw new EngineError(
          'INVALID_THEME_CONFIG',
          `Card "${card.id}" references unknown collection "${card.collectionId}"`,
        );
      }
      if (!rarities[card.rarity]) {
        throw new EngineError(
          'INVALID_THEME_CONFIG',
          `Card "${card.id}" references unknown rarity "${card.rarity}"`,
        );
      }

      this.cardsById.set(card.id, card);
      this.cardsByCollection.get(card.collectionId)!.push(card);
    }

    // Validate probability configuration for every collection upfront
    for (const collection of collections) {
      const collectionCards = this.cardsByCollection.get(collection.id) ?? [];
      if (collectionCards.length > 0) {
        this.probabilityEngine.buildActivePools(
          rarities,
          collectionCards,
          collection.rarityWeightsOverride,
        );
      }
    }
  }

  public async initialize(): Promise<void> {
    try {
      await this.storage.initialize();
      const snapshot = await this.storage.loadProgress();
      this.creditLedger.hydrate(snapshot.wallet, snapshot.transactions);
      this.inventory = { ...snapshot.inventory };
      this.claimedMilestones = { ...snapshot.claimedMilestones };
      this.quizProgress = { ...snapshot.quizProgress };
      this.initialized = true;
    } catch (error) {
      if (error instanceof EngineError) {
        throw error;
      }
      throw new EngineError(
        'STORAGE_ERROR',
        'Failed to initialize CollectionEngine from storage',
        error,
      );
    }
  }

  private assertInitialized(): void {
    if (!this.initialized) {
      throw new EngineError(
        'NOT_INITIALIZED',
        'CollectionEngine must be initialized before use',
      );
    }
  }

  private resolveCollection(collectionId?: string): CollectionConfig {
    const targetId = collectionId ?? this.theme.collections[0].id;
    const collection = this.collectionsById.get(targetId);
    if (!collection) {
      throw new EngineError(
        'COLLECTION_NOT_FOUND',
        `Collection "${targetId}" does not exist`,
      );
    }
    return collection;
  }

  public getBalance(): number {
    this.assertInitialized();
    return this.creditLedger.getBalance();
  }

  public getWallet(): WalletState {
    this.assertInitialized();
    return this.creditLedger.getWallet();
  }

  public getUnlockCost(): number {
    return this.theme.creditRules.unlockCost;
  }

  public canUnlock(): boolean {
    this.assertInitialized();
    return (
      !this.unlockInFlight &&
      this.creditLedger.hasSufficientCredits(this.theme.creditRules.unlockCost)
    );
  }

  public getTransactions(): readonly CreditTransaction[] {
    this.assertInitialized();
    return this.creditLedger.getTransactions();
  }

  public getCreditTotals(): { earned: number; spent: number; balance: number } {
    this.assertInitialized();
    return {
      earned: this.creditLedger.getTotalEarned(),
      spent: this.creditLedger.getTotalSpent(),
      balance: this.creditLedger.getBalance(),
    };
  }

  public async grantAdReward(
    attemptId: string,
    rewardAmount: number = this.theme.creditRules.rewardPerAd,
  ): Promise<GrantCreditsResult> {
    this.assertInitialized();

    const cleanAttemptId = attemptId.trim();
    if (!cleanAttemptId) {
      throw new EngineError(
        'INVALID_IDEMPOTENCY_KEY',
        'Ad reward attemptId cannot be empty',
      );
    }

    return this.creditLedger.grantCredits({
      amount: rewardAmount,
      idempotencyKey: `ad_reward:${cleanAttemptId}`,
      type: 'AD_REWARD',
      referenceId: cleanAttemptId,
    });
  }

  public getEffectiveProbabilities(
    collectionId?: string,
  ): EffectiveRarityProbability[] {
    const collection = this.resolveCollection(collectionId);
    const cards = this.cardsByCollection.get(collection.id) ?? [];
    return this.probabilityEngine.getEffectiveProbabilities(
      this.theme.rarities,
      cards,
      collection.rarityWeightsOverride,
    );
  }

  public async unlockRandomCard(
    collectionId?: string,
    idempotencyKey?: string,
  ): Promise<UnlockResult<TMetadata>> {
    this.assertInitialized();

    if (this.unlockInFlight) {
      throw new EngineError(
        'UNLOCK_IN_PROGRESS',
        'Another card unlock is currently in progress',
      );
    }

    this.unlockInFlight = true;
    try {
      const collection = this.resolveCollection(collectionId);
      const collectionCards = this.cardsByCollection.get(collection.id) ?? [];
      const unlockCost = this.theme.creditRules.unlockCost;

      if (!this.creditLedger.hasSufficientCredits(unlockCost)) {
        throw new EngineError(
          'INSUFFICIENT_CREDITS',
          `Insufficient credits to unlock card: need ${unlockCost}, have ${this.creditLedger.getBalance()}`,
        );
      }

      const drawnCard = this.probabilityEngine.drawCard(
        this.theme.rarities,
        collectionCards,
        collection.rarityWeightsOverride,
      );

      const now = Date.now();
      const debitTx = this.creditLedger.prepareUnlockDebit({
        cost: unlockCost,
        cardId: drawnCard.id,
        idempotencyKey: idempotencyKey ?? createUnlockIdempotencyKey(),
        now,
      });

      const previousEntry = this.inventory[drawnCard.id];
      const isNew = !previousEntry;

      let committed: { wallet: WalletState; entry: UserCollectionEntry };
      try {
        committed = await this.storage.commitUnlockTransaction({
          transaction: debitTx,
          collectionId: collection.id,
          cardId: drawnCard.id,
          unlockedAt: now,
        });
      } catch (error) {
        throw new EngineError(
          'STORAGE_ERROR',
          'Failed to persist card unlock transaction; credits were not deducted',
          error,
        );
      }

      // Only mutate in-memory state after storage commit succeeds
      this.creditLedger.applyCommittedTransaction(debitTx, committed.wallet);
      this.inventory[drawnCard.id] = { ...committed.entry };

      await this.evaluateMilestones(collection);

      return {
        card: drawnCard,
        isNew,
        totalOwnedCount: committed.entry.count,
        duplicateCount: Math.max(0, committed.entry.count - 1),
        remainingBalance: committed.wallet.balance,
        transactionId: debitTx.id,
      };
    } finally {
      this.unlockInFlight = false;
    }
  }

  private async evaluateMilestones(
    collection: CollectionConfig,
  ): Promise<void> {
    if (collection.milestones.length === 0) {
      return;
    }

    const progress = this.getCollectionProgress(collection.id);

    for (const milestone of collection.milestones) {
      if (this.claimedMilestones[milestone.id]) {
        continue;
      }
      if (progress.uniqueUnlocked < milestone.requiredUniqueCount) {
        continue;
      }

      const now = Date.now();
      let rewardTx: CreditTransaction | undefined;

      if (milestone.rewardCredits > 0) {
        rewardTx = {
          id: `ms_${milestone.id}_${now}`,
          idempotencyKey: `milestone:${milestone.id}`,
          type: 'COLLECTION_MILESTONE',
          amount: milestone.rewardCredits,
          balanceAfter: this.creditLedger.getBalance() + milestone.rewardCredits,
          referenceId: milestone.id,
          createdAt: now,
        };
      }

      const committedWallet = await this.storage.claimMilestone({
        milestoneId: milestone.id,
        collectionId: collection.id,
        claimedAt: now,
        rewardTransaction: rewardTx,
      });

      this.claimedMilestones[milestone.id] = {
        milestoneId: milestone.id,
        collectionId: collection.id,
        claimedAt: now,
      };

      if (rewardTx) {
        this.creditLedger.applyCommittedTransaction(rewardTx, committedWallet);
      }
    }
  }

  public getInventoryEntry(cardId: string): UserCollectionEntry | undefined {
    this.assertInitialized();
    const entry = this.inventory[cardId];
    return entry ? { ...entry } : undefined;
  }

  public getAllInventory(): Record<string, UserCollectionEntry> {
    this.assertInitialized();
    const copy: Record<string, UserCollectionEntry> = {};
    for (const [id, entry] of Object.entries(this.inventory)) {
      copy[id] = { ...entry };
    }
    return copy;
  }

  public getQuizProgress(): UserProgressSnapshot['quizProgress'] {
    this.assertInitialized();
    return Object.fromEntries(
      Object.entries(this.quizProgress).map(([id, entry]) => [id, { ...entry }]),
    );
  }

  public getClaimedMilestones(): Record<string, ClaimedMilestone> {
    this.assertInitialized();
    const copy: Record<string, ClaimedMilestone> = {};
    for (const [id, milestone] of Object.entries(this.claimedMilestones)) {
      copy[id] = { ...milestone };
    }
    return copy;
  }

  public getCollectionProgress(collectionId?: string): CollectionProgressStats {
    this.assertInitialized();
    const collection = this.resolveCollection(collectionId);
    const cards = this.cardsByCollection.get(collection.id) ?? [];

    const byRarity = {} as Record<RarityId, RarityProgressBreakdown>;
    for (const rarity of ALL_RARITIES) {
      byRarity[rarity] = {
        rarity,
        unlockedUnique: 0,
        totalAvailable: 0,
        totalDuplicates: 0,
      };
    }

    let uniqueUnlocked = 0;
    let totalCopiesObtained = 0;
    let totalDuplicates = 0;

    for (const card of cards) {
      byRarity[card.rarity].totalAvailable += 1;
      const entry = this.inventory[card.id];
      if (entry && entry.count > 0) {
        const duplicates = Math.max(0, entry.count - 1);
        uniqueUnlocked += 1;
        totalCopiesObtained += entry.count;
        totalDuplicates += duplicates;

        byRarity[card.rarity].unlockedUnique += 1;
        byRarity[card.rarity].totalDuplicates += duplicates;
      }
    }

    const totalCards = cards.length;
    const completionPercentage =
      totalCards === 0
        ? 0
        : Math.round((uniqueUnlocked / totalCards) * 10000) / 100;

    return {
      collectionId: collection.id,
      totalCards,
      uniqueUnlocked,
      completionPercentage,
      totalCopiesObtained,
      totalDuplicates,
      byRarity,
    };
  }

  public isCollectionCompleted(collectionId?: string): boolean {
    const progress = this.getCollectionProgress(collectionId);
    return progress.totalCards > 0 && progress.uniqueUnlocked === progress.totalCards;
  }
}
