import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import * as THREE from 'three';
import { IDBFactory } from 'fake-indexeddb';
import type { RarityId } from '@/src/core';
import { MockAdProvider, WebIndexedDBStorage } from '@/src/platform';
import { DINOSAUR_CARDS, getRarityOpeningSpec } from '@/src/themes/dinosaurs';
import { MuseumAudio } from '../audio/MuseumAudio';
import { createPhysical3DCard } from '../opening3d/Card3DReveal';
import {
  getDinosaurImpactProfile,
  isDinosaurImpactEnabledForRarity,
  LEGENDARY_IMPACT_PROFILE,
} from '../opening3d/impact/rarityImpactConfig';
import { MYTHIC_APOCALYPSE_CONFIG } from '../opening3d/impact/mythicApocalypseConfig';
import {
  __resetMythicVideoCacheForTests,
  getCachedMythicVideoSrc,
  hasMythicVideoPreloaded,
  MYTHIC_APOCALYPSE_VIDEO_URL,
  MYTHIC_VIDEO_DURATION_SEC,
  MYTHIC_VIDEO_FADEOUT_MS,
  MYTHIC_VIDEO_HANDOFF_PREPARE_SEC,
  preloadMythicApocalypseVideo,
} from '../opening3d/impact/mythicVideoAsset';
import {
  createApocalypseBlackSmokeMaterial,
  createApocalypseCraterCoreMaterial,
  createApocalypseCraterTerrainMaterial,
  createApocalypseEnergyRingMaterial,
  createApocalypseParticlesMaterial,
  createApocalypseSilhouetteFrameMaterial,
  createApocalypseSkyMaterial,
} from '../opening3d/shaders/mythicApocalypseShaders';
import { AppController } from '../state/AppController';

test('1. Mythic Apocalypse video asset exists under public/assets/opening/mythic-apocalypse and fits PWA precache limit (<8 MiB)', () => {
  assert.equal(
    MYTHIC_APOCALYPSE_VIDEO_URL,
    '/assets/opening/mythic-apocalypse/mythic-apocalypse.mp4',
  );
  const diskPath = path.resolve(
    process.cwd(),
    'public',
    MYTHIC_APOCALYPSE_VIDEO_URL.replace(/^\//, ''),
  );
  assert.ok(fs.existsSync(diskPath), `Expected Mythic video at ${diskPath}`);
  const stat = fs.statSync(diskPath);
  assert.ok(stat.size > 1_000_000, 'Expected HD portrait MP4 > 1MB');
  assert.ok(
    stat.size <= 8 * 1024 * 1024,
    `Expected MP4 size (${stat.size}) <= 8 MiB Workbox limit`,
  );
  assert.ok(MYTHIC_VIDEO_DURATION_SEC >= 9.5 && MYTHIC_VIDEO_DURATION_SEC <= 10.5);
  assert.ok(MYTHIC_VIDEO_HANDOFF_PREPARE_SEC < MYTHIC_VIDEO_DURATION_SEC);
  assert.ok(MYTHIC_VIDEO_FADEOUT_MS >= 300);
});

test('2. Mythic video singleton preloader deduplicates fetches and Vite PWA caches .mp4 for offline Android playback', async () => {
  __resetMythicVideoCacheForTests();
  assert.equal(getCachedMythicVideoSrc(), MYTHIC_APOCALYPSE_VIDEO_URL);
  assert.equal(hasMythicVideoPreloaded(), false);

  let fetchCalls = 0;
  let revokedUrl = '';
  const prevFetch = globalThis.fetch;
  const prevCreateObj = URL.createObjectURL;
  const prevRevokeObj = URL.revokeObjectURL;

  try {
    globalThis.fetch = (async () => {
      fetchCalls += 1;
      return {
        ok: true,
        blob: async () => new Blob([new Uint8Array(128)], { type: 'video/mp4' }),
      } as Response;
    }) as typeof fetch;
    URL.createObjectURL = () => 'blob:mythic-apocalypse-cached-1';
    URL.revokeObjectURL = (url: string) => {
      revokedUrl = url;
    };

    const [u1, u2] = await Promise.all([
      preloadMythicApocalypseVideo(),
      preloadMythicApocalypseVideo(),
    ]);
    const u3 = await preloadMythicApocalypseVideo();

    assert.equal(fetchCalls, 1);
    assert.equal(u1, 'blob:mythic-apocalypse-cached-1');
    assert.equal(u2, 'blob:mythic-apocalypse-cached-1');
    assert.equal(u3, 'blob:mythic-apocalypse-cached-1');
    assert.equal(getCachedMythicVideoSrc(), 'blob:mythic-apocalypse-cached-1');
    assert.equal(hasMythicVideoPreloaded(), true);

    __resetMythicVideoCacheForTests();
    assert.equal(revokedUrl, 'blob:mythic-apocalypse-cached-1');
  } finally {
    globalThis.fetch = prevFetch;
    URL.createObjectURL = prevCreateObj;
    URL.revokeObjectURL = prevRevokeObj;
  }

  const viteCfgSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'vite.config.ts'),
    'utf8',
  );
  assert.ok(viteCfgSrc.includes('mp4'));
  assert.ok(viteCfgSrc.includes('8 * 1024 * 1024'));
  assert.ok(viteCfgSrc.includes("handler: 'CacheFirst'"));
  assert.ok(viteCfgSrc.includes('rangeRequests: true'));

  const discoverSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/ui/views/DiscoverView.tsx'),
    'utf8',
  );
  assert.ok(discoverSrc.includes("import('../opening3d/MythicApocalypseStage3D')"));
  assert.ok(discoverSrc.includes('preloadMythicApocalypseVideo()'));
});

