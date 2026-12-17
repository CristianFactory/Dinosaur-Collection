import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import type { CardDefinition } from '@/src/core';
import type { AppLocale } from '@/src/platform';
import type { DinosaurMetadata } from '@/src/themes/dinosaurs';
import { createPhysical3DCard, type Card3DRevealHandle } from './Card3DReveal';
import {
  FrameBudgetWatchdog,
  OPENING_QUALITY_PRESETS,
  probeWebGLCapabilities,
  resolveInitialQualityTier,
  stepDownQualityTier,
  type AdaptiveQualityPreset,
  type OpeningQualityTier,
} from './performanceProfile';
import {
  createEnergyCoreMaterial,
  createMythicParticlesMaterial,
  createObsidianFissureFloorMaterial,
  createVolumetricBeamMaterial,
  createVolumetricSmokeMaterial,
  enhanceObsidianSlabMaterial,
} from './shaders/mythicShaders';

export type MythicStagePhase = 'start' | 'rarity' | 'reveal' | 'result';

export interface MythicStageCallbacks {
  onPhaseChange?: (phase: MythicStagePhase) => void;
  onCardHandoffReady?: () => void;
  onQualityTierChange?: (tier: OpeningQualityTier) => void;
  onContextLost?: () => void;
}

export interface MythicStageOptions {
  container: HTMLElement;
  card: CardDefinition<DinosaurMetadata>;
  locale: AppLocale;
  rarityLabel: string;
  callbacks?: MythicStageCallbacks;
}

// Timeline landmarks (5.0s Mythic sequence)
const T_PHASE2_START = 1.05;
const T_IMPLOSION_START = 2.95;
const T_PHASE3_EXPLOSION = 3.32;
const T_PHASE4_RESULT = 4.95;

// Pre-allocated scratch math helpers (zero GC inside frame loop)
const _dummy = new THREE.Object3D();
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function easeOutCubic(x: number): number {
  const t = THREE.MathUtils.clamp(x, 0, 1);
  return 1 - Math.pow(1 - t, 3);
}

