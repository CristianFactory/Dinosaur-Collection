import type { StoragePort } from '@/src/core';
import { WebIndexedDBStorage } from './WebIndexedDBStorage';

export type StoragePlatformKind = 'sqlite' | 'indexeddb';

export interface CreateStorageAdapterOptions {
  databaseName?: string;
  isNativePlatform?: () => boolean;
  getPlatform?: () => string;
  indexedDBFactory?: IDBFactory;
}

/**
 * Use IndexedDB on every platform, including Android/iOS WebViews.
 *
 * The native SQLite bridge was hanging during Android cold-start in production.
 * IndexedDB is supported by the Capacitor WebView, works offline, and already
 * has the same transactional persistence contract used by the web app.
 * CapacitorSQLiteStorage remains available for explicit use and its own tests,
 * but it is no longer selected automatically by the application.
 */
export function detectStoragePlatform(
  _options: Pick<CreateStorageAdapterOptions, 'isNativePlatform' | 'getPlatform'> = {},
): StoragePlatformKind {
  return 'indexeddb';
}

export function createStorageAdapter(
  options: CreateStorageAdapterOptions = {},
): StoragePort {
  return new WebIndexedDBStorage({
    databaseName: options.databaseName,
    indexedDBFactory: options.indexedDBFactory,
  });
}
