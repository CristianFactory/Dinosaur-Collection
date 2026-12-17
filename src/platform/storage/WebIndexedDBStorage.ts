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
} from '@/src/core';

import {
  normalizeAppPreferences,
  type AppPreferences,
} from './AppPreferences';

export const CURRENT_IDB_SCHEMA_VERSION = 2;
const WALLET_SCHEMA_VERSION = 1;

const STORES = {
  WALLET: 'wallet_state',
  TRANSACTIONS: 'credit_transactions',
  INVENTORY: 'user_inventory',
  MILESTONES: 'claimed_milestones',
  QUIZ: 'quiz_progress',
  PREFERENCES: 'app_preferences',
} as const;

const WALLET_KEY = 1;
const PREFERENCES_KEY = 'user_preferences';

export interface WebIndexedDBStorageOptions {
  databaseName?: string;
  indexedDBFactory?: IDBFactory;
}

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error('IndexedDB request failed'));
  });
}

function transactionDone(tx: IDBTransaction): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = () =>
      reject(tx.error ?? new Error('IndexedDB transaction aborted'));
    tx.onerror = () =>
      reject(tx.error ?? new Error('IndexedDB transaction failed'));
  });
}

export class WebIndexedDBStorage implements StoragePort {
  private readonly databaseName: string;
  private readonly idbFactory: IDBFactory;
  private db: IDBDatabase | null = null;

  constructor(options: WebIndexedDBStorageOptions = {}) {
    this.databaseName = options.databaseName ?? 'collection_engine_web_db';
    const factory = options.indexedDBFactory ?? globalThis.indexedDB;
    if (!factory) {
      throw new Error('IndexedDB is not available in this environment');
    }
    this.idbFactory = factory;
  }

  public async initialize(): Promise<void> {
    if (this.db) {
      return;
    }

    this.db = await new Promise<IDBDatabase>((resolve, reject) => {
      const openRequest = this.idbFactory.open(
        this.databaseName,
        CURRENT_IDB_SCHEMA_VERSION,
      );

      openRequest.onupgradeneeded = () => {
        const database = openRequest.result;

        if (!database.objectStoreNames.contains(STORES.WALLET)) {
          database.createObjectStore(STORES.WALLET, { keyPath: 'id' });
        }

        if (!database.objectStoreNames.contains(STORES.TRANSACTIONS)) {
          const txStore = database.createObjectStore(STORES.TRANSACTIONS, {
            keyPath: 'id',
          });
          txStore.createIndex('by_idempotency_key', 'idempotencyKey', {
            unique: true,
          });
          txStore.createIndex('by_created_at', 'createdAt', { unique: false });
        }

        if (!database.objectStoreNames.contains(STORES.INVENTORY)) {
          database.createObjectStore(STORES.INVENTORY, { keyPath: 'cardId' });
        }

        if (!database.objectStoreNames.contains(STORES.MILESTONES)) {
          database.createObjectStore(STORES.MILESTONES, {
            keyPath: 'milestoneId',
          });
        }

        if (!database.objectStoreNames.contains(STORES.QUIZ)) {
          database.createObjectStore(STORES.QUIZ, { keyPath: 'cardId' });
        }

        if (!database.objectStoreNames.contains(STORES.PREFERENCES)) {
          database.createObjectStore(STORES.PREFERENCES, { keyPath: 'key' });
        }
      };

      openRequest.onsuccess = () => resolve(openRequest.result);
      openRequest.onerror = () =>
        reject(openRequest.error ?? new Error('Failed to open IndexedDB'));
    });

    // Ensure initial wallet row exists
    const tx = this.db.transaction([STORES.WALLET], 'readwrite');
    const walletStore = tx.objectStore(STORES.WALLET);
    const existing = await requestToPromise(walletStore.get(WALLET_KEY));
    if (!existing) {
      walletStore.put({
        id: WALLET_KEY,
        schemaVersion: WALLET_SCHEMA_VERSION,
        balance: 0,
        updatedAt: 0,
        txSeq: 0,
      });
    }
    await transactionDone(tx);
  }