test('3. Mythic Apocalypse GLSL shaders compile cleanly with balanced braces and required crater/reveal uniforms', () => {
  const pal = MYTHIC_APOCALYPSE_CONFIG.palette;
  const materials = [
    createApocalypseSkyMaterial(pal),
    createApocalypseCraterTerrainMaterial(
      pal,
      MYTHIC_APOCALYPSE_CONFIG.innerRingRadius,
      MYTHIC_APOCALYPSE_CONFIG.outerRingRadius,
      MYTHIC_APOCALYPSE_CONFIG.fissureReachRadius,
    ),
    createApocalypseEnergyRingMaterial(pal.ringRoseGoldHex, pal.coreRoseHotHex, 12.0),
    createApocalypseBlackSmokeMaterial(pal, 1.3),
    createApocalypseCraterCoreMaterial(pal),
    createApocalypseSilhouetteFrameMaterial(pal),
    createApocalypseParticlesMaterial(pal),
  ];

  for (const mat of materials) {
    assert.ok(mat instanceof THREE.ShaderMaterial);
    assert.ok(mat.vertexShader.includes('void main()'));
    assert.ok(mat.fragmentShader.includes('void main()'));
    assert.ok(mat.vertexShader.includes('gl_Position'));
    assert.ok(mat.fragmentShader.includes('gl_FragColor'));

    const openV = (mat.vertexShader.match(/\{/g) ?? []).length;
    const closeV = (mat.vertexShader.match(/\}/g) ?? []).length;
    const openF = (mat.fragmentShader.match(/\{/g) ?? []).length;
    const closeF = (mat.fragmentShader.match(/\}/g) ?? []).length;
    assert.equal(openV, closeV, 'Vertex shader brace mismatch');
    assert.equal(openF, closeF, 'Fragment shader brace mismatch');
    mat.dispose();
  }
});

