import type {
  ClaimedMilestone,
  ClaimMilestoneParams,
  CommitRewardParams,
  CommitUnlockParams,
  CreditTransaction,
  QuizProgressEntry,
  RecordQuizAttemptParams,
  StoragePort,
  UserCollectionEntry,
  UserProgressSnapshot,
  WalletState,
} from '../../index';

interface PersistedBackingStore {
  wallet: WalletState;
  transactions: CreditTransaction[];
  inventory: Record<string, UserCollectionEntry>;
  claimedMilestones: Record<string, ClaimedMilestone>;
  quizProgress: Record<string, QuizProgressEntry>;
}

/**
 * In-memory test storage simulating atomic database commits and persisted restarts.
 * Supports configurable delays and simulated failures for testing atomicity.
 */
export class InMemoryTestStorage implements StoragePort {
  private readonly store: PersistedBackingStore;

  public failNextRewardCommit = false;
  public failNextUnlockCommit = false;
  public unlockCommitDelayMs = 0;

  constructor(initialStore?: PersistedBackingStore) {
    this.store = initialStore ?? {
      wallet: {
        schemaVersion: 1,
        balance: 0,
        updatedAt: 0,
      },
      transactions: [],
      inventory: {},
      claimedMilestones: {},
      quizProgress: {},
    };
  }

  public cloneBackingStore(): PersistedBackingStore {
    return structuredClone(this.store);
  }

  public async initialize(): Promise<void> {
    // No-op for in-memory test adapter
  }

  public async loadProgress(): Promise<UserProgressSnapshot> {
    return {
      wallet: { ...this.store.wallet },
      transactions: this.store.transactions.map((tx) => ({ ...tx })),
      inventory: structuredClone(this.store.inventory),
      claimedMilestones: structuredClone(this.store.claimedMilestones),
      quizProgress: structuredClone(this.store.quizProgress),
    };
  }

  public async hasIdempotencyKey(idempotencyKey: string): Promise<boolean> {
    return this.store.transactions.some(
      (tx) => tx.idempotencyKey === idempotencyKey,
    );
  }

  public async commitRewardTransaction(
    params: CommitRewardParams,
  ): Promise<WalletState> {
    if (this.failNextRewardCommit) {
      this.failNextRewardCommit = false;
      throw new Error('Simulated storage failure on reward commit');
    }

    const { transaction } = params;
    if (
      this.store.transactions.some(
        (tx) => tx.idempotencyKey === transaction.idempotencyKey,
      )
    ) {
      throw new Error(`Duplicate idempotency key: ${transaction.idempotencyKey}`);
    }

    const nextWallet: WalletState = {
      schemaVersion: this.store.wallet.schemaVersion,
      balance: this.store.wallet.balance + transaction.amount,
      updatedAt: transaction.createdAt,
    };

    if (nextWallet.balance !== transaction.balanceAfter || nextWallet.balance < 0) {
      throw new Error('Balance consistency violation');
    }

    this.store.wallet = nextWallet;
    this.store.transactions.push({ ...transaction });

    return { ...nextWallet };
  }

  public async commitUnlockTransaction(
    params: CommitUnlockParams,
  ): Promise<{ wallet: WalletState; entry: UserCollectionEntry }> {
    if (this.unlockCommitDelayMs > 0) {
      await new Promise((resolve) =>
        setTimeout(resolve, this.unlockCommitDelayMs),
      );
    }

    if (this.failNextUnlockCommit) {
      this.failNextUnlockCommit = false;
      throw new Error('Simulated storage failure on unlock commit');
    }

    const { transaction, collectionId, cardId, unlockedAt } = params;

    if (
      this.store.transactions.some(
        (tx) => tx.idempotencyKey === transaction.idempotencyKey,
      )
    ) {
      throw new Error(`Duplicate idempotency key: ${transaction.idempotencyKey}`);
    }

    const nextBalance = this.store.wallet.balance + transaction.amount;
    if (nextBalance < 0 || nextBalance !== transaction.balanceAfter) {
      throw new Error('Insufficient balance or consistency mismatch in storage');
    }

    const existing = this.store.inventory[cardId];
    const nextEntry: UserCollectionEntry = existing
      ? {
          ...existing,
          count: existing.count + 1,
        }
      : {
          cardId,
          collectionId,
          firstUnlockedAt: unlockedAt,
          count: 1,
        };

    const nextWallet: WalletState = {
      schemaVersion: this.store.wallet.schemaVersion,
      balance: nextBalance,
      updatedAt: unlockedAt,
    };

    this.store.wallet = nextWallet;
    this.store.transactions.push({ ...transaction });
    this.store.inventory[cardId] = { ...nextEntry };

    return {
      wallet: { ...nextWallet },
      entry: { ...nextEntry },
    };
  }

  public async recordQuizAttempt(
    params: RecordQuizAttemptParams,
  ): Promise<QuizProgressEntry> {
    const existing = this.store.quizProgress[params.cardId];
    const updated: QuizProgressEntry = {
      cardId: params.cardId,
      answeredCorrectly:
        Boolean(existing?.answeredCorrectly) || params.answeredCorrectly,
      attempts: (existing?.attempts ?? 0) + 1,
      lastAttemptedAt: params.attemptedAt,
    };
    this.store.quizProgress[params.cardId] = updated;
    return { ...updated };
  }

  public async claimMilestone(
    params: ClaimMilestoneParams,
  ): Promise<WalletState> {
    if (this.store.claimedMilestones[params.milestoneId]) {
      return { ...this.store.wallet };
    }

    let nextWallet = { ...this.store.wallet };
    if (params.rewardTransaction) {
      const tx = params.rewardTransaction;
      nextWallet = {
        schemaVersion: this.store.wallet.schemaVersion,
        balance: this.store.wallet.balance + tx.amount,
        updatedAt: tx.createdAt,
      };
      this.store.wallet = nextWallet;
      this.store.transactions.push({ ...tx });
    }

    this.store.claimedMilestones[params.milestoneId] = {
      milestoneId: params.milestoneId,
      collectionId: params.collectionId,
      claimedAt: params.claimedAt,
    };

    return { ...nextWallet };
  }

  public async resetAll(): Promise<void> {
    this.store.wallet = { schemaVersion: 1, balance: 0, updatedAt: 0 };
    this.store.transactions = [];
    this.store.inventory = {};
    this.store.claimedMilestones = {};
    this.store.quizProgress = {};
  }
}
