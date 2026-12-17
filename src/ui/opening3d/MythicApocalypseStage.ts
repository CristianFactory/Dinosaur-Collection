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
  MYTHIC_APOCALYPSE_CONFIG,
  type MythicApocalypseConfig,
  type MythicApocalypseRevealStage,
  type MythicApocalypseStartMode,
} from './impact/mythicApocalypseConfig';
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
  createApocalypseBlackSmokeMaterial,
  createApocalypseCraterCoreMaterial,
  createApocalypseCraterTerrainMaterial,
  createApocalypseEnergyRingMaterial,
  createApocalypseParticlesMaterial,
  createApocalypseSilhouetteFrameMaterial,
  createApocalypseSkyMaterial,
} from './shaders/mythicApocalypseShaders';

export interface MythicApocalypseCallbacks {
  onRevealStageChange?: (stage: MythicApocalypseRevealStage) => void;
  onHandoffSceneReady?: () => void;
  onCardHandoffReady?: () => void;
  onQualityTierChange?: (tier: OpeningQualityTier) => void;
  onContextLost?: () => void;
}

export interface MythicApocalypseStageOptions {
  container: HTMLElement;
  card: CardDefinition<DinosaurMetadata>;
  locale: AppLocale;
  rarityLabel: string;
  startMode?: MythicApocalypseStartMode;
  handoffHold?: boolean;
  config?: MythicApocalypseConfig;
  callbacks?: MythicApocalypseCallbacks;
}

// Scratch math objects (zero GC allocations inside animation loop)
const _vecCam = new THREE.Vector3();
const _vecLook = new THREE.Vector3();
const _dummy = new THREE.Object3D();

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function easeOutCubic(x: number): number {
  const t = THREE.MathUtils.clamp(x, 0, 1);
  return 1 - Math.pow(1 - t, 3);
}

interface ObsidianOutcropSpec {
  x: number;
  y: number;
  z: number;
  rotY: number;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
}

export class MythicApocalypseStage {
  private readonly container: HTMLElement;
  private readonly config: MythicApocalypseConfig;
  private readonly callbacks: MythicApocalypseCallbacks;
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
  private readonly craterCoreMat: THREE.ShaderMaterial;
  private readonly craterCoreMesh: THREE.Mesh;

  private readonly innerEnergyRingMat: THREE.ShaderMaterial;
  private readonly innerEnergyRingMesh: THREE.Mesh;
  private readonly outerEnergyRingMat: THREE.ShaderMaterial;
  private readonly outerEnergyRingMesh: THREE.Mesh;

  private readonly centerPlumeMat: THREE.ShaderMaterial;
  private readonly centerPlumeMesh: THREE.Mesh;
  private readonly lateralSmokeLayers: {
    mesh: THREE.Mesh;
    mat: THREE.ShaderMaterial;
    sideDir: number;
    baseY: number;
    baseZ: number;
  }[] = [];

  private readonly outcropsMesh: THREE.InstancedMesh;
  private readonly craterCrystalsMesh: THREE.InstancedMesh;

  private readonly particlesGeo: THREE.BufferGeometry;
  private readonly particlesMat: THREE.ShaderMaterial;
  private readonly particlesMesh: THREE.Points;

  private readonly silhouetteFrameMat: THREE.ShaderMaterial;
  private readonly silhouetteFrameMesh: THREE.Mesh;
  private readonly finalPulseRingMat: THREE.ShaderMaterial;
  private readonly finalPulseRingMesh: THREE.Mesh;

  private readonly keyLight: THREE.DirectionalLight;
  private readonly rimLight: THREE.DirectionalLight;
  private readonly craterLight: THREE.PointLight;
  private readonly cardBackLight: THREE.PointLight;

  private readonly card3D: Card3DRevealHandle;
  private readonly disposableGeometries: THREE.BufferGeometry[] = [];
  private readonly disposableMaterials: THREE.Material[] = [];
  private readonly craterCenter = new THREE.Vector3();

  private readonly startMode: MythicApocalypseStartMode;
  private handoffHold: boolean;
  private handoffSceneReadyNotified = false;
  private handoffNotified = false;
  private settledResult = false;
  private rafId = 0;
  private syncTimerId = 0;
  private disposed = false;
  private paused = false;
  private currentStage: MythicApocalypseRevealStage = 'crater-focus';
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

