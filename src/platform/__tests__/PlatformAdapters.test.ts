import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  RewardAdPluginEvents,
  type AdMobError,
  type AdMobPlugin,
  type AdMobRewardItem,
} from '@capacitor-community/admob';
import { IDBFactory } from 'fake-indexeddb';
import {
  CollectionEngine,
  EngineError,
  type CardDefinition,
  type RarityDefinition,
  type RarityId,
  type ThemePack,
} from '@/src/core';
import {
  AdMobRewardedProvider,
  CapacitorSQLiteStorage,
  createStorageAdapter,
  detectStoragePlatform,
  GOOGLE_TEST_REWARDED_AD_UNIT_ID,
  I18nService,
  MockAdProvider,
  WebIndexedDBStorage,
} from '../index';
import { NodeSqlitePluginBridge } from './NodeSqlitePluginBridge';

interface TestMetadata {
  code: string;
}

const RARITIES: Record<RarityId, RarityDefinition> = {
  common: {
    id: 'common',
    order: 1,
    label: { es: 'Común', fr: 'Commune', en: 'Common' },
    weight: 45,
    visual: {
      primaryColor: '#94a3b8',
      secondaryColor: '#64748b',
      glowColor: '#cbd5e1',
      badgeTextColor: '#0f172a',
      revealTier: 'standard',
    },
  },
  uncommon: {
    id: 'uncommon',
    order: 2,
    label: { es: 'Poco común', fr: 'Peu commune', en: 'Uncommon' },
    weight: 25,
    visual: {
      primaryColor: '#22c55e',
      secondaryColor: '#15803d',
      glowColor: '#86efac',
      badgeTextColor: '#052e16',
      revealTier: 'standard',
    },
  },
  rare: {
    id: 'rare',
    order: 3,
    label: { es: 'Rara', fr: 'Rare', en: 'Rare' },
    weight: 15,
    visual: {
      primaryColor: '#3b82f6',
      secondaryColor: '#1d4ed8',
      glowColor: '#93c5fd',
      badgeTextColor: '#eff6ff',
      revealTier: 'enhanced',
    },
  },
  epic: {
    id: 'epic',
    order: 4,
    label: { es: 'Épica', fr: 'Épique', en: 'Epic' },
    weight: 9,
    visual: {
      primaryColor: '#a855f7',
      secondaryColor: '#7e22ce',
      glowColor: '#d8b4fe',
      badgeTextColor: '#faf5ff',
      revealTier: 'enhanced',
    },
  },
  legendary: {
    id: 'legendary',
    order: 5,
    label: { es: 'Legendaria', fr: 'Légendaire', en: 'Legendary' },
    weight: 5,
    visual: {
      primaryColor: '#f59e0b',
      secondaryColor: '#b45309',
      glowColor: '#fde68a',
      badgeTextColor: '#451a03',
      revealTier: 'cinematic',
    },
  },
  mythic: {
    id: 'mythic',
    order: 6,
    label: { es: 'Mítica', fr: 'Mythique', en: 'Mythic' },
    weight: 1,
    visual: {
      primaryColor: '#ef4444',
      secondaryColor: '#991b1b',
      glowColor: '#fca5a5',
      badgeTextColor: '#fff1f2',
      revealTier: 'cinematic',
    },
  },
};

