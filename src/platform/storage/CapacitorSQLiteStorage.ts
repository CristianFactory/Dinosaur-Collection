import type { CapacitorSQLitePlugin } from '@capacitor-community/sqlite';
import type {
  ClaimedMilestone,
  ClaimMilestoneParams,
  CommitRewardParams,
  CommitUnlockParams,
  CreditTransaction,
  CreditTransactionType,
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

export const CURRENT_SQLITE_SCHEMA_VERSION = 1;
const PREFERENCES_KEY = 'user_preferences';

async function withStartupTimeout<T>(step: string, operation: () => Promise<T>, timeoutMs = 20000): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      operation(),
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`Android SQLite: tiempo agotado al ${step} (\u003c${timeoutMs / 1000} segundos).`)), timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

interface SQLiteMigration {
  version: number;
  statements: string;
}

const MIGRATIONS: readonly SQLiteMigration[] = [
  {
    version: 1,
    statements: `
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version INTEGER PRIMARY KEY,
        applied_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS wallet_state (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        balance INTEGER NOT NULL CHECK (balance >= 0),
        schema_version INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS credit_transactions (
        id TEXT PRIMARY KEY,
        idempotency_key TEXT NOT NULL UNIQUE,
        type TEXT NOT NULL,
        amount INTEGER NOT NULL,
        balance_after INTEGER NOT NULL CHECK (balance_after >= 0),
        reference_id TEXT,
        created_at INTEGER NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_credit_transactions_created_at
        ON credit_transactions (created_at ASC);

      CREATE TABLE IF NOT EXISTS user_inventory (
        card_id TEXT PRIMARY KEY,
        collection_id TEXT NOT NULL,
        first_unlocked_at INTEGER NOT NULL,
        count INTEGER NOT NULL CHECK (count >= 1)
      );

      CREATE TABLE IF NOT EXISTS claimed_milestones (
        milestone_id TEXT PRIMARY KEY,
        collection_id TEXT NOT NULL,
        claimed_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS quiz_progress (
        card_id TEXT PRIMARY KEY,
        answered_correctly INTEGER NOT NULL DEFAULT 0,
        attempts INTEGER NOT NULL DEFAULT 0,
        last_attempted_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS app_preferences (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );

      INSERT OR IGNORE INTO wallet_state (id, balance, schema_version, updated_at)
      VALUES (1, 0, 1, 0);
    `,
  },
];

export interface CapacitorSQLiteStorageOptions {
  databaseName?: string;
  sqlitePlugin?: CapacitorSQLitePlugin;
}

export class CapacitorSQLiteStorage implements StoragePort {
  private readonly databaseName: string;
  private sqlitePlugin?: CapacitorSQLitePlugin;
  private initialized = false;

  constructor(options: CapacitorSQLiteStorageOptions = {}) {
    this.databaseName = options.databaseName ?? 'collection_engine_db';
    this.sqlitePlugin = options.sqlitePlugin;
  }

  private async getPlugin(): Promise<CapacitorSQLitePlugin> {
    if (this.sqlitePlugin) {
      return this.sqlitePlugin;
    }
    const mod = await import('@capacitor-community/sqlite');
    this.sqlitePlugin = mod.CapacitorSQLite;
    return this.sqlitePlugin;
  }

  public async initialize(): Promise<void> {
    if (this.initialized) {
      return;
    }

    const plugin = await withStartupTimeout('cargar el complemento nativo', () => this.getPlugin());
    const isDbOpenRes = await withStartupTimeout(
      'comprobar si la base de datos está abierta',
      () => plugin.isDBOpen({ database: this.databaseName }).catch(() => ({ result: false })),
    );

    if (!isDbOpenRes.result) {
      // On Android cold restarts the SQLite file exists on disk (isDBExists=true)
      // while the native connection map is empty, so createConnection must always
      // be called before open().
      try {
        await withStartupTimeout('crear la conexión con la base de datos', () =>
          plugin.createConnection({
            database: this.databaseName,
            encrypted: false,
            mode: 'no-encryption',
            version: CURRENT_SQLITE_SCHEMA_VERSION,
            readonly: false,
          }),
        );
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        if (!/already exists/i.test(message)) {
          throw error;
        }
      }

      await withStartupTimeout('abrir la base de datos', () => plugin.open({ database: this.databaseName }));
    }

    await withStartupTimeout('aplicar las migraciones de SQLite', () => this.runMigrations(), 30000);
    this.initialized = true;
  }

