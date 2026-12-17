import assert from 'node:assert/strict';
import test from 'node:test';
import { IDBFactory } from 'fake-indexeddb';
import {
  AdMobRewardedProvider,
  CapacitorSQLiteStorage,
  MockAdProvider,
  WebIndexedDBStorage,
} from '@/src/platform';
import { NodeSqlitePluginBridge } from '@/src/platform/__tests__/NodeSqlitePluginBridge';
import {
  DINOSAUR_CARDS,
  DINOSAUR_QUESTIONS,
  getDinosaurById,
  getDinosaurCardImageUrl,
  getQuestionForDinosaur,
} from '@/src/themes/dinosaurs';
import { AppController } from '../state/AppController';
import {
  filterAndSortDinosaurs,
  getCollectorRankKey,
  getDailyQuestionCardId,
} from '../state/collectionSelectors';

function createIndexedDbController(options: {
  idbFactory?: IDBFactory;
  dbName?: string;
  adProvider?: MockAdProvider | AdMobRewardedProvider;
  rng?: () => number;
  now?: () => Date;
} = {}) {
  const storage = new WebIndexedDBStorage({
    databaseName: options.dbName ?? 'phase5_test_db',
    indexedDBFactory: options.idbFactory ?? new IDBFactory(),
  });
  const adProvider =
    options.adProvider ??
    new MockAdProvider({ rewardAmount: 1, loadDelayMs: 0, watchDurationMs: 0 });
  const controller = new AppController({
    storage,
    adProvider,
    rng: options.rng,
    now: options.now,
  });
  return { controller, storage, adProvider };
}

test('1 & 2. Inicialización real, navegación entre 5 apartados, conservación de estado y botón Atrás', async () => {
  const { controller, storage } = createIndexedDbController();
  await controller.initialize();

  const s0 = controller.getSnapshot();
  assert.equal(s0.initialized, true);
  assert.equal(s0.balance, 0);
  assert.equal(s0.progress.totalCards, 100);
  assert.equal(s0.progress.uniqueUnlocked, 0);
  assert.equal(s0.activeTab, 'home');

  // Set collection filters & search, switch tabs, and verify filter state is preserved
  controller.setActiveTab('collection');
  controller.setCollectionFilters({
    search: 'Tyrannosaurus',
    rarityFilter: 'mythic',
    sortBy: 'rarity',
  });
  controller.setActiveTab('discover');
  controller.setActiveTab('learn');
  controller.setActiveTab('profile');
  controller.setActiveTab('collection');

  const s1 = controller.getSnapshot();
  assert.equal(s1.collectionFilters.search, 'Tyrannosaurus');
  assert.equal(s1.collectionFilters.rarityFilter, 'mythic');
  assert.equal(s1.collectionFilters.sortBy, 'rarity');

  // Back stack closes modals first, then navigates from sub-tab to Home
  controller.openSpecimenDetail(DINOSAUR_CARDS[0].id);
  controller.openCreditsModal();
  assert.equal(controller.handleBackAction(), true); // closes Specimen modal
  assert.equal(controller.getSnapshot().selectedSpecimenId, null);
  assert.equal(controller.handleBackAction(), true); // closes Credits modal
  assert.equal(controller.getSnapshot().isCreditsModalOpen, false);
  assert.equal(controller.handleBackAction(), true); // returns to home
  assert.equal(controller.getSnapshot().activeTab, 'home');
  assert.equal(controller.handleBackAction(), false); // already on root home

  controller.dispose();
  storage.close();
});

test('3. Dinosaurio destacado rota entre alternativas disponibles', async () => {
  const seq = [0.05, 0.72, 0.34, 0.91];
  let idx = 0;
  const { controller, storage } = createIndexedDbController({
    rng: () => seq[idx++ % seq.length],
  });
  await controller.initialize();

  const firstFeatured = controller.getSnapshot().featuredCardId;
  controller.rotateFeaturedCard();
  const secondFeatured = controller.getSnapshot().featuredCardId;
  assert.notEqual(firstFeatured, secondFeatured);

  controller.dispose();
  storage.close();
});