  constructor(options: MythicApocalypseStageOptions) {
    this.container = options.container;
    this.config = options.config ?? MYTHIC_APOCALYPSE_CONFIG;
    this.callbacks = options.callbacks ?? {};
    this.startMode = options.startMode ?? 'mythic-crater-handoff';
    this.handoffHold = Boolean(options.handoffHold);
    this.craterCenter.set(...this.config.craterCenter);

    this.tier = resolveInitialQualityTier(this.probe);
    this.preset = OPENING_QUALITY_PRESETS[this.tier];
    this.callbacks.onQualityTierChange?.(this.tier);

    this.width = Math.max(1, this.container.clientWidth || window.innerWidth);
    this.height = Math.max(1, this.container.clientHeight || window.innerHeight);

    // 1. Single WebGLRenderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: this.preset.antialias,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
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
    this.renderer.domElement.dataset.mythicStage = 'mythic-apocalypse';
    this.renderer.domElement.addEventListener(
      'webglcontextlost',
      this.onContextLostBound,
    );
    this.container.appendChild(this.renderer.domElement);

    // 2. Scene, Fog & Camera matched to mythic-apocalypse.mp4 final frame
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(this.config.palette.skyZenithHex);
    this.scene.fog = new THREE.FogExp2(this.config.palette.fogHex, 0.016);

    this.camera = new THREE.PerspectiveCamera(
      54,
      this.width / this.height,
      0.1,
      140,
    );
    this.camera.position.set(0, 1.08, 10.8);
    this.camera.lookAt(0, 0.03, this.craterCenter.z);

    // 3. PMREM Studio Reflections (even on low tier so rose-gold metallic bezel gleams)
    if (this.preset.usePmremEnv) {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      const roomEnv = new RoomEnvironment();
      this.envTexture = pmrem.fromScene(roomEnv, 0.04).texture;
      this.scene.environment = this.envTexture;
      roomEnv.dispose();
      pmrem.dispose();
    }

    // 4. Lighting Rig
    const hemi = new THREE.HemisphereLight(0x3a1c26, 0x090609, 0.68);
    this.scene.add(hemi);

    this.keyLight = new THREE.DirectionalLight(0xffd9de, 1.05);
    this.keyLight.position.set(4.5, 9.5, 8.5);
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(
      new THREE.Color(this.config.palette.crackCrimsonHex),
      1.65,
    );
    this.rimLight.position.set(-6.5, 4.5, -8.5);
    this.scene.add(this.rimLight);

    this.craterLight = new THREE.PointLight(
      new THREE.Color(this.config.palette.coreCrimsonHex),
      8.5,
      32,
      1.4,
    );
    this.craterLight.position.set(
      this.craterCenter.x,
      this.craterCenter.y + 1.25,
      this.craterCenter.z,
    );
    this.scene.add(this.craterLight);

    this.cardBackLight = new THREE.PointLight(
      new THREE.Color(this.config.palette.ringRoseGoldHex),
      0,
      15,
      1.55,
    );
    this.cardBackLight.position.set(0, -0.25, -1.5);
    this.scene.add(this.cardBackLight);

    // 5. Apocalypse Storm Sky Dome
    const skyGeo = new THREE.SphereGeometry(76, 32, 20);
    this.disposableGeometries.push(skyGeo);
    this.skyMat = createApocalypseSkyMaterial(this.config.palette);
    this.disposableMaterials.push(this.skyMat);
    this.scene.add(new THREE.Mesh(skyGeo, this.skyMat));

    // 6. Volcanic Obsidian Crater Terrain with dual concentric energy rings & radiating fissures
    const terrainGeo = this.createApocalypseTerrainGeometry();
    this.disposableGeometries.push(terrainGeo);
    this.terrainMat = createApocalypseCraterTerrainMaterial(
      this.config.palette,
      this.config.innerRingRadius,
      this.config.outerRingRadius,
      this.config.fissureReachRadius,
    );
    this.terrainMat.uniforms.uCraterCenter.value.copy(this.craterCenter);
    this.disposableMaterials.push(this.terrainMat);
    this.scene.add(new THREE.Mesh(terrainGeo, this.terrainMat));

    // Horizon Jagged Obsidian Peaks & Right Ridge Outcrops (matching video silhouette)
    const outcropGeo = this.createJaggedObsidianGeometry(1.0, 1);
    this.disposableGeometries.push(outcropGeo);
    const outcropMat = new THREE.MeshStandardMaterial({
      color: 0x100b11,
      roughness: 0.78,
      metalness: 0.28,
      envMapIntensity: 0.75,
    });
    this.disposableMaterials.push(outcropMat);
    const outcropSpecs = this.buildHorizonOutcropSpecs();
    this.outcropsMesh = new THREE.InstancedMesh(
      outcropGeo,
      outcropMat,
      outcropSpecs.length,
    );
    outcropSpecs.forEach((spec, idx) => {
      _dummy.position.set(spec.x, spec.y, spec.z);
      _dummy.rotation.set(0, spec.rotY, 0);
      _dummy.scale.set(spec.scaleX, spec.scaleY, spec.scaleZ);
      _dummy.updateMatrix();
      this.outcropsMesh.setMatrixAt(idx, _dummy.matrix);
    });
    this.outcropsMesh.instanceMatrix.needsUpdate = true;
    this.outcropsMesh.computeBoundingSphere();
    this.scene.add(this.outcropsMesh);

    // Obsidian Shards Ringing the Crater Rim (InstancedMesh)
    const maxCrystals = OPENING_QUALITY_PRESETS.high.crystalCount;
    const shardGeo = new THREE.ConeGeometry(0.18, 0.92, 5);
    this.disposableGeometries.push(shardGeo);
    const shardMat = new THREE.MeshPhysicalMaterial({
      color: 0x120912,
      emissive: new THREE.Color(this.config.palette.crackCrimsonHex),
      emissiveIntensity: 0.34,
      roughness: 0.22,
      metalness: 0.45,
      clearcoat: 0.85,
    });
    this.disposableMaterials.push(shardMat);
    this.craterCrystalsMesh = new THREE.InstancedMesh(
      shardGeo,
      shardMat,
      maxCrystals,
    );
    for (let i = 0; i < maxCrystals; i += 1) {
      const ang = (i / maxCrystals) * Math.PI * 2 + (i % 3) * 0.14;
      const rad =
        this.config.innerRingRadius + 0.55 + ((i * 7) % 10) * 0.16;
      _dummy.position.set(
        this.craterCenter.x + Math.cos(ang) * rad,
        this.craterCenter.y + 0.2 + (i % 4) * 0.08,
        this.craterCenter.z + Math.sin(ang) * rad,
      );
      _dummy.rotation.set(
        (i % 2 === 0 ? 1 : -1) * 0.22,
        ang,
        -Math.cos(ang) * 0.28,
      );
      _dummy.scale.setScalar(0.55 + (i % 4) * 0.24);
      _dummy.updateMatrix();
      this.craterCrystalsMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.craterCrystalsMesh.instanceMatrix.needsUpdate = true;
    this.craterCrystalsMesh.count = this.preset.crystalCount;
    this.scene.add(this.craterCrystalsMesh);

    // 7. Molten Crimson & Rose-Gold Crater Core + Hovering Concentric Energy Rings
    const coreGeo = new THREE.PlaneGeometry(4.8, 3.6);
    this.disposableGeometries.push(coreGeo);
    this.craterCoreMat = createApocalypseCraterCoreMaterial(this.config.palette);
    this.disposableMaterials.push(this.craterCoreMat);
    this.craterCoreMesh = new THREE.Mesh(coreGeo, this.craterCoreMat);
    this.craterCoreMesh.position.set(
      this.craterCenter.x,
      this.craterCenter.y + 0.35,
      this.craterCenter.z + 0.1,
    );
    this.craterCoreMesh.rotation.x = -Math.PI / 2 + 0.24;
    this.scene.add(this.craterCoreMesh);

    const ringPlaneGeo = new THREE.PlaneGeometry(1, 1);
    this.disposableGeometries.push(ringPlaneGeo);

    this.innerEnergyRingMat = createApocalypseEnergyRingMaterial(
      this.config.palette.ringRoseGoldHex,
      this.config.palette.coreRoseHotHex,
      12.0,
    );
    this.innerEnergyRingMat.uniforms.uSpinSpeed.value = 0.48;
    this.disposableMaterials.push(this.innerEnergyRingMat);
    this.innerEnergyRingMesh = new THREE.Mesh(
      ringPlaneGeo,
      this.innerEnergyRingMat,
    );
    this.innerEnergyRingMesh.position.set(
      this.craterCenter.x,
      this.craterCenter.y + 0.28,
      this.craterCenter.z,
    );
    this.innerEnergyRingMesh.rotation.x = -Math.PI / 2;
    this.innerEnergyRingMesh.scale.setScalar(this.config.innerRingRadius * 2.25);
    this.scene.add(this.innerEnergyRingMesh);

    this.outerEnergyRingMat = createApocalypseEnergyRingMaterial(
      this.config.palette.ringCrimsonHex,
      this.config.palette.ringRoseGoldHex,
      16.0,
    );
    this.outerEnergyRingMat.uniforms.uSpinSpeed.value = -0.34;
    this.disposableMaterials.push(this.outerEnergyRingMat);
    this.outerEnergyRingMesh = new THREE.Mesh(
      ringPlaneGeo,
      this.outerEnergyRingMat,
    );
    this.outerEnergyRingMesh.position.set(
      this.craterCenter.x,
      this.craterCenter.y + 0.24,
      this.craterCenter.z,
    );
    this.outerEnergyRingMesh.rotation.x = -Math.PI / 2;
    this.outerEnergyRingMesh.scale.setScalar(this.config.outerRingRadius * 2.15);
    this.scene.add(this.outerEnergyRingMesh);

    // 8. Volumetric Black Volcanic Smoke Column + Lateral Ash Plumes (underlit crimson)
    const centerPlumeGeo = new THREE.PlaneGeometry(7.2, 9.6);
    this.disposableGeometries.push(centerPlumeGeo);
    this.centerPlumeMat = createApocalypseBlackSmokeMaterial(
      this.config.palette,
      1.3,
    );
    this.disposableMaterials.push(this.centerPlumeMat);
    this.centerPlumeMesh = new THREE.Mesh(centerPlumeGeo, this.centerPlumeMat);
    this.centerPlumeMesh.position.set(
      this.craterCenter.x,
      this.craterCenter.y + 3.6,
      this.craterCenter.z - 0.15,
    );
    this.scene.add(this.centerPlumeMesh);

    const lateralSmokeGeo = new THREE.PlaneGeometry(10.8, 6.2);
    this.disposableGeometries.push(lateralSmokeGeo);
    [
      {
        sideDir: -1,
        baseY: this.craterCenter.y + 2.05,
        baseZ: this.craterCenter.z + 0.45,
        seed: 0.7,
      },
      {
        sideDir: 1,
        baseY: this.craterCenter.y + 1.85,
        baseZ: this.craterCenter.z - 0.45,
        seed: 2.3,
      },
    ].forEach((cfg) => {
      const mat = createApocalypseBlackSmokeMaterial(
        this.config.palette,
        cfg.seed,
      );
      this.disposableMaterials.push(mat);
      const mesh = new THREE.Mesh(lateralSmokeGeo, mat);
      mesh.position.set(
        this.craterCenter.x + cfg.sideDir * 0.75,
        cfg.baseY,
        cfg.baseZ,
      );
      this.lateralSmokeLayers.push({
        mesh,
        mat,
        sideDir: cfg.sideDir,
        baseY: cfg.baseY,
        baseZ: cfg.baseZ,
      });
      this.scene.add(mesh);
    });

    // 9. GPU Incandescent Crimson & Rose-Gold Ember Particles
    const maxParticles = OPENING_QUALITY_PRESETS.high.particleCount;
    this.particlesGeo = this.createApocalypseParticlesGeometry(maxParticles);
    this.disposableGeometries.push(this.particlesGeo);
    this.particlesMat = createApocalypseParticlesMaterial(this.config.palette);
    this.particlesMat.uniforms.uPixelRatio.value = this.renderer.getPixelRatio();
    this.particlesMat.uniforms.uCraterPos.value.copy(this.craterCenter);
    this.disposableMaterials.push(this.particlesMat);
    this.particlesMesh = new THREE.Points(this.particlesGeo, this.particlesMat);
    this.particlesMesh.frustumCulled = false;
    this.particlesGeo.setDrawRange(0, this.preset.particleCount);
    this.scene.add(this.particlesMesh);

    // 10. Physical 3D Card (2:3) + Luminous Silhouette Outline Frame + Final Pulse Ring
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
    if (this.card3D.dissolveUniforms) {
      this.card3D.dissolveUniforms.uEdgeCoreColor.value.set(
        this.config.palette.ringCrimsonHex,
      );
      this.card3D.dissolveUniforms.uEdgeHotColor.value.set(
        this.config.palette.ringRoseGoldHex,
      );
    }
    this.card3D.group.visible = false;
    this.scene.add(this.card3D.group);

    // 2:3 oversized aura plane where center 72% matches 1.82 x 2.73 card exact proportions
    const frameGeo = new THREE.PlaneGeometry(1.82 / 0.72, 2.73 / 0.72);
    this.disposableGeometries.push(frameGeo);
    this.silhouetteFrameMat = createApocalypseSilhouetteFrameMaterial(
      this.config.palette,
    );
    this.disposableMaterials.push(this.silhouetteFrameMat);
    this.silhouetteFrameMesh = new THREE.Mesh(
      frameGeo,
      this.silhouetteFrameMat,
    );
    this.silhouetteFrameMesh.visible = false;
    this.scene.add(this.silhouetteFrameMesh);

    // Vertical cosmic pulse ring expanding behind stabilized card at climax
    this.finalPulseRingMat = createApocalypseEnergyRingMaterial(
      this.config.palette.ringRoseGoldHex,
      this.config.palette.coreRoseHotHex,
      14.0,
    );
    this.finalPulseRingMat.uniforms.uSpinSpeed.value = 0.85;
    this.disposableMaterials.push(this.finalPulseRingMat);
    this.finalPulseRingMesh = new THREE.Mesh(
      ringPlaneGeo,
      this.finalPulseRingMat,
    );
    this.finalPulseRingMesh.visible = false;
    this.scene.add(this.finalPulseRingMesh);

    // 11. Post-processing Composer (HDR Bloom for crimson/rose-gold glow)
    this.setupComposerIfNeeded();

    if (!this.probe.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    window.addEventListener('resize', this.onResizeBound);
    document.addEventListener('visibilitychange', this.onVisibilityBound);

    this.lastPerfNow = performance.now();
    this.updateScene(this.elapsed);
    this.renderFrame();

    if (!this.handoffSceneReadyNotified) {
      this.handoffSceneReadyNotified = true;
      this.callbacks.onHandoffSceneReady?.();
    }

    if (!this.handoffHold) {
      this.callbacks.onRevealStageChange?.('crater-focus');
      this.scheduleNextFrame();
    }
  }

  private createJaggedObsidianGeometry(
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

      const ridge =
        Math.sin(nx * 3.4 + ny * 2.1) * 0.2 +
        Math.cos(ny * 4.2 - nz * 2.8) * 0.16 +
        Math.sin((nx + nz) * 7.0) * 0.09;
      const factor = (0.85 + ridge) * (ny > 0 ? 1.15 : 0.88);
      pos.setXYZ(i, vx * factor, vy * factor * 1.12, vz * factor);
    }
    geo.computeVertexNormals();
    return geo;
  }

  private createApocalypseTerrainGeometry(): THREE.BufferGeometry {
    const geo = new THREE.PlaneGeometry(84, 84, 68, 68);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const cx = this.config.craterCenter[0];
    const cz = this.config.craterCenter[2];

    for (let i = 0; i < pos.count; i += 1) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const r = Math.hypot(x - cx, z - cz);

      // Deep cauldron pit + inner/outer stepped terrace lip + rough volcanic apron
      const pit = -1.35 * Math.exp(-(r * r) / 5.2);
      const innerTerrace = 0.38 * Math.exp(-Math.pow((r - 2.35) / 0.85, 2));
      const outerLip = 0.65 * Math.exp(-Math.pow((r - 4.35) / 1.15, 2));
      const rockRoughness =
        (Math.sin(x * 0.34) * Math.cos(z * 0.29) * 0.32 +
          Math.sin((x + z) * 0.68) * 0.14) *
        smoothstep(1.8, 7.5, r);
      const distantRidge =
        smoothstep(16.0, 34.0, r) *
        (2.4 + Math.sin(x * 0.21) * 1.25 + Math.cos(z * 0.26) * 1.15);

      pos.setY(
        i,
        this.config.craterCenter[1] +
          pit +
          innerTerrace +
          outerLip +
          rockRoughness +
          distantRidge,
      );
    }
    geo.computeVertexNormals();
    return geo;
  }

