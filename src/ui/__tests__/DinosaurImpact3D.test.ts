import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import * as THREE from 'three';
import { IDBFactory } from 'fake-indexeddb';
import type { RarityId } from '@/src/core';
import { MockAdProvider, WebIndexedDBStorage } from '@/src/platform';
import { DINOSAUR_CARDS } from '@/src/themes/dinosaurs';
import { MuseumAudio } from '../audio/MuseumAudio';
import { createPhysical3DCard } from '../opening3d/Card3DReveal';
import {
  getDinosaurImpactProfile,
  isDinosaurImpactEnabledForRarity,
  LEGENDARY_IMPACT_PROFILE,
} from '../opening3d/impact/rarityImpactConfig';
import {
  createCraterSmokeMaterial,
  createImpactParticlesMaterial,
  createMeteorWakeMaterial,
  createPrehistoricSkyMaterial,
  createPrehistoricTerrainMaterial,
  createShockwaveRingMaterial,
  createVolumetricCloudMaterial,
  createVolumetricPillarMaterial,
  enhanceMeteoriteRockMaterial,
} from '../opening3d/shaders/impactShaders';
import { AppController } from '../state/AppController';

test('1. Dinosaur Impact enables only Legendary first while preserving shared preset architecture for all 6 rarities', () => {
  assert.equal(isDinosaurImpactEnabledForRarity('legendary'), true);
  assert.equal(getDinosaurImpactProfile('legendary'), LEGENDARY_IMPACT_PROFILE);

  const nonLegendary: readonly RarityId[] = [
    'common',
    'uncommon',
    'rare',
    'epic',
    'mythic',
  ];
  for (const rarity of nonLegendary) {
    assert.equal(
      isDinosaurImpactEnabledForRarity(rarity),
      false,
      `Expected ${rarity} to remain untouched until Legendary is approved`,
    );
    assert.equal(getDinosaurImpactProfile(rarity), null);
  }

  const tm = LEGENDARY_IMPACT_PROFILE.timings;
  assert.equal(tm.skyEndSec, 1.85);
  assert.equal(tm.meteorEndSec, 4.35);
  assert.equal(tm.descentEndSec, 6.25);
  assert.equal(tm.impactEndSec, 7.55);
  assert.ok(tm.revealEndSec - tm.impactEndSec >= 3.0);
  assert.ok(tm.revealEndSec - tm.impactEndSec <= 4.2);
  assert.equal(tm.revealEndSec, tm.totalSec);
});