test('4, 5 & 6. Galería de 100 cartas: filtros combinados, búsqueda, ordenación y repetidas sin duplicar rejilla', async () => {
  const { controller, storage } = createIndexedDbController({ rng: () => 0 });
  await controller.initialize();

  // Earn 20 credits and unlock 2 cards (deterministic rng=0 yields same common card twice -> duplicate)
  for (let i = 0; i < 20; i += 1) {
    await controller.watchRewardedAd();
  }
  const firstUnlock = await controller.discoverRandomCard();
  assert.ok(firstUnlock);
  await controller.acknowledgeDiscoveryOpening();
  const secondUnlock = await controller.discoverRandomCard();
  assert.ok(secondUnlock);
  assert.equal(firstUnlock.isNew, true);
  assert.equal(secondUnlock.isNew, false);
  assert.equal(secondUnlock.totalOwnedCount, 2);

  const snap = controller.getSnapshot();
  // Grid catalog ALWAYS stays 100 entries even with duplicates
  const all = filterAndSortDinosaurs(DINOSAUR_CARDS, snap.inventory, {
    search: '',
    statusFilter: 'all',
    rarityFilter: 'all',
    sortBy: 'number',
    locale: 'es',
  });
  assert.equal(all.length, 100);

  const unlockedOnly = filterAndSortDinosaurs(DINOSAUR_CARDS, snap.inventory, {
    search: '',
    statusFilter: 'unlocked',
    rarityFilter: 'all',
    sortBy: 'number',
    locale: 'es',
  });
  assert.equal(unlockedOnly.length, 1);

  const duplicatesOnly = filterAndSortDinosaurs(DINOSAUR_CARDS, snap.inventory, {
    search: '',
    statusFilter: 'duplicates',
    rarityFilter: 'all',
    sortBy: 'number',
    locale: 'es',
  });
  assert.equal(duplicatesOnly.length, 1);
  assert.equal(duplicatesOnly[0].id, firstUnlock.card.id);

  const lockedOnly = filterAndSortDinosaurs(DINOSAUR_CARDS, snap.inventory, {
    search: '',
    statusFilter: 'locked',
    rarityFilter: 'all',
    sortBy: 'number',
    locale: 'es',
  });
  assert.equal(lockedOnly.length, 99);

  // Combined search + rarity filter (Tyrannosaurus rex is mythic)
  const rexSearch = filterAndSortDinosaurs(DINOSAUR_CARDS, snap.inventory, {
    search: 'tyrannosaurus',
    statusFilter: 'all',
    rarityFilter: 'mythic',
    sortBy: 'name',
    locale: 'en',
  });
  assert.equal(rexSearch.length, 1);
  assert.equal(rexSearch[0].rarity, 'mythic');

  // Sort by rarity puts mythic first
  const sortedByRarity = filterAndSortDinosaurs(DINOSAUR_CARDS, snap.inventory, {
    search: '',
    statusFilter: 'all',
    rarityFilter: 'all',
    sortBy: 'rarity',
    locale: 'es',
  });
  assert.equal(sortedByRarity[0].rarity, 'mythic');
  assert.equal(sortedByRarity[99].rarity, 'common');

  controller.dispose();
  storage.close();
});

test('7, 8 & 9. Anuncios recompensados: completado (+1), cancelado (0), errores/AdMob desactivado (0) sin bloquear navegación', async () => {
  const mockAd = new MockAdProvider({ rewardAmount: 1 });
  const { controller, storage } = createIndexedDbController({ adProvider: mockAd });
  await controller.initialize();

  // Rewarded -> +1 credit
  mockAd.setNextScenario('REWARDED');
  await controller.watchRewardedAd();
  assert.equal(controller.getSnapshot().balance, 1);
  assert.equal(controller.getSnapshot().transactions.length, 1);

  // Cancelled -> 0 credits
  mockAd.setNextScenario('CANCELLED');
  await controller.watchRewardedAd();
  assert.equal(controller.getSnapshot().balance, 1);

  // Load error & show error & not ready -> 0 credits
  for (const scenario of ['LOAD_ERROR', 'SHOW_ERROR', 'NOT_READY'] as const) {
    mockAd.setNextScenario(scenario);
    await controller.watchRewardedAd();
    assert.equal(controller.getSnapshot().balance, 1);
    assert.equal(controller.getSnapshot().adNotice?.kind, 'error');
  }

  // Navigation remains completely unblocked
  controller.setActiveTab('collection');
  assert.equal(controller.getSnapshot().activeTab, 'collection');

  controller.dispose();
  storage.close();

  // Guarded AdMobRewardedProvider (allowRealAds: false) refuses live ads & grants 0 credits
  const admobGuarded = new AdMobRewardedProvider({
    environment: 'production',
    allowRealAds: false,
  });
  const guarded = createIndexedDbController({
    dbName: 'phase5_admob_guard_db',
    adProvider: admobGuarded,
  });
  await guarded.controller.initialize();
  assert.equal(guarded.controller.getSnapshot().isMockAdProvider, false);
  await guarded.controller.watchRewardedAd();
  assert.equal(guarded.controller.getSnapshot().balance, 0);
  assert.equal(guarded.controller.getSnapshot().adNotice?.kind, 'error');
  guarded.controller.dispose();
  guarded.storage.close();
});