  private getDb(): IDBDatabase {
    if (!this.db) {
      throw new Error('WebIndexedDBStorage must be initialized before use');
    }
    return this.db;
  }

  public close(): void {
    if (this.db) {
      this.db.close();
      this.db = null;
    }
  }

  public async loadProgress(): Promise<UserProgressSnapshot> {
    const db = this.getDb();
    const tx = db.transaction(
      [
        STORES.WALLET,
        STORES.TRANSACTIONS,
        STORES.INVENTORY,
        STORES.MILESTONES,
        STORES.QUIZ,
      ],
      'readonly',
    );

    const [walletRow, txRows, invRows, msRows, quizRows] = await Promise.all([
      requestToPromise(tx.objectStore(STORES.WALLET).get(WALLET_KEY)),
      requestToPromise(tx.objectStore(STORES.TRANSACTIONS).getAll()),
      requestToPromise(tx.objectStore(STORES.INVENTORY).getAll()),
      requestToPromise(tx.objectStore(STORES.MILESTONES).getAll()),
      requestToPromise(tx.objectStore(STORES.QUIZ).getAll()),
    ]);

    await transactionDone(tx);

    const wallet: WalletState = walletRow
      ? {
          schemaVersion: Number(walletRow.schemaVersion),
          balance: Number(walletRow.balance),
          updatedAt: Number(walletRow.updatedAt),
        }
      : {
          schemaVersion: WALLET_SCHEMA_VERSION,
          balance: 0,
          updatedAt: 0,
        };

    type StoredTransaction = CreditTransaction & { _seq?: number };
    const transactions: CreditTransaction[] = (txRows as StoredTransaction[])
      .slice()
      .sort(
        (a, b) =>
          a.createdAt - b.createdAt || (a._seq ?? 0) - (b._seq ?? 0),
      )
      .map(({ _seq: _ignored, ...rest }) => ({ ...rest }));

    const inventory: Record<string, UserCollectionEntry> = {};
    for (const entry of invRows as UserCollectionEntry[]) {
      inventory[entry.cardId] = { ...entry };
    }

    const claimedMilestones: Record<string, ClaimedMilestone> = {};
    for (const ms of msRows as ClaimedMilestone[]) {
      claimedMilestones[ms.milestoneId] = { ...ms };
    }

    const quizProgress: Record<string, QuizProgressEntry> = {};
    for (const quiz of quizRows as QuizProgressEntry[]) {
      quizProgress[quiz.cardId] = { ...quiz };
    }

    return {
      wallet,
      transactions,
      inventory,
      claimedMilestones,
      quizProgress,
    };
  }

  public async hasIdempotencyKey(idempotencyKey: string): Promise<boolean> {
    const db = this.getDb();
    const tx = db.transaction([STORES.TRANSACTIONS], 'readonly');
    const index = tx.objectStore(STORES.TRANSACTIONS).index('by_idempotency_key');
    const existing = await requestToPromise(index.getKey(idempotencyKey));
    await transactionDone(tx);
    return existing !== undefined;
  }

  public async commitRewardTransaction(
    params: CommitRewardParams,
  ): Promise<WalletState> {
    const db = this.getDb();
    const { transaction } = params;

    const tx = db.transaction([STORES.WALLET, STORES.TRANSACTIONS], 'readwrite');
    const walletStore = tx.objectStore(STORES.WALLET);
    const txStore = tx.objectStore(STORES.TRANSACTIONS);

    try {
      const currentWallet = (await requestToPromise(
        walletStore.get(WALLET_KEY),
      )) as (WalletState & { id: number; txSeq?: number }) | undefined;

      const currentBalance = currentWallet?.balance ?? 0;
      const nextBalance = currentBalance + transaction.amount;
      const nextSeq = (currentWallet?.txSeq ?? 0) + 1;

      if (nextBalance < 0 || nextBalance !== transaction.balanceAfter) {
        throw new Error('Wallet balance update failed consistency check');
      }

      const nextWallet: WalletState = {
        schemaVersion:
          currentWallet?.schemaVersion ?? WALLET_SCHEMA_VERSION,
        balance: nextBalance,
        updatedAt: transaction.createdAt,
      };

      await requestToPromise(
        txStore.add({ ...transaction, _seq: nextSeq }),
      );
      await requestToPromise(
        walletStore.put({ id: WALLET_KEY, ...nextWallet, txSeq: nextSeq }),
      );

      await transactionDone(tx);
      return nextWallet;
    } catch (error) {
      try {
        tx.abort();
      } catch {
        // Transaction may already be aborted
      }
      throw error;
    }
  }

