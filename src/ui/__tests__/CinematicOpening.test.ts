import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { IDBFactory } from 'fake-indexeddb';
import type { RarityId } from '@/src/core';
import { MockAdProvider, WebIndexedDBStorage } from '@/src/platform';
import {
  DINOSAUR_CARDS,
  getExpectedCardAssetPath,
  getRarityOpeningSpec,
  RARITY_OPENING_CONFIG,
} from '@/src/themes/dinosaurs';
import { MuseumAudio } from '../audio/MuseumAudio';
import { CinematicCardOpeningOverlay } from '../components/CinematicCardOpeningOverlay';
import { AppProvider } from '../state/AppContext';
import { AppController } from '../state/AppController';

const ALL_RARITIES: readonly RarityId[] = [
  'common',
  'uncommon',
  'rare',
  'epic',
  'legendary',
  'mythic',
];

test('1. All 6 rarities have distinct opening sequences, colors, timings, and CSS classes', () => {
  const css = fs.readFileSync(
    path.resolve(process.cwd(), 'src/index.css'),
    'utf8',
  );
  for (const cls of [
    'dino-opening-wave',
    'dino-opening-rays',
    'dino-opening-rays-reverse',
    'dino-opening-particle',
    'dino-opening-shake',
  ]) {
    assert.ok(css.includes(`.${cls}`), `Missing opening CSS class .${cls}`);
  }

  const primaryHexes = new Set<string>();
  const totals: number[] = [];

  for (const rarity of ALL_RARITIES) {
    const spec = getRarityOpeningSpec(rarity);
    assert.equal(spec, RARITY_OPENING_CONFIG[rarity]);
    primaryHexes.add(spec.primaryHex);
    totals.push(spec.timings.totalMs);
    assert.equal(
      spec.timings.phase1StartMs +
        spec.timings.phase2RarityMs +
        spec.timings.phase3RevealMs,
      spec.timings.totalMs,
    );
  }

  // Distinct color per rarity and strictly ascending anticipation durations (2.5s -> 5.0s)
  assert.equal(primaryHexes.size, 6);
  assert.deepEqual(totals, [2500, 3000, 3500, 4000, 4500, 5000]);

  // Distinct signature mechanisms differentiating Mythic vs Legendary vs Rare vs Uncommon vs Common
  assert.equal(RARITY_OPENING_CONFIG.mythic.hasObsidianFissures, true);
  assert.equal(RARITY_OPENING_CONFIG.legendary.hasObsidianFissures, false);
  assert.equal(RARITY_OPENING_CONFIG.uncommon.hasMalachiteVeins, true);
  assert.equal(RARITY_OPENING_CONFIG.rare.hasPortalRing, true);
  assert.equal(RARITY_OPENING_CONFIG.common.hasPortalRing, false);
  assert.equal(RARITY_OPENING_CONFIG.common.hasCrystallineShards, false);
});

test('2. Engine confirms result once, blocks double-tap, handles duplicates, and recovers interrupted opening across restart', async () => {
  const sharedFactory = new IDBFactory();

  const c1 = new AppController({
    storage: new WebIndexedDBStorage({
      databaseName: 'cinematic_opening_db',
      indexedDBFactory: sharedFactory,
    }),
    adProvider: new MockAdProvider({ rewardAmount: 1 }),
    rng: () => 0,
  });
  await c1.initialize();

  // Grant 20 credits
  for (let i = 0; i < 20; i += 1) {
    await c1.watchRewardedAd();
  }
  assert.equal(c1.getSnapshot().balance, 20);

  // Rapid double-tap on discoverRandomCard must unlock ONLY ONCE and deduct 10 credits ONCE
  const [first, secondBlocked] = await Promise.all([
    c1.discoverRandomCard(),
    c1.discoverRandomCard(),
  ]);
  assert.ok(first);
  assert.equal(secondBlocked, null);
  assert.equal(c1.getSnapshot().balance, 10);
  assert.equal(c1.getSnapshot().activeDiscoveryOpening?.result.card.id, first.card.id);
  assert.equal(c1.getSnapshot().activeDiscoveryOpening?.recovered, false);
  assert.equal(c1.getSnapshot().preferences.pendingDiscovery?.cardId, first.card.id);

  // Back button must NOT dismiss opening before Phase 4
  assert.equal(c1.handleBackAction(), true);
  assert.ok(c1.getSnapshot().activeDiscoveryOpening);

  // Simulate closing the app mid-animation before calling acknowledgeDiscoveryOpening()
  c1.dispose();

  const c2 = new AppController({
    storage: new WebIndexedDBStorage({
      databaseName: 'cinematic_opening_db',
      indexedDBFactory: sharedFactory,
    }),
    adProvider: new MockAdProvider({ rewardAmount: 1 }),
    rng: () => 0,
  });
  await c2.initialize();

  // Must recover the exact confirmed result with ZERO extra draw and ZERO extra credit charge
  const recoveredState = c2.getSnapshot();
  assert.equal(recoveredState.balance, 10);
  assert.equal(recoveredState.progress.uniqueUnlocked, 1);
  assert.ok(recoveredState.activeDiscoveryOpening);
  assert.equal(recoveredState.activeDiscoveryOpening.recovered, true);
  assert.equal(recoveredState.activeDiscoveryOpening.result.card.id, first.card.id);
  assert.equal(recoveredState.activeDiscoveryOpening.result.isNew, true);

  // Acknowledge CONTINUAR clears pendingDiscovery
  await c2.acknowledgeDiscoveryOpening();
  assert.equal(c2.getSnapshot().activeDiscoveryOpening, null);
  assert.equal(c2.getSnapshot().preferences.pendingDiscovery, null);

  // Second discovery with deterministic rng=0 triggers duplicate card flow
  const dupResult = await c2.discoverRandomCard();
  assert.ok(dupResult);
  assert.equal(dupResult.isNew, false);
  assert.equal(dupResult.totalOwnedCount, 2);
  assert.equal(c2.getSnapshot().balance, 0);

  await c2.acknowledgeDiscoveryOpening();
  c2.dispose();
});