function easeOutBack(x: number): number {
  const t = THREE.MathUtils.clamp(x, 0, 1);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

interface SlabTransformSpec {
  basePos: THREE.Vector3;
  baseRot: THREE.Euler;
  scale: THREE.Vector3;
  floatAmp: number;
  floatSpeed: number;
  phase: number;
  outwardDir: THREE.Vector3;
}

interface CrystalTransformSpec {
  orbitRadius: number;
  orbitSpeed: number;
  height: number;
  angle: number;
  tiltX: number;
  tiltZ: number;
  scale: number;
}

export class MythicObsidianStage {
  private readonly container: HTMLElement;
  private readonly callbacks: MythicStageCallbacks;
  private readonly probe = probeWebGLCapabilities();
  private tier: OpeningQualityTier;
  private preset: AdaptiveQualityPreset;
  private readonly watchdog = new FrameBudgetWatchdog();

  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private envTexture: THREE.Texture | null = null;

  private readonly floorMat: THREE.ShaderMaterial;
  private readonly floorMesh: THREE.Mesh;
  private readonly slabMat: THREE.MeshPhysicalMaterial;
  private readonly slabUniforms: {
    uTime: THREE.IUniform<number>;
    uGlow: THREE.IUniform<number>;
  };
  private readonly slabsMesh: THREE.InstancedMesh;
  private readonly slabSpecs: SlabTransformSpec[] = [];

  private readonly crystalsMat: THREE.MeshPhysicalMaterial;
  private readonly crystalsMesh: THREE.InstancedMesh;
  private readonly crystalSpecs: CrystalTransformSpec[] = [];

  private readonly smokePlanes: {
    mesh: THREE.Mesh;
    mat: THREE.ShaderMaterial;
  }[] = [];

  private readonly coreMat: THREE.ShaderMaterial;
  private readonly coreMesh: THREE.Mesh;
  private readonly shockwaves: {
    mesh: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
    delay: number;
  }[] = [];
  private readonly beamGroup: THREE.Group;
  private readonly beamMat: THREE.ShaderMaterial;
  private readonly particlesGeo: THREE.BufferGeometry;
  private readonly particlesMat: THREE.ShaderMaterial;
  private readonly particlesMesh: THREE.Points;

  private readonly keyLight: THREE.DirectionalLight;
  private readonly rimLight: THREE.DirectionalLight;
  private readonly coreLight: THREE.PointLight;
  private readonly roseLight: THREE.PointLight;

  private readonly card3D: Card3DRevealHandle;
  private readonly disposableGeometries: THREE.BufferGeometry[] = [];
  private readonly disposableMaterials: THREE.Material[] = [];

  private rafId = 0;
  private syncTimerId = 0;
  private disposed = false;
  private paused = false;
  private settledResult = false;
  private handoffNotified = false;
  private currentPhase: MythicStagePhase = 'start';
  private elapsed = 0;
  private lastPerfNow = 0;
  private width = 1;
  private height = 1;

  private readonly onResizeBound = () => this.handleResize();
  private readonly onVisibilityBound = () => this.handleVisibilityChange();
  private readonly onContextLostBound = (e: Event) => {
    e.preventDefault();
    this.stopLoop();
    this.callbacks.onContextLost?.();
  };

  constructor(options: MythicStageOptions) {
    this.container = options.container;
    this.callbacks = options.callbacks ?? {};
    this.tier = resolveInitialQualityTier(this.probe);
    this.preset = OPENING_QUALITY_PRESETS[this.tier];
    this.callbacks.onQualityTierChange?.(this.tier);

    this.width = Math.max(1, this.container.clientWidth || window.innerWidth);
    this.height = Math.max(1, this.container.clientHeight || window.innerHeight);

    // 1. WebGLRenderer (real WebGL2 hardware-accelerated pipeline)
    this.renderer = new THREE.WebGLRenderer({
      antialias: this.preset.antialias,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, this.preset.maxDpr),
    );
    this.renderer.setSize(this.width, this.height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.dataset.webglEngine = this.probe.isWebGL2
      ? 'webgl2'
      : 'webgl1';
    this.renderer.domElement.addEventListener(
      'webglcontextlost',
      this.onContextLostBound,
    );
    this.container.appendChild(this.renderer.domElement);

    // 2. Scene, Fog & Camera
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#040205');
    this.scene.fog = new THREE.FogExp2('#070206', 0.048);

    this.camera = new THREE.PerspectiveCamera(
      52,
      this.width / this.height,
      0.1,
      90,
    );
    this.camera.position.set(0, 1.0, 10.6);
    this.camera.lookAt(0, 0.1, 0);

    // 3. Studio PMREM Reflections (always generated so metallic rose gold & obsidian gleam)
    if (this.preset.usePmremEnv) {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      const roomEnv = new RoomEnvironment();
      this.envTexture = pmrem.fromScene(roomEnv, 0.04).texture;
      this.scene.environment = this.envTexture;
      roomEnv.dispose();
      pmrem.dispose();
    }

    // 4. Dynamic Lighting Rig
    const hemi = new THREE.HemisphereLight(0x3b182c, 0x090407, 0.55);
    this.scene.add(hemi);

    this.keyLight = new THREE.DirectionalLight(0xffd7df, 1.2);
    this.keyLight.position.set(3.5, 6.5, 5.5);
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0xf43f5e, 1.8);
    this.rimLight.position.set(-4.5, 3.0, -5.0);
    this.scene.add(this.rimLight);

    this.coreLight = new THREE.PointLight(0xf43f5e, 3.0, 26, 1.6);
    this.coreLight.position.set(0, 0.25, 0.5);
    this.scene.add(this.coreLight);

    this.roseLight = new THREE.PointLight(0xfecdd3, 1.2, 18, 1.8);
    this.roseLight.position.set(0, 1.4, 2.8);
    this.scene.add(this.roseLight);

    // 5. Tectonic Obsidian Floor with propagating crimson/rose-gold cracks
    const floorGeo = new THREE.PlaneGeometry(42, 42, 48, 48);
    floorGeo.rotateX(-Math.PI / 2);
    const floorPos = floorGeo.attributes.position;
    for (let i = 0; i < floorPos.count; i += 1) {
      const x = floorPos.getX(i);
      const z = floorPos.getZ(i);
      const r = Math.hypot(x, z);
      // Crater depression near center + rocky tectonic rim further out
      const ridge =
        Math.sin(x * 0.55) * Math.cos(z * 0.52) * 0.22 +
        Math.sin((x + z) * 0.9) * 0.1;
      const crater = smoothstep(1.2, 7.5, r) * 0.65;
      floorPos.setY(i, ridge * smoothstep(1.0, 4.0, r) + crater - 0.5);
    }
    floorGeo.computeVertexNormals();
    this.disposableGeometries.push(floorGeo);

    this.floorMat = createObsidianFissureFloorMaterial();
    this.disposableMaterials.push(this.floorMat);
    this.floorMesh = new THREE.Mesh(floorGeo, this.floorMat);
    this.floorMesh.position.y = -2.25;
    this.scene.add(this.floorMesh);

    // 6. Floating 3D Obsidian Monolith Slabs (InstancedMesh with glowing veins)
    const maxSlabs = OPENING_QUALITY_PRESETS.high.slabCount;
    const slabGeo = this.createObsidianSlabGeometry();
    this.disposableGeometries.push(slabGeo);

    this.slabMat = new THREE.MeshPhysicalMaterial({
      color: 0x11090e,
      metalness: 0.42,
      roughness: 0.2,
      clearcoat: 0.95,
      clearcoatRoughness: 0.14,
      envMapIntensity: 1.5,
    });
    this.slabUniforms = enhanceObsidianSlabMaterial(this.slabMat);
    this.disposableMaterials.push(this.slabMat);

    this.slabsMesh = new THREE.InstancedMesh(slabGeo, this.slabMat, maxSlabs);
    this.slabsMesh.frustumCulled = false;
    for (let i = 0; i < maxSlabs; i += 1) {
      const angle = (i / maxSlabs) * Math.PI * 2 + (i % 2) * 0.18;
      const radius = 2.6 + (i % 3) * 1.15;
      const y = -1.2 + ((i * 0.67) % 2.6);
      const bx = Math.cos(angle) * radius;
      const bz = Math.sin(angle) * radius - 1.0;
      const outward = new THREE.Vector3(bx, y * 0.25, bz).normalize();
      this.slabSpecs.push({
        basePos: new THREE.Vector3(bx, y, bz),
        baseRot: new THREE.Euler(
          ((i % 5) - 2) * 0.14,
          angle + Math.PI * 0.5,
          ((i % 3) - 1) * 0.18,
        ),
        scale: new THREE.Vector3(
          0.65 + (i % 3) * 0.22,
          0.9 + (i % 4) * 0.28,
          0.55 + (i % 2) * 0.2,
        ),
        floatAmp: 0.18 + (i % 3) * 0.08,
        floatSpeed: 0.9 + (i % 4) * 0.25,
        phase: i * 0.85,
        outwardDir: outward,
      });
    }
    this.slabsMesh.count = this.preset.slabCount;
    this.scene.add(this.slabsMesh);

    // 7. Orbiting 3D Crimson & Rose-Gold Faceted Crystals (InstancedMesh)
    const maxCrystals = OPENING_QUALITY_PRESETS.high.crystalCount;
    const crystalGeo = this.createCrystalShardGeometry();
    this.disposableGeometries.push(crystalGeo);

    this.crystalsMat = new THREE.MeshPhysicalMaterial({
      color: 0xf43f5e,
      emissive: 0x9f1239,
      emissiveIntensity: 0.95,
      metalness: 0.3,
      roughness: 0.12,
      clearcoat: 1.0,
      envMapIntensity: 1.6,
    });
    this.disposableMaterials.push(this.crystalsMat);

    this.crystalsMesh = new THREE.InstancedMesh(
      crystalGeo,
      this.crystalsMat,
      maxCrystals,
    );
    this.crystalsMesh.frustumCulled = false;
    const roseTint = new THREE.Color('#fecdd3');
    const crimsonTint = new THREE.Color('#f43f5e');
    for (let i = 0; i < maxCrystals; i += 1) {
      this.crystalSpecs.push({
        orbitRadius: 1.65 + (i % 5) * 0.62,
        orbitSpeed: (i % 2 === 0 ? 1 : -1) * (0.65 + (i % 4) * 0.24),
        height: -1.4 + (i / maxCrystals) * 3.1,
        angle: (i / maxCrystals) * Math.PI * 2,
        tiltX: ((i % 7) - 3) * 0.25,
        tiltZ: ((i % 5) - 2) * 0.28,
        scale: 0.22 + (i % 4) * 0.11,
      });
      this.crystalsMesh.setColorAt(i, i % 3 === 0 ? roseTint : crimsonTint);
    }
    if (this.crystalsMesh.instanceColor) {
      this.crystalsMesh.instanceColor.needsUpdate = true;
    }
    this.crystalsMesh.count = this.preset.crystalCount;
    this.scene.add(this.crystalsMesh);

    // 8. Volumetric Mist / Smoke Planes staggered along depth Z
    const smokeGeo = new THREE.PlaneGeometry(18, 13);
    this.disposableGeometries.push(smokeGeo);
    const smokeZPositions = [-9.5, -5.8, -2.6, 0.8];
    for (let i = 0; i < smokeZPositions.length; i += 1) {
      const mat = createVolumetricSmokeMaterial(i * 0.45, 0.44 - i * 0.06);
      this.disposableMaterials.push(mat);
      const mesh = new THREE.Mesh(smokeGeo, mat);
      mesh.position.set(0, 0.2, smokeZPositions[i]);
      mesh.visible = i < this.preset.volumetricLayers;
      this.smokePlanes.push({ mesh, mat });
      this.scene.add(mesh);
    }

    // 9. Central Plasma Core + Expanding 3D Shockwave Rings + Volumetric 3D Beams
    const coreGeo = new THREE.IcosahedronGeometry(0.68, 4);
    this.disposableGeometries.push(coreGeo);
    this.coreMat = createEnergyCoreMaterial();
    this.disposableMaterials.push(this.coreMat);
    this.coreMesh = new THREE.Mesh(coreGeo, this.coreMat);
    this.coreMesh.position.set(0, 0.1, 0);
    this.scene.add(this.coreMesh);

    const waveGeo = new THREE.TorusGeometry(1.0, 0.04, 16, 72);
    this.disposableGeometries.push(waveGeo);
    const waveConfigs = [
      { color: 0xf43f5e, rx: Math.PI * 0.38, ry: 0.25, delay: 0 },
      { color: 0xfecdd3, rx: Math.PI * 0.56, ry: -0.35, delay: 0.08 },
      { color: 0xfbbf24, rx: Math.PI * 0.48, ry: 0.65, delay: 0.16 },
    ];
    for (const cfg of waveConfigs) {
      const mat = new THREE.MeshBasicMaterial({
        color: cfg.color,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      this.disposableMaterials.push(mat);
      const mesh = new THREE.Mesh(waveGeo, mat);
      mesh.rotation.set(cfg.rx, cfg.ry, 0);
      mesh.visible = false;
      this.shockwaves.push({ mesh, mat, delay: cfg.delay });
      this.scene.add(mesh);
    }

    this.beamGroup = new THREE.Group();
    this.beamMat = createVolumetricBeamMaterial();
    this.disposableMaterials.push(this.beamMat);
    const beamConeGeo = new THREE.ConeGeometry(0.55, 9.5, 20, 1, true);
    beamConeGeo.translate(0, 4.75, 0);
    this.disposableGeometries.push(beamConeGeo);
    for (let i = 0; i < OPENING_QUALITY_PRESETS.high.lightBeams; i += 1) {
      const beam = new THREE.Mesh(beamConeGeo, this.beamMat);
      const theta = (i / OPENING_QUALITY_PRESETS.high.lightBeams) * Math.PI * 2;
      const phi = 0.48 + (i % 3) * 0.34;
      beam.rotation.set(
        Math.cos(theta) * phi,
        theta,
        Math.sin(theta) * phi,
      );
      beam.visible = i < this.preset.lightBeams;
      this.beamGroup.add(beam);
    }
    this.scene.add(this.beamGroup);

    // 10. GPU Vortex & Explosion 3D Particles
    const maxParticles = OPENING_QUALITY_PRESETS.high.particleCount;
    this.particlesGeo = this.createParticlesGeometry(maxParticles);
    this.disposableGeometries.push(this.particlesGeo);
    this.particlesMat = createMythicParticlesMaterial();
    this.particlesMat.uniforms.uPixelRatio.value = this.renderer.getPixelRatio();
    this.disposableMaterials.push(this.particlesMat);
    this.particlesMesh = new THREE.Points(this.particlesGeo, this.particlesMat);
    this.particlesMesh.frustumCulled = false;
    this.particlesGeo.setDrawRange(0, this.preset.particleCount);
    this.scene.add(this.particlesMesh);

    // 11. Physical 3D Beveled Card (initially tucked inside core, rotated 180° showing back)
    const maxAnisotropy = Math.min(
      8,
      this.renderer.capabilities.getMaxAnisotropy(),
    );
    this.card3D = createPhysical3DCard({
      card: options.card,
      locale: options.locale,
      rarityLabel: options.rarityLabel,
      maxAnisotropy,
    });
    this.card3D.group.visible = false;
    this.scene.add(this.card3D.group);

    // 12. Post-processing Composer (HDR UnrealBloomPass for High/Medium tiers)
    this.setupComposerIfNeeded();

    // 13. Pre-compile shaders cleanly to prevent mid-animation stutter on Android Adreno/Mali
    if (!this.probe.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    window.addEventListener('resize', this.onResizeBound);
    document.addEventListener('visibilitychange', this.onVisibilityBound);

    this.callbacks.onPhaseChange?.('start');
    this.lastPerfNow = performance.now();
    this.scheduleNextFrame();
  }

  private createObsidianSlabGeometry(): THREE.BufferGeometry {
    const shape = new THREE.Shape();
    shape.moveTo(-0.32, -0.78);
    shape.lineTo(0.28, -0.84);
    shape.lineTo(0.46, -0.18);
    shape.lineTo(0.32, 0.72);
    shape.lineTo(-0.18, 0.86);
    shape.lineTo(-0.44, 0.22);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.28,
      steps: 1,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.07,
      bevelSegments: 2,
    });
    geo.center();
    return geo;
  }

  private createCrystalShardGeometry(): THREE.BufferGeometry {
    const geo = new THREE.OctahedronGeometry(0.45, 0);
    geo.scale(0.62, 1.75, 0.58);
    return geo;
  }

  private createParticlesGeometry(count: number): THREE.BufferGeometry {
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    const angles = new Float32Array(count);
    const radii = new Float32Array(count);
    const heights = new Float32Array(count);
    const speeds = new Float32Array(count);
    const sizes = new Float32Array(count);
    const colorMix = new Float32Array(count);
    const burstDir = new Float32Array(count * 3);

    for (let i = 0; i < count; i += 1) {
      // Deterministic golden-ratio distribution so frame 1 is dense & balanced
      const frac = (i + 0.5) / count;
      const angle = i * 2.3999632;
      const radius = 0.8 + Math.sqrt(frac) * 5.2;
      const height = ((i % 29) / 28 - 0.5) * 5.6;

      angles[i] = angle;
      radii[i] = radius;
      heights[i] = height;
      speeds[i] = (i % 2 === 0 ? 1 : 0.75) * (0.55 + (1 - frac) * 1.4);
      sizes[i] = 0.28 + ((i * 7) % 10) * 0.065;
      colorMix[i] = ((i * 13) % 100) / 100;

      const theta = angle;
      const phi = Math.acos(1 - 2 * frac);
      burstDir[i * 3] = Math.sin(phi) * Math.cos(theta);
      burstDir[i * 3 + 1] = Math.cos(phi) * 0.75;
      burstDir[i * 3 + 2] = Math.sin(phi) * Math.sin(theta);

      positions[i * 3] = Math.cos(angle) * radius;
      positions[i * 3 + 1] = height;
      positions[i * 3 + 2] = Math.sin(angle) * radius;
    }

    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aAngle', new THREE.BufferAttribute(angles, 1));
    geo.setAttribute('aRadius', new THREE.BufferAttribute(radii, 1));
    geo.setAttribute('aHeight', new THREE.BufferAttribute(heights, 1));
    geo.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aColorMix', new THREE.BufferAttribute(colorMix, 1));
    geo.setAttribute('aBurstDir', new THREE.BufferAttribute(burstDir, 3));
    return geo;
  }

  private setupComposerIfNeeded(): void {
    if (!this.preset.bloomEnabled || this.probe.isSoftwareGl) {
      this.composer?.dispose();
      this.composer = null;
      this.bloomPass = null;
      return;
    }

    const composer = new EffectComposer(this.renderer);
    composer.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, this.preset.maxDpr),
    );
    composer.setSize(this.width, this.height);
    composer.addPass(new RenderPass(this.scene, this.camera));

    const bloomW = Math.max(
      64,
      Math.floor(this.width * this.preset.bloomResolutionScale),
    );
    const bloomH = Math.max(
      64,
      Math.floor(this.height * this.preset.bloomResolutionScale),
    );
    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(bloomW, bloomH),
      this.preset.bloomStrength,
      this.preset.bloomRadius,
      this.preset.bloomThreshold,
    );
    composer.addPass(bloomPass);

    this.composer = composer;
    this.bloomPass = bloomPass;
  }

  private applyQualityTier(nextTier: OpeningQualityTier): void {
    if (nextTier === this.tier) {
      return;
    }
    this.tier = nextTier;
    this.preset = OPENING_QUALITY_PRESETS[nextTier];
    this.callbacks.onQualityTierChange?.(nextTier);

    const dpr = Math.min(window.devicePixelRatio || 1, this.preset.maxDpr);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(this.width, this.height);
    this.particlesMat.uniforms.uPixelRatio.value = dpr;

    this.slabsMesh.count = this.preset.slabCount;
    this.crystalsMesh.count = this.preset.crystalCount;
    this.particlesGeo.setDrawRange(0, this.preset.particleCount);
    for (let i = 0; i < this.smokePlanes.length; i += 1) {
      this.smokePlanes[i].mesh.visible = i < this.preset.volumetricLayers;
    }
    this.beamGroup.children.forEach((child, idx) => {
      child.visible = idx < this.preset.lightBeams;
    });

    if (!this.preset.bloomEnabled) {
      this.composer?.dispose();
      this.composer = null;
      this.bloomPass = null;
    } else if (this.bloomPass && this.composer) {
      this.composer.setPixelRatio(dpr);
      this.composer.setSize(this.width, this.height);
      this.bloomPass.strength = this.preset.bloomStrength;
      this.bloomPass.radius = this.preset.bloomRadius;
      this.bloomPass.threshold = this.preset.bloomThreshold;
    }
  }

  public skipToResult(): void {
    if (this.disposed) {
      return;
    }
    this.elapsed = T_PHASE4_RESULT + 0.05;
    this.updateScene(this.elapsed);
    this.renderFrame();
  }

  public getQualityTier(): OpeningQualityTier {
    return this.tier;
  }

  public isWebGL2(): boolean {
    return this.probe.isWebGL2;
  }

  private handleResize(): void {
    if (this.disposed) {
      return;
    }
    this.width = Math.max(1, this.container.clientWidth || window.innerWidth);
    this.height = Math.max(1, this.container.clientHeight || window.innerHeight);

    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();

    const dpr = Math.min(window.devicePixelRatio || 1, this.preset.maxDpr);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(this.width, this.height);
    this.particlesMat.uniforms.uPixelRatio.value = dpr;

    if (this.composer) {
      this.composer.setPixelRatio(dpr);
      this.composer.setSize(this.width, this.height);
    }
    if (this.bloomPass) {
      this.bloomPass.resolution.set(
        Math.max(64, Math.floor(this.width * this.preset.bloomResolutionScale)),
        Math.max(64, Math.floor(this.height * this.preset.bloomResolutionScale)),
      );
    }
  }

  private handleVisibilityChange(): void {
    if (document.hidden) {
      this.paused = true;
      this.stopLoop();
    } else if (!this.disposed) {
      this.paused = false;
      this.lastPerfNow = performance.now();
      this.scheduleNextFrame();
    }
  }

  private updateScene(t: number): void {
    // Phase state transitions
    let nextPhase: MythicStagePhase = 'start';
    if (t >= T_PHASE4_RESULT) {
      nextPhase = 'result';
    } else if (t >= T_PHASE3_EXPLOSION) {
      nextPhase = 'reveal';
    } else if (t >= T_PHASE2_START) {
      nextPhase = 'rarity';
    }

    if (nextPhase !== this.currentPhase) {
      this.currentPhase = nextPhase;
      this.callbacks.onPhaseChange?.(nextPhase);
    }

    const p1 = smoothstep(0, T_PHASE2_START, t);
    const p2 = smoothstep(T_PHASE2_START, T_PHASE3_EXPLOSION, t);
    const implosion =
      smoothstep(T_IMPLOSION_START, T_PHASE3_EXPLOSION - 0.04, t) *
      (1 - smoothstep(T_PHASE3_EXPLOSION - 0.04, T_PHASE3_EXPLOSION + 0.14, t));
    const burst = smoothstep(T_PHASE3_EXPLOSION, T_PHASE3_EXPLOSION + 0.95, t);
    const flash =
      smoothstep(T_PHASE3_EXPLOSION - 0.04, T_PHASE3_EXPLOSION + 0.07, t) *
      (1 - smoothstep(T_PHASE3_EXPLOSION + 0.07, T_PHASE3_EXPLOSION + 0.72, t));
    const settle = smoothstep(T_PHASE4_RESULT - 0.25, T_PHASE4_RESULT + 0.25, t);

    // 1. Camera Cinematography: dolly-in -> curved orbital tension -> FOV kick -> close-up center
    if (t < T_PHASE2_START) {
      _vecA.set(0, THREE.MathUtils.lerp(1.1, 0.55, p1), THREE.MathUtils.lerp(10.8, 8.2, p1));
      this.camera.fov = THREE.MathUtils.lerp(54, 50, p1);
      this.camera.rotation.z = 0;
    } else if (t < T_PHASE3_EXPLOSION) {
      const orbitAngle = p2 * Math.PI * 0.55;
      const radius = THREE.MathUtils.lerp(8.2, 5.5, p2) - implosion * 0.55;
      const shakeAmp = smoothstep(1.9, T_PHASE3_EXPLOSION, t) * 0.055;
      const sx = Math.sin(t * 47.0) * shakeAmp;
      const sy = Math.cos(t * 53.0) * shakeAmp;
      _vecA.set(
        Math.sin(orbitAngle) * 2.1 + sx,
        THREE.MathUtils.lerp(0.55, 0.15, p2) + sy,
        radius,
      );
      this.camera.fov = 50 - implosion * 4.5;
      this.camera.rotation.z = Math.sin(p2 * Math.PI) * 0.045;
    } else {
      const postT = smoothstep(T_PHASE3_EXPLOSION, T_PHASE4_RESULT, t);
      const kick = flash * 9.5;
      const tremor =
        (1 - smoothstep(T_PHASE3_EXPLOSION, T_PHASE3_EXPLOSION + 0.45, t)) * 0.09;
      _vecA.set(
        Math.sin(t * 59.0) * tremor,
        THREE.MathUtils.lerp(0.15, 0.0, postT) + Math.cos(t * 63.0) * tremor,
        THREE.MathUtils.lerp(5.5, 4.75, easeOutCubic(postT)),
      );
      this.camera.fov = THREE.MathUtils.lerp(46, 44, postT) + kick;
      this.camera.rotation.z = 0;
    }

    this.camera.position.copy(_vecA);
    _vecB.set(0, THREE.MathUtils.lerp(0.1, 0.0, settle), 0);
    this.camera.lookAt(_vecB);
    this.camera.updateProjectionMatrix();

    // 2. Dynamic Lights & Post-processing Bloom spike
    this.coreLight.intensity =
      1.6 + p1 * 2.2 + p2 * 6.5 + flash * 18.0 - settle * 5.0;
    this.roseLight.intensity = 0.8 + p2 * 2.4 + flash * 8.0;
    this.keyLight.intensity = 0.9 + p2 * 0.7 + settle * 1.1;
    this.rimLight.intensity = 1.4 + p2 * 2.2 + flash * 3.5;

    if (this.bloomPass) {
      this.bloomPass.strength =
        this.preset.bloomStrength * (0.72 + p2 * 0.45 + flash * 1.35 - settle * 0.35);
    }

    // 3. Floor Tectonic Fissures & Obsidian Slab Veins
    this.floorMat.uniforms.uTime.value = t;
    this.floorMat.uniforms.uCrackProgress.value = smoothstep(0.35, 3.1, t);
    this.floorMat.uniforms.uCrackGlow.value = 0.25 + p2 * 1.25 - settle * 0.65;
    this.floorMat.uniforms.uFlash.value = flash;

    this.slabUniforms.uTime.value = t;
    this.slabUniforms.uGlow.value = 0.15 + p2 * 1.55 + flash * 2.0 - settle * 0.95;

    for (let i = 0; i < this.slabsMesh.count; i += 1) {
      const spec = this.slabSpecs[i];
      const lift = p2 * 0.9 + Math.sin(t * spec.floatSpeed + spec.phase) * spec.floatAmp;
      const blastPush = burst * 3.4;
      _dummy.position.set(
        spec.basePos.x + spec.outwardDir.x * blastPush,
        spec.basePos.y + lift + spec.outwardDir.y * blastPush * 0.4,
        spec.basePos.z + spec.outwardDir.z * blastPush,
      );
      _dummy.rotation.set(
        spec.baseRot.x + Math.sin(t * 0.6 + spec.phase) * 0.12,
        spec.baseRot.y + t * 0.14 * (i % 2 === 0 ? 1 : -1),
        spec.baseRot.z + burst * 0.35,
      );
      _dummy.scale.copy(spec.scale);
      _dummy.updateMatrix();
      this.slabsMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.slabsMesh.instanceMatrix.needsUpdate = true;

    // 4. Orbiting 3D Faceted Crystals
    for (let i = 0; i < this.crystalsMesh.count; i += 1) {
      const spec = this.crystalSpecs[i];
      const spinAngle = spec.angle + t * spec.orbitSpeed * (1 + p2 * 1.4);
      const r =
        spec.orbitRadius * (1 - implosion * 0.55) + burst * 4.2;
      _dummy.position.set(
        Math.cos(spinAngle) * r,
        spec.height + Math.sin(t * 2.1 + spec.angle) * 0.25,
        Math.sin(spinAngle) * r,
      );
      _dummy.rotation.set(
        spec.tiltX + t * 1.2,
        spinAngle,
        spec.tiltZ + t * 0.9,
      );
      const cScale = spec.scale * (0.45 + p1 * 0.65) * (1 - settle * 0.35);
      _dummy.scale.setScalar(cScale);
      _dummy.updateMatrix();
      this.crystalsMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.crystalsMesh.instanceMatrix.needsUpdate = true;

    // 5. Volumetric Mist / Smoke Depth Layers
    for (const layer of this.smokePlanes) {
      if (!layer.mesh.visible) {
        continue;
      }
      layer.mat.uniforms.uTime.value = t;
      layer.mat.uniforms.uEnergy.value = 0.25 + p2 * 0.9 - settle * 0.45;
      layer.mat.uniforms.uFlash.value = flash;
    }

    // 6. Central Plasma Energy Core
    const coreVisible = t < T_PHASE3_EXPLOSION + 0.55;
    this.coreMesh.visible = coreVisible;
    if (coreVisible) {
      const swell = 0.38 + p1 * 0.45 + p2 * 0.55 - implosion * 0.72 + flash * 1.6;
      this.coreMesh.scale.setScalar(Math.max(0.15, swell));
      this.coreMesh.rotation.y = t * 1.5;
      this.coreMesh.rotation.x = t * 0.9;
      this.coreMat.uniforms.uTime.value = t;
      this.coreMat.uniforms.uImplosion.value = implosion;
      this.coreMat.uniforms.uIntensity.value =
        (0.35 + p2 * 1.15 + flash * 1.4) * (1 - smoothstep(T_PHASE3_EXPLOSION + 0.12, T_PHASE3_EXPLOSION + 0.55, t));
    }

    // 7. 3D Expanding Shockwave Toroids & Volumetric Light Beams
    for (const wave of this.shockwaves) {
      const wt = smoothstep(
        T_PHASE3_EXPLOSION + wave.delay,
        T_PHASE3_EXPLOSION + wave.delay + 0.85,
        t,
      );
      if (wt > 0 && wt < 1) {
        wave.mesh.visible = true;
        wave.mesh.scale.setScalar(0.5 + wt * 8.5);
        wave.mat.opacity = (1 - wt) * 0.92;
      } else {
        wave.mesh.visible = false;
        wave.mat.opacity = 0;
      }
    }

    const beamIntensity =
      smoothstep(T_PHASE3_EXPLOSION - 0.12, T_PHASE3_EXPLOSION + 0.08, t) *
      (1 - smoothstep(T_PHASE3_EXPLOSION + 0.22, T_PHASE3_EXPLOSION + 1.15, t));
    this.beamGroup.visible = beamIntensity > 0.01;
    if (this.beamGroup.visible) {
      this.beamMat.uniforms.uTime.value = t;
      this.beamMat.uniforms.uOpacity.value = beamIntensity * 0.68;
      this.beamGroup.rotation.y = t * 0.75;
    }

    // 8. GPU Vortex & Explosion Particles
    this.particlesMat.uniforms.uTime.value = t;
    this.particlesMat.uniforms.uVortexPull.value =
      p2 * 0.65 + implosion * 0.35;
    this.particlesMat.uniforms.uBurstProgress.value =
      burst * (1 - settle * 0.2);
    this.particlesMat.uniforms.uIntensity.value =
      0.55 + p2 * 0.65 + flash * 0.8 - settle * 0.45;

    // 9. Physical 3D Card Reveal (Phase 3 -> Phase 4)
    if (t >= T_PHASE3_EXPLOSION) {
      this.card3D.group.visible = true;
      const revealP = smoothstep(T_PHASE3_EXPLOSION, T_PHASE4_RESULT - 0.12, t);
      const scaleCurve = easeOutBack(Math.min(1, revealP * 1.18));
      const flipCurve = easeOutCubic(
        smoothstep(0.12, 0.86, revealP),
      );

      this.card3D.group.scale.setScalar(
        THREE.MathUtils.lerp(0.24, 1.0, scaleCurve),
      );
      this.card3D.group.position.set(
        0,
        THREE.MathUtils.lerp(-0.25, 0.04, easeOutCubic(revealP)),
        THREE.MathUtils.lerp(-0.9, 1.45, easeOutCubic(revealP)),
      );
      // Starts facing backward (PI = Obsidian embossed back), spins 180° on Y to reveal real dinosaur WebP
      this.card3D.group.rotation.set(
        Math.sin(flipCurve * Math.PI) * 0.14,
        THREE.MathUtils.lerp(Math.PI, 0, flipCurve),
        Math.sin(flipCurve * Math.PI) * -0.05,
      );

      if (t >= T_PHASE4_RESULT - 0.12 && !this.handoffNotified) {
        this.handoffNotified = true;
        this.callbacks.onCardHandoffReady?.();
      }
      if (t >= T_PHASE4_RESULT && !this.settledResult) {
        this.settledResult = true;
      }
    } else {
      this.card3D.group.visible = false;
    }
  }

  private renderFrame(): void {
    if (this.disposed) {
      return;
    }
    if (this.composer && this.preset.bloomEnabled && !this.probe.isSoftwareGl) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  private scheduleNextFrame(): void {
    if (this.disposed || this.paused) {
      return;
    }

    if (this.probe.isSoftwareGl) {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (this.disposed || this.paused) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const status = sync
            ? gl.getSyncParameter(sync, gl.SYNC_STATUS)
            : gl.SIGNALED;
          if (status === gl.UNSIGNALED) {
            this.syncTimerId = window.setTimeout(poll, 8);
          } else {
            if (sync) gl.deleteSync(sync);
            this.syncTimerId = window.setTimeout(() => {
              this.rafId = requestAnimationFrame(() => this.tick());
            }, 64);
          }
        };
        this.syncTimerId = window.setTimeout(poll, 8);
        return;
      }
    }

    this.rafId = requestAnimationFrame(() => this.tick());
  }

  private tick(): void {
    if (this.disposed || this.paused) {
      return;
    }
    const now = performance.now();
    const rawDeltaMs = Math.max(1, now - this.lastPerfNow);
    this.lastPerfNow = now;
    const clampedDtSec = Math.min(rawDeltaMs / 1000, 0.05);

    this.elapsed += clampedDtSec;

    // Adaptive mid-sequence tier degradation if device lags
    if (!this.settledResult && this.tier !== 'low') {
      if (this.watchdog.recordFrame(rawDeltaMs)) {
        this.applyQualityTier(stepDownQualityTier(this.tier));
      }
    }

    this.updateScene(this.elapsed);
    this.renderFrame();

    // Keep subtle breathing ambiance in Phase 4, or stop loop once settled on low tier to save battery
    if (!(this.settledResult && this.tier === 'low')) {
      this.scheduleNextFrame();
    }
  }

  private stopLoop(): void {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
    if (this.syncTimerId) {
      clearTimeout(this.syncTimerId);
      this.syncTimerId = 0;
    }
  }

  public dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    this.stopLoop();

    window.removeEventListener('resize', this.onResizeBound);
    document.removeEventListener('visibilitychange', this.onVisibilityBound);
    this.renderer.domElement.removeEventListener(
      'webglcontextlost',
      this.onContextLostBound,
    );

    this.card3D.dispose();
    this.slabsMesh.dispose();
    this.crystalsMesh.dispose();

    for (const geo of this.disposableGeometries) {
      geo.dispose();
    }
    for (const mat of this.disposableMaterials) {
      mat.dispose();
    }

    this.envTexture?.dispose();
    this.composer?.dispose();
    this.renderer.dispose();

    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