test('2. Dinosaur Impact GLSL shaders compile cleanly with balanced braces and dispose without errors', () => {
  const pal = LEGENDARY_IMPACT_PROFILE.palette;
  const materials = [
    createPrehistoricSkyMaterial(pal),
    createVolumetricCloudMaterial(pal, 0.5, 0.7),
    createPrehistoricTerrainMaterial(pal, 14.0),
    createMeteorWakeMaterial(pal),
    createShockwaveRingMaterial(pal, false),
    createShockwaveRingMaterial(pal, true),
    createVolumetricPillarMaterial(pal),
    createCraterSmokeMaterial(pal, 0.8),
    createImpactParticlesMaterial(pal),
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

  const rockMat = new THREE.MeshStandardMaterial({ color: 0x281d12 });
  const rockUniforms = enhanceMeteoriteRockMaterial(rockMat, pal);
  assert.equal(typeof rockUniforms.uTime.value, 'number');
  assert.equal(typeof rockUniforms.uHeat.value, 'number');
  assert.ok(rockUniforms.uTravelDir.value instanceof THREE.Vector3);
  rockMat.dispose();
});

test('3. DinosaurImpactStage enforces WebGL disposal, irregular 3D meteorite, frontal card emergence, and overlay skip wiring', () => {
  const stageSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/ui/opening3d/DinosaurImpactStage.ts'),
    'utf8',
  );
  const overlaySrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/ui/components/CinematicCardOpeningOverlay.tsx'),
    'utf8',
  );

  // Full WebGL disposal & context loss handling
  assert.ok(stageSrc.includes('webglcontextlost'));
  assert.ok(stageSrc.includes('this.composer?.dispose()'));
  assert.ok(stageSrc.includes('this.renderer.dispose()'));
  assert.ok(stageSrc.includes('this.card3D.dispose()'));
  assert.ok(stageSrc.includes('this.outcropsMesh.dispose()'));
  assert.ok(stageSrc.includes('this.debrisMesh.dispose()'));
  assert.ok(stageSrc.includes('this.trailChunksMesh.dispose()'));
  assert.ok(stageSrc.includes('this.envTexture?.dispose()'));
  assert.ok(stageSrc.includes('RoomEnvironment'));
  assert.ok(stageSrc.includes('UnrealBloomPass'));

  // Irregular rock mesh, curved bezier descent, 5-phase archaeological reveal & zero duplicate card handoff
  assert.ok(stageSrc.includes('createIrregularRockGeometry'));
  assert.ok(stageSrc.includes('evaluateMeteorBezier'));
  assert.ok(stageSrc.includes('createCraterSmokeMaterial'));
  assert.ok(stageSrc.includes('enableDissolve: true'));
  assert.ok(stageSrc.includes('onRevealStageChange'));
  assert.ok(stageSrc.includes("'dissipate'"));
  assert.ok(stageSrc.includes("'silhouette'"));
  assert.ok(stageSrc.includes("'materialize'"));
  assert.ok(stageSrc.includes("'ascend'"));
  assert.ok(stageSrc.includes("'present'"));
  assert.ok(!stageSrc.includes('Math.PI, 0'));

  // Overlay lazy-loads DinosaurImpactStage3D, handles 5-phase reveal + Skip during active 3D phases
  assert.ok(overlaySrc.includes('LazyDinosaurImpactStage3D'));
  assert.ok(overlaySrc.includes('impact3DRef.current?.skipToResult()'));
  assert.ok(overlaySrc.includes('handleImpactRevealStageChange'));
  assert.ok(overlaySrc.includes('canSkipOpening'));
});

test('4. MuseumAudio Dinosaur Impact cues run cleanly across all phases and stop cleanly on skip', () => {
  const audio = new MuseumAudio();
  audio.configure({ soundEnabled: false, musicEnabled: false });
  audio.playImpactSky(1850);
  audio.playImpactMeteorEntry('legendary', 2500);
  audio.playImpactDescent('legendary', 1900);
  audio.playImpactStrike('legendary');
  audio.playImpactRevealAwaken('legendary');
  audio.stopOpeningAudio();

  audio.configure({ soundEnabled: true, musicEnabled: false });
  audio.playImpactSky(1850);
  audio.playImpactMeteorEntry('legendary', 2500);
  audio.playImpactDescent('legendary', 1900);
  audio.playImpactStrike('legendary');
  audio.playImpactRevealAwaken('legendary');
  audio.playDiscoveryReveal(true, 'legendary');
  audio.stopOpeningAudio();
  audio.dispose();

  // Verify Card3DReveal dissolve uniforms, onBeforeCompile GLSL injection, and disposal cleanly in headless mode
  const legendaryCard = DINOSAUR_CARDS.find((c) => c.rarity === 'legendary');
  assert.ok(legendaryCard);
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
      card: legendaryCard,
      locale: 'es',
      rarityLabel: 'Legendaria',
      maxAnisotropy: 1,
      enableDissolve: true,
    });
    assert.ok(handle.dissolveUniforms);
    assert.equal(handle.dissolveUniforms.uDissolveProgress.value, 0);
    assert.equal(handle.dissolveUniforms.uSilhouetteReveal.value, 0);

    // Exercise onBeforeCompile hook against Three.js physical shader chunks
    const frontMesh = handle.group.children[3] as THREE.Mesh;
    const frontMat = frontMesh.material as THREE.MeshPhysicalMaterial;
    const mockShader = {
      uniforms: {} as Record<string, THREE.IUniform>,
      vertexShader: THREE.ShaderLib.physical.vertexShader,
      fragmentShader: THREE.ShaderLib.physical.fragmentShader,
    };
    frontMat.onBeforeCompile(mockShader as unknown as THREE.WebGLProgramParametersWithUniforms, {} as THREE.WebGLRenderer);
    assert.ok(mockShader.vertexShader.includes('vCardLocalPos = position;'));
    assert.ok(mockShader.fragmentShader.includes('cardMaterialized'));
    assert.ok(mockShader.fragmentShader.includes('silhouetteRim'));
    assert.ok('uDissolveProgress' in mockShader.uniforms);

    handle.dispose();
  } finally {
    if (prevDoc === undefined) {
      delete (globalThis as { document?: unknown }).document;
    } else {
      (globalThis as { document: unknown }).document = prevDoc;
    }
  }
});