  private async runMigrations(): Promise<void> {
    const plugin = await this.getPlugin();

    // Ensure schema_migrations exists before querying applied versions
    await plugin.execute({
      database: this.databaseName,
      statements: `
        CREATE TABLE IF NOT EXISTS schema_migrations (
          version INTEGER PRIMARY KEY,
          applied_at INTEGER NOT NULL
        );
      `,
      transaction: true,
    });

    const appliedRes = await plugin.query({
      database: this.databaseName,
      statement: 'SELECT version FROM schema_migrations ORDER BY version ASC;',
      values: [],
    });

    const appliedVersions = new Set<number>(
      (appliedRes.values ?? []).map((row: Record<string, unknown>) =>
        Number(row.version),
      ),
    );

    for (const migration of MIGRATIONS) {
      if (appliedVersions.has(migration.version)) {
        continue;
      }

      await this.withTransaction(async () => {
        await plugin.execute({
          database: this.databaseName,
          statements: migration.statements,
          transaction: false,
        });

        await plugin.run({
          database: this.databaseName,
          statement:
            'INSERT OR REPLACE INTO schema_migrations (version, applied_at) VALUES (?, ?);',
          values: [migration.version, Date.now()],
          transaction: false,
        });

        await plugin.run({
          database: this.databaseName,
          statement: 'UPDATE wallet_state SET schema_version = ? WHERE id = 1;',
          values: [migration.version],
          transaction: false,
        });
      });
    }

    // Ensure app_preferences table exists on databases upgraded from pre-Phase 5 schema
    await plugin.execute({
      database: this.databaseName,
      statements: `
        CREATE TABLE IF NOT EXISTS app_preferences (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL
        );
      `,
      transaction: true,
    });
  }

  private async withTransaction<T>(fn: () => Promise<T>): Promise<T> {
    const plugin = await this.getPlugin();
    await plugin.beginTransaction({ database: this.databaseName });
    try {
      const result = await fn();
      await plugin.commitTransaction({ database: this.databaseName });
      return result;
    } catch (error) {
      try {
        await plugin.rollbackTransaction({ database: this.databaseName });
      } catch {
        // Ignore rollback failure if transaction was already closed
      }
      throw error;
    }
  }

  private assertReady(): void {
    if (!this.initialized) {
      throw new Error('CapacitorSQLiteStorage must be initialized before use');
    }
  }

  public async close(): Promise<void> {
    if (!this.initialized) {
      return;
    }
    const plugin = await this.getPlugin();
    await plugin.closeConnection({ database: this.databaseName });
    this.initialized = false;
  }