  private buildHorizonOutcropSpecs(): ObsidianOutcropSpec[] {
    const specs: ObsidianOutcropSpec[] = [];
    const baseY = this.config.craterCenter[1];
    // Silhouette ridges matching mythic-apocalypse.mp4 horizon (peaks left, open valley mid, tall jagged right cliff)
    const horizonArc: [number, number, number, number][] = [
      [-16.5, -24.0, 2.8, 3.8],
      [-12.2, -23.0, 2.6, 4.9],
      [-8.5, -24.5, 2.2, 3.1],
      [-4.2, -25.5, 2.5, 2.4],
      [1.8, -26.0, 2.4, 2.1],
      [6.8, -23.5, 2.7, 4.2],
      [11.4, -22.0, 3.1, 6.2],
      [15.8, -21.5, 3.4, 7.1],
      [-14.5, -10.5, 2.2, 2.4],
      [14.2, -9.8, 2.4, 2.8],
      [-11.8, 1.5, 1.9, 1.6],
      [12.0, 2.0, 2.1, 1.7],
    ];
    horizonArc.forEach(([x, z, sx, sy], i) => {
      specs.push({
        x,
        y: baseY + sy * 0.36,
        z,
        rotY: i * 0.85,
        scaleX: sx,
        scaleY: sy,
        scaleZ: sx * 0.85,
      });
    });
    return specs;
  }