test('10, 11, 12 & 13. Descubrimiento: 10 créditos obligatorios, protección doble pulsación y rollback ante fallo de almacenamiento', async () => {
  const { controller, storage } = createIndexedDbController();
  await controller.initialize();

  // Insufficient credits -> rejected cleanly, 0 balance
  const failedInsufficient = await controller.discoverRandomCard();
  assert.equal(failedInsufficient, null);
  assert.equal(controller.getSnapshot().balance, 0);
  assert.ok(controller.getSnapshot().discoverError);

  // Grant 10 credits
  for (let i = 0; i < 10; i += 1) {
    await controller.watchRewardedAd();
  }
  assert.equal(controller.getSnapshot().balance, 10);

  // Double-tap concurrency test: launch 2 discoveries simultaneously -> only 1 executes
  const [resA, resB] = await Promise.all([
    controller.discoverRandomCard(),
    controller.discoverRandomCard(),
  ]);
  assert.ok(resA !== null || resB !== null);
  assert.ok(resA === null || resB === null);
  assert.equal(controller.getSnapshot().balance, 0);
  assert.equal(controller.getSnapshot().progress.uniqueUnlocked, 1);

  controller.dispose();
  storage.close();

  // SQLite atomic rollback when storage throws during unlock commit
  const bridge = new NodeSqlitePluginBridge(':memory:');
  const sqliteStorage = new CapacitorSQLiteStorage({
    databaseName: 'phase5_rollback_sqlite',
    sqlitePlugin: bridge.asPlugin(),
  });
  const sqliteController = new AppController({
    storage: sqliteStorage,
    adProvider: new MockAdProvider({ rewardAmount: 1 }),
  });
  await sqliteController.initialize();
  for (let i = 0; i < 10; i += 1) {
    await sqliteController.watchRewardedAd();
  }
  bridge.failOnNextStatementMatch = /INSERT INTO user_inventory/;
  const failedStorage = await sqliteController.discoverRandomCard();
  assert.equal(failedStorage, null);
  assert.equal(sqliteController.getSnapshot().balance, 10);
  assert.equal(sqliteController.getSnapshot().progress.uniqueUnlocked, 0);
  assert.ok(sqliteController.getSnapshot().discoverError);

  sqliteController.dispose();
  await sqliteStorage.close();
});

test('14, 15 & 16. Sección Aprender: 100 preguntas offline, 4 modos, bloqueo doble respuesta y repaso de falladas', async () => {
  assert.equal(DINOSAUR_QUESTIONS.length, 100);
  const fixedDate = new Date('2026-12-13T10:00:00Z');
  const { controller, storage } = createIndexedDbController({
    rng: () => 0,
    now: () => fixedDate,
  });
  await controller.initialize();

  // Unlocked mode empty before any card discovery
  controller.setLearnMode('unlocked');
  assert.equal(controller.getSnapshot().currentQuestionCardId, null);

  // Daily mode deterministically picks daily question
  controller.setLearnMode('daily');
  const expectedDailyId = getDailyQuestionCardId(DINOSAUR_CARDS, fixedDate);
  assert.equal(controller.getSnapshot().currentQuestionCardId, expectedDailyId);

  const dailyQ = getQuestionForDinosaur(expectedDailyId)!;
  const wrongIdx = ((dailyQ.correctIndex + 1) % 4) as 0 | 1 | 2 | 3;

  // Submit wrong answer -> recorded, 0 credits granted, second submission blocked
  const firstAttempt = await controller.submitQuizAnswer(wrongIdx);
  assert.ok(firstAttempt);
  assert.equal(firstAttempt.isCorrect, false);
  const duplicateSubmit = await controller.submitQuizAnswer(dailyQ.correctIndex);
  assert.equal(duplicateSubmit, null);
  assert.equal(controller.getSnapshot().balance, 0);
  assert.equal(controller.getSnapshot().dailyCompletedToday, true);
  assert.equal(controller.getSnapshot().stats.questionsAnswered, 1);
  assert.equal(controller.getSnapshot().stats.correctAnswers, 0);
  assert.deepEqual(
    controller.getSnapshot().stats.failedQuestionIds,
    [expectedDailyId],
  );

  // Switch to Review Failed Questions mode & answer correctly
  controller.setLearnMode('failed');
  assert.equal(controller.getSnapshot().currentQuestionCardId, expectedDailyId);
  const secondAttempt = await controller.submitQuizAnswer(dailyQ.correctIndex);
  assert.ok(secondAttempt);
  assert.equal(secondAttempt.isCorrect, true);
  assert.equal(controller.getSnapshot().stats.questionsAnswered, 2);
  assert.equal(controller.getSnapshot().stats.correctAnswers, 1);
  assert.equal(controller.getSnapshot().stats.correctPercentage, 50);
  assert.equal(controller.getSnapshot().stats.failedQuestionIds.length, 0);

  controller.dispose();
  storage.close();
});

