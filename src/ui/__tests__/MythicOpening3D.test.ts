import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import * as THREE from 'three';
import {
  FrameBudgetWatchdog,
  OPENING_QUALITY_PRESETS,
  probeWebGLCapabilities,
  resolveInitialQualityTier,
  stepDownQualityTier,
} from '../opening3d/performanceProfile';
import {
  createEnergyCoreMaterial,
  createMythicParticlesMaterial,
  createObsidianFissureFloorMaterial,
  createVolumetricBeamMaterial,
  createVolumetricSmokeMaterial,
  enhanceObsidianSlabMaterial,
} from '../opening3d/shaders/mythicShaders';

test('1. Adaptive quality presets scale monotonically and classify Android/Software GPUs accurately', () => {
  const high = OPENING_QUALITY_PRESETS.high;
  const medium = OPENING_QUALITY_PRESETS.medium;
  const low = OPENING_QUALITY_PRESETS.low;

  assert.ok(high.particleCount > medium.particleCount);
  assert.ok(medium.particleCount > low.particleCount);
  assert.ok(high.crystalCount > medium.crystalCount);
  assert.ok(medium.crystalCount > low.crystalCount);
  assert.ok(high.slabCount > medium.slabCount);
  assert.ok(medium.slabCount > low.slabCount);
  assert.equal(high.bloomEnabled, true);
  assert.equal(medium.bloomEnabled, true);
  assert.equal(low.bloomEnabled, false);
  assert.equal(low.maxDpr, 1);
  assert.equal(high.usePmremEnv, true);
  assert.equal(low.usePmremEnv, true);

  // Software WebGL always resolves to low tier
  assert.equal(
    resolveInitialQualityTier({
      supported: true,
      isWebGL2: true,
      isSoftwareGl: true,
      rendererName: 'Google SwiftShader',
    }),
    'low',
  );

  // Legacy Android GPU or low-RAM device resolves to low tier
  assert.equal(
    resolveInitialQualityTier(
      {
        supported: true,
        isWebGL2: true,
        isSoftwareGl: false,
        rendererName: 'Mali-450 MP',
      },
      { cores: 4, deviceMemoryGb: 3, userAgent: 'Android' },
    ),
    'low',
  );

  // Mid-range Android device resolves to medium tier
  assert.equal(
    resolveInitialQualityTier(
      {
        supported: true,
        isWebGL2: true,
        isSoftwareGl: false,
        rendererName: 'Adreno (TM) 642L',
      },
      { cores: 6, deviceMemoryGb: 4, userAgent: 'Mozilla/5.0 (Linux; Android 13)' },
    ),
    'medium',
  );

  // Flagship GPU resolves to high tier
  assert.equal(
    resolveInitialQualityTier(
      {
        supported: true,
        isWebGL2: true,
        isSoftwareGl: false,
        rendererName: 'Adreno (TM) 740',
      },
      { cores: 8, deviceMemoryGb: 12, userAgent: 'Mozilla/5.0 (Linux; Android 14)' },
    ),
    'high',
  );

  assert.equal(stepDownQualityTier('high'), 'medium');
  assert.equal(stepDownQualityTier('medium'), 'low');
  assert.equal(stepDownQualityTier('low'), 'low');

  // Node probe fails gracefully without throwing
  const nodeProbe = probeWebGLCapabilities();
  assert.equal(nodeProbe.supported, false);
});

test('2. FrameBudgetWatchdog ignores warmup and triggers step-down only on sustained slow frames', () => {
  const watchdog = new FrameBudgetWatchdog({
    thresholdMs: 34,
    requiredSlowSamples: 5,
    warmupFrames: 3,
  });

  // Warmup frames must never trigger downgrade
  for (let i = 0; i < 3; i += 1) {
    assert.equal(watchdog.recordFrame(60), false);
  }
  // 4 slow frames < 5 required
  for (let i = 0; i < 4; i += 1) {
    assert.equal(watchdog.recordFrame(42), false);
  }
  // 5th consecutive slow frame triggers step-down
  assert.equal(watchdog.recordFrame(42), true);
  // Fast frames keep tier stable
  assert.equal(watchdog.recordFrame(16.6), false);
});

test('3. Mythic GLSL shaders instantiate cleanly with balanced braces and required uniforms', () => {
  const materials = [
    createVolumetricSmokeMaterial(0.45, 0.4),
    createObsidianFissureFloorMaterial(),
    createEnergyCoreMaterial(),
    createVolumetricBeamMaterial(),
    createMythicParticlesMaterial(),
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

  const slabMat = new THREE.MeshPhysicalMaterial({ color: 0x11090e });
  const uniforms = enhanceObsidianSlabMaterial(slabMat);
  assert.equal(typeof uniforms.uTime.value, 'number');
  assert.equal(typeof uniforms.uGlow.value, 'number');
  slabMat.dispose();
});

test('4. Mythic stage enforces WebGL disposal, 2:3 3D card proportions, and isolates non-mythic rarities for Etapa 1', () => {
  const stageSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/ui/opening3d/MythicObsidianStage.ts'),
    'utf8',
  );
  const card3DSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/ui/opening3d/Card3DReveal.ts'),
    'utf8',
  );
  const overlaySrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/ui/components/CinematicCardOpeningOverlay.tsx'),
    'utf8',
  );

  // Confirm full WebGL cleanup & context loss handling
  assert.ok(stageSrc.includes('webglcontextlost'));
  assert.ok(stageSrc.includes('this.composer?.dispose()'));
  assert.ok(stageSrc.includes('this.renderer.dispose()'));
  assert.ok(stageSrc.includes('this.card3D.dispose()'));
  assert.ok(stageSrc.includes('RoomEnvironment'));
  assert.ok(stageSrc.includes('UnrealBloomPass'));

  // Confirm real 2:3 ratio & SRGBColorSpace on 3D physical card
  assert.ok(card3DSrc.includes('CARD_WIDTH = 1.82'));
  assert.ok(card3DSrc.includes('CARD_HEIGHT = 2.73'));
  assert.ok(card3DSrc.includes('THREE.SRGBColorSpace'));
  assert.ok(card3DSrc.includes('getDinosaurCardImageUrl'));

  // Confirm Etapa 1 mounts Mythic 3D exclusively for mythic rarity
  assert.ok(overlaySrc.includes("result.card.rarity === 'mythic'"));
  assert.ok(overlaySrc.includes('LazyMythicOpeningStage3D'));
});