  private createApocalypseParticlesGeometry(
    count: number,
  ): THREE.BufferGeometry {
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    const seeds = new Float32Array(count);
    const sizes = new Float32Array(count);
    const orbitSpecs = new Float32Array(count * 3);

    for (let i = 0; i < count; i += 1) {
      const frac = (i + 0.5) / count;
      const goldenAngle = i * 2.3999632;

      seeds[i] = ((i * 79) % 1000) / 1000;
      sizes[i] = 0.26 + ((i * 13) % 9) * 0.085;

      const rad = 1.4 + Math.sqrt(frac) * 11.5;
      orbitSpecs[i * 3] = goldenAngle;
      orbitSpecs[i * 3 + 1] = rad;
      orbitSpecs[i * 3 + 2] = ((i * 29) % 100) / 100;

      positions[i * 3] = this.craterCenter.x + Math.cos(goldenAngle) * rad;
      positions[i * 3 + 1] = this.craterCenter.y + 0.5 + frac * 5.0;
      positions[i * 3 + 2] =
        this.craterCenter.z + Math.sin(goldenAngle) * rad * 0.72;
    }

    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aOrbitSpec', new THREE.BufferAttribute(orbitSpecs, 3));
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
      this.preset.bloomStrength * 0.72,
      this.preset.bloomRadius,
      0.66,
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

    this.craterCrystalsMesh.count = this.preset.crystalCount;
    this.particlesGeo.setDrawRange(0, this.preset.particleCount);

    if (!this.preset.bloomEnabled) {
      this.composer?.dispose();
      this.composer = null;
      this.bloomPass = null;
    } else if (this.bloomPass && this.composer) {
      this.composer.setPixelRatio(dpr);
      this.composer.setSize(this.width, this.height);
      this.bloomPass.strength = this.preset.bloomStrength * 0.72;
      this.bloomPass.radius = this.preset.bloomRadius;
    }
  }