function createTestTheme(): ThemePack<TestMetadata> {
  const cards: CardDefinition<TestMetadata>[] = [
    {
      id: 'item_alpha',
      collectionId: 'col_test',
      cardNumber: 1,
      rarity: 'common',
      title: {
        es: 'Elemento Alfa',
        fr: 'Élément Alpha',
        en: 'Alpha Item',
      },
      imageAsset: 'assets/alpha.webp',
      educationalSummary: {
        es: 'Descripción ES',
        fr: 'Description FR',
        en: 'Description EN',
      },
      extendedInfo: { es: 'Info ES' },
      curiosity: { es: 'Dato ES' },
      quiz: {
        id: 'q_alpha',
        question: { es: '¿Pregunta?' },
        options: [{ es: 'A' }, { es: 'B' }, { es: 'C' }, { es: 'D' }],
        correctIndex: 0,
        explanation: { es: 'Explicación' },
      },
      metadata: { code: 'ALPHA' },
    },
  ];

  return {
    id: 'test_theme',
    appName: { es: 'Test Collection' },
    defaultLocale: 'es',
    supportedLocales: ['es', 'fr', 'en'],
    palette: {
      background: '#0a0a0a',
      surface: '#171717',
      surfaceElevated: '#262626',
      accent: '#f59e0b',
      accentSecondary: '#3b82f6',
      textPrimary: '#fafafa',
      textSecondary: '#a3a3a3',
    },
    creditRules: { unlockCost: 10, rewardPerAd: 1 },
    rarities: RARITIES,
    collections: [
      {
        id: 'col_test',
        name: { es: 'Colección de prueba' },
        description: { es: 'Prueba' },
        totalExpectedCards: 1,
        milestones: [],
      },
    ],
    cards,
  };
}