test('3. CinematicCardOpeningOverlay renders New & Duplicate results, verifies all 100 card assets, and respects reducedMotion', async () => {
  const storage = new WebIndexedDBStorage({
    databaseName: 'cinematic_render_db',
    indexedDBFactory: new IDBFactory(),
  });
  const controller = new AppController({
    storage,
    adProvider: new MockAdProvider({ rewardAmount: 1 }),
  });
  await controller.initialize();
  await controller.updateSettings({ reducedMotion: true });

  // Verify every single card across all 100 species resolves to an existing WebP asset
  for (const card of DINOSAUR_CARDS) {
    const assetAbsPath = path.resolve(
      process.cwd(),
      getExpectedCardAssetPath(card.id),
    );
    assert.ok(
      fs.existsSync(assetAbsPath),
      `Missing WebP asset for ${card.id} at ${assetAbsPath}`,
    );
  }

  // Render representative card for each of the 6 rarities in New & Duplicate modes
  for (const rarity of ALL_RARITIES) {
    const sampleCard = DINOSAUR_CARDS.find((c) => c.rarity === rarity);
    assert.ok(sampleCard);

    const newHtml = renderToStaticMarkup(
      React.createElement(AppProvider, {
        controller,
        children: React.createElement(CinematicCardOpeningOverlay, {
          opening: {
            recovered: false,
            result: {
              card: sampleCard,
              isNew: true,
              totalOwnedCount: 1,
              duplicateCount: 0,
              remainingBalance: 0,
              transactionId: `tx_${rarity}_new`,
            },
          },
        }),
      }),
    );
    assert.ok(newHtml.includes(`data-opening-rarity="${rarity}"`));
    assert.ok(newHtml.includes('data-opening-phase="result"'));
    assert.ok(newHtml.includes('¡NUEVO DESCUBRIMIENTO!'));
    assert.ok(newHtml.includes(sampleCard.metadata.commonName.es));
    assert.ok(newHtml.includes(sampleCard.metadata.scientificName));
    assert.ok(newHtml.includes(`#${String(sampleCard.cardNumber).padStart(3, '0')}`));
    assert.ok(newHtml.includes('Continuar'));

    const dupHtml = renderToStaticMarkup(
      React.createElement(AppProvider, {
        controller,
        children: React.createElement(CinematicCardOpeningOverlay, {
          opening: {
            recovered: true,
            result: {
              card: sampleCard,
              isNew: false,
              totalOwnedCount: 3,
              duplicateCount: 2,
              remainingBalance: 0,
              transactionId: `tx_${rarity}_dup`,
            },
          },
        }),
      }),
    );
    assert.ok(dupHtml.includes('¡CARTA REPETIDA!'));
    assert.ok(dupHtml.includes('×3'));
  }

  // Verify MuseumAudio opening soundscape obeys soundEnabled setting cleanly without throwing
  const audio = new MuseumAudio();
  audio.configure({ soundEnabled: false, musicEnabled: false });
  assert.equal(audio.isSoundEnabled(), false);
  audio.playOpeningStart();
  audio.playEnergyBuildup('mythic', 2450);
  audio.playDiscoveryReveal(true, 'mythic');
  audio.stopOpeningAudio();
  audio.configure({ soundEnabled: true, musicEnabled: false });
  assert.equal(audio.isSoundEnabled(), true);
  audio.playOpeningStart();
  audio.playEnergyBuildup('legendary', 2150);
  audio.playDiscoveryReveal(false, 'legendary');
  audio.stopOpeningAudio();
  audio.dispose();

  controller.dispose();
  storage.close();
});