  public async commitUnlockTransaction(
    params: CommitUnlockParams,
  ): Promise<{ wallet: WalletState; entry: UserCollectionEntry }> {
    const db = this.getDb();
    const { transaction, collectionId, cardId, unlockedAt } = params;

    const tx = db.transaction(
      [STORES.WALLET, STORES.TRANSACTIONS, STORES.INVENTORY],
      'readwrite',
    );
    const walletStore = tx.objectStore(STORES.WALLET);
    const txStore = tx.objectStore(STORES.TRANSACTIONS);
    const invStore = tx.objectStore(STORES.INVENTORY);

    try {
      const currentWallet = (await requestToPromise(
        walletStore.get(WALLET_KEY),
      )) as (WalletState & { id: number; txSeq?: number }) | undefined;

      const currentBalance = currentWallet?.balance ?? 0;
      const nextBalance = currentBalance + transaction.amount;
      const nextSeq = (currentWallet?.txSeq ?? 0) + 1;

      if (nextBalance < 0 || nextBalance !== transaction.balanceAfter) {
        throw new Error('Insufficient balance or wallet consistency mismatch');
      }

      const existingEntry = (await requestToPromise(
        invStore.get(cardId),
      )) as UserCollectionEntry | undefined;

      const nextEntry: UserCollectionEntry = existingEntry
        ? {
            ...existingEntry,
            count: existingEntry.count + 1,
          }
        : {
            cardId,
            collectionId,
            firstUnlockedAt: unlockedAt,
            count: 1,
          };

      const nextWallet: WalletState = {
        schemaVersion:
          currentWallet?.schemaVersion ?? WALLET_SCHEMA_VERSION,
        balance: nextBalance,
        updatedAt: unlockedAt,
      };

      await requestToPromise(txStore.add({ ...transaction, _seq: nextSeq }));
      await requestToPromise(
        walletStore.put({ id: WALLET_KEY, ...nextWallet, txSeq: nextSeq }),
      );
      await requestToPromise(invStore.put({ ...nextEntry }));

      await transactionDone(tx);
      return { wallet: nextWallet, entry: nextEntry };
    } catch (error) {
      try {
        tx.abort();
      } catch {
        // Transaction may already be aborted
      }
      throw error;
    }
  }

  public async recordQuizAttempt(
    params: RecordQuizAttemptParams,
  ): Promise<QuizProgressEntry> {
    const db = this.getDb();
    const tx = db.transaction([STORES.QUIZ], 'readwrite');
    const quizStore = tx.objectStore(STORES.QUIZ);

    try {
      const existing = (await requestToPromise(
        quizStore.get(params.cardId),
      )) as QuizProgressEntry | undefined;

      const nextEntry: QuizProgressEntry = {
        cardId: params.cardId,
        answeredCorrectly:
          Boolean(existing?.answeredCorrectly) || params.answeredCorrectly,
        attempts: (existing?.attempts ?? 0) + 1,
        lastAttemptedAt: params.attemptedAt,
      };

      await requestToPromise(quizStore.put(nextEntry));
      await transactionDone(tx);
      return nextEntry;
    } catch (error) {
      try {
        tx.abort();
      } catch {
        // Ignore abort error
      }
      throw error;
    }
  }