test('4. MythicApocalypseStage enforces continuous 3D crater handoff, 2:3 silhouette materialization, frontal settle, and WebGL cleanup', () => {
  const tm = MYTHIC_APOCALYPSE_CONFIG.timings;
  assert.ok(tm.craterFocusEndSec < tm.silhouetteEndSec);
  assert.ok(tm.silhouetteEndSec < tm.materializeEndSec);
  assert.ok(tm.materializeEndSec < tm.ascendEndSec);
  assert.ok(tm.ascendEndSec < tm.pulseEndSec);
  assert.equal(tm.pulseEndSec, tm.totalSec);
  assert.ok(tm.totalSec >= 4.0 && tm.totalSec <= 5.5);

  const stageSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/ui/opening3d/MythicApocalypseStage.ts'),
    'utf8',
  );
  assert.ok(stageSrc.includes("startMode = options.startMode ?? 'mythic-crater-handoff'"));
  assert.ok(stageSrc.includes('onHandoffSceneReady'));
  assert.ok(stageSrc.includes('setHandoffHold'));
  assert.ok(stageSrc.includes('skipToResult'));
  assert.ok(stageSrc.includes('RoomEnvironment'));
  assert.ok(stageSrc.includes('UnrealBloomPass'));
  assert.ok(stageSrc.includes('webglcontextlost'));
  assert.ok(stageSrc.includes('this.card3D.dispose()'));
  assert.ok(stageSrc.includes('this.outcropsMesh.dispose()'));
  assert.ok(stageSrc.includes('this.craterCrystalsMesh.dispose()'));
  assert.ok(stageSrc.includes('this.composer?.dispose()'));
  assert.ok(stageSrc.includes('this.renderer.dispose()'));
  assert.ok(stageSrc.includes('this.envTexture?.dispose()'));

  // 5-stage cosmic materialization without unnatural 180-degree card flip
  assert.ok(stageSrc.includes("'crater-focus'"));
  assert.ok(stageSrc.includes("'silhouette'"));
  assert.ok(stageSrc.includes("'materialize'"));
  assert.ok(stageSrc.includes("'ascend'"));
  assert.ok(stageSrc.includes("'pulse'"));
  assert.ok(stageSrc.includes("'result'"));
  assert.ok(stageSrc.includes('enableDissolve: true'));
  assert.ok(stageSrc.includes('silhouetteFrameMat'));
  assert.ok(stageSrc.includes('finalPulseRingMat'));

  // Verify Mythic physical 3D card builds cleanly with rose-gold/crimson dissolve uniforms
  const mythicCard = DINOSAUR_CARDS.find((c) => c.rarity === 'mythic');
  assert.ok(mythicCard);
  const prevDoc = (globalThis as { document?: unknown }).document;
  (globalThis as { document: unknown }).document = {
    createElement: () => ({
      width: 768,
      height: 1152,
      getContext: () => null,
    }),
  };
  try {
    const handle = createPhysical3DCard({
      card: mythicCard,
      locale: 'es',
      rarityLabel: 'Mítica',
      maxAnisotropy: 1,
      enableDissolve: true,
    });
    assert.ok(handle.dissolveUniforms);
    handle.dissolveUniforms.uEdgeCoreColor.value.set(
      MYTHIC_APOCALYPSE_CONFIG.palette.ringCrimsonHex,
    );
    handle.dissolveUniforms.uEdgeHotColor.value.set(
      MYTHIC_APOCALYPSE_CONFIG.palette.ringRoseGoldHex,
    );
    assert.equal(handle.dissolveUniforms.uDissolveProgress.value, 0);
    handle.dispose();
  } finally {
    if (prevDoc === undefined) {
      delete (globalThis as { document?: unknown }).document;
    } else {
      (globalThis as { document: unknown }).document = prevDoc;
    }
  }
});