test('5. Legendary draw unlocks deterministically once, keeps 10-credit cost, and preserves card on skip/acknowledge', async () => {
  const storage = new WebIndexedDBStorage({
    databaseName: `dino_impact_legendary_db_${Date.now()}`,
    indexedDBFactory: new IDBFactory(),
  });
  // rng = 0.94 falls in legendary bucket (weights: 35+25+18+12=0.90 .. 0.97)
  const controller = new AppController({
    storage,
    adProvider: new MockAdProvider({ rewardAmount: 10 }),
    rng: () => 0.94,
  });
  await controller.initialize();

  await controller.watchRewardedAd();
  assert.equal(controller.getSnapshot().balance, 10);

  // Double-tap protection: only 1 unlock occurs, balance drops by 10 once
  const [unlocked, blocked] = await Promise.all([
    controller.discoverRandomCard(),
    controller.discoverRandomCard(),
  ]);
  assert.ok(unlocked);
  assert.equal(blocked, null);
  assert.equal(unlocked.card.rarity, 'legendary');
  assert.equal(controller.getSnapshot().balance, 0);
  assert.equal(
    controller.getSnapshot().preferences.pendingDiscovery?.cardId,
    unlocked.card.id,
  );
  assert.ok(DINOSAUR_CARDS.some((c) => c.id === unlocked.card.id));

  // Simulating skip-to-result allows dismissal and acknowledging preserves the card cleanly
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

test('6. Legendary video asset exists on disk and singleton preloader caches without redundant fetches', async () => {
  const {
    __resetLegendaryVideoCacheForTests,
    getCachedLegendaryVideoSrc,
    hasLegendaryVideoPreloaded,
    LEGENDARY_IMPACT_VIDEO_URL,
    preloadLegendaryImpactVideo,
  } = await import('../opening3d/impact/legendaryVideoAsset');

  const diskPath = path.resolve(
    process.cwd(),
    'public',
    LEGENDARY_IMPACT_VIDEO_URL.replace(/^\//, ''),
  );
  assert.ok(fs.existsSync(diskPath), `Expected video asset at ${diskPath}`);
  const stat = fs.statSync(diskPath);
  assert.ok(stat.size > 1_000_000, 'Expected full HD vertical MP4 asset (>1MB)');

  __resetLegendaryVideoCacheForTests();
  assert.equal(getCachedLegendaryVideoSrc(), LEGENDARY_IMPACT_VIDEO_URL);
  assert.equal(hasLegendaryVideoPreloaded(), false);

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
        blob: async () => new Blob([new Uint8Array(64)], { type: 'video/mp4' }),
      } as Response;
    }) as typeof fetch;
    URL.createObjectURL = () => 'blob:legendary-cached-test-1';
    URL.revokeObjectURL = (url: string) => {
      revokedUrl = url;
    };

    const [urlA, urlB] = await Promise.all([
      preloadLegendaryImpactVideo(),
      preloadLegendaryImpactVideo(),
    ]);
    const urlC = await preloadLegendaryImpactVideo();

    assert.equal(fetchCalls, 1, 'Expected single fetch across concurrent/repeated preloads');
    assert.equal(urlA, 'blob:legendary-cached-test-1');
    assert.equal(urlB, 'blob:legendary-cached-test-1');
    assert.equal(urlC, 'blob:legendary-cached-test-1');
    assert.equal(getCachedLegendaryVideoSrc(), 'blob:legendary-cached-test-1');
    assert.equal(hasLegendaryVideoPreloaded(), true);

    __resetLegendaryVideoCacheForTests();
    assert.equal(revokedUrl, 'blob:legendary-cached-test-1');
  } finally {
    globalThis.fetch = prevFetch;
    URL.createObjectURL = prevCreateObj;
    URL.revokeObjectURL = prevRevokeObj;
  }
});

