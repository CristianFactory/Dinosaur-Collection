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
  type DinosaurImpactPhase,
  type DinosaurImpactRevealStage,
  type RarityImpactProfile,
} from './impact/rarityImpactConfig';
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
  createCraterCoreGlowMaterial,
  createCraterSmokeMaterial,
  createImpactParticlesMaterial,
  createMeteorWakeMaterial,
  createPrehistoricSkyMaterial,
  createPrehistoricTerrainMaterial,
  createShockwaveRingMaterial,
  createVolumetricCloudMaterial,
  createVolumetricPillarMaterial,
  enhanceMeteoriteRockMaterial,
} from './shaders/impactShaders';

export type DinosaurImpactStartMode = 'full' | 'crater-handoff';

export interface DinosaurImpactCallbacks {
  onPhaseChange?: (phase: DinosaurImpactPhase) => void;
  onRevealStageChange?: (stage: DinosaurImpactRevealStage) => void;
  onHandoffSceneReady?: () => void;
  onCardHandoffReady?: () => void;
  onQualityTierChange?: (tier: OpeningQualityTier) => void;
  onContextLost?: () => void;
}

export interface DinosaurImpactStageOptions {
  container: HTMLElement;
  card: CardDefinition<DinosaurMetadata>;
  locale: AppLocale;
  rarityLabel: string;
  profile: RarityImpactProfile;
  startMode?: DinosaurImpactStartMode;
  handoffHold?: boolean;
  callbacks?: DinosaurImpactCallbacks;
}

// Pre-allocated scratch math helpers (zero GC inside animation loop)
const _vecPos = new THREE.Vector3();
const _vecNext = new THREE.Vector3();
const _vecVel = new THREE.Vector3();
const _vecCam = new THREE.Vector3();
const _vecLook = new THREE.Vector3();
const _vecDir = new THREE.Vector3();
const _upAxis = new THREE.Vector3(0, 1, 0);
const _quatA = new THREE.Quaternion();
const _dummy = new THREE.Object3D();

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function easeOutCubic(x: number): number {
  const t = THREE.MathUtils.clamp(x, 0, 1);
  return 1 - Math.pow(1 - t, 3);
}

function easeInQuad(x: number): number {
  const t = THREE.MathUtils.clamp(x, 0, 1);
  return t * t;
}

interface DebrisChunkSpec {
  dirX: number;
  dirZ: number;
  speed: number;
  upSpeed: number;
  spinX: number;
  spinY: number;
  scale: number;
}

interface RidgeOutcropSpec {
  x: number;
  y: number;
  z: number;
  rotY: number;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
}

export class DinosaurImpactStage {
  private readonly container: HTMLElement;
  private readonly profile: RarityImpactProfile;
  private readonly callbacks: DinosaurImpactCallbacks;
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

  private readonly skyMat: THREE.ShaderMaterial;
  private readonly terrainMat: THREE.ShaderMaterial;
  private readonly cloudLayers: {
    mesh: THREE.Mesh;
    mat: THREE.ShaderMaterial;
    baseX: number;
    driftSpeed: number;
  }[] = [];

  private readonly meteorGroup: THREE.Group;
  private readonly meteorRockMat: THREE.MeshStandardMaterial;
  private readonly meteorRockUniforms: {
    uTime: THREE.IUniform<number>;
    uHeat: THREE.IUniform<number>;
    uTravelDir: THREE.IUniform<THREE.Vector3>;
  };
  private readonly meteorCoreMesh: THREE.Mesh;
  private readonly meteorWakeOuterMat: THREE.ShaderMaterial;
  private readonly meteorWakeInnerMat: THREE.ShaderMaterial;
  private readonly wakePivot: THREE.Group;
  private readonly bowHaloMat: THREE.MeshBasicMaterial;
  private readonly bowHaloMesh: THREE.Mesh;
  private readonly meteorLight: THREE.PointLight;

  private readonly shockwaveGroundMat: THREE.ShaderMaterial;
  private readonly shockwaveGroundMesh: THREE.Mesh;
  private readonly shockwaveAirMat: THREE.ShaderMaterial;
  private readonly shockwaveAirMesh: THREE.Mesh;
  private readonly shockwaveTorusMat: THREE.MeshBasicMaterial;
  private readonly shockwaveTorusMesh: THREE.Mesh;

  private readonly pillarGroup: THREE.Group;
  private readonly pillarMat: THREE.ShaderMaterial;
  private readonly craterCoreMat: THREE.ShaderMaterial;
  private readonly craterCoreMesh: THREE.Mesh;
  private readonly centerPlumeMat: THREE.ShaderMaterial;
  private readonly centerPlumeMesh: THREE.Mesh;
  private readonly craterSmokeLayers: {
    mesh: THREE.Mesh;
    mat: THREE.ShaderMaterial;
    sideDir: number;
    baseY: number;
    baseZ: number;
  }[] = [];

  private readonly debrisMesh: THREE.InstancedMesh;
  private readonly debrisSpecs: DebrisChunkSpec[] = [];
  private readonly trailChunksMesh: THREE.InstancedMesh;
  private readonly trailChunkOffsets: THREE.Vector3[] = [];
  private readonly outcropsMesh: THREE.InstancedMesh;

  private readonly particlesGeo: THREE.BufferGeometry;
  private readonly particlesMat: THREE.ShaderMaterial;
  private readonly particlesMesh: THREE.Points;

  private readonly keyLight: THREE.DirectionalLight;
  private readonly rimLight: THREE.DirectionalLight;
  private readonly craterLight: THREE.PointLight;
  private readonly cardBackLight: THREE.PointLight;

  private readonly card3D: Card3DRevealHandle;
  private readonly disposableGeometries: THREE.BufferGeometry[] = [];
  private readonly disposableMaterials: THREE.Material[] = [];

  private readonly p0 = new THREE.Vector3();
  private readonly p1 = new THREE.Vector3();
  private readonly p2 = new THREE.Vector3();

  private readonly startMode: DinosaurImpactStartMode;
  private handoffHold: boolean;
  private handoffSceneReadyNotified = false;
  private rafId = 0;
  private syncTimerId = 0;
  private disposed = false;
  private paused = false;
  private handoffNotified = false;
  private settledResult = false;
  private currentPhase: DinosaurImpactPhase = 'sky';
  private currentRevealStage: DinosaurImpactRevealStage | null = null;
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