  public async claimMilestone(
    params: ClaimMilestoneParams,
  ): Promise<WalletState> {
    const db = this.getDb();
    const tx = db.transaction(
      [STORES.MILESTONES, STORES.WALLET, STORES.TRANSACTIONS],
      'readwrite',
    );

    const msStore = tx.objectStore(STORES.MILESTONES);
    const walletStore = tx.objectStore(STORES.WALLET);
    const txStore = tx.objectStore(STORES.TRANSACTIONS);

    try {
      const currentWallet = (await requestToPromise(
        walletStore.get(WALLET_KEY),
      )) as (WalletState & { id: number; txSeq?: number }) | undefined;

      let nextSeq = currentWallet?.txSeq ?? 0;
      let wallet: WalletState = currentWallet
        ? {
            schemaVersion: currentWallet.schemaVersion,
            balance: currentWallet.balance,
            updatedAt: currentWallet.updatedAt,
          }
        : {
            schemaVersion: WALLET_SCHEMA_VERSION,
            balance: 0,
            updatedAt: 0,
          };

      const existing = await requestToPromise(msStore.get(params.milestoneId));
      if (existing) {
        await transactionDone(tx);
        return wallet;
      }

      await requestToPromise(
        msStore.put({
          milestoneId: params.milestoneId,
          collectionId: params.collectionId,
          claimedAt: params.claimedAt,
        }),
      );

      if (params.rewardTransaction) {
        const rewardTx = params.rewardTransaction;
        const nextBalance = wallet.balance + rewardTx.amount;
        if (nextBalance < 0 || nextBalance !== rewardTx.balanceAfter) {
          throw new Error('Milestone wallet update consistency mismatch');
        }
        nextSeq += 1;
        wallet = {
          schemaVersion: wallet.schemaVersion,
          balance: nextBalance,
          updatedAt: rewardTx.createdAt,
        };
        await requestToPromise(txStore.add({ ...rewardTx, _seq: nextSeq }));
        await requestToPromise(
          walletStore.put({ id: WALLET_KEY, ...wallet, txSeq: nextSeq }),
        );
      }

      await transactionDone(tx);
      return wallet;
    } catch (error) {
      try {
        tx.abort();
      } catch {
        // Ignore abort error
      }
      throw error;
    }
  }

  public async resetAll(): Promise<void> {
    const db = this.getDb();
    const tx = db.transaction(
      [
        STORES.WALLET,
        STORES.TRANSACTIONS,
        STORES.INVENTORY,
        STORES.MILESTONES,
        STORES.QUIZ,
      ],
      'readwrite',
    );

    await Promise.all([
      requestToPromise(tx.objectStore(STORES.TRANSACTIONS).clear()),
      requestToPromise(tx.objectStore(STORES.INVENTORY).clear()),
      requestToPromise(tx.objectStore(STORES.MILESTONES).clear()),
      requestToPromise(tx.objectStore(STORES.QUIZ).clear()),
      requestToPromise(
        tx.objectStore(STORES.WALLET).put({
          id: WALLET_KEY,
          schemaVersion: WALLET_SCHEMA_VERSION,
          balance: 0,
          updatedAt: 0,
          txSeq: 0,
        }),
      ),
    ]);

    await transactionDone(tx);
  }

  public async loadPreferences(): Promise<AppPreferences | null> {
    const db = this.getDb();
    const tx = db.transaction([STORES.PREFERENCES], 'readonly');
    const row = (await requestToPromise(
      tx.objectStore(STORES.PREFERENCES).get(PREFERENCES_KEY),
    )) as { key: string; value: Partial<AppPreferences> } | undefined;
    await transactionDone(tx);
    if (!row || !row.value) {
      return null;
    }
    return normalizeAppPreferences(row.value);
  }

  public async savePreferences(preferences: AppPreferences): Promise<void> {
    const db = this.getDb();
    const tx = db.transaction([STORES.PREFERENCES], 'readwrite');
    await requestToPromise(
      tx.objectStore(STORES.PREFERENCES).put({
        key: PREFERENCES_KEY,
        value: { ...preferences },
      }),
    );
    await transactionDone(tx);
  }
}