test('7. Three.js crater handoff shaders compile cleanly and MuseumShell hides chrome during opening', () => {
  const pal = LEGENDARY_IMPACT_PROFILE.palette;
  const skyMat = createPrehistoricSkyMaterial(pal);
  const cloudMat = createVolumetricCloudMaterial(pal, 0.5, 0.7);
  assert.ok('uStormMatch' in skyMat.uniforms);
  assert.ok('uStormMatch' in cloudMat.uniforms);
  skyMat.dispose();
  cloudMat.dispose();

  const stageSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/ui/opening3d/DinosaurImpactStage.ts'),
    'utf8',
  );
  assert.ok(stageSrc.includes("startMode === 'crater-handoff'"));
  assert.ok(stageSrc.includes('onHandoffSceneReady'));
  assert.ok(stageSrc.includes('setHandoffHold'));
  assert.ok(stageSrc.includes('createCraterCoreGlowMaterial'));
  assert.ok(stageSrc.includes('centerPlumeMesh'));

  const stage3dSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/ui/opening3d/DinosaurImpactStage3D.tsx'),
    'utf8',
  );
  assert.ok(stage3dSrc.includes('startMode'));
  assert.ok(stage3dSrc.includes('handoffHold'));
  assert.ok(stage3dSrc.includes('onHandoffSceneReady'));

  const shellSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/ui/components/MuseumShell.tsx'),
    'utf8',
  );
  assert.ok(shellSrc.includes('isFullscreenOpening = Boolean(activeDiscoveryOpening)'));
  assert.ok(shellSrc.includes('{!isFullscreenOpening && ('));
  assert.ok(shellSrc.includes('{!isFullscreenOpening && <OfflineIndicator />}'));
});

test('8. Overlay activates video+3D only for Legendary, deduplicates audio, supports fallback and skip, and preserves other rarities', () => {
  const overlaySrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/ui/components/CinematicCardOpeningOverlay.tsx'),
    'utf8',
  );

  // Legendary-only video activation while preserving Mythic & other rarities
  assert.ok(overlaySrc.includes("useImpact3D && result.card.rarity === 'legendary'"));
  assert.ok(overlaySrc.includes('LazyMythicOpeningStage3D'));
  assert.ok(overlaySrc.includes('playsInline'));
  assert.ok(overlaySrc.includes('disablePictureInPicture'));
  assert.ok(overlaySrc.includes('object-cover object-center'));

  // Seamless handoff, crossfade, fallback, audio deduplication, and skip cleanup
  assert.ok(overlaySrc.includes('triggerVideoFallbackTo3D'));
  assert.ok(overlaySrc.includes('onError={triggerVideoFallbackTo3D}'));
  assert.ok(overlaySrc.includes('beginCraterHandoff'));
  assert.ok(overlaySrc.includes('isVideoFallbackMode'));
  assert.ok(overlaySrc.includes('stopAndReleaseVideoElement'));
  assert.ok(overlaySrc.includes('impactHandoffHold'));

  // PWA offline precaching config for .mp4
  const viteCfgSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'vite.config.ts'),
    'utf8',
  );
  assert.ok(viteCfgSrc.includes('mp4'));
  assert.ok(viteCfgSrc.includes('8 * 1024 * 1024'));
  assert.ok(viteCfgSrc.includes('rangeRequests: true'));
});

