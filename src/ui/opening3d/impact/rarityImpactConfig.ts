import type { RarityId } from '@/src/core';

export type DinosaurImpactPhase =
  | 'sky'
  | 'meteor'
  | 'descent'
  | 'impact'
  | 'reveal'
  | 'result';

export type DinosaurImpactRevealStage =
  | 'dissipate'
  | 'silhouette'
  | 'materialize'
  | 'ascend'
  | 'present';

export interface DinosaurImpactTimings {
  readonly skyEndSec: number;
  readonly meteorEndSec: number;
  readonly descentEndSec: number;
  readonly impactEndSec: number;
  readonly revealEndSec: number;
  readonly totalSec: number;
}

export interface RarityImpactPalette {
  readonly skyZenithHex: string;
  readonly skyHorizonHex: string;
  readonly fogHex: string;
  readonly cloudShadowHex: string;
  readonly cloudLitHex: string;
  readonly terrainBaseHex: string;
  readonly meteorCrustHex: string;
  readonly meteorCoreHex: string;
  readonly meteorHotHex: string;
  readonly flameOuterHex: string;
  readonly flameInnerHex: string;
  readonly shockwavePrimaryHex: string;
  readonly shockwaveSecondaryHex: string;
  readonly lightBeamHex: string;
  readonly sparkHex: string;
  readonly dustHex: string;
}

export interface RarityImpactProfile {
  readonly rarity: RarityId;
  readonly implemented: boolean;
  readonly timings: DinosaurImpactTimings;
  readonly palette: RarityImpactPalette;
  readonly meteorScale: number;
  readonly trailIntensity: number;
  readonly entryArcOffset: readonly [number, number, number];
  readonly midArcOffset: readonly [number, number, number];
  readonly impactPoint: readonly [number, number, number];
  readonly impactShakeAmplitude: number;
  readonly bloomBoost: number;
  readonly shockwaveMaxRadius: number;
  readonly debrisBurstSpeed: number;
  readonly craterFissureRadius: number;
}

/**
 * Stage 1 (DINOSAUR IMPACT): Legendary ("Oro Antiguo") is the first full 3D
 * meteor-extinction cinematic implementation. The remaining 5 rarities will
 * plug into this shared preset contract once Legendary is visually validated.
 */
export const LEGENDARY_IMPACT_PROFILE: RarityImpactProfile = {
  rarity: 'legendary',
  implemented: true,
  timings: {
    skyEndSec: 1.85,
    meteorEndSec: 4.35,
    descentEndSec: 6.25,
    impactEndSec: 7.55,
    revealEndSec: 11.35,
    totalSec: 11.35,
  },
  palette: {
    skyZenithHex: '#04060d',
    skyHorizonHex: '#18110b',
    fogHex: '#120c07',
    cloudShadowHex: '#1a151b',
    cloudLitHex: '#f6b94e',
    terrainBaseHex: '#120f0c',
    meteorCrustHex: '#281d12',
    meteorCoreHex: '#f59e0b',
    meteorHotHex: '#fff3c4',
    flameOuterHex: '#d97706',
    flameInnerHex: '#fef08a',
    shockwavePrimaryHex: '#fbbf24',
    shockwaveSecondaryHex: '#fef3c7',
    lightBeamHex: '#fde68a',
    sparkHex: '#fcd34d',
    dustHex: '#926c38',
  },
  meteorScale: 1.28,
  trailIntensity: 1.25,
  entryArcOffset: [-15.5, 22.0, -48.0],
  midArcOffset: [5.4, 9.6, -15.5],
  impactPoint: [0.0, -2.0, -0.35],
  impactShakeAmplitude: 0.24,
  bloomBoost: 0.98,
  shockwaveMaxRadius: 15.5,
  debrisBurstSpeed: 1.15,
  craterFissureRadius: 14.0,
};

const IMPLEMENTED_IMPACT_PROFILES: Partial<Record<RarityId, RarityImpactProfile>> = {
  legendary: LEGENDARY_IMPACT_PROFILE,
};

export function isDinosaurImpactEnabledForRarity(rarity: RarityId): boolean {
  return Boolean(IMPLEMENTED_IMPACT_PROFILES[rarity]?.implemented);
}

export function getDinosaurImpactProfile(
  rarity: RarityId,
): RarityImpactProfile | null {
  return IMPLEMENTED_IMPACT_PROFILES[rarity] ?? null;
}