  private updateScene(t: number): void {
    const tm = this.config.timings;

    let nextStage: MythicApocalypseRevealStage = 'crater-focus';
    if (t >= tm.pulseEndSec) {
      nextStage = 'result';
    } else if (t >= tm.ascendEndSec) {
      nextStage = 'pulse';
    } else if (t >= tm.materializeEndSec) {
      nextStage = 'ascend';
    } else if (t >= tm.silhouetteEndSec) {
      nextStage = 'materialize';
    } else if (t >= tm.craterFocusEndSec) {
      nextStage = 'silhouette';
    }

    if (nextStage !== this.currentStage) {
      this.currentStage = nextStage;
      this.callbacks.onRevealStageChange?.(nextStage);
    }

    // Normalized sub-phase envelopes across the 4.75s handoff
    const craterFocusP = smoothstep(0, tm.craterFocusEndSec, t);
    const silhouetteP = smoothstep(
      tm.craterFocusEndSec * 0.7,
      tm.silhouetteEndSec,
      t,
    );
    const materializeP = smoothstep(
      tm.silhouetteEndSec,
      tm.materializeEndSec,
      t,
    );
    const ascendP = smoothstep(tm.materializeEndSec, tm.ascendEndSec, t);
    const pulseP = smoothstep(tm.ascendEndSec, tm.pulseEndSec, t);
    const clearSmoke = smoothstep(0.15, tm.ascendEndSec, t);

    // 1. Camera Choreography:
    // Start aligned to mythic-apocalypse.mp4 final crater view -> smooth steady approach into crater core -> frontal settle
    const approachEase = easeOutCubic(
      smoothstep(0.0, tm.materializeEndSec, t),
    );
    const ascendEase = easeOutCubic(ascendP);
    const finalPush = easeOutCubic(pulseP);

    const camY =
      THREE.MathUtils.lerp(1.08, 0.28, approachEase) -
      ascendEase * 0.1 -
      finalPush * 0.04;
    const camZ =
      THREE.MathUtils.lerp(10.8, 6.25, approachEase) -
      ascendEase * 1.15 -
      finalPush * 0.35;
    const lookY =
      THREE.MathUtils.lerp(0.03, -0.35, approachEase) +
      ascendEase * 0.5 +
      finalPush * 0.02;
    const lookZ =
      THREE.MathUtils.lerp(this.craterCenter.z, 0.15, approachEase) +
      ascendEase * 1.25;

    _vecCam.set(0, camY, camZ);
    _vecLook.set(0, lookY, lookZ);
    this.camera.position.copy(_vecCam);
    this.camera.lookAt(_vecLook);
    this.camera.fov =
      54 - approachEase * 4.5 - ascendEase * 2.5 - finalPush * 1.5;
    this.camera.updateProjectionMatrix();

    // 2. Dynamic Crimson & Rose-Gold Lighting + Bloom
    const pulseFlare = Math.sin(pulseP * Math.PI);
    this.craterLight.intensity =
      8.5 - clearSmoke * 3.8 + pulseFlare * 3.4;
    this.cardBackLight.intensity =
      silhouetteP * 4.8 * (1 - pulseP * 0.35) + pulseFlare * 3.2;
    this.keyLight.intensity = 1.0 + materializeP * 0.65 + ascendEase * 0.35;
    this.rimLight.intensity = 1.55 + silhouetteP * 0.75 + pulseFlare * 0.9;

    if (this.bloomPass) {
      this.bloomPass.strength =
        this.preset.bloomStrength *
        (0.68 - clearSmoke * 0.2 + pulseFlare * 0.36);
    }

    // 3. Sky, Crater Terrain, Core & Concentric Rings
    this.skyMat.uniforms.uTime.value = t;
    this.skyMat.uniforms.uPulseBoost.value = pulseFlare;

    this.terrainMat.uniforms.uTime.value = t;
    this.terrainMat.uniforms.uPulse.value =
      1.0 - clearSmoke * 0.22 + pulseFlare * 0.35;

    const coreFade = 1.0 - smoothstep(tm.ascendEndSec * 0.85, tm.pulseEndSec, t) * 0.55;
    this.craterCoreMat.uniforms.uTime.value = t;
    this.craterCoreMat.uniforms.uIntensity.value =
      coreFade * (1.05 + pulseFlare * 0.25);

    const ringFade = 1.0 - smoothstep(tm.ascendEndSec, tm.pulseEndSec, t) * 0.65;
    this.innerEnergyRingMat.uniforms.uTime.value = t;
    this.innerEnergyRingMat.uniforms.uOpacity.value = 0.78 * ringFade;
    this.outerEnergyRingMat.uniforms.uTime.value = t;
    this.outerEnergyRingMat.uniforms.uOpacity.value = 0.66 * ringFade;

    // 4. Black Volcanic Smoke Column & Lateral Plumes drifting apart as artifact rises
    const centerPlumeFade = 1.0 - smoothstep(0.18, tm.silhouetteEndSec * 0.9, t);
    this.centerPlumeMesh.visible = centerPlumeFade > 0.015;
    if (this.centerPlumeMesh.visible) {
      this.centerPlumeMesh.position.set(
        this.craterCenter.x,
        this.craterCenter.y + 3.6 + craterFocusP * 2.2,
        this.craterCenter.z - 0.15,
      );
      this.centerPlumeMat.uniforms.uTime.value = t;
      this.centerPlumeMat.uniforms.uOpacity.value = centerPlumeFade * 0.84;
      this.centerPlumeMat.uniforms.uCraterUplight.value = 0.82;
    }

    const lateralFade = 1.0 - smoothstep(tm.materializeEndSec * 0.75, tm.ascendEndSec + 0.35, t);
    const lateralShift = smoothstep(0.05, tm.ascendEndSec, t);
    for (const smoke of this.lateralSmokeLayers) {
      smoke.mesh.visible = lateralFade > 0.015;
      if (!smoke.mesh.visible) {
        continue;
      }
      smoke.mesh.position.set(
        this.craterCenter.x + smoke.sideDir * (0.75 + lateralShift * 5.8),
        smoke.baseY + lateralShift * 0.65,
        smoke.baseZ - lateralShift * 1.1,
      );
      smoke.mat.uniforms.uTime.value = t;
      smoke.mat.uniforms.uOpacity.value = lateralFade * 0.64;
      smoke.mat.uniforms.uCraterUplight.value = 0.6 + (1 - lateralShift) * 0.35;
    }

    // 5. Card 3D Emergence: 2:3 Dark Silhouette -> Traced Crimson/Rose-Gold Edges -> Dissolve Materialization -> Frontal Stabilization
    const showCard = t >= tm.craterFocusEndSec * 0.45 && t < tm.pulseEndSec;
    if (showCard) {
      this.card3D.group.visible = true;

      const riseFromCore = easeOutCubic(
        smoothstep(tm.craterFocusEndSec * 0.45, tm.silhouetteEndSec, t),
      );
      const ascendToFront = easeOutCubic(ascendP);

      const cardY =
        THREE.MathUtils.lerp(this.craterCenter.y - 0.9, -0.58, riseFromCore) +
        ascendToFront * 0.74;
      const cardZ =
        THREE.MathUtils.lerp(this.craterCenter.z + 0.1, 0.25, riseFromCore) +
        ascendToFront * 1.22;
      const cardScale =
        THREE.MathUtils.lerp(0.8, 0.88, riseFromCore) +
        ascendToFront * 0.14 +
        pulseFlare * 0.025;

      this.card3D.group.position.set(0, cardY, cardZ);
      this.card3D.group.scale.setScalar(cardScale);

      // Gentle 3D tilt easing straight to crisp frontal orientation (never 180° flip)
      const tiltEase = 1 - easeOutCubic(smoothstep(tm.silhouetteEndSec * 0.8, tm.ascendEndSec, t));
      const settleBreath = Math.sin(t * 1.25) * 0.01 * (1 - pulseP);
      this.card3D.group.rotation.set(
        -0.055 * tiltEase,
        0.045 * tiltEase + settleBreath,
        0,
      );

      const silhouetteGlowEnv =
        smoothstep(tm.craterFocusEndSec * 0.5, tm.silhouetteEndSec * 0.85, t) *
        (1 - smoothstep(tm.ascendEndSec * 0.8, tm.pulseEndSec, t));

      this.card3D.rimMaterial.emissiveIntensity =
        0.34 + (1 - materializeP) * 0.42 + pulseFlare * 0.55;

      if (this.card3D.dissolveUniforms) {
        this.card3D.dissolveUniforms.uDissolveProgress.value = materializeP;
        this.card3D.dissolveUniforms.uSilhouetteReveal.value = silhouetteGlowEnv;
        this.card3D.dissolveUniforms.uDissolveTime.value = t;
      }

      // Luminous 2:3 traced energy outline behind card
      const traceEnv =
        smoothstep(tm.craterFocusEndSec * 0.45, tm.craterFocusEndSec * 0.9, t) *
        (1 - smoothstep(tm.ascendEndSec * 0.75, tm.pulseEndSec, t));
      this.silhouetteFrameMesh.visible = traceEnv > 0.01;
      if (this.silhouetteFrameMesh.visible) {
        this.silhouetteFrameMesh.position.set(0, cardY, cardZ - 0.06);
        this.silhouetteFrameMesh.scale.setScalar(cardScale);
        this.silhouetteFrameMesh.rotation.copy(this.card3D.group.rotation);
        this.silhouetteFrameMat.uniforms.uTime.value = t;
        this.silhouetteFrameMat.uniforms.uTraceProgress.value = smoothstep(
          tm.craterFocusEndSec * 0.45,
          tm.silhouetteEndSec,
          t,
        );
        this.silhouetteFrameMat.uniforms.uOpacity.value = traceEnv * 0.92;
      }

      this.cardBackLight.position.set(0, cardY - 0.1, cardZ - 1.4);

      // Final cosmic pulse wave expanding radially behind stabilized card
      const pulseRingEnv = pulseFlare;
      this.finalPulseRingMesh.visible = pulseRingEnv > 0.015;
      if (this.finalPulseRingMesh.visible) {
        this.finalPulseRingMesh.position.set(0, cardY, cardZ - 0.18);
        this.finalPulseRingMesh.scale.setScalar(1.8 + pulseP * 4.6);
        this.finalPulseRingMat.uniforms.uTime.value = t;
        this.finalPulseRingMat.uniforms.uOpacity.value = pulseRingEnv * 0.88;
      }
    } else {
      this.card3D.group.visible = false;
      this.silhouetteFrameMesh.visible = false;
      this.finalPulseRingMesh.visible = false;
      if (this.card3D.dissolveUniforms) {
        this.card3D.dissolveUniforms.uDissolveProgress.value =
          t >= tm.pulseEndSec ? 1 : 0;
        this.card3D.dissolveUniforms.uSilhouetteReveal.value = 0;
      }
    }

    if (t >= tm.pulseEndSec && !this.handoffNotified) {
      this.handoffNotified = true;
      this.callbacks.onCardHandoffReady?.();
    }
    if (t >= tm.pulseEndSec && !this.settledResult) {
      this.settledResult = true;
    }

    // 6. GPU Crimson & Rose-Gold Particle Field
    const convergeEnv =
      smoothstep(tm.craterFocusEndSec * 0.75, tm.materializeEndSec * 0.85, t) *
      (1 - smoothstep(tm.ascendEndSec * 0.85, tm.pulseEndSec, t));

    this.particlesMat.uniforms.uTime.value = t;
    this.particlesMat.uniforms.uConvergeStrength.value = convergeEnv;
    this.particlesMat.uniforms.uPulseBurst.value = pulseP;
    this.particlesMat.uniforms.uIntensity.value =
      0.95 - smoothstep(tm.ascendEndSec, tm.pulseEndSec, t) * 0.45;
    this.particlesMat.uniforms.uCardPos.value.copy(
      showCard ? this.card3D.group.position : this.craterCenter,
    );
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
    this.callbacks.onRevealStageChange?.(this.currentStage);
    this.updateScene(this.elapsed);
    this.renderFrame();
    this.scheduleNextFrame();
  }

  public skipToResult(): void {
    if (this.disposed) {
      return;
    }
    this.handoffHold = false;
    this.elapsed = this.config.timings.pulseEndSec + 0.15;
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
    this.craterCrystalsMesh.dispose();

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