test('17, 18, 19 & 20. Estadísticas reales, cambio ES/FR/EN persistente, perfil/ajustes, activos faltantes y reinicio con conservación de idioma', async () => {
  const sharedFactory = new IDBFactory();
  const mockAd = new MockAdProvider({ rewardAmount: 1 });

  const c1 = new AppController({
    storage: new WebIndexedDBStorage({
      databaseName: 'phase5_persist_db',
      indexedDBFactory: sharedFactory,
    }),
    adProvider: mockAd,
    rng: () => 0,
  });
  await c1.initialize();

  // Customize profile, settings, and hot-switch language ES -> FR -> EN
  await c1.updatePlayerName('Dra. Paleontóloga');
  await c1.updateSettings({
    soundEnabled: false,
    highContrast: true,
    reducedMotion: true,
  });
  await c1.setLocale('fr');
  assert.equal(c1.getSnapshot().dictionary.nav.collection, 'Collection');
  assert.equal(c1.getSnapshot().dictionary.rarities.mythic, 'Mythique');

  await c1.setLocale('en');
  assert.equal(c1.getSnapshot().dictionary.nav.discover, 'Discover');

  // Earn 11 credits, unlock 1 card
  for (let i = 0; i < 11; i += 1) {
    await c1.watchRewardedAd();
  }
  await c1.discoverRandomCard();

  const statsBeforeRestart = c1.getSnapshot().stats;
  assert.equal(statsBeforeRestart.adsCompleted, 11);
  assert.equal(statsBeforeRestart.creditsEarned, 11);
  assert.equal(statsBeforeRestart.creditsSpent, 10);
  assert.equal(statsBeforeRestart.currentBalance, 1);
  assert.equal(statsBeforeRestart.progress.uniqueUnlocked, 1);
  assert.equal(getCollectorRankKey(0), 'rankTier0');
  assert.equal(getCollectorRankKey(50), 'rankTier3');
  assert.equal(getCollectorRankKey(100), 'rankTier5');
  c1.dispose();

  // Full restart against same IndexedDB factory
  const c2 = new AppController({
    storage: new WebIndexedDBStorage({
      databaseName: 'phase5_persist_db',
      indexedDBFactory: sharedFactory,
    }),
    adProvider: new MockAdProvider({ rewardAmount: 1 }),
    rng: () => 0,
  });
  await c2.initialize();

  const afterRestart = c2.getSnapshot();
  assert.equal(afterRestart.locale, 'en');
  assert.equal(afterRestart.preferences.playerName, 'Dra. Paleontóloga');
  assert.equal(afterRestart.preferences.soundEnabled, false);
  assert.equal(afterRestart.preferences.highContrast, true);
  assert.equal(afterRestart.preferences.reducedMotion, true);
  assert.equal(afterRestart.balance, 1);
  assert.equal(afterRestart.progress.uniqueUnlocked, 1);

  // Missing image resilience check (unknown/missing asset IDs return null safely)
  assert.equal(getDinosaurCardImageUrl('dino_999_nonexistent'), null);
  assert.ok(getDinosaurById(DINOSAUR_CARDS[99].id));

  // Reset collection wipes credits, inventory, transactions, stats, and preserves locale ('en')
  await c2.resetCollection();
  const afterReset = c2.getSnapshot();
  assert.equal(afterReset.locale, 'en');
  assert.equal(afterReset.balance, 0);
  assert.equal(afterReset.transactions.length, 0);
  assert.equal(afterReset.progress.uniqueUnlocked, 0);
  assert.equal(afterReset.stats.creditsEarned, 0);
  assert.equal(afterReset.stats.creditsSpent, 0);
  assert.equal(afterReset.stats.questionsAnswered, 0);

  c2.dispose();
});
