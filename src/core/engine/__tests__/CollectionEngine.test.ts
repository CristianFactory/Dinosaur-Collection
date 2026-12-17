import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CollectionEngine,
  EngineError,
  ProbabilityEngine,
  type CardDefinition,
  type RarityDefinition,
  type RarityId,
  type ThemePack,
} from '../../index';
import { InMemoryTestStorage } from './InMemoryTestStorage';

interface GenericItemMetadata {
  code: string;
  category: string;
}

const TEST_RARITIES: Record<RarityId, RarityDefinition> = {
  common: {
    id: 'common',
    order: 1,
    label: { es: 'Común' },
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
    label: { es: 'Poco común' },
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
    label: { es: 'Rara' },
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
    label: { es: 'Épica' },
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
    label: { es: 'Legendaria' },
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
    label: { es: 'Mítica' },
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

function createGenericCard(
  id: string,
  cardNumber: number,
  rarity: RarityId,
  collectionId = 'col_main',
): CardDefinition<GenericItemMetadata> {
  return {
    id,
    collectionId,
    cardNumber,
    rarity,
    title: { es: `Elemento ${cardNumber}` },
    imageAsset: `assets/${id}.webp`,
    educationalSummary: { es: `Resumen educativo ${cardNumber}` },
    extendedInfo: { es: `Información ampliada ${cardNumber}` },
    curiosity: { es: `Curiosidad ${cardNumber}` },
    quiz: {
      id: `quiz_${id}`,
      question: { es: `Pregunta ${cardNumber}` },
      options: [
        { es: 'Opción A' },
        { es: 'Opción B' },
        { es: 'Opción C' },
        { es: 'Opción D' },
      ],
      correctIndex: 0,
      explanation: { es: 'Explicación de prueba' },
    },
    metadata: {
      code: id.toUpperCase(),
      category: 'generic',
    },
  };
}

function createTestTheme(
  cards: CardDefinition<GenericItemMetadata>[],
): ThemePack<GenericItemMetadata> {
  return {
    id: 'generic_test_theme',
    appName: { es: 'Generic Collection' },
    defaultLocale: 'es',
    supportedLocales: ['es'],
    palette: {
      background: '#0a0a0a',
      surface: '#171717',
      surfaceElevated: '#262626',
      accent: '#f59e0b',
      accentSecondary: '#3b82f6',
      textPrimary: '#fafafa',
      textSecondary: '#a3a3a3',
    },
    creditRules: {
      unlockCost: 10,
      rewardPerAd: 1,
    },
    rarities: TEST_RARITIES,
    collections: [
      {
        id: 'col_main',
        name: { es: 'Colección Principal' },
        description: { es: 'Colección de prueba' },
        totalExpectedCards: cards.length,
        milestones: [
          {
            id: 'ms_complete',
            collectionId: 'col_main',
            requiredUniqueCount: cards.length,
            title: { es: 'Colección completada' },
            description: { es: 'Todas las cartas desbloqueadas' },
            rewardCredits: 0,
          },
        ],
      },
    ],
    cards,
  };
}

test('1. Recibir un crédito', async () => {
  const storage = new InMemoryTestStorage();
  const theme = createTestTheme([createGenericCard('item_1', 1, 'common')]);
  const engine = new CollectionEngine({ theme, storage });
  await engine.initialize();

  const result = await engine.grantAdReward('ad_attempt_001');

  assert.equal(result.granted, true);
  assert.equal(result.duplicate, false);
  assert.equal(engine.getBalance(), 1);
  assert.equal(engine.getTransactions().length, 1);
  assert.equal(engine.getTransactions()[0].amount, 1);
  assert.equal(engine.getTransactions()[0].type, 'AD_REWARD');
});

test('2. Recibir dos veces la misma recompensa no duplica créditos', async () => {
  const storage = new InMemoryTestStorage();
  const theme = createTestTheme([createGenericCard('item_1', 1, 'common')]);
  const engine = new CollectionEngine({ theme, storage });
  await engine.initialize();

  // Sequential duplicate attempt
  const first = await engine.grantAdReward('same_attempt_id');
  const second = await engine.grantAdReward('same_attempt_id');

  assert.equal(first.granted, true);
  assert.equal(second.granted, false);
  assert.equal(second.duplicate, true);
  assert.equal(engine.getBalance(), 1);
  assert.equal(engine.getTransactions().length, 1);

  // Concurrent duplicate attempt
  const [c1, c2] = await Promise.all([
    engine.grantAdReward('concurrent_attempt_id'),
    engine.grantAdReward('concurrent_attempt_id'),
  ]);

  assert.equal([c1.granted, c2.granted].filter(Boolean).length, 1);
  assert.equal(engine.getBalance(), 2);
  assert.equal(engine.getTransactions().length, 2);
});

test('3. Intentar desbloquear sin créditos suficientes falla sin alterar estado', async () => {
  const storage = new InMemoryTestStorage();
  const theme = createTestTheme([createGenericCard('item_1', 1, 'common')]);
  const engine = new CollectionEngine({ theme, storage });
  await engine.initialize();

  for (let i = 1; i <= 9; i += 1) {
    await engine.grantAdReward(`ad_${i}`);
  }
  assert.equal(engine.getBalance(), 9);

  await assert.rejects(
    () => engine.unlockRandomCard(),
    (error: unknown) =>
      error instanceof EngineError && error.code === 'INSUFFICIENT_CREDITS',
  );

  assert.equal(engine.getBalance(), 9);
  assert.equal(Object.keys(engine.getAllInventory()).length, 0);
  assert.equal(engine.getTransactions().length, 9);
});

test('4. Desbloquear correctamente una carta', async () => {
  const storage = new InMemoryTestStorage();
  const theme = createTestTheme([
    createGenericCard('item_common', 1, 'common'),
    createGenericCard('item_rare', 2, 'rare'),
  ]);

  // rng returning 0 selects first active pool ('common') and first card ('item_common')
  const engine = new CollectionEngine({ theme, storage, rng: () => 0 });
  await engine.initialize();

  for (let i = 1; i <= 10; i += 1) {
    await engine.grantAdReward(`ad_${i}`);
  }

  const unlock = await engine.unlockRandomCard();

  assert.equal(unlock.card.id, 'item_common');
  assert.equal(unlock.isNew, true);
  assert.equal(unlock.totalOwnedCount, 1);
  assert.equal(unlock.duplicateCount, 0);
  assert.equal(unlock.remainingBalance, 0);
  assert.equal(engine.getBalance(), 0);
  assert.equal(engine.getCreditTotals().spent, 10);

  const progress = engine.getCollectionProgress();
  assert.equal(progress.uniqueUnlocked, 1);
  assert.equal(progress.totalCards, 2);
  assert.equal(progress.completionPercentage, 50);
  assert.equal(progress.byRarity.common.unlockedUnique, 1);
});

test('5. Obtener una carta repetida se contabiliza correctamente', async () => {
  const storage = new InMemoryTestStorage();
  const theme = createTestTheme([
    createGenericCard('item_only', 1, 'common'),
    createGenericCard('item_rare', 2, 'rare'),
  ]);
  const engine = new CollectionEngine({ theme, storage, rng: () => 0 });
  await engine.initialize();

  for (let i = 1; i <= 20; i += 1) {
    await engine.grantAdReward(`ad_${i}`);
  }

  const first = await engine.unlockRandomCard();
  const second = await engine.unlockRandomCard();

  assert.equal(first.isNew, true);
  assert.equal(second.isNew, false);
  assert.equal(second.card.id, first.card.id);
  assert.equal(second.totalOwnedCount, 2);
  assert.equal(second.duplicateCount, 1);

  const progress = engine.getCollectionProgress();
  assert.equal(progress.uniqueUnlocked, 1);
  assert.equal(progress.totalCopiesObtained, 2);
  assert.equal(progress.totalDuplicates, 1);
  assert.equal(progress.byRarity.common.totalDuplicates, 1);
});

test('6. Simular un fallo de almacenamiento no descuenta créditos ni corrompe inventario', async () => {
  const storage = new InMemoryTestStorage();
  const theme = createTestTheme([createGenericCard('item_1', 1, 'common')]);
  const engine = new CollectionEngine({ theme, storage });
  await engine.initialize();

  for (let i = 1; i <= 10; i += 1) {
    await engine.grantAdReward(`ad_${i}`);
  }

  storage.failNextUnlockCommit = true;

  await assert.rejects(
    () => engine.unlockRandomCard(),
    (error: unknown) =>
      error instanceof EngineError && error.code === 'STORAGE_ERROR',
  );

  // Credits must remain intact and inventory must remain empty
  assert.equal(engine.getBalance(), 10);
  assert.equal(engine.getTransactions().length, 10);
  assert.equal(Object.keys(engine.getAllInventory()).length, 0);

  // Next unlock succeeds normally after storage recovers
  const recovered = await engine.unlockRandomCard();
  assert.equal(recovered.card.id, 'item_1');
  assert.equal(engine.getBalance(), 0);
});

test('7. Intentar dos desbloqueos simultáneos bloquea el segundo de forma segura', async () => {
  const storage = new InMemoryTestStorage();
  const theme = createTestTheme([createGenericCard('item_1', 1, 'common')]);
  const engine = new CollectionEngine({ theme, storage });
  await engine.initialize();

  for (let i = 1; i <= 20; i += 1) {
    await engine.grantAdReward(`ad_${i}`);
  }

  storage.unlockCommitDelayMs = 25;

  const [res1, res2] = await Promise.allSettled([
    engine.unlockRandomCard(),
    engine.unlockRandomCard(),
  ]);

  assert.equal(res1.status, 'fulfilled');
  assert.equal(res2.status, 'rejected');
  if (res2.status === 'rejected') {
    assert.ok(res2.reason instanceof EngineError);
    assert.equal(res2.reason.code, 'UNLOCK_IN_PROGRESS');
  }

  assert.equal(engine.getBalance(), 10);
  assert.equal(engine.getInventoryEntry('item_1')?.count, 1);
});

test('8. Comprobar las probabilidades de rareza y exclusión de rarezas vacías', () => {
  // Deterministic linear congruential PRNG for fast, reproducible statistical check
  let seed = 1337;
  const deterministicRng = (): number => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  const probEngine = new ProbabilityEngine(deterministicRng);
  const fullPool: CardDefinition<GenericItemMetadata>[] = [
    createGenericCard('c1', 1, 'common'),
    createGenericCard('u1', 2, 'uncommon'),
    createGenericCard('r1', 3, 'rare'),
    createGenericCard('e1', 4, 'epic'),
    createGenericCard('l1', 5, 'legendary'),
    createGenericCard('m1', 6, 'mythic'),
  ];

  const counts: Record<RarityId, number> = {
    common: 0,
    uncommon: 0,
    rare: 0,
    epic: 0,
    legendary: 0,
    mythic: 0,
  };

  const iterations = 20000;
  for (let i = 0; i < iterations; i += 1) {
    const drawn = probEngine.drawCard(TEST_RARITIES, fullPool);
    counts[drawn.rarity] += 1;
  }

  const pct = (rarity: RarityId) => (counts[rarity] / iterations) * 100;
  assert.ok(Math.abs(pct('common') - 45) < 2, `common pct was ${pct('common')}`);
  assert.ok(
    Math.abs(pct('uncommon') - 25) < 2,
    `uncommon pct was ${pct('uncommon')}`,
  );
  assert.ok(Math.abs(pct('rare') - 15) < 1.5, `rare pct was ${pct('rare')}`);
  assert.ok(Math.abs(pct('epic') - 9) < 1.5, `epic pct was ${pct('epic')}`);
  assert.ok(
    Math.abs(pct('legendary') - 5) < 1,
    `legendary pct was ${pct('legendary')}`,
  );
  assert.ok(
    Math.abs(pct('mythic') - 1) < 0.5,
    `mythic pct was ${pct('mythic')}`,
  );

  // Automatic exclusion of rarities with 0 cards
  const partialCards = [
    createGenericCard('c1', 1, 'common'),
    createGenericCard('m1', 2, 'mythic'),
  ];
  const effective = probEngine.getEffectiveProbabilities(
    TEST_RARITIES,
    partialCards,
  );
  assert.equal(effective.length, 2);
  assert.equal(effective[0].rarity, 'common');
  assert.ok(Math.abs(effective[0].normalizedProbability - 45 / 46) < 1e-9);
  assert.equal(effective[1].rarity, 'mythic');
  assert.ok(Math.abs(effective[1].normalizedProbability - 1 / 46) < 1e-9);

  // Invalid negative weight rejection
  assert.throws(
    () =>
      probEngine.getEffectiveProbabilities(TEST_RARITIES, partialCards, {
        common: -5,
      }),
    (error: unknown) =>
      error instanceof EngineError &&
      error.code === 'INVALID_PROBABILITY_CONFIG',
  );
});

test('9. Completar una colección activa el estado completado y el hito', async () => {
  const storage = new InMemoryTestStorage();
  const cards = [
    createGenericCard('c1', 1, 'common'),
    createGenericCard('r1', 2, 'rare'),
  ];
  const theme = createTestTheme(cards);

  // Sequence of rng values to hit common first (0.1), then rare (0.9)
  const rngRolls = [0.1, 0.0, 0.9, 0.0];
  let idx = 0;
  const engine = new CollectionEngine({
    theme,
    storage,
    rng: () => rngRolls[idx++ % rngRolls.length],
  });
  await engine.initialize();

  for (let i = 1; i <= 20; i += 1) {
    await engine.grantAdReward(`ad_${i}`);
  }

  await engine.unlockRandomCard();
  assert.equal(engine.isCollectionCompleted(), false);

  await engine.unlockRandomCard();
  assert.equal(engine.isCollectionCompleted(), true);

  const progress = engine.getCollectionProgress();
  assert.equal(progress.completionPercentage, 100);
  assert.equal(progress.uniqueUnlocked, 2);
  assert.ok(engine.getClaimedMilestones().ms_complete);
});

test('10. Recuperar correctamente los datos después de reiniciar la aplicación', async () => {
  const initialStorage = new InMemoryTestStorage();
  const cards = [
    createGenericCard('item_a', 1, 'common'),
    createGenericCard('item_b', 2, 'rare'),
  ];
  const theme = createTestTheme(cards);

  const engineSession1 = new CollectionEngine({
    theme,
    storage: initialStorage,
    rng: () => 0,
  });
  await engineSession1.initialize();

  for (let i = 1; i <= 25; i += 1) {
    await engineSession1.grantAdReward(`ad_${i}`);
  }
  await engineSession1.unlockRandomCard();
  await engineSession1.unlockRandomCard();

  const snapshotBalance = engineSession1.getBalance(); // 5 credits left
  const snapshotTxCount = engineSession1.getTransactions().length; // 25 + 2 = 27
  const persistedState = initialStorage.cloneBackingStore();

  // Simulate full app restart with a fresh engine and fresh storage wrapper over persisted state
  const restartedStorage = new InMemoryTestStorage(persistedState);
  const engineSession2 = new CollectionEngine({
    theme,
    storage: restartedStorage,
    rng: () => 0,
  });
  await engineSession2.initialize();

  assert.equal(engineSession2.getBalance(), snapshotBalance);
  assert.equal(engineSession2.getTransactions().length, snapshotTxCount);
  assert.equal(engineSession2.getInventoryEntry('item_a')?.count, 2);
  assert.equal(engineSession2.getCollectionProgress().totalDuplicates, 1);

  // Idempotency must persist across restarts as well
  const replayReward = await engineSession2.grantAdReward('ad_1');
  assert.equal(replayReward.granted, false);
  assert.equal(replayReward.duplicate, true);
  assert.equal(engineSession2.getBalance(), snapshotBalance);
});
