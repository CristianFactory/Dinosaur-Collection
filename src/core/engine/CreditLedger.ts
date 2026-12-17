import type { StoragePort } from '../ports/StoragePort';
import type {
  CreditTransaction,
  CreditTransactionType,
  WalletState,
} from '../types/credits';
import { EngineError } from './errors';

export interface GrantCreditsInput {
  amount: number;
  idempotencyKey: string;
  type: Extract<CreditTransactionType, 'AD_REWARD' | 'COLLECTION_MILESTONE'>;
  referenceId?: string | null;
  now?: number;
}

export interface GrantCreditsResult {
  granted: boolean;
  duplicate: boolean;
  wallet: WalletState;
  transaction: CreditTransaction;
}

function createTransactionId(): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export class CreditLedger {
  private readonly storage: StoragePort;
  private wallet: WalletState = {
    schemaVersion: 1,
    balance: 0,
    updatedAt: 0,
  };
  private transactions: CreditTransaction[] = [];
  private transactionsByIdempotency = new Map<string, CreditTransaction>();
  private inFlightGrants = new Map<string, Promise<GrantCreditsResult>>();

  constructor(storage: StoragePort) {
    this.storage = storage;
  }

  public hydrate(
    wallet: WalletState,
    transactions: readonly CreditTransaction[],
  ): void {
    if (!Number.isInteger(wallet.balance) || wallet.balance < 0) {
      throw new EngineError(
        'LEDGER_INCONSISTENCY',
        `Invalid persisted balance: ${wallet.balance}`,
      );
    }

    const sorted = [...transactions].sort(
      (a, b) => a.createdAt - b.createdAt,
    );

    let computedBalance = 0;
    const seenKeys = new Map<string, CreditTransaction>();

    for (const tx of sorted) {
      if (!Number.isInteger(tx.amount) || tx.amount === 0) {
        throw new EngineError(
          'LEDGER_INCONSISTENCY',
          `Invalid transaction amount in ledger: ${tx.id}`,
        );
      }
      if (!tx.idempotencyKey) {
        throw new EngineError(
          'LEDGER_INCONSISTENCY',
          `Missing idempotencyKey in transaction: ${tx.id}`,
        );
      }
      if (seenKeys.has(tx.idempotencyKey)) {
        throw new EngineError(
          'LEDGER_INCONSISTENCY',
          `Duplicate idempotencyKey in persisted ledger: ${tx.idempotencyKey}`,
        );
      }

      computedBalance += tx.amount;
      if (computedBalance < 0 || computedBalance !== tx.balanceAfter) {
        throw new EngineError(
          'LEDGER_INCONSISTENCY',
          `Balance mismatch at transaction ${tx.id}: expected ${computedBalance}, found ${tx.balanceAfter}`,
        );
      }

      seenKeys.set(tx.idempotencyKey, tx);
    }

    if (sorted.length > 0 && computedBalance !== wallet.balance) {
      throw new EngineError(
        'LEDGER_INCONSISTENCY',
        `Wallet balance (${wallet.balance}) does not match ledger sum (${computedBalance})`,
      );
    }

    if (sorted.length === 0 && wallet.balance !== 0) {
      throw new EngineError(
        'LEDGER_INCONSISTENCY',
        `Wallet has non-zero balance (${wallet.balance}) with empty transaction ledger`,
      );
    }

    this.wallet = { ...wallet };
    this.transactions = sorted;
    this.transactionsByIdempotency = seenKeys;
  }

  public getWallet(): WalletState {
    return { ...this.wallet };
  }

  public getBalance(): number {
    return this.wallet.balance;
  }

  public hasSufficientCredits(requiredAmount: number): boolean {
    if (!Number.isInteger(requiredAmount) || requiredAmount < 0) {
      throw new EngineError(
        'INVALID_AMOUNT',
        `Required credit amount must be a non-negative integer, received ${requiredAmount}`,
      );
    }
    return this.wallet.balance >= requiredAmount;
  }

  public getTransactions(): readonly CreditTransaction[] {
    return this.transactions.map((tx) => ({ ...tx }));
  }

  public getTotalEarned(): number {
    return this.transactions.reduce(
      (sum, tx) => (tx.amount > 0 ? sum + tx.amount : sum),
      0,
    );
  }

  public getTotalSpent(): number {
    return this.transactions.reduce(
      (sum, tx) => (tx.amount < 0 ? sum + Math.abs(tx.amount) : sum),
      0,
    );
  }

  public async grantCredits(
    input: GrantCreditsInput,
  ): Promise<GrantCreditsResult> {
    if (!Number.isInteger(input.amount) || input.amount <= 0) {
      throw new EngineError(
        'INVALID_AMOUNT',
        `Reward amount must be a positive integer, received ${input.amount}`,
      );
    }

    const key = input.idempotencyKey.trim();
    if (!key) {
      throw new EngineError(
        'INVALID_IDEMPOTENCY_KEY',
        'Idempotency key cannot be empty',
      );
    }

    const existing = this.transactionsByIdempotency.get(key);
    if (existing) {
      return {
        granted: false,
        duplicate: true,
        wallet: this.getWallet(),
        transaction: { ...existing },
      };
    }

    const activePromise = this.inFlightGrants.get(key);
    if (activePromise) {
      const firstResult = await activePromise;
      return {
        granted: false,
        duplicate: true,
        wallet: this.getWallet(),
        transaction: { ...firstResult.transaction },
      };
    }

    const operation = (async (): Promise<GrantCreditsResult> => {
      const persistedDuplicate = await this.storage.hasIdempotencyKey(key);
      if (persistedDuplicate) {
        const snapshot = await this.storage.loadProgress();
        this.hydrate(snapshot.wallet, snapshot.transactions);
        const storedTx = this.transactionsByIdempotency.get(key);
        if (!storedTx) {
          throw new EngineError(
            'LEDGER_INCONSISTENCY',
            `Idempotency key ${key} exists in storage but transaction was not found`,
          );
        }
        return {
          granted: false,
          duplicate: true,
          wallet: this.getWallet(),
          transaction: { ...storedTx },
        };
      }

      const timestamp = input.now ?? Date.now();
      const transaction: CreditTransaction = {
        id: createTransactionId(),
        idempotencyKey: key,
        type: input.type,
        amount: input.amount,
        balanceAfter: this.wallet.balance + input.amount,
        referenceId: input.referenceId ?? null,
        createdAt: timestamp,
      };

      let committedWallet: WalletState;
      try {
        committedWallet = await this.storage.commitRewardTransaction({
          transaction,
        });
      } catch (error) {
        throw new EngineError(
          'STORAGE_ERROR',
          'Failed to persist credit reward transaction',
          error,
        );
      }

      this.applyCommittedTransaction(transaction, committedWallet);

      return {
        granted: true,
        duplicate: false,
        wallet: this.getWallet(),
        transaction: { ...transaction },
      };
    })();

    this.inFlightGrants.set(key, operation);
    try {
      return await operation;
    } finally {
      this.inFlightGrants.delete(key);
    }
  }

  public prepareUnlockDebit(params: {
    cost: number;
    cardId: string;
    idempotencyKey: string;
    now?: number;
  }): CreditTransaction {
    const { cost, cardId, idempotencyKey, now } = params;

    if (!Number.isInteger(cost) || cost < 0) {
      throw new EngineError(
        'INVALID_AMOUNT',
        `Unlock cost must be a non-negative integer, received ${cost}`,
      );
    }

    const key = idempotencyKey.trim();
    if (!key) {
      throw new EngineError(
        'INVALID_IDEMPOTENCY_KEY',
        'Idempotency key cannot be empty',
      );
    }

    if (this.transactionsByIdempotency.has(key)) {
      throw new EngineError(
        'DUPLICATE_TRANSACTION',
        `Transaction with idempotencyKey "${key}" already exists`,
      );
    }

    if (this.wallet.balance < cost) {
      throw new EngineError(
        'INSUFFICIENT_CREDITS',
        `Insufficient credits: required ${cost}, available ${this.wallet.balance}`,
      );
    }

    return {
      id: createTransactionId(),
      idempotencyKey: key,
      type: 'CARD_UNLOCK',
      amount: -cost,
      balanceAfter: this.wallet.balance - cost,
      referenceId: cardId,
      createdAt: now ?? Date.now(),
    };
  }

  public applyCommittedTransaction(
    transaction: CreditTransaction,
    committedWallet: WalletState,
  ): void {
    this.wallet = { ...committedWallet };
    this.transactions.push({ ...transaction });
    this.transactionsByIdempotency.set(transaction.idempotencyKey, {
      ...transaction,
    });
  }
}