  public async loadProgress(): Promise<UserProgressSnapshot> {
    this.assertReady();
    const plugin = await this.getPlugin();

    const walletRes = await plugin.query({
      database: this.databaseName,
      statement:
        'SELECT balance, schema_version, updated_at FROM wallet_state WHERE id = 1;',
      values: [],
    });

    const walletRow = (walletRes.values ?? [])[0] as
      | Record<string, unknown>
      | undefined;

    const wallet: WalletState = walletRow
      ? {
          schemaVersion: Number(walletRow.schema_version),
          balance: Number(walletRow.balance),
          updatedAt: Number(walletRow.updated_at),
        }
      : {
          schemaVersion: CURRENT_SQLITE_SCHEMA_VERSION,
          balance: 0,
          updatedAt: 0,
        };

    const txRes = await plugin.query({
      database: this.databaseName,
      statement: `
        SELECT id, idempotency_key, type, amount, balance_after, reference_id, created_at
        FROM credit_transactions
        ORDER BY created_at ASC, rowid ASC;
      `,
      values: [],
    });

    const transactions: CreditTransaction[] = (txRes.values ?? []).map(
      (row: Record<string, unknown>) => ({
        id: String(row.id),
        idempotencyKey: String(row.idempotency_key),
        type: String(row.type) as CreditTransactionType,
        amount: Number(row.amount),
        balanceAfter: Number(row.balance_after),
        referenceId:
          row.reference_id === null || row.reference_id === undefined
            ? null
            : String(row.reference_id),
        createdAt: Number(row.created_at),
      }),
    );

    const invRes = await plugin.query({
      database: this.databaseName,
      statement:
        'SELECT card_id, collection_id, first_unlocked_at, count FROM user_inventory;',
      values: [],
    });

    const inventory: Record<string, UserCollectionEntry> = {};
    for (const row of (invRes.values ?? []) as Record<string, unknown>[]) {
      const cardId = String(row.card_id);
      inventory[cardId] = {
        cardId,
        collectionId: String(row.collection_id),
        firstUnlockedAt: Number(row.first_unlocked_at),
        count: Number(row.count),
      };
    }

    const msRes = await plugin.query({
      database: this.databaseName,
      statement:
        'SELECT milestone_id, collection_id, claimed_at FROM claimed_milestones;',
      values: [],
    });

    const claimedMilestones: Record<string, ClaimedMilestone> = {};
    for (const row of (msRes.values ?? []) as Record<string, unknown>[]) {
      const milestoneId = String(row.milestone_id);
      claimedMilestones[milestoneId] = {
        milestoneId,
        collectionId: String(row.collection_id),
        claimedAt: Number(row.claimed_at),
      };
    }

    const quizRes = await plugin.query({
      database: this.databaseName,
      statement:
        'SELECT card_id, answered_correctly, attempts, last_attempted_at FROM quiz_progress;',
      values: [],
    });

    const quizProgress: Record<string, QuizProgressEntry> = {};
    for (const row of (quizRes.values ?? []) as Record<string, unknown>[]) {
      const cardId = String(row.card_id);
      quizProgress[cardId] = {
        cardId,
        answeredCorrectly: Number(row.answered_correctly) === 1,
        attempts: Number(row.attempts),
        lastAttemptedAt: Number(row.last_attempted_at),
      };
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
    this.assertReady();
    const plugin = await this.getPlugin();
    const res = await plugin.query({
      database: this.databaseName,
      statement:
        'SELECT 1 AS found FROM credit_transactions WHERE idempotency_key = ? LIMIT 1;',
      values: [idempotencyKey],
    });
    return (res.values ?? []).length > 0;
  }

  public async commitRewardTransaction(
    params: CommitRewardParams,
  ): Promise<WalletState> {
    this.assertReady();
    const plugin = await this.getPlugin();
    const { transaction } = params;

    return this.withTransaction(async () => {
      const updateRes = await plugin.run({
        database: this.databaseName,
        statement: `
          UPDATE wallet_state
          SET balance = balance + ?, updated_at = ?
          WHERE id = 1 AND balance + ? = ? AND balance + ? >= 0;
        `,
        values: [
          transaction.amount,
          transaction.createdAt,
          transaction.amount,
          transaction.balanceAfter,
          transaction.amount,
        ],
        transaction: false,
      });

      if ((updateRes.changes?.changes ?? 0) !== 1) {
        throw new Error('Wallet balance update failed consistency check');
      }

      await plugin.run({
        database: this.databaseName,
        statement: `
          INSERT INTO credit_transactions (
            id, idempotency_key, type, amount, balance_after, reference_id, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?);
        `,
        values: [
          transaction.id,
          transaction.idempotencyKey,
          transaction.type,
          transaction.amount,
          transaction.balanceAfter,
          transaction.referenceId,
          transaction.createdAt,
        ],
        transaction: false,
      });

      return this.readWalletInTransaction();
    });
  }

  public async commitUnlockTransaction(
    params: CommitUnlockParams,
  ): Promise<{ wallet: WalletState; entry: UserCollectionEntry }> {
    this.assertReady();
    const plugin = await this.getPlugin();
    const { transaction, collectionId, cardId, unlockedAt } = params;

    return this.withTransaction(async () => {
      const walletUpdate = await plugin.run({
        database: this.databaseName,
        statement: `
          UPDATE wallet_state
          SET balance = balance + ?, updated_at = ?
          WHERE id = 1 AND balance + ? >= 0 AND balance + ? = ?;
        `,
        values: [
          transaction.amount,
          unlockedAt,
          transaction.amount,
          transaction.amount,
          transaction.balanceAfter,
        ],
        transaction: false,
      });

      if ((walletUpdate.changes?.changes ?? 0) !== 1) {
        throw new Error('Insufficient balance or wallet consistency mismatch');
      }

      await plugin.run({
        database: this.databaseName,
        statement: `
          INSERT INTO credit_transactions (
            id, idempotency_key, type, amount, balance_after, reference_id, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?);
        `,
        values: [
          transaction.id,
          transaction.idempotencyKey,
          transaction.type,
          transaction.amount,
          transaction.balanceAfter,
          transaction.referenceId,
          transaction.createdAt,
        ],
        transaction: false,
      });

      await plugin.run({
        database: this.databaseName,
        statement: `
          INSERT INTO user_inventory (card_id, collection_id, first_unlocked_at, count)
          VALUES (?, ?, ?, 1)
          ON CONFLICT(card_id) DO UPDATE SET count = count + 1;
        `,
        values: [cardId, collectionId, unlockedAt],
        transaction: false,
      });

      const entryRes = await plugin.query({
        database: this.databaseName,
        statement:
          'SELECT card_id, collection_id, first_unlocked_at, count FROM user_inventory WHERE card_id = ?;',
        values: [cardId],
      });

      const row = (entryRes.values ?? [])[0] as
        | Record<string, unknown>
        | undefined;
      if (!row) {
        throw new Error(`Failed to read updated inventory entry for ${cardId}`);
      }

      const wallet = await this.readWalletInTransaction();

      return {
        wallet,
        entry: {
          cardId: String(row.card_id),
          collectionId: String(row.collection_id),
          firstUnlockedAt: Number(row.first_unlocked_at),
          count: Number(row.count),
        },
      };
    });
  }

  public async recordQuizAttempt(
    params: RecordQuizAttemptParams,
  ): Promise<QuizProgressEntry> {
    this.assertReady();
    const plugin = await this.getPlugin();

    return this.withTransaction(async () => {
      await plugin.run({
        database: this.databaseName,
        statement: `
          INSERT INTO quiz_progress (card_id, answered_correctly, attempts, last_attempted_at)
          VALUES (?, ?, 1, ?)
          ON CONFLICT(card_id) DO UPDATE SET
            answered_correctly = MAX(quiz_progress.answered_correctly, excluded.answered_correctly),
            attempts = quiz_progress.attempts + 1,
            last_attempted_at = excluded.last_attempted_at;
        `,
        values: [
          params.cardId,
          params.answeredCorrectly ? 1 : 0,
          params.attemptedAt,
        ],
        transaction: false,
      });

      const res = await plugin.query({
        database: this.databaseName,
        statement:
          'SELECT card_id, answered_correctly, attempts, last_attempted_at FROM quiz_progress WHERE card_id = ?;',
        values: [params.cardId],
      });

      const row = (res.values ?? [])[0] as Record<string, unknown>;
      return {
        cardId: String(row.card_id),
        answeredCorrectly: Number(row.answered_correctly) === 1,
        attempts: Number(row.attempts),
        lastAttemptedAt: Number(row.last_attempted_at),
      };
    });
  }

  public async claimMilestone(
    params: ClaimMilestoneParams,
  ): Promise<WalletState> {
    this.assertReady();
    const plugin = await this.getPlugin();

    return this.withTransaction(async () => {
      const existing = await plugin.query({
        database: this.databaseName,
        statement:
          'SELECT milestone_id FROM claimed_milestones WHERE milestone_id = ? LIMIT 1;',
        values: [params.milestoneId],
      });

      if ((existing.values ?? []).length > 0) {
        return this.readWalletInTransaction();
      }

      await plugin.run({
        database: this.databaseName,
        statement: `
          INSERT INTO claimed_milestones (milestone_id, collection_id, claimed_at)
          VALUES (?, ?, ?);
        `,
        values: [params.milestoneId, params.collectionId, params.claimedAt],
        transaction: false,
      });

      if (params.rewardTransaction) {
        const tx = params.rewardTransaction;
        const walletUpdate = await plugin.run({
          database: this.databaseName,
          statement: `
            UPDATE wallet_state
            SET balance = balance + ?, updated_at = ?
            WHERE id = 1 AND balance + ? = ? AND balance + ? >= 0;
          `,
          values: [
            tx.amount,
            tx.createdAt,
            tx.amount,
            tx.balanceAfter,
            tx.amount,
          ],
          transaction: false,
        });

        if ((walletUpdate.changes?.changes ?? 0) !== 1) {
          throw new Error('Milestone wallet update consistency mismatch');
        }

        await plugin.run({
          database: this.databaseName,
          statement: `
            INSERT INTO credit_transactions (
              id, idempotency_key, type, amount, balance_after, reference_id, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?);
          `,
          values: [
            tx.id,
            tx.idempotencyKey,
            tx.type,
            tx.amount,
            tx.balanceAfter,
            tx.referenceId,
            tx.createdAt,
          ],
          transaction: false,
        });
      }

      return this.readWalletInTransaction();
    });
  }

  public async resetAll(): Promise<void> {
    this.assertReady();
    const plugin = await this.getPlugin();

    await this.withTransaction(async () => {
      await plugin.execute({
        database: this.databaseName,
        statements: `
          DELETE FROM credit_transactions;
          DELETE FROM user_inventory;
          DELETE FROM claimed_milestones;
          DELETE FROM quiz_progress;
          UPDATE wallet_state SET balance = 0, updated_at = 0 WHERE id = 1;
        `,
        transaction: false,
      });
    });
  }

  private async readWalletInTransaction(): Promise<WalletState> {
    const plugin = await this.getPlugin();
    const res = await plugin.query({
      database: this.databaseName,
      statement:
        'SELECT balance, schema_version, updated_at FROM wallet_state WHERE id = 1;',
      values: [],
    });
    const row = (res.values ?? [])[0] as Record<string, unknown>;
    return {
      schemaVersion: Number(row.schema_version),
      balance: Number(row.balance),
      updatedAt: Number(row.updated_at),
    };
  }

  public async loadPreferences(): Promise<AppPreferences | null> {
    this.assertReady();
    const plugin = await this.getPlugin();
    const res = await plugin.query({
      database: this.databaseName,
      statement: 'SELECT value FROM app_preferences WHERE key = ? LIMIT 1;',
      values: [PREFERENCES_KEY],
    });
    const row = (res.values ?? [])[0] as Record<string, unknown> | undefined;
    if (!row || typeof row.value !== 'string') {
      return null;
    }
    try {
      const parsed = JSON.parse(row.value) as Partial<AppPreferences>;
      return normalizeAppPreferences(parsed);
    } catch {
      return null;
    }
  }

  public async savePreferences(preferences: AppPreferences): Promise<void> {
    this.assertReady();
    const plugin = await this.getPlugin();
    await plugin.run({
      database: this.databaseName,
      statement:
        'INSERT OR REPLACE INTO app_preferences (key, value) VALUES (?, ?);',
      values: [PREFERENCES_KEY, JSON.stringify(preferences)],
      transaction: true,
    });
  }
}
