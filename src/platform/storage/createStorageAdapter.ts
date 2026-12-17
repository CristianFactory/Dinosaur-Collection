import { Capacitor } from '@capacitor/core';
import type { CapacitorSQLitePlugin } from '@capacitor-community/sqlite';
import type { StoragePort } from '@/src/core';
import { CapacitorSQLiteStorage } from './CapacitorSQLiteStorage';
import { WebIndexedDBStorage } from './WebIndexedDBStorage';

export type StoragePlatformKind = 'sqlite' | 'indexeddb';

export interface CreateStorageAdapterOptions {
  databaseName?: string;
  isNativePlatform?: () => boolean;
  getPlatform?: () => string;
  sqlitePlugin?: CapacitorSQLitePlugin;
  indexedDBFactory?: IDBFactory;
}

export function detectStoragePlatform(
  options: Pick<CreateStorageAdapterOptions, 'isNativePlatform' | 'getPlatform'> = {},
): StoragePlatformKind {
  const isNative = options.isNativePlatform
    ? options.isNativePlatform()
    : Capacitor.isNativePlatform();
  const platform = options.getPlatform
    ? options.getPlatform()
    : Capacitor.getPlatform();

  if (isNative && (platform === 'android' || platform === 'ios')) {
    return 'sqlite';
  }
  return 'indexeddb';
}

export function createStorageAdapter(
  options: CreateStorageAdapterOptions = {},
): StoragePort {
  const kind = detectStoragePlatform(options);

  if (kind === 'sqlite') {
    return new CapacitorSQLiteStorage({
      databaseName: options.databaseName,
      sqlitePlugin: options.sqlitePlugin,
    });
  }

  return new WebIndexedDBStorage({
    databaseName: options.databaseName,
    indexedDBFactory: options.indexedDBFactory,
  });
}
