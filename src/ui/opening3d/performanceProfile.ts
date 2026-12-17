export type OpeningQualityTier = 'high' | 'medium' | 'low';

export interface WebGLProbeResult {
  readonly supported: boolean;
  readonly isWebGL2: boolean;
  readonly isSoftwareGl: boolean;
  readonly rendererName: string;
}

export interface AdaptiveQualityPreset {
  readonly tier: OpeningQualityTier;
  readonly maxDpr: number;
  readonly antialias: boolean;
  readonly bloomEnabled: boolean;
  readonly bloomResolutionScale: number;
  readonly bloomStrength: number;
  readonly bloomRadius: number;
  readonly bloomThreshold: number;
  readonly volumetricLayers: number;
  readonly particleCount: number;
  readonly emberCount: number;
  readonly crystalCount: number;
  readonly slabCount: number;
  readonly shockwaveRings: number;
  readonly lightBeams: number;
  readonly usePmremEnv: boolean;
}

const SOFTWARE_GL_PATTERN =
  /SwiftShader|llvmpipe|softpipe|Software|Basic Render|Mesa OffScreen/i;
const LOW_END_GPU_PATTERN =
  /Mali-400|Mali-450|Mali-T7|Adreno \(TM\) 3|Adreno \(TM\) 4|PowerVR SGX/i;
const MOBILE_UA_PATTERN = /Android|iPhone|iPad|iPod|Mobile/i;

export const OPENING_QUALITY_PRESETS: Readonly<
  Record<OpeningQualityTier, AdaptiveQualityPreset>
> = {
  high: {
    tier: 'high',
    maxDpr: 2,
    antialias: true,
    bloomEnabled: true,
    bloomResolutionScale: 0.5,
    bloomStrength: 0.85,
    bloomRadius: 0.48,
    bloomThreshold: 0.66,
    volumetricLayers: 4,
    particleCount: 520,
    emberCount: 160,
    crystalCount: 28,
    slabCount: 14,
    shockwaveRings: 3,
    lightBeams: 12,
    usePmremEnv: true,
  },
  medium: {
    tier: 'medium',
    maxDpr: 1.5,
    antialias: true,
    bloomEnabled: true,
    bloomResolutionScale: 0.3,
    bloomStrength: 0.68,
    bloomRadius: 0.36,
    bloomThreshold: 0.72,
    volumetricLayers: 3,
    particleCount: 240,
    emberCount: 84,
    crystalCount: 18,
    slabCount: 10,
    shockwaveRings: 2,
    lightBeams: 8,
    usePmremEnv: true,
  },
  low: {
    tier: 'low',
    maxDpr: 1,
    antialias: false,
    bloomEnabled: false,
    bloomResolutionScale: 0,
    bloomStrength: 0,
    bloomRadius: 0,
    bloomThreshold: 1,
    volumetricLayers: 2,
    particleCount: 90,
    emberCount: 36,
    crystalCount: 10,
    slabCount: 6,
    shockwaveRings: 2,
    lightBeams: 6,
    usePmremEnv: true,
  },
};

export function probeWebGLCapabilities(): WebGLProbeResult {
  if (typeof document === 'undefined') {
    return {
      supported: false,
      isWebGL2: false,
      isSoftwareGl: true,
      rendererName: 'headless-node',
    };
  }

  let canvas: HTMLCanvasElement | null = null;
  try {
    canvas = document.createElement('canvas');
    const gl2 = canvas.getContext('webgl2', {
      powerPreference: 'high-performance',
    }) as WebGL2RenderingContext | null;
    const gl =
      gl2 ??
      ((canvas.getContext('webgl', {
        powerPreference: 'high-performance',
      }) ??
        canvas.getContext('experimental-webgl')) as WebGLRenderingContext | null);

    if (!gl) {
      return {
        supported: false,
        isWebGL2: false,
        isSoftwareGl: true,
        rendererName: 'unavailable',
      };
    }

    const debugExt = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererParam = debugExt
      ? debugExt.UNMASKED_RENDERER_WEBGL
      : gl.RENDERER;
    const rendererName = String(gl.getParameter(rendererParam) ?? 'unknown');
    const isSoftwareGl = SOFTWARE_GL_PATTERN.test(rendererName);

    gl.getExtension('WEBGL_lose_context')?.loseContext();

    return {
      supported: true,
      isWebGL2: Boolean(gl2),
      isSoftwareGl,
      rendererName,
    };
  } catch {
    return {
      supported: false,
      isWebGL2: false,
      isSoftwareGl: true,
      rendererName: 'probe-error',
    };
  } finally {
    canvas = null;
  }
}

export interface HardwareHints {
  readonly cores?: number;
  readonly deviceMemoryGb?: number;
  readonly userAgent?: string;
}

export function resolveInitialQualityTier(
  probe: WebGLProbeResult,
  hints?: HardwareHints,
): OpeningQualityTier {
  if (!probe.supported || probe.isSoftwareGl) {
    return 'low';
  }
  if (LOW_END_GPU_PATTERN.test(probe.rendererName)) {
    return 'low';
  }

  const nav = typeof navigator !== 'undefined' ? navigator : undefined;
  const cores = hints?.cores ?? nav?.hardwareConcurrency ?? 4;
  const deviceMemory =
    hints?.deviceMemoryGb ??
    (nav as unknown as { deviceMemory?: number } | undefined)?.deviceMemory ??
    4;
  const ua = hints?.userAgent ?? nav?.userAgent ?? '';
  const isMobile = MOBILE_UA_PATTERN.test(ua);

  if (cores <= 2 || deviceMemory <= 2) {
    return 'low';
  }
  if (isMobile && (cores <= 6 || deviceMemory <= 4)) {
    return 'medium';
  }
  if (cores <= 4 || deviceMemory <= 4) {
    return 'medium';
  }
  return 'high';
}

export function stepDownQualityTier(
  current: OpeningQualityTier,
): OpeningQualityTier {
  if (current === 'high') {
    return 'medium';
  }
  return 'low';
}

/**
 * Tracks frame delta over a rolling window and signals when GPU frame times
 * persistently exceed budget (~33ms), allowing graceful mid-sequence tier drop
 * without halting playback.
 */
export class FrameBudgetWatchdog {
  private readonly thresholdMs: number;
  private readonly requiredSlowSamples: number;
  private warmupFramesRemaining: number;
  private consecutiveSlow = 0;

  constructor(options?: {
    thresholdMs?: number;
    requiredSlowSamples?: number;
    warmupFrames?: number;
  }) {
    this.thresholdMs = options?.thresholdMs ?? 34;
    this.requiredSlowSamples = options?.requiredSlowSamples ?? 10;
    this.warmupFramesRemaining = options?.warmupFrames ?? 12;
  }

  public recordFrame(deltaMs: number): boolean {
    if (this.warmupFramesRemaining > 0) {
      this.warmupFramesRemaining -= 1;
      return false;
    }
    if (deltaMs > this.thresholdMs && deltaMs < 250) {
      this.consecutiveSlow += 1;
    } else {
      this.consecutiveSlow = Math.max(0, this.consecutiveSlow - 1);
    }

    if (this.consecutiveSlow >= this.requiredSlowSamples) {
      this.consecutiveSlow = 0;
      this.warmupFramesRemaining = 10;
      return true;
    }
    return false;
  }

  public reset(): void {
    this.consecutiveSlow = 0;
    this.warmupFramesRemaining = 12;
  }
}