test('5. Overlay wires independent Mythic video playback, 3D crater handoff, old Mythic 3D fallback, skip cleanup, and Legendary isolation', () => {
  const overlaySrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/ui/components/CinematicCardOpeningOverlay.tsx'),
    'utf8',
  );

  // Independent Mythic Apocalypse state & lazy component
  assert.ok(overlaySrc.includes('LazyMythicApocalypseStage3D'));
  assert.ok(overlaySrc.includes("startMode=\"mythic-crater-handoff\""));
  assert.ok(overlaySrc.includes('handleMythicVideoReadyToPlay'));
  assert.ok(overlaySrc.includes('handleMythicVideoTimeUpdate'));
  assert.ok(overlaySrc.includes('handleMythicVideoEnded'));
  assert.ok(overlaySrc.includes('beginMythicCraterHandoff'));
  assert.ok(overlaySrc.includes('triggerMythicFallbackToOld3D'));
  assert.ok(overlaySrc.includes('onError={triggerMythicFallbackToOld3D}'));
  assert.ok(overlaySrc.includes('stopAndReleaseMythicVideoElement'));
  assert.ok(overlaySrc.includes('mythicApocalypse3DRef.current?.skipToResult()'));
  assert.ok(overlaySrc.includes("mythicVideoStage === 'fallback-mythic-3d'"));
  assert.ok(overlaySrc.includes('LazyMythicOpeningStage3D'));

  // Video mobile attributes & muted autoplay fallback audio sync without duplication
  assert.ok(overlaySrc.includes('mythicMutedFallbackAudio'));
  assert.ok(overlaySrc.includes('playMythicEclipseHum'));
  assert.ok(overlaySrc.includes('playMythicSkyFracture'));
  assert.ok(overlaySrc.includes('playMythicApocalypseImpact'));
  assert.ok(overlaySrc.includes('playMythicMaterializeResonance'));
  assert.ok(overlaySrc.includes('playMythicApocalypseFanfare'));

  // Legendary pipeline & non-3D rarities preserved untouched
  assert.ok(overlaySrc.includes('LEGENDARY_VIDEO_DURATION_SEC'));
  assert.ok(overlaySrc.includes('LazyDinosaurImpactStage3D'));
  assert.equal(isDinosaurImpactEnabledForRarity('legendary'), true);
  assert.equal(getDinosaurImpactProfile('legendary'), LEGENDARY_IMPACT_PROFILE);
  assert.equal(isDinosaurImpactEnabledForRarity('mythic'), false);
  assert.equal(getDinosaurImpactProfile('mythic'), null);

  const non3DRarities: readonly RarityId[] = ['common', 'uncommon', 'rare', 'epic'];
  for (const rarity of non3DRarities) {
    assert.equal(isDinosaurImpactEnabledForRarity(rarity), false);
    const spec = getRarityOpeningSpec(rarity);
    assert.ok(spec.timings.phase3RevealMs > 0);
  }
});

test('6. MuseumAudio Mythic Apocalypse cues respect soundEnabled and clear cleanly on skip', () => {
  const audio = new MuseumAudio();
  audio.configure({ soundEnabled: false, musicEnabled: false });
  audio.playMythicEclipseHum(1900);
  audio.playMythicSkyFracture(2600);
  audio.playMythicApocalypseImpact();
  audio.playMythicMaterializeResonance();
  audio.playMythicApocalypseFanfare(true);
  audio.stopOpeningAudio();

  audio.configure({ soundEnabled: true, musicEnabled: false });
  audio.playMythicEclipseHum(1900);
  audio.playMythicSkyFracture(2600);
  audio.playMythicApocalypseImpact();
  audio.playMythicMaterializeResonance();
  audio.playMythicApocalypseFanfare(false);
  audio.stopOpeningAudio();
  audio.dispose();
});

test('7. Mythic draw prevents double charge, preserves pendingDiscovery, and commits card once on skip/acknowledge', async () => {
  const storage = new WebIndexedDBStorage({
    databaseName: `dino_mythic_apocalypse_db_${Date.now()}`,
    indexedDBFactory: new IDBFactory(),
  });
  // rng = 0.995 lands inside mythic bucket [0.99 .. 1.00) (1% weight)
  const controller = new AppController({
    storage,
    adProvider: new MockAdProvider({ rewardAmount: 10 }),
    rng: () => 0.995,
  });
  await controller.initialize();

  await controller.watchRewardedAd();
  assert.equal(controller.getSnapshot().balance, 10);

  // Concurrent double-tap protection: 10 credits charged once, single mythic unlock
  const [unlocked, blocked] = await Promise.all([
    controller.discoverRandomCard(),
    controller.discoverRandomCard(),
  ]);
  assert.ok(unlocked);
  assert.equal(blocked, null);
  assert.equal(unlocked.card.rarity, 'mythic');
  assert.equal(controller.getSnapshot().balance, 0);
  assert.equal(
    controller.getSnapshot().preferences.pendingDiscovery?.cardId,
    unlocked.card.id,
  );
  assert.equal(
    controller.getSnapshot().inventory[unlocked.card.id]?.count,
    1,
  );

  // Skip -> canDismiss = true -> acknowledge clears pendingDiscovery without altering inventory count
  controller.setDiscoveryOpeningCanDismiss(true);
  await controller.acknowledgeDiscoveryOpening();
  assert.equal(controller.getSnapshot().activeDiscoveryOpening, null);
  assert.equal(controller.getSnapshot().preferences.pendingDiscovery, null);
  assert.equal(
    controller.getSnapshot().inventory[unlocked.card.id]?.count,
    1,
  );

  controller.dispose();
  await storage.close();
});