test('1 & 3. Persistencia SQLite y recuperación tras reinicio', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sqlite-storage-'));
  const dbPath = path.join(tmpDir, 'test.sqlite');

  try {
    const bridge1 = new NodeSqlitePluginBridge(dbPath);
    const storage1 = new CapacitorSQLiteStorage({
      databaseName: 'test_db',
      sqlitePlugin: bridge1.asPlugin(),
    });

    const engine1 = new CollectionEngine({
      theme: createTestTheme(),
      storage: storage1,
      rng: () => 0,
    });
    await engine1.initialize();

    for (let i = 1; i <= 11; i += 1) {
      await engine1.grantAdReward(`sqlite_ad_${i}`);
    }
    await engine1.unlockRandomCard();
    await storage1.recordQuizAttempt({
      cardId: 'item_alpha',
      answeredCorrectly: true,
      attemptedAt: 1700000000000,
    });
    await storage1.close();

    // Simulate full app restart against same SQLite file on disk
    const bridge2 = new NodeSqlitePluginBridge(dbPath);
    const storage2 = new CapacitorSQLiteStorage({
      databaseName: 'test_db',
      sqlitePlugin: bridge2.asPlugin(),
    });
    const engine2 = new CollectionEngine({
      theme: createTestTheme(),
      storage: storage2,
      rng: () => 0,
    });
    await engine2.initialize();

    assert.equal(engine2.getBalance(), 1);
    assert.equal(engine2.getTransactions().length, 12);
    assert.equal(engine2.getInventoryEntry('item_alpha')?.count, 1);

    const snapshot = await storage2.loadProgress();
    assert.equal(snapshot.quizProgress.item_alpha.answeredCorrectly, true);
    assert.equal(snapshot.wallet.schemaVersion, 1);

    await storage2.close();
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('2 & 3. Persistencia IndexedDB y recuperación tras reinicio', async () => {
  const sharedFactory = new IDBFactory();

  const storage1 = new WebIndexedDBStorage({
    databaseName: 'idb_persist_test',
    indexedDBFactory: sharedFactory,
  });
  const engine1 = new CollectionEngine({
    theme: createTestTheme(),
    storage: storage1,
    rng: () => 0,
  });
  await engine1.initialize();

  for (let i = 1; i <= 12; i += 1) {
    await engine1.grantAdReward(`idb_ad_${i}`);
  }
  await engine1.unlockRandomCard();
  await storage1.recordQuizAttempt({
    cardId: 'item_alpha',
    answeredCorrectly: true,
    attemptedAt: 1700000000500,
  });
  storage1.close();

  // Simulate browser refresh against same IDBFactory
  const storage2 = new WebIndexedDBStorage({
    databaseName: 'idb_persist_test',
    indexedDBFactory: sharedFactory,
  });
  const engine2 = new CollectionEngine({
    theme: createTestTheme(),
    storage: storage2,
    rng: () => 0,
  });
  await engine2.initialize();

  assert.equal(engine2.getBalance(), 2);
  assert.equal(engine2.getTransactions().length, 13);
  assert.equal(engine2.getInventoryEntry('item_alpha')?.count, 1);

  const snapshot = await storage2.loadProgress();
  assert.equal(snapshot.quizProgress.item_alpha.attempts, 1);
  assert.equal(snapshot.quizProgress.item_alpha.answeredCorrectly, true);
  storage2.close();
});

test('4. Operaciones atómicas: SQLite rollback e IndexedDB abort ante fallo intermedio', async () => {
  // SQLite atomic rollback when INSERT into user_inventory fails AFTER wallet UPDATE
  const bridge = new NodeSqlitePluginBridge(':memory:');
  const sqliteStorage = new CapacitorSQLiteStorage({
    databaseName: 'atomic_sqlite',
    sqlitePlugin: bridge.asPlugin(),
  });
  const sqliteEngine = new CollectionEngine({
    theme: createTestTheme(),
    storage: sqliteStorage,
  });
  await sqliteEngine.initialize();

  for (let i = 1; i <= 10; i += 1) {
    await sqliteEngine.grantAdReward(`ad_${i}`);
  }

  bridge.failOnNextStatementMatch = /INSERT INTO user_inventory/;

  await assert.rejects(
    () => sqliteEngine.unlockRandomCard(),
    (err: unknown) => err instanceof EngineError && err.code === 'STORAGE_ERROR',
  );

  // Verify SQLite rolled back wallet_state and credit_transactions completely
  const sqliteSnapshot = await sqliteStorage.loadProgress();
  assert.equal(sqliteSnapshot.wallet.balance, 10);
  assert.equal(sqliteSnapshot.transactions.length, 10);
  assert.equal(Object.keys(sqliteSnapshot.inventory).length, 0);
  await sqliteStorage.close();

  // IndexedDB atomic abort when wallet balance check fails on malformed debit
  const idbStorage = new WebIndexedDBStorage({
    databaseName: 'atomic_idb',
    indexedDBFactory: new IDBFactory(),
  });
  await idbStorage.initialize();
  await assert.rejects(() =>
    idbStorage.commitUnlockTransaction({
      transaction: {
        id: 'tx_bad',
        idempotencyKey: 'bad_unlock',
        type: 'CARD_UNLOCK',
        amount: -10,
        balanceAfter: -10,
        referenceId: 'item_alpha',
        createdAt: Date.now(),
      },
      collectionId: 'col_test',
      cardId: 'item_alpha',
      unlockedAt: Date.now(),
    }),
  );

  const idbSnapshot = await idbStorage.loadProgress();
  assert.equal(idbSnapshot.wallet.balance, 0);
  assert.equal(idbSnapshot.transactions.length, 0);
  assert.equal(Object.keys(idbSnapshot.inventory).length, 0);
  idbStorage.close();
});

test('5. Idempotencia en SQLite e IndexedDB (UNIQUE / index único)', async () => {
  const bridge = new NodeSqlitePluginBridge(':memory:');
  const sqliteStorage = new CapacitorSQLiteStorage({
    databaseName: 'idemp_sqlite',
    sqlitePlugin: bridge.asPlugin(),
  });
  await sqliteStorage.initialize();

  const tx = {
    id: 'tx_1',
    idempotencyKey: 'reward_key_1',
    type: 'AD_REWARD' as const,
    amount: 1,
    balanceAfter: 1,
    referenceId: 'ad_1',
    createdAt: 1000,
  };

  await sqliteStorage.commitRewardTransaction({ transaction: tx });
  assert.equal(await sqliteStorage.hasIdempotencyKey('reward_key_1'), true);

  await assert.rejects(() =>
    sqliteStorage.commitRewardTransaction({
      transaction: { ...tx, id: 'tx_2', balanceAfter: 2 },
    }),
  );
  assert.equal((await sqliteStorage.loadProgress()).wallet.balance, 1);
  await sqliteStorage.close();

  const idbStorage = new WebIndexedDBStorage({
    databaseName: 'idemp_idb',
    indexedDBFactory: new IDBFactory(),
  });
  await idbStorage.initialize();
  await idbStorage.commitRewardTransaction({ transaction: tx });
  assert.equal(await idbStorage.hasIdempotencyKey('reward_key_1'), true);

  await assert.rejects(() =>
    idbStorage.commitRewardTransaction({
      transaction: { ...tx, id: 'tx_2', balanceAfter: 2 },
    }),
  );
  assert.equal((await idbStorage.loadProgress()).wallet.balance, 1);
  idbStorage.close();
});

test('6, 7 & 8. MockAdProvider: completado, cancelado y errores (solo REWARDED concede crédito)', async () => {
  const observedStates: string[] = [];
  const adProvider = new MockAdProvider({
    rewardAmount: 1,
    onStateChange: (state) => observedStates.push(state),
  });
  const storage = new WebIndexedDBStorage({
    databaseName: 'ads_mock_test',
    indexedDBFactory: new IDBFactory(),
  });
  const engine = new CollectionEngine({
    theme: createTestTheme(),
    storage,
  });

  await adProvider.initialize();
  await engine.initialize();
  await adProvider.preloadRewardedAd();
  assert.equal(await adProvider.isRewardedReady(), true);

  // 6. Completed ad -> REWARDED -> +1 credit
  const rewardedRes = await adProvider.showRewardedAd('attempt_ok');
  assert.equal(rewardedRes.status, 'REWARDED');
  if (rewardedRes.status === 'REWARDED') {
    await engine.grantAdReward(rewardedRes.attemptId, rewardedRes.rewardAmount);
  }
  assert.equal(engine.getBalance(), 1);
  assert.ok(observedStates.includes('LOADING'));
  assert.ok(observedStates.includes('READY'));
  assert.ok(observedStates.includes('SHOWING'));
  assert.ok(observedStates.includes('COMPLETED'));

  // 7. Cancelled ad -> CANCELLED -> 0 credits
  adProvider.setNextScenario('CANCELLED');
  const cancelledRes = await adProvider.showRewardedAd('attempt_cancel');
  assert.equal(cancelledRes.status, 'CANCELLED');
  assert.equal(engine.getBalance(), 1);

  // 8. Load error & playback error -> FAILED -> 0 credits
  adProvider.setNextScenario('LOAD_ERROR');
  await assert.rejects(() => adProvider.preloadRewardedAd());

  adProvider.setNextScenario('SHOW_ERROR');
  const showErrorRes = await adProvider.showRewardedAd('attempt_show_err');
  assert.equal(showErrorRes.status, 'FAILED');
  if (showErrorRes.status === 'FAILED') {
    assert.equal(showErrorRes.errorCode, 'AD_SHOW_FAILED');
  }

  adProvider.setNextScenario('NOT_READY');
  const notReadyRes = await adProvider.showRewardedAd('attempt_not_ready');
  assert.equal(notReadyRes.status, 'FAILED');
  if (notReadyRes.status === 'FAILED') {
    assert.equal(notReadyRes.errorCode, 'AD_NOT_READY');
  }

  assert.equal(engine.getBalance(), 1);
  storage.close();
});

test('6, 7 & 8. AdMobRewardedProvider: test IDs, evento Rewarded vs Dismissed y protección dev', async () => {
  // Disabled by default in development
  const devProvider = new AdMobRewardedProvider({
    environment: 'test',
  });
  assert.equal(devProvider.isRealAdsEnabled(), false);
  assert.equal(devProvider.getActiveAdUnitId(), GOOGLE_TEST_REWARDED_AD_UNIT_ID);
  const blockedRes = await devProvider.showRewardedAd('dev_attempt');
  assert.equal(blockedRes.status, 'FAILED');

  // Fake AdMob SDK plugin to verify Rewarded vs Dismissed vs FailedToShow behavior
  const listeners = new Map<string, Array<(arg?: unknown) => void>>();
  let emitRewardOnShow = false;
  let emitFailureOnShow = false;

  const fakeAdMobPlugin = {
    async initialize() {},
    async requestConsentInfo() {
      return { status: 'OBTAINED', isConsentFormAvailable: false };
    },
    async showConsentForm() {
      return { status: 'OBTAINED', isConsentFormAvailable: false };
    },
    async prepareRewardVideoAd() {
      return { adUnitId: GOOGLE_TEST_REWARDED_AD_UNIT_ID };
    },
    async addListener(eventName: string, cb: (arg?: unknown) => void) {
      const list = listeners.get(eventName) ?? [];
      list.push(cb);
      listeners.set(eventName, list);
      return {
        remove: async () => {
          const current = listeners.get(eventName) ?? [];
          listeners.set(
            eventName,
            current.filter((item) => item !== cb),
          );
        },
      };
    },
    async showRewardVideoAd() {
      if (emitFailureOnShow) {
        const err: AdMobError = { code: 3, message: 'No fill / show error' };
        for (const cb of listeners.get(RewardAdPluginEvents.FailedToShow) ?? []) {
          cb(err);
        }
        return { type: 'credit', amount: 0 };
      }

      if (emitRewardOnShow) {
        const reward: AdMobRewardItem = { type: 'credit', amount: 1 };
        for (const cb of listeners.get(RewardAdPluginEvents.Rewarded) ?? []) {
          cb(reward);
        }
      }

      for (const cb of listeners.get(RewardAdPluginEvents.Dismissed) ?? []) {
        cb();
      }
      return { type: 'credit', amount: emitRewardOnShow ? 1 : 0 };
    },
  } as unknown as AdMobPlugin;

  const admobProvider = new AdMobRewardedProvider({
    environment: 'test',
    allowRealAds: true,
    admobPlugin: fakeAdMobPlugin,
  });

  await admobProvider.prepareConsent();

  // Dismissed WITHOUT Rewarded event -> MUST be CANCELLED (never grant credit)
  emitRewardOnShow = false;
  const dismissedOnly = await admobProvider.showRewardedAd('admob_cancel');
  assert.equal(dismissedOnly.status, 'CANCELLED');

  // Rewarded + Dismissed -> MUST be REWARDED
  emitRewardOnShow = true;
  const rewarded = await admobProvider.showRewardedAd('admob_ok');
  assert.equal(rewarded.status, 'REWARDED');

  // Duplicate attemptId rejected
  const duplicate = await admobProvider.showRewardedAd('admob_ok');
  assert.equal(duplicate.status, 'FAILED');

  // FailedToShow -> MUST be FAILED
  emitFailureOnShow = true;
  const failedShow = await admobProvider.showRewardedAd('admob_fail');
  assert.equal(failedShow.status, 'FAILED');
});

test('9. Cambio de idioma en caliente (es -> fr -> en) sin reiniciar', () => {
  const i18n = new I18nService('es');
  const notifications: string[] = [];
  const unsubscribe = i18n.subscribe((locale) => notifications.push(locale));

  assert.equal(i18n.t('ui', 'unlockCardButton'), 'Desbloquear carta');
  assert.equal(i18n.t('rarities', 'legendary'), 'Legendaria');
  assert.equal(
    i18n.t('errors', 'INSUFFICIENT_CREDITS'),
    'No tienes créditos suficientes para desbloquear una carta.',
  );

  i18n.setLocale('fr');
  assert.equal(i18n.t('ui', 'unlockCardButton'), 'Débloquer une carte');
  assert.equal(i18n.t('rarities', 'legendary'), 'Légendaire');
  assert.equal(i18n.t('stats', 'collectionCompleted'), 'Collection terminée');

  i18n.setLocale('en');
  assert.equal(i18n.t('ui', 'unlockCardButton'), 'Unlock card');
  assert.equal(i18n.t('educational', 'quizOfflineReady'), 'Available offline');
  assert.equal(i18n.t('settings', 'title'), 'Settings');

  const sampleCard = createTestTheme().cards[0];
  assert.equal(i18n.resolveLocalizedText(sampleCard.title), 'Alpha Item');
  i18n.setLocale('fr');
  assert.equal(i18n.resolveLocalizedText(sampleCard.title), 'Élément Alpha');

  assert.deepEqual(notifications, ['fr', 'en', 'fr']);
  unsubscribe();
});

test('10. Selección automática del almacenamiento: IndexedDB también en Android', () => {
  assert.equal(
    detectStoragePlatform({
      isNativePlatform: () => true,
      getPlatform: () => 'android',
    }),
    'indexeddb',
  );
  assert.equal(
    detectStoragePlatform({
      isNativePlatform: () => false,
      getPlatform: () => 'web',
    }),
    'indexeddb',
  );

  const androidAdapter = createStorageAdapter({
    isNativePlatform: () => true,
    getPlatform: () => 'android',
    indexedDBFactory: new IDBFactory(),
  });
  assert.ok(androidAdapter instanceof WebIndexedDBStorage);

  const webAdapter = createStorageAdapter({
    isNativePlatform: () => false,
    getPlatform: () => 'web',
    indexedDBFactory: new IDBFactory(),
  });
  assert.ok(webAdapter instanceof WebIndexedDBStorage);
});

test('11. CapacitorSQLiteStorage cold restart registers connection when DB already exists on disk', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dino-sqlite-restart-'));
  const dbPath = path.join(tmpDir, 'dinosaur_collection_v1.db');
  try {
    const bridge1 = new NodeSqlitePluginBridge(dbPath);
    const storage1 = new CapacitorSQLiteStorage({
      databaseName: 'dinosaur_collection_v1',
      sqlitePlugin: bridge1.asPlugin(),
    });
    await storage1.initialize();
    await storage1.commitRewardTransaction({
      transaction: {
        id: 'tx-restart-1',
        idempotencyKey: 'ad-restart-1',
        type: 'AD_REWARD',
        amount: 10,
        balanceAfter: 10,
        referenceId: null,
        createdAt: 1000,
      },
    });
    await storage1.close();

    // Simulate fresh Android process restart where DB file exists on disk
    // (isDBExists = true) but native connection dictionary starts empty.
    const bridge2 = new NodeSqlitePluginBridge(dbPath);
    const rawPlugin = bridge2.asPlugin();
    let createConnCalls = 0;
    let openedBeforeCreate = false;
    let hasConn = false;
    const simulatedAndroidRestartPlugin = {
      ...rawPlugin,
      async isDBExists() {
        return { result: true };
      },
      async createConnection(opts: Parameters<typeof rawPlugin.createConnection>[0]) {
        createConnCalls += 1;
        hasConn = true;
        return rawPlugin.createConnection(opts);
      },
      async open(opts: Parameters<typeof rawPlugin.open>[0]) {
        if (!hasConn) {
          openedBeforeCreate = true;
          throw new Error('Open: No available connection for database');
        }
        return rawPlugin.open(opts);
      },
    };

    const storage2 = new CapacitorSQLiteStorage({
      databaseName: 'dinosaur_collection_v1',
      sqlitePlugin: simulatedAndroidRestartPlugin,
    });
    await storage2.initialize();
    const reloaded = await storage2.loadProgress();
    await storage2.close();

    assert.equal(openedBeforeCreate, false);
    assert.equal(createConnCalls, 1);
    assert.equal(reloaded.wallet.balance, 10);
    assert.equal(reloaded.transactions.length, 1);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
