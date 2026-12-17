import { DatabaseSync } from 'node:sqlite';
import type {
  CapacitorSQLitePlugin,
  capConnectionOptions,
  capSQLiteChanges,
  capSQLiteExecuteOptions,
  capSQLiteOptions,
  capSQLiteQueryOptions,
  capSQLiteResult,
  capSQLiteRunOptions,
  capSQLiteValues,
} from '@capacitor-community/sqlite';

/**
 * Node-side bridge implementing CapacitorSQLitePlugin backed by real SQLite (node:sqlite)
 * on disk or in memory, enabling genuine SQL, constraint, and rollback verification.
 */
export class NodeSqlitePluginBridge {
  private readonly dbPath: string;
  private db: DatabaseSync | null = null;
  private inTransaction = false;
  public failOnNextStatementMatch: RegExp | null = null;

  constructor(dbPath: string) {
    this.dbPath = dbPath;
  }

  private getDb(): DatabaseSync {
    if (!this.db) {
      throw new Error('SQLite connection is not open');
    }
    return this.db;
  }

  public asPlugin(): CapacitorSQLitePlugin {
    const self = this;
    const unsupported = () => {
      throw new Error('Method not needed in NodeSqlitePluginBridge');
    };

    return {
      async isDBOpen(): Promise<capSQLiteResult> {
        return { result: self.db !== null };
      },
      async isDBExists(): Promise<capSQLiteResult> {
        return { result: false };
      },
      async createConnection(_options: capConnectionOptions): Promise<void> {
        // Opening is deferred to open()
      },
      async open(_options: capSQLiteOptions): Promise<void> {
        if (!self.db) {
          self.db = new DatabaseSync(self.dbPath);
        }
      },
      async closeConnection(_options: capSQLiteOptions): Promise<void> {
        if (self.db) {
          self.db.close();
          self.db = null;
          self.inTransaction = false;
        }
      },
      async close(_options: capSQLiteOptions): Promise<void> {
        if (self.db) {
          self.db.close();
          self.db = null;
          self.inTransaction = false;
        }
      },
      async beginTransaction(): Promise<capSQLiteChanges> {
        self.getDb().exec('BEGIN IMMEDIATE TRANSACTION;');
        self.inTransaction = true;
        return { changes: { changes: 0 } };
      },
      async commitTransaction(): Promise<capSQLiteChanges> {
        self.getDb().exec('COMMIT;');
        self.inTransaction = false;
        return { changes: { changes: 0 } };
      },
      async rollbackTransaction(): Promise<capSQLiteChanges> {
        if (self.inTransaction) {
          self.getDb().exec('ROLLBACK;');
          self.inTransaction = false;
        }
        return { changes: { changes: 0 } };
      },
      async isTransactionActive(): Promise<capSQLiteResult> {
        return { result: self.inTransaction };
      },
      async execute(options: capSQLiteExecuteOptions): Promise<capSQLiteChanges> {
        const sql = options.statements ?? '';
        self.getDb().exec(sql);
        return { changes: { changes: 0 } };
      },
      async run(options: capSQLiteRunOptions): Promise<capSQLiteChanges> {
        const sql = options.statement ?? '';
        if (
          self.failOnNextStatementMatch &&
          self.failOnNextStatementMatch.test(sql)
        ) {
          self.failOnNextStatementMatch = null;
          throw new Error(`Simulated SQLite failure on statement: ${sql}`);
        }
        const stmt = self.getDb().prepare(sql);
        const result = stmt.run(...(options.values ?? []));
        return {
          changes: {
            changes: Number(result.changes),
            lastId: Number(result.lastInsertRowid),
          },
        };
      },
      async query(options: capSQLiteQueryOptions): Promise<capSQLiteValues> {
        const sql = options.statement ?? '';
        const stmt = self.getDb().prepare(sql);
        const rows = stmt.all(...(options.values ?? []));
        return { values: rows as Record<string, unknown>[] };
      },
      initWebStore: unsupported,
      saveToStore: unsupported,
      getFromLocalDiskToStore: unsupported,
      saveToLocalDisk: unsupported,
      isSecretStored: unsupported,
      setEncryptionSecret: unsupported,
      changeEncryptionSecret: unsupported,
      clearEncryptionSecret: unsupported,
      checkEncryptionSecret: unsupported,
      echo: unsupported,
      getUrl: unsupported,
      getVersion: unsupported,
      executeSet: unsupported,
      isDatabaseEncrypted: unsupported,
      isInConfigEncryption: unsupported,
      isInConfigBiometricAuth: unsupported,
      isDatabase: unsupported,
      isTableExists: unsupported,
      deleteDatabase: unsupported,
    } as unknown as CapacitorSQLitePlugin;
  }
}