  constructor(options: DinosaurImpactStageOptions) {
    this.container = options.container;
    this.profile = options.profile;
    this.callbacks = options.callbacks ?? {};
    this.startMode = options.startMode ?? 'full';
    this.handoffHold = Boolean(options.handoffHold);
    if (this.startMode === 'crater-handoff') {
      this.elapsed = this.profile.timings.impactEndSec;
      this.currentPhase = 'reveal';
      this.currentRevealStage = 'dissipate';
    }
    this.tier = resolveInitialQualityTier(this.probe);
    this.preset = OPENING_QUALITY_PRESETS[this.tier];
    this.callbacks.onQualityTierChange?.(this.tier);

    this.p0.set(...this.profile.entryArcOffset);
    this.p1.set(...this.profile.midArcOffset);
    this.p2.set(...this.profile.impactPoint);

    this.width = Math.max(1, this.container.clientWidth || window.innerWidth);
    this.height = Math.max(1, this.container.clientHeight || window.innerHeight);

    // 1. WebGLRenderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: this.preset.antialias,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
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
    this.scene.background = new THREE.Color(this.profile.palette.skyZenithHex);
    this.scene.fog = new THREE.FogExp2(this.profile.palette.fogHex, 0.017);

    this.camera = new THREE.PerspectiveCamera(
      54,
      this.width / this.height,
      0.1,
      140,
    );
    this.camera.position.set(0, 0.4, 8.6);
    this.camera.lookAt(0, 6.2, -20);

    // 3. Studio PMREM Reflections (so antique-gold card bezel & meteor metallic glints gleam)
    if (this.preset.usePmremEnv) {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      const roomEnv = new RoomEnvironment();
      this.envTexture = pmrem.fromScene(roomEnv, 0.04).texture;
      this.scene.environment = this.envTexture;
      roomEnv.dispose();
      pmrem.dispose();
    }

    // 4. Lighting Rig
    const hemi = new THREE.HemisphereLight(0x3a4668, 0x16100a, 0.75);
    this.scene.add(hemi);

    this.keyLight = new THREE.DirectionalLight(0xffe7b3, 1.1);
    this.keyLight.position.set(6, 10, 8);
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(
      new THREE.Color(this.profile.palette.meteorCoreHex),
      1.35,
    );
    this.rimLight.position.set(-7, 5, -9);
    this.scene.add(this.rimLight);

    this.meteorLight = new THREE.PointLight(
      new THREE.Color(this.profile.palette.meteorCoreHex),
      0,
      46,
      1.35,
    );
    this.scene.add(this.meteorLight);

    this.craterLight = new THREE.PointLight(
      new THREE.Color(this.profile.palette.shockwavePrimaryHex),
      0,
      28,
      1.45,
    );
    this.craterLight.position.set(this.p2.x, this.p2.y + 1.1, this.p2.z);
    this.scene.add(this.craterLight);

    this.cardBackLight = new THREE.PointLight(
      new THREE.Color(this.profile.palette.meteorHotHex),
      0,
      14,
      1.6,
    );
    this.cardBackLight.position.set(0, -0.35, -1.25);
    this.scene.add(this.cardBackLight);

    // 5. Prehistoric Twilight Sky Dome
    const skyGeo = new THREE.SphereGeometry(76, 32, 20);
    this.disposableGeometries.push(skyGeo);
    this.skyMat = createPrehistoricSkyMaterial(this.profile.palette);
    this.disposableMaterials.push(this.skyMat);
    const skyMesh = new THREE.Mesh(skyGeo, this.skyMat);
    this.scene.add(skyMesh);

    // 6. Prehistoric Valley Terrain + Impact Crater + Distant Horizon Ridges
    const terrainGeo = this.createPrehistoricTerrainGeometry();
    this.disposableGeometries.push(terrainGeo);
    this.terrainMat = createPrehistoricTerrainMaterial(
      this.profile.palette,
      this.profile.craterFissureRadius,
    );
    this.disposableMaterials.push(this.terrainMat);
    const terrainMesh = new THREE.Mesh(terrainGeo, this.terrainMat);
    this.scene.add(terrainMesh);

    // Distant volcanic/rocky ridge outcrops around perimeter (InstancedMesh)
    const outcropGeo = this.createIrregularRockGeometry(1.0, 1);
    this.disposableGeometries.push(outcropGeo);
    const outcropMat = new THREE.MeshStandardMaterial({
      color: 0x161214,
      roughness: 0.92,
      metalness: 0.06,
    });
    this.disposableMaterials.push(outcropMat);
    const outcropSpecs = this.buildRidgeOutcropSpecs();
    this.outcropsMesh = new THREE.InstancedMesh(
      outcropGeo,
      outcropMat,
      outcropSpecs.length,
    );
    outcropSpecs.forEach((spec, i) => {
      _dummy.position.set(spec.x, spec.y, spec.z);
      _dummy.rotation.set(0, spec.rotY, 0);
      _dummy.scale.set(spec.scaleX, spec.scaleY, spec.scaleZ);
      _dummy.updateMatrix();
      this.outcropsMesh.setMatrixAt(i, _dummy.matrix);
    });
    this.outcropsMesh.instanceMatrix.needsUpdate = true;
    this.outcropsMesh.computeBoundingSphere();
    this.scene.add(this.outcropsMesh);

    // 7. Volumetric Prehistoric Clouds overhead
    const cloudGeo = new THREE.PlaneGeometry(54, 24);
    this.disposableGeometries.push(cloudGeo);
    const cloudConfigs = [
      { x: -4, y: 12.2, z: -34, rx: 0.28, opacity: 0.74, drift: 0.45 },
      { x: 5, y: 9.8, z: -24, rx: 0.36, opacity: 0.68, drift: -0.38 },
      { x: -2, y: 8.2, z: -15, rx: 0.44, opacity: 0.56, drift: 0.32 },
      { x: 3, y: 6.9, z: -8.5, rx: 0.52, opacity: 0.42, drift: -0.25 },
    ];
    cloudConfigs.forEach((cfg, idx) => {
      const mat = createVolumetricCloudMaterial(
        this.profile.palette,
        idx * 0.65,
        cfg.opacity,
      );
      this.disposableMaterials.push(mat);
      const mesh = new THREE.Mesh(cloudGeo, mat);
      mesh.position.set(cfg.x, cfg.y, cfg.z);
      mesh.rotation.x = cfg.rx;
      mesh.visible = idx < this.preset.volumetricLayers;
      this.cloudLayers.push({ mesh, mat, baseX: cfg.x, driftSpeed: cfg.drift });
      this.scene.add(mesh);
    });

    // 8. Composite 3D Irregular Meteorite Group (rocky craggy hull + magma core + plasma wake)
    this.meteorGroup = new THREE.Group();
    const meteorRockGeo = this.createIrregularRockGeometry(0.96, 3);
    this.disposableGeometries.push(meteorRockGeo);
    this.meteorRockMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(this.profile.palette.meteorCrustHex),
      roughness: 0.78,
      metalness: 0.25,
      envMapIntensity: 0.9,
    });
    this.meteorRockUniforms = enhanceMeteoriteRockMaterial(
      this.meteorRockMat,
      this.profile.palette,
    );
    this.disposableMaterials.push(this.meteorRockMat);
    const meteorBoulder = new THREE.Mesh(meteorRockGeo, this.meteorRockMat);
    this.meteorGroup.add(meteorBoulder);

    // Incandescent golden inner magma seams sphere
    const innerMagmaGeo = this.createIrregularRockGeometry(0.84, 2);
    this.disposableGeometries.push(innerMagmaGeo);
    const innerMagmaMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(this.profile.palette.meteorHotHex),
    });
    this.disposableMaterials.push(innerMagmaMat);
    this.meteorCoreMesh = new THREE.Mesh(innerMagmaGeo, innerMagmaMat);
    this.meteorGroup.add(this.meteorCoreMesh);

    // Bow shock atmospheric plasma collar
    const bowGeo = new THREE.SphereGeometry(1.18, 20, 16);
    this.disposableGeometries.push(bowGeo);
    this.bowHaloMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(this.profile.palette.flameInnerHex),
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.disposableMaterials.push(this.bowHaloMat);
    this.bowHaloMesh = new THREE.Mesh(bowGeo, this.bowHaloMat);
    this.meteorGroup.add(this.bowHaloMesh);

    // Dynamic trailing fire & plasma wake cones aligned along -velocity
    this.wakePivot = new THREE.Group();
    const outerWakeGeo = new THREE.ConeGeometry(1.45, 11.5, 24, 1, true);
    outerWakeGeo.translate(0, 5.75, 0);
    this.disposableGeometries.push(outerWakeGeo);
    this.meteorWakeOuterMat = createMeteorWakeMaterial(this.profile.palette);
    this.disposableMaterials.push(this.meteorWakeOuterMat);
    const outerWake = new THREE.Mesh(outerWakeGeo, this.meteorWakeOuterMat);
    this.wakePivot.add(outerWake);

    const innerWakeGeo = new THREE.ConeGeometry(0.82, 7.2, 20, 1, true);
    innerWakeGeo.translate(0, 3.6, 0);
    this.disposableGeometries.push(innerWakeGeo);
    this.meteorWakeInnerMat = createMeteorWakeMaterial(this.profile.palette);
    this.meteorWakeInnerMat.uniforms.uInnerColor.value.set('#ffffff');
    this.disposableMaterials.push(this.meteorWakeInnerMat);
    const innerWake = new THREE.Mesh(innerWakeGeo, this.meteorWakeInnerMat);
    this.wakePivot.add(innerWake);

    this.meteorGroup.add(this.wakePivot);
    this.meteorGroup.scale.setScalar(this.profile.meteorScale);
    this.meteorGroup.visible = false;
    this.scene.add(this.meteorGroup);

    // Tumbling meteoroid fragments in wake (InstancedMesh)
    const trailChunkCount = 12;
    const chunkGeo = this.createIrregularRockGeometry(0.18, 1);
    this.disposableGeometries.push(chunkGeo);
    this.trailChunksMesh = new THREE.InstancedMesh(
      chunkGeo,
      this.meteorRockMat,
      trailChunkCount,
    );
    this.trailChunksMesh.frustumCulled = false;
    for (let i = 0; i < trailChunkCount; i += 1) {
      const ang = (i / trailChunkCount) * Math.PI * 2;
      const rad = 0.75 + (i % 3) * 0.42;
      this.trailChunkOffsets.push(
        new THREE.Vector3(
          Math.cos(ang) * rad,
          Math.sin(ang) * rad,
          1.4 + (i % 5) * 1.15,
        ),
      );
    }
    this.trailChunksMesh.visible = false;
    this.scene.add(this.trailChunksMesh);

    // 9. Impact Shockwaves, Dust Ring, Volumetric Light Pillars & Ballistic Debris
    const ringPlaneGeo = new THREE.PlaneGeometry(1, 1);
    ringPlaneGeo.rotateX(-Math.PI / 2);
    this.disposableGeometries.push(ringPlaneGeo);

    this.shockwaveGroundMat = createShockwaveRingMaterial(
      this.profile.palette,
      false,
    );
    this.disposableMaterials.push(this.shockwaveGroundMat);
    this.shockwaveGroundMesh = new THREE.Mesh(
      ringPlaneGeo,
      this.shockwaveGroundMat,
    );
    this.shockwaveGroundMesh.position.set(
      this.p2.x,
      this.p2.y + 0.14,
      this.p2.z,
    );
    this.shockwaveGroundMesh.visible = false;
    this.scene.add(this.shockwaveGroundMesh);

    this.shockwaveAirMat = createShockwaveRingMaterial(
      this.profile.palette,
      true,
    );
    this.disposableMaterials.push(this.shockwaveAirMat);
    this.shockwaveAirMesh = new THREE.Mesh(ringPlaneGeo, this.shockwaveAirMat);
    this.shockwaveAirMesh.position.set(this.p2.x, this.p2.y + 0.5, this.p2.z);
    this.shockwaveAirMesh.rotation.x = 0.32;
    this.shockwaveAirMesh.visible = false;
    this.scene.add(this.shockwaveAirMesh);

    const torusGeo = new THREE.TorusGeometry(1.0, 0.055, 14, 64);
    torusGeo.rotateX(Math.PI / 2);
    this.disposableGeometries.push(torusGeo);
    this.shockwaveTorusMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(this.profile.palette.shockwaveSecondaryHex),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.disposableMaterials.push(this.shockwaveTorusMat);
    this.shockwaveTorusMesh = new THREE.Mesh(torusGeo, this.shockwaveTorusMat);
    this.shockwaveTorusMesh.position.set(
      this.p2.x,
      this.p2.y + 0.25,
      this.p2.z,
    );
    this.shockwaveTorusMesh.visible = false;
    this.scene.add(this.shockwaveTorusMesh);

    // Rising golden crater pillars positioned subtly behind emerging artifact
    this.pillarGroup = new THREE.Group();
    this.pillarGroup.position.set(this.p2.x, this.p2.y - 0.1, this.p2.z - 0.45);
    this.pillarMat = createVolumetricPillarMaterial(this.profile.palette);
    this.disposableMaterials.push(this.pillarMat);
    const pillarGeo = new THREE.CylinderGeometry(1.45, 0.65, 11.5, 22, 1, true);
    pillarGeo.translate(0, 5.75, 0);
    this.disposableGeometries.push(pillarGeo);
    const pillarMain = new THREE.Mesh(pillarGeo, this.pillarMat);
    this.pillarGroup.add(pillarMain);
    const pillarInnerGeo = new THREE.CylinderGeometry(0.75, 0.38, 12.5, 18, 1, true);
    pillarInnerGeo.translate(0, 6.25, 0);
    this.disposableGeometries.push(pillarInnerGeo);
    const pillarInner = new THREE.Mesh(pillarInnerGeo, this.pillarMat);
    this.pillarGroup.add(pillarInner);
    this.pillarGroup.visible = false;
    this.scene.add(this.pillarGroup);

    // Molten glowing crater cauldron core at crater pit mouth
    const craterCoreGeo = new THREE.PlaneGeometry(4.6, 3.8);
    this.disposableGeometries.push(craterCoreGeo);
    this.craterCoreMat = createCraterCoreGlowMaterial(this.profile.palette);
    this.disposableMaterials.push(this.craterCoreMat);
    this.craterCoreMesh = new THREE.Mesh(craterCoreGeo, this.craterCoreMat);
    this.craterCoreMesh.position.set(this.p2.x, this.p2.y + 0.55, this.p2.z + 0.14);
    this.craterCoreMesh.rotation.x = -0.22;
    this.craterCoreMesh.visible = false;
    this.scene.add(this.craterCoreMesh);

    // Central rising crater smoke column (bridges video crater smoke cleanly before parting)
    const centerPlumeGeo = new THREE.PlaneGeometry(7.6, 8.8);
    this.disposableGeometries.push(centerPlumeGeo);
    this.centerPlumeMat = createCraterSmokeMaterial(this.profile.palette, 2.8);
    this.disposableMaterials.push(this.centerPlumeMat);
    this.centerPlumeMesh = new THREE.Mesh(centerPlumeGeo, this.centerPlumeMat);
    this.centerPlumeMesh.position.set(this.p2.x, this.p2.y + 3.05, this.p2.z - 0.1);
    this.centerPlumeMesh.visible = false;
    this.scene.add(this.centerPlumeMesh);

    // Volumetric crater smoke plumes that part laterally during Fase A-D
    const craterSmokeGeo = new THREE.PlaneGeometry(11.5, 5.8);
    this.disposableGeometries.push(craterSmokeGeo);
    [
      { sideDir: -1, baseY: this.p2.y + 1.35, baseZ: this.p2.z + 0.55, seed: 0.4 },
      { sideDir: 1, baseY: this.p2.y + 1.1, baseZ: this.p2.z - 0.35, seed: 1.7 },
    ].forEach((cfg) => {
      const mat = createCraterSmokeMaterial(this.profile.palette, cfg.seed);
      this.disposableMaterials.push(mat);
      const mesh = new THREE.Mesh(craterSmokeGeo, mat);
      mesh.position.set(this.p2.x + cfg.sideDir * 0.9, cfg.baseY, cfg.baseZ);
      mesh.visible = false;
      this.craterSmokeLayers.push({
        mesh,
        mat,
        sideDir: cfg.sideDir,
        baseY: cfg.baseY,
        baseZ: cfg.baseZ,
      });
      this.scene.add(mesh);
    });

    // Ballistic Impact Debris Chunks (InstancedMesh)
    const maxDebris = OPENING_QUALITY_PRESETS.high.crystalCount;
    const debrisGeo = this.createIrregularRockGeometry(0.24, 1);
    this.disposableGeometries.push(debrisGeo);
    this.debrisMesh = new THREE.InstancedMesh(
      debrisGeo,
      this.meteorRockMat,
      maxDebris,
    );
    this.debrisMesh.frustumCulled = false;
    for (let i = 0; i < maxDebris; i += 1) {
      const ang = (i / maxDebris) * Math.PI * 2 + (i % 3) * 0.21;
      const spd = (3.4 + (i % 5) * 1.35) * this.profile.debrisBurstSpeed;
      this.debrisSpecs.push({
        dirX: Math.cos(ang),
        dirZ: Math.sin(ang),
        speed: spd,
        upSpeed: 4.5 + (i % 6) * 1.4,
        spinX: (i % 2 === 0 ? 1 : -1) * (2.5 + (i % 4) * 1.1),
        spinY: (i % 3 === 0 ? -1 : 1) * (2.2 + (i % 5) * 0.9),
        scale: 0.45 + (i % 4) * 0.25,
      });
    }
    this.debrisMesh.count = this.preset.crystalCount;
    this.debrisMesh.visible = false;
    this.scene.add(this.debrisMesh);

    // 10. Unified GPU Particle System (atmosphere -> meteor wake -> impact blast)
    const maxParticles = OPENING_QUALITY_PRESETS.high.particleCount;
    this.particlesGeo = this.createImpactParticlesGeometry(maxParticles);
    this.disposableGeometries.push(this.particlesGeo);
    this.particlesMat = createImpactParticlesMaterial(this.profile.palette);
    this.particlesMat.uniforms.uPixelRatio.value = this.renderer.getPixelRatio();
    this.particlesMat.uniforms.uImpactPos.value.copy(this.p2);
    this.disposableMaterials.push(this.particlesMat);
    this.particlesMesh = new THREE.Points(this.particlesGeo, this.particlesMat);
    this.particlesMesh.frustumCulled = false;
    this.particlesGeo.setDrawRange(0, this.preset.particleCount);
    this.scene.add(this.particlesMesh);

    // 11. Physical 3D Card with archaeological silhouette & dissolve materialization
    const maxAnisotropy = Math.min(
      8,
      this.renderer.capabilities.getMaxAnisotropy(),
    );
    this.card3D = createPhysical3DCard({
      card: options.card,
      locale: options.locale,
      rarityLabel: options.rarityLabel,
      maxAnisotropy,
      enableDissolve: true,
    });
    this.card3D.group.visible = false;
    this.scene.add(this.card3D.group);

    // 12. Post-processing Composer (Moderate HDR Bloom)
    this.setupComposerIfNeeded();

    if (!this.probe.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    window.addEventListener('resize', this.onResizeBound);
    document.addEventListener('visibilitychange', this.onVisibilityBound);

    this.lastPerfNow = performance.now();
    this.updateScene(this.elapsed);
    this.renderFrame();

    if (this.startMode === 'crater-handoff') {
      if (!this.handoffSceneReadyNotified) {
        this.handoffSceneReadyNotified = true;
        this.callbacks.onHandoffSceneReady?.();
      }
      if (!this.handoffHold) {
        this.callbacks.onPhaseChange?.('reveal');
        this.callbacks.onRevealStageChange?.('dissipate');
        this.scheduleNextFrame();
      }
    } else {
      this.callbacks.onPhaseChange?.('sky');
      if (!this.handoffHold) {
        this.scheduleNextFrame();
      }
    }
  }

  private createIrregularRockGeometry(
    baseRadius: number,
    detail: number,
  ): THREE.BufferGeometry {
    const geo = new THREE.IcosahedronGeometry(baseRadius, detail);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i += 1) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const len = Math.hypot(vx, vy, vz) || 1;
      const nx = vx / len;
      const ny = vy / len;
      const nz = vz / len;

      // Deterministic multi-frequency craggy rock ridges & asymmetry
      const lobe =
        Math.sin(nx * 2.8 + ny * 1.9) * 0.17 +
        Math.cos(ny * 3.4 - nz * 2.6) * 0.14 +
        Math.sin((nx + nz) * 6.5 + ny * 4.1) * 0.08;
      const factor = (0.86 + lobe) * (1 + (ny > 0 ? 0.06 : -0.05));
      pos.setXYZ(i, vx * factor, vy * factor * 0.92, vz * factor * 1.08);
    }
    geo.computeVertexNormals();
    return geo;
  }

  private createPrehistoricTerrainGeometry(): THREE.BufferGeometry {
    const geo = new THREE.PlaneGeometry(82, 82, 64, 64);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const ix = this.profile.impactPoint[0];
    const iz = this.profile.impactPoint[2];

    for (let i = 0; i < pos.count; i += 1) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const r = Math.hypot(x - ix, z - iz);

      // Crater bowl + ejecta lip + undulating volcanic valley + perimeter mesas
      const craterBowl = -1.15 * Math.exp(-(r * r) / 7.5);
      const craterLip = 0.62 * Math.exp(-Math.pow((r - 3.6) / 1.45, 2));
      const valleyUndulation =
        Math.sin(x * 0.24) * Math.cos(z * 0.21) * 0.45 +
        Math.sin((x - z) * 0.52) * 0.22;
      const rimMountain =
        smoothstep(14.0, 32.0, r) *
        (2.8 + Math.sin(x * 0.19) * 1.3 + Math.cos(z * 0.23) * 1.4);

      pos.setY(
        i,
        this.profile.impactPoint[1] +
          craterBowl +
          craterLip +
          valleyUndulation * smoothstep(1.2, 6.0, r) +
          rimMountain,
      );
    }
    geo.computeVertexNormals();
    return geo;
  }

  private buildRidgeOutcropSpecs(): RidgeOutcropSpec[] {
    const specs: RidgeOutcropSpec[] = [];
    const total = 22;
    for (let i = 0; i < total; i += 1) {
      const angle = (i / total) * Math.PI * 2 + (i % 3) * 0.11;
      const radius = 15.5 + (i % 4) * 3.4;
      specs.push({
        x: Math.cos(angle) * radius,
        y: this.profile.impactPoint[1] + 0.2 + (i % 3) * 0.4,
        z: Math.sin(angle) * radius - 3.5,
        rotY: angle * 1.7,
        scaleX: 1.6 + (i % 4) * 0.65,
        scaleY: 1.4 + (i % 5) * 0.85,
        scaleZ: 1.3 + (i % 3) * 0.55,
      });
    }
    return specs;
  }

  private createImpactParticlesGeometry(count: number): THREE.BufferGeometry {
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    const seeds = new Float32Array(count);
    const sizes = new Float32Array(count);
    const ambientPos = new Float32Array(count * 3);
    const trailOffset = new Float32Array(count * 3);
    const burstVel = new Float32Array(count * 3);

    for (let i = 0; i < count; i += 1) {
      const frac = (i + 0.5) / count;
      const goldenAngle = i * 2.3999632;

      seeds[i] = ((i * 73) % 1000) / 1000;
      sizes[i] = 0.28 + ((i * 11) % 9) * 0.08;

      // Ambient positions across prehistoric valley & twilight air
      const ambR = 2.0 + Math.sqrt(frac) * 16.0;
      ambientPos[i * 3] = Math.cos(goldenAngle) * ambR;
      ambientPos[i * 3 + 1] = -1.5 + ((i % 37) / 36) * 11.5;
      ambientPos[i * 3 + 2] = Math.sin(goldenAngle) * ambR - 6.0;

      // Meteor trail spread offsets
      trailOffset[i * 3] = Math.cos(goldenAngle);
      trailOffset[i * 3 + 1] = ((i % 19) / 18) * 0.9;
      trailOffset[i * 3 + 2] = 0.35 + ((i * 17) % 100) / 100;

      // Explosive ballistic ejecta velocities
      const upSpeed = 2.5 + ((i * 23) % 100) / 100 * 8.2;
      const outSpeed = 2.4 + ((i * 31) % 100) / 100 * 9.5;
      burstVel[i * 3] = Math.cos(goldenAngle) * outSpeed;
      burstVel[i * 3 + 1] = upSpeed;
      burstVel[i * 3 + 2] = Math.sin(goldenAngle) * outSpeed;

      positions[i * 3] = ambientPos[i * 3];
      positions[i * 3 + 1] = ambientPos[i * 3 + 1];
      positions[i * 3 + 2] = ambientPos[i * 3 + 2];
    }

    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aAmbientPos', new THREE.BufferAttribute(ambientPos, 3));
    geo.setAttribute('aTrailOffset', new THREE.BufferAttribute(trailOffset, 3));
    geo.setAttribute('aBurstVel', new THREE.BufferAttribute(burstVel, 3));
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
      this.preset.bloomStrength * 0.78,
      this.preset.bloomRadius,
      0.68,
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

    this.debrisMesh.count = this.preset.crystalCount;
    this.particlesGeo.setDrawRange(0, this.preset.particleCount);
    for (let i = 0; i < this.cloudLayers.length; i += 1) {
      this.cloudLayers[i].mesh.visible = i < this.preset.volumetricLayers;
    }

    if (!this.preset.bloomEnabled) {
      this.composer?.dispose();
      this.composer = null;
      this.bloomPass = null;
    } else if (this.bloomPass && this.composer) {
      this.composer.setPixelRatio(dpr);
      this.composer.setSize(this.width, this.height);
      this.bloomPass.strength = this.preset.bloomStrength * 0.78;
      this.bloomPass.radius = this.preset.bloomRadius;
    }
  }

  private evaluateMeteorBezier(u: number, out: THREE.Vector3): void {
    const oneMinus = 1 - u;
    const a = oneMinus * oneMinus;
    const b = 2 * oneMinus * u;
    const c = u * u;
    out.set(
      a * this.p0.x + b * this.p1.x + c * this.p2.x,
      a * this.p0.y + b * this.p1.y + c * this.p2.y,
      a * this.p0.z + b * this.p1.z + c * this.p2.z,
    );
  }

  private updateScene(t: number): void {
    const tm = this.profile.timings;

    let nextPhase: DinosaurImpactPhase = 'sky';
    if (t >= tm.revealEndSec) {
      nextPhase = 'result';
    } else if (t >= tm.impactEndSec) {
      nextPhase = 'reveal';
    } else if (t >= tm.descentEndSec) {
      nextPhase = 'impact';
    } else if (t >= tm.meteorEndSec) {
      nextPhase = 'descent';
    } else if (t >= tm.skyEndSec) {
      nextPhase = 'meteor';
    }

    if (nextPhase !== this.currentPhase) {
      this.currentPhase = nextPhase;
      this.callbacks.onPhaseChange?.(nextPhase);
    }

    // Smooth timeline curves across all 6 scenes
    const skyWarm = smoothstep(0.6, tm.skyEndSec, t);
    const meteorArcLinear = THREE.MathUtils.clamp(
      (t - tm.skyEndSec) / (tm.descentEndSec - tm.skyEndSec),
      0,
      1,
    );
    // Natural gravitational acceleration along entry trajectory
    const meteorU =
      meteorArcLinear < 0.52
        ? (meteorArcLinear / 0.52) * 0.42
        : 0.42 + easeInQuad((meteorArcLinear - 0.52) / 0.48) * 0.58;

    const meteorActive =
      this.startMode === 'full' &&
      t >= tm.skyEndSec &&
      t < tm.descentEndSec + 0.08;
    const impactElapsed = Math.max(0, t - tm.descentEndSec);
    const isCraterHandoff = this.startMode === 'crater-handoff';
    // Controlled amber-gold flash during impact (leaves crater readable, zero whiteout; zero flash on video handoff)
    const impactFlash = isCraterHandoff
      ? 0
      : smoothstep(tm.descentEndSec - 0.03, tm.descentEndSec + 0.06, t) *
        (1 - smoothstep(tm.descentEndSec + 0.06, tm.descentEndSec + 0.72, t));
    const impactPropagation = isCraterHandoff
      ? 1.0
      : smoothstep(tm.descentEndSec, tm.impactEndSec + 0.4, t);

    const revealDuration = Math.max(0.1, tm.revealEndSec - tm.impactEndSec);
    const revP = THREE.MathUtils.clamp((t - tm.impactEndSec) / revealDuration, 0, 1);

    // Reveal 5-subphase envelopes (Fase A..E)
    const clearSmoke = smoothstep(tm.impactEndSec, tm.impactEndSec + revealDuration * 0.85, t);
    const settleResult = smoothstep(
      tm.revealEndSec - 0.2,
      tm.revealEndSec + 0.35,
      t,
    );

    if (t >= tm.impactEndSec && t < tm.revealEndSec) {
      let nextRevealStage: DinosaurImpactRevealStage = 'dissipate';
      if (revP >= 0.84) {
        nextRevealStage = 'present';
      } else if (revP >= 0.58) {
        nextRevealStage = 'ascend';
      } else if (revP >= 0.36) {
        nextRevealStage = 'materialize';
      } else if (revP >= 0.14) {
        nextRevealStage = 'silhouette';
      }
      if (nextRevealStage !== this.currentRevealStage) {
        this.currentRevealStage = nextRevealStage;
        this.callbacks.onRevealStageChange?.(nextRevealStage);
      }
    }

    // 1. Evaluate 3D Meteorite Position & Velocity Tangent
    this.evaluateMeteorBezier(meteorU, _vecPos);
    const nextU = Math.min(1, meteorU + 0.015);
    this.evaluateMeteorBezier(nextU, _vecNext);
    _vecVel.subVectors(_vecNext, _vecPos);
    if (_vecVel.lengthSq() < 1e-6) {
      _vecVel.set(0.15, -0.95, 0.25);
    }
    _vecDir.copy(_vecVel).normalize();

    const meteorIntensity =
      t < tm.skyEndSec
        ? skyWarm * 0.28
        : t < tm.descentEndSec
          ? 0.65 + smoothstep(tm.skyEndSec, tm.descentEndSec, t) * 2.1
          : Math.max(0.28, 2.4 * (1 - clearSmoke * 0.65));

    // Update Meteorite Composite 3D Group
    this.meteorGroup.visible = meteorActive;
    this.trailChunksMesh.visible = meteorActive;
    if (meteorActive) {
      this.meteorGroup.position.copy(_vecPos);
      // Spin rocky boulder naturally while keeping wake aligned opposite velocity
      this.meteorGroup.children[0].rotation.set(t * 1.4, t * 2.1, t * 0.9);
      this.meteorCoreMesh.rotation.set(t * 1.4, t * 2.1, t * 0.9);

      // Align wakePivot (+Y cone axis) to -_vecDir
      _vecNext.copy(_vecDir).negate();
      _quatA.setFromUnitVectors(_upAxis, _vecNext);
      this.wakePivot.quaternion.copy(_quatA);

      const speedBoost = 0.75 + meteorU * 1.35;
      this.meteorWakeOuterMat.uniforms.uTime.value = t;
      this.meteorWakeOuterMat.uniforms.uIntensity.value =
        (0.55 + meteorU * 0.75) * this.profile.trailIntensity;
      this.meteorWakeOuterMat.uniforms.uStretch.value = speedBoost;
      this.meteorWakeInnerMat.uniforms.uTime.value = t;
      this.meteorWakeInnerMat.uniforms.uIntensity.value =
        (0.65 + meteorU * 0.85) * this.profile.trailIntensity;
      this.meteorWakeInnerMat.uniforms.uStretch.value = speedBoost;

      this.bowHaloMat.opacity = 0.22 + meteorU * 0.55;
      this.bowHaloMesh.scale.setScalar(1.0 + meteorU * 0.28);

      this.meteorRockUniforms.uTime.value = t;
      this.meteorRockUniforms.uHeat.value = 0.55 + meteorU * 1.35;
      this.meteorRockUniforms.uTravelDir.value.copy(_vecDir);

      // Update tumbling wake fragments behind meteor
      for (let i = 0; i < this.trailChunksMesh.count; i += 1) {
        const off = this.trailChunkOffsets[i];
        _dummy.position.set(
          _vecPos.x + _vecNext.x * off.z + off.x * (0.6 + meteorU * 0.5),
          _vecPos.y + _vecNext.y * off.z + off.y * (0.6 + meteorU * 0.5),
          _vecPos.z + _vecNext.z * off.z,
        );
        _dummy.rotation.set(t * 3.1 + i, t * 2.4 - i, t * 1.8);
        _dummy.scale.setScalar(0.7 + (i % 3) * 0.3);
        _dummy.updateMatrix();
        this.trailChunksMesh.setMatrixAt(i, _dummy.matrix);
      }
      this.trailChunksMesh.instanceMatrix.needsUpdate = true;
    }

    // 2. Camera Choreography (Scenes 1-4 preserved; Scene 5 smoothly stages Phases A-E)
    if (t < tm.skyEndSec) {
      // Scene 1 — El Cielo: dark prehistoric horizon, looking up into moving clouds
      const p1 = smoothstep(0, tm.skyEndSec, t);
      _vecCam.set(
        THREE.MathUtils.lerp(-0.4, 0.2, p1),
        THREE.MathUtils.lerp(0.25, 0.55, p1),
        THREE.MathUtils.lerp(9.2, 8.4, p1),
      );
      _vecLook.set(
        THREE.MathUtils.lerp(-3.5, -5.2, p1),
        THREE.MathUtils.lerp(4.8, 7.6, p1),
        -22,
      );
      this.camera.fov = THREE.MathUtils.lerp(54, 52, p1);
      this.camera.rotation.z = 0;
    } else if (t < tm.descentEndSec) {
      // Scenes 2 & 3 — Meteor Appearance -> Accelerating Curved Descent (UNMODIFIED)
      const trackP = smoothstep(tm.skyEndSec, tm.descentEndSec, t);
      const diveBoost = smoothstep(tm.meteorEndSec, tm.descentEndSec, t);

      _vecCam.set(
        THREE.MathUtils.lerp(0.2, -3.2, trackP) + diveBoost * 1.4,
        THREE.MathUtils.lerp(0.55, 1.35, trackP) - diveBoost * 0.45,
        THREE.MathUtils.lerp(8.4, 7.2, trackP),
      );
      _vecLook.set(
        THREE.MathUtils.lerp(_vecPos.x * 0.55, this.p2.x, diveBoost * 0.55),
        THREE.MathUtils.lerp(_vecPos.y * 0.7, this.p2.y + 1.4, diveBoost * 0.52),
        THREE.MathUtils.lerp(_vecPos.z * 0.65, this.p2.z, diveBoost * 0.55),
      );
      this.camera.fov = 52 + diveBoost * 7.5;
    } else if (t < tm.impactEndSec) {
      // Scene 4 — Impacto: seismic controlled camera shake + blast pull-back (UNMODIFIED)
      const impP = smoothstep(tm.descentEndSec, tm.impactEndSec, t);
      const shakeDecay = Math.exp(-impactElapsed * 4.4);
      const shakeAmp = this.profile.impactShakeAmplitude * shakeDecay;
      const sx = Math.sin(t * 58.0) * shakeAmp;
      const sy = Math.cos(t * 64.0) * shakeAmp * 0.8;

      _vecCam.set(
        THREE.MathUtils.lerp(-1.8, 0.0, easeOutCubic(impP)) + sx,
        THREE.MathUtils.lerp(0.9, 0.55, easeOutCubic(impP)) + sy,
        THREE.MathUtils.lerp(7.2, 6.9, impP) + impactFlash * 0.45,
      );
      _vecLook.set(
        this.p2.x + sx * 0.25,
        THREE.MathUtils.lerp(this.p2.y + 0.9, 0.05, impP) + sy * 0.25,
        this.p2.z,
      );
      this.camera.fov = 59.5 - easeOutCubic(impP) * 9.5;
    } else if (t < tm.revealEndSec) {
      // Scene 5 — New 5-Phase Archaeological Reveal Camera:
      // Smooth crater focus (Fase A-B) -> gentle steady push-in during ascent (Fase C-D) -> subtle heroic settle (Fase E)
      const approachSilhouette = easeOutCubic(smoothstep(0.0, 0.42, revP));
      const ascendFollow = smoothstep(0.40, 0.86, revP);
      const finalPush = easeOutCubic(smoothstep(0.84, 1.0, revP));
      const handoffCamMatch = isCraterHandoff
        ? 1 - easeOutCubic(smoothstep(0.0, 0.28, revP))
        : 0;

      const camY =
        THREE.MathUtils.lerp(0.55, 0.24, approachSilhouette) -
        ascendFollow * 0.08 -
        finalPush * 0.02 +
        handoffCamMatch * 0.19;
      const camZ =
        THREE.MathUtils.lerp(6.9, 6.08, approachSilhouette) -
        ascendFollow * 0.82 -
        finalPush * 0.42 -
        handoffCamMatch * 0.05;

      const lookY =
        THREE.MathUtils.lerp(0.05, -0.45, approachSilhouette) +
        ascendFollow * 0.58 +
        finalPush * 0.03 -
        handoffCamMatch * 0.39;
      const lookZ =
        THREE.MathUtils.lerp(this.p2.z, 0.2, approachSilhouette) +
        ascendFollow * 1.05;

      _vecCam.set(0, camY, camZ);
      _vecLook.set(0, lookY, lookZ);
      this.camera.fov =
        50 - approachSilhouette * 2.0 - ascendFollow * 1.8 - finalPush * 1.4;
    } else {
      // Scene 6 — Result backdrop: quiet warm crater horizon behind interactive DinosaurCard
      const resP = settleResult;
      _vecCam.set(0, 0.14, THREE.MathUtils.lerp(4.84, 4.72, resP));
      _vecLook.set(0, 0.16, 1.25);
      this.camera.fov = 44.8;
    }

    this.camera.position.copy(_vecCam);
    this.camera.lookAt(_vecLook);
    this.camera.updateProjectionMatrix();

    // 3. Dynamic Lights & HDR Bloom (smoothly tempered so crater & card stay clear)
    this.meteorLight.position.copy(_vecPos);
    this.meteorLight.intensity = meteorActive
      ? 2.2 + meteorU * 14.0
      : 0;

    const finalDim = t >= tm.impactEndSec ? smoothstep(0.82, 1.0, revP) : 0;
    const warmCraterEmber =
      impactPropagation * (5.8 - clearSmoke * 2.4 - finalDim * 1.4);
    this.craterLight.intensity = impactFlash * 13.5 + warmCraterEmber;

    const silhouetteBackGlow =
      t >= tm.impactEndSec && t < tm.revealEndSec
        ? smoothstep(0.10, 0.30, revP) * (1 - smoothstep(0.76, 0.98, revP) * 0.68)
        : 0;
    this.cardBackLight.intensity = silhouetteBackGlow * 6.2;

    this.keyLight.intensity =
      1.05 + impactFlash * 0.85 + smoothstep(0.38, 0.92, revP) * 0.75;
    this.rimLight.intensity =
      1.2 + meteorU * 1.6 + impactFlash * 1.4 + silhouetteBackGlow * 0.65;

    if (this.bloomPass) {
      this.bloomPass.strength =
        this.preset.bloomStrength *
        (0.58 +
          meteorU * 0.42 +
          impactFlash * this.profile.bloomBoost -
          clearSmoke * 0.25 -
          finalDim * 0.28);
    }

    // 4. Sky, Clouds & Terrain Uniforms
    const stormMatch = isCraterHandoff
      ? 1.0 - smoothstep(0.08, 0.85, revP) * 0.65
      : 0;

    this.skyMat.uniforms.uTime.value = t;
    this.skyMat.uniforms.uMeteorDir.value.copy(_vecPos).normalize();
    this.skyMat.uniforms.uMeteorGlow.value =
      0.16 + meteorIntensity * 0.42 + impactFlash * 0.32;
    this.skyMat.uniforms.uFlash.value = impactFlash * 0.65;
    this.skyMat.uniforms.uStormMatch.value = stormMatch;

    for (let idx = 0; idx < this.cloudLayers.length; idx += 1) {
      const cloud = this.cloudLayers[idx];
      if (!cloud.mesh.visible) {
        continue;
      }
      const lateralClearDir = idx % 2 === 0 ? -1 : 1;
      cloud.mesh.position.x =
        cloud.baseX +
        Math.sin(t * 0.22) * cloud.driftSpeed * 3.0 +
        lateralClearDir * clearSmoke * 3.6;
      cloud.mat.uniforms.uTime.value = t;
      cloud.mat.uniforms.uMeteorPos.value.copy(
        meteorActive ? _vecPos : this.p2,
      );
      cloud.mat.uniforms.uMeteorIntensity.value = meteorIntensity;
      cloud.mat.uniforms.uFlash.value = impactFlash * 0.62;
      cloud.mat.uniforms.uClearProgress.value = clearSmoke;
      cloud.mat.uniforms.uStormMatch.value = stormMatch;
    }

    this.terrainMat.uniforms.uTime.value = t;
    this.terrainMat.uniforms.uMeteorPos.value.copy(
      meteorActive ? _vecPos : this.p2,
    );
    this.terrainMat.uniforms.uMeteorIntensity.value = meteorIntensity;
    this.terrainMat.uniforms.uImpactProgress.value = impactPropagation;
    this.terrainMat.uniforms.uFlash.value = impactFlash * 0.62;

    // 4b. Crater Molten Cauldron Core, Central Rising Plume & Lateral Smoke Plumes
    const coreEnv =
      impactPropagation *
      (t >= tm.impactEndSec ? 1 - smoothstep(0.62, 0.98, revP) * 0.72 : 1);
    this.craterCoreMesh.visible = coreEnv > 0.02;
    if (this.craterCoreMesh.visible) {
      this.craterCoreMat.uniforms.uTime.value = t;
      this.craterCoreMat.uniforms.uIntensity.value =
        coreEnv * (isCraterHandoff ? 1.12 : 0.92);
    }

    const centerPlumeEnv =
      isCraterHandoff && t < tm.revealEndSec
        ? 1.0 - smoothstep(0.10, 0.50, revP)
        : 0;
    this.centerPlumeMesh.visible = centerPlumeEnv > 0.015;
    if (this.centerPlumeMesh.visible) {
      this.centerPlumeMesh.position.set(
        this.p2.x,
        this.p2.y + 3.05 + revP * 2.4,
        this.p2.z - 0.1,
      );
      this.centerPlumeMat.uniforms.uTime.value = t;
      this.centerPlumeMat.uniforms.uOpacity.value = centerPlumeEnv * 0.86;
      this.centerPlumeMat.uniforms.uCraterGlow.value = 0.92;
    }

    const craterSmokeEnv = isCraterHandoff
      ? 1 - smoothstep(0.45, 0.88, revP)
      : impactElapsed > 0.28
        ? smoothstep(0.28, 0.95, impactElapsed) *
          (t >= tm.impactEndSec ? 1 - smoothstep(0.45, 0.88, revP) : 1)
        : 0;
    const smokeLateralSpread =
      t >= tm.impactEndSec ? smoothstep(0.0, 0.78, revP) : 0;
    for (const smoke of this.craterSmokeLayers) {
      smoke.mesh.visible = craterSmokeEnv > 0.015;
      if (!smoke.mesh.visible) {
        continue;
      }
      smoke.mesh.position.set(
        this.p2.x + smoke.sideDir * (0.95 + smokeLateralSpread * 5.6),
        smoke.baseY + smokeLateralSpread * 0.55,
        smoke.baseZ - smokeLateralSpread * 1.1,
      );
      smoke.mat.uniforms.uTime.value = t;
      smoke.mat.uniforms.uOpacity.value = craterSmokeEnv * 0.62;
      smoke.mat.uniforms.uCraterGlow.value = 0.45 + (1 - smokeLateralSpread) * 0.55;
    }

    // 5. Impact Shockwaves (UNMODIFIED in full mode; suppressed after video handoff) & Subtle Rear Light Pillars
    if (!isCraterHandoff && impactElapsed > 0 && impactElapsed < 1.9) {
      const sProg = THREE.MathUtils.clamp(impactElapsed / 1.45, 0, 1);
      const radius = 1.2 + easeOutCubic(sProg) * this.profile.shockwaveMaxRadius;
      this.shockwaveGroundMesh.visible = true;
      this.shockwaveGroundMesh.scale.set(radius * 2, radius * 2, 1);
      this.shockwaveGroundMat.uniforms.uProgress.value = sProg;
      this.shockwaveGroundMat.uniforms.uOpacity.value = (1 - sProg) * 0.95;

      const airProg = THREE.MathUtils.clamp((impactElapsed - 0.06) / 1.35, 0, 1);
      if (airProg > 0 && airProg < 1) {
        this.shockwaveAirMesh.visible = true;
        const airR = 1.0 + easeOutCubic(airProg) * (this.profile.shockwaveMaxRadius * 0.88);
        this.shockwaveAirMesh.scale.set(airR * 2, airR * 2, 1);
        this.shockwaveAirMat.uniforms.uProgress.value = airProg;
        this.shockwaveAirMat.uniforms.uOpacity.value = (1 - airProg) * 0.8;
      } else {
        this.shockwaveAirMesh.visible = false;
      }

      this.shockwaveTorusMesh.visible = true;
      this.shockwaveTorusMesh.scale.setScalar(
        0.7 + easeOutCubic(sProg) * (this.profile.shockwaveMaxRadius * 0.65),
      );
      this.shockwaveTorusMat.opacity = (1 - sProg) * 0.88;
    } else {
      this.shockwaveGroundMesh.visible = false;
      this.shockwaveAirMesh.visible = false;
      this.shockwaveTorusMesh.visible = false;
    }

    const pillarFade =
      t >= tm.impactEndSec
        ? smoothstep(0.06, 0.28, revP) * (1 - smoothstep(0.66, 0.92, revP))
        : smoothstep(tm.descentEndSec + 0.35, tm.impactEndSec, t) * 0.45;
    this.pillarGroup.visible = pillarFade > 0.01;
    if (this.pillarGroup.visible) {
      this.pillarMat.uniforms.uTime.value = t;
      this.pillarMat.uniforms.uOpacity.value = pillarFade * 0.42;
      this.pillarGroup.rotation.y = t * 0.35;
    }

    // 6. Ballistic Debris Chunks erupting from crater (UNMODIFIED in full mode; suppressed after video handoff)
    if (!isCraterHandoff && impactElapsed > 0 && impactElapsed < 2.2) {
      this.debrisMesh.visible = true;
      const g = 9.4;
      for (let i = 0; i < this.debrisMesh.count; i += 1) {
        const d = this.debrisSpecs[i];
        const yPos =
          this.p2.y +
          0.25 +
          d.upSpeed * impactElapsed -
          0.5 * g * impactElapsed * impactElapsed;
        const clampedY = Math.max(this.p2.y - 0.1, yPos);
        _dummy.position.set(
          this.p2.x + d.dirX * d.speed * impactElapsed,
          clampedY,
          this.p2.z + d.dirZ * d.speed * impactElapsed,
        );
        _dummy.rotation.set(
          d.spinX * impactElapsed,
          d.spinY * impactElapsed,
          d.spinX * 0.5 * impactElapsed,
        );
        const fadeScale = d.scale * (1 - smoothstep(1.5, 2.2, impactElapsed));
        _dummy.scale.setScalar(Math.max(0.01, fadeScale));
        _dummy.updateMatrix();
        this.debrisMesh.setMatrixAt(i, _dummy.matrix);
      }
      this.debrisMesh.instanceMatrix.needsUpdate = true;
    } else {
      this.debrisMesh.visible = false;
    }

    // 7. Compute 5-Phase Card 3D Pose & Dissolve Uniforms BEFORE particle update so converging dust locks onto card
    const showCard3D = t >= tm.impactEndSec + revealDuration * 0.12 && t < tm.revealEndSec;
    if (showCard3D) {
      this.card3D.group.visible = true;

      // Smooth continuous silhouette rise (Fase B) -> vertical crater ascent (Fase D) -> frontal settle (Fase E)
      const silhouetteRise = easeOutCubic(smoothstep(0.12, 0.42, revP));
      const fullAscent = easeOutCubic(smoothstep(0.42, 0.86, revP));
      const materializeCurve = smoothstep(0.36, 0.72, revP);
      const silhouetteHalo =
        smoothstep(0.12, 0.28, revP) * (1 - smoothstep(0.72, 0.92, revP));

      const cardY =
        THREE.MathUtils.lerp(this.p2.y - 1.35, -0.78, silhouetteRise) +
        fullAscent * 0.94;
      const cardZ =
        THREE.MathUtils.lerp(this.p2.z + 0.25, 0.15, silhouetteRise) +
        fullAscent * 1.30;
      const cardScale =
        THREE.MathUtils.lerp(0.80, 0.86, silhouetteRise) + fullAscent * 0.14;

      this.card3D.group.position.set(0, cardY, cardZ);
      this.card3D.group.scale.setScalar(cardScale);

      // Gentle 3D depth tilt that settles straight frontally (zero 180° flip)
      const tiltEase = 1 - easeOutCubic(smoothstep(0.32, 0.86, revP));
      const settleBreath = Math.sin(t * 1.2) * 0.012 * (1 - smoothstep(0.84, 1.0, revP));
      this.card3D.group.rotation.set(
        -0.065 * tiltEase,
        0.055 * tiltEase + settleBreath,
        0,
      );

      this.card3D.rimMaterial.emissiveIntensity =
        0.26 + (1 - materializeCurve) * 0.35 + silhouetteHalo * 0.45;

      if (this.card3D.dissolveUniforms) {
        this.card3D.dissolveUniforms.uDissolveProgress.value = materializeCurve;
        this.card3D.dissolveUniforms.uSilhouetteReveal.value = silhouetteHalo;
        this.card3D.dissolveUniforms.uDissolveTime.value = t;
      }

      this.cardBackLight.position.set(0, cardY - 0.15, cardZ - 1.35);
    } else {
      // Never duplicate WebGL card alongside HTML DinosaurCard in 'result'
      this.card3D.group.visible = false;
      if (this.card3D.dissolveUniforms) {
        this.card3D.dissolveUniforms.uDissolveProgress.value =
          t >= tm.revealEndSec ? 1 : 0;
        this.card3D.dissolveUniforms.uSilhouetteReveal.value = 0;
      }
    }

    if (t >= tm.revealEndSec && !this.handoffNotified) {
      this.handoffNotified = true;
      this.callbacks.onCardHandoffReady?.();
    }
    if (t >= tm.revealEndSec && !this.settledResult) {
      this.settledResult = true;
    }

    // 8. GPU Particle System (Sky -> Trail -> Blast -> Suspended Crater Dust + Convergence + Ascent Shed)
    const revealActiveMask = isCraterHandoff
      ? 1.0
      : t >= tm.impactEndSec
        ? smoothstep(tm.impactEndSec, tm.impactEndSec + 0.65, t)
        : 0;
    const convergeEnv =
      t >= tm.impactEndSec && t < tm.revealEndSec
        ? smoothstep(0.24, 0.46, revP) * (1 - smoothstep(0.68, 0.84, revP))
        : 0;
    const shedEnv =
      t >= tm.impactEndSec && t < tm.revealEndSec
        ? smoothstep(0.52, 0.68, revP) * (1 - smoothstep(0.84, 0.98, revP))
        : 0;

    this.particlesMat.uniforms.uTime.value = t;
    this.particlesMat.uniforms.uMeteorPos.value.copy(_vecPos);
    this.particlesMat.uniforms.uMeteorVel.value.copy(_vecDir);
    this.particlesMat.uniforms.uTrailActive.value =
      t < tm.skyEndSec
        ? 0
        : t < tm.descentEndSec
          ? smoothstep(tm.skyEndSec, tm.skyEndSec + 0.35, t)
          : 1;
    this.particlesMat.uniforms.uBurstProgress.value =
      !isCraterHandoff && impactElapsed > 0
        ? THREE.MathUtils.clamp(impactElapsed / 2.2, 0, 1)
        : 0;
    this.particlesMat.uniforms.uRevealActive.value = revealActiveMask;
    this.particlesMat.uniforms.uConvergeStrength.value = convergeEnv;
    this.particlesMat.uniforms.uShedStrength.value = shedEnv;
    this.particlesMat.uniforms.uCardPos.value.copy(
      showCard3D ? this.card3D.group.position : this.p2,
    );
    this.particlesMat.uniforms.uIntensity.value =
      t < tm.skyEndSec
        ? 0.32 + skyWarm * 0.25
        : t < tm.descentEndSec
          ? 0.85 + meteorU * 0.55
          : t < tm.impactEndSec
            ? 1.15
            : Math.max(0.32, 0.82 - finalDim * 0.45);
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
    if (this.disposed || this.paused || this.handoffHold) {
      return;
    }

    if (this.probe.isSoftwareGl) {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (this.disposed || this.paused || this.handoffHold) {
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
    if (this.disposed || this.paused || this.handoffHold) {
      return;
    }
    const now = performance.now();
    const rawDeltaMs = Math.max(1, now - this.lastPerfNow);
    this.lastPerfNow = now;
    const clampedDtSec = Math.min(rawDeltaMs / 1000, 0.05);

    this.elapsed += clampedDtSec;

    if (!this.settledResult && this.tier !== 'low') {
      if (this.watchdog.recordFrame(rawDeltaMs)) {
        this.applyQualityTier(stepDownQualityTier(this.tier));
      }
    }

    this.updateScene(this.elapsed);
    this.renderFrame();

    if (!(this.settledResult && this.tier === 'low')) {
      this.scheduleNextFrame();
    }
  }

  public setHandoffHold(hold: boolean): void {
    if (this.disposed || this.handoffHold === hold) {
      return;
    }
    this.handoffHold = hold;
    if (hold) {
      this.stopLoop();
      return;
    }
    this.lastPerfNow = performance.now();
    this.callbacks.onPhaseChange?.(this.currentPhase);
    if (this.currentRevealStage) {
      this.callbacks.onRevealStageChange?.(this.currentRevealStage);
    }
    this.updateScene(this.elapsed);
    this.renderFrame();
    this.scheduleNextFrame();
  }

  public skipToResult(): void {
    if (this.disposed) {
      return;
    }
    this.handoffHold = false;
    this.elapsed = this.profile.timings.revealEndSec + 0.2;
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
    this.outcropsMesh.dispose();
    this.trailChunksMesh.dispose();
    this.debrisMesh.dispose();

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
