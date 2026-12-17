export type MythicApocalypseStartMode = 'mythic-crater-handoff';

export type MythicApocalypseRevealStage =
  | 'crater-focus'
  | 'silhouette'
  | 'materialize'
  | 'ascend'
  | 'pulse'
  | 'result';

export interface MythicApocalypseTimings {
  readonly craterFocusEndSec: number;
  readonly silhouetteEndSec: number;
  readonly materializeEndSec: number;
  readonly ascendEndSec: number;
  readonly pulseEndSec: number;
  readonly totalSec: number;
}

export interface MythicApocalypsePalette {
  readonly skyZenithHex: string;
  readonly skyHorizonHex: string;
  readonly skyStormHex: string;
  readonly fogHex: string;
  readonly terrainObsidianHex: string;
  readonly crackCrimsonHex: string;
  readonly crackRoseGoldHex: string;
  readonly ringRoseGoldHex: string;
  readonly ringCrimsonHex: string;
  readonly coreCrimsonHex: string;
  readonly coreRoseHotHex: string;
  readonly smokeBlackHex: string;
  readonly smokeCrimsonTintHex: string;
  readonly emberCrimsonHex: string;
  readonly emberRoseGoldHex: string;
  readonly beamCrimsonHex: string;
  readonly beamRoseGoldHex: string;
}

export interface MythicApocalypseConfig {
  readonly id: 'mythic-apocalypse';
  readonly title: string;
  readonly timings: MythicApocalypseTimings;
  readonly palette: MythicApocalypsePalette;
  readonly craterCenter: readonly [number, number, number];
  readonly innerRingRadius: number;
  readonly outerRingRadius: number;
  readonly fissureReachRadius: number;
}

export const MYTHIC_APOCALYPSE_CONFIG: MythicApocalypseConfig = {
  id: 'mythic-apocalypse',
  title: 'MYTHIC OPENING — THE APOCALYPSE',
  timings: {
    craterFocusEndSec: 0.9,
    silhouetteEndSec: 1.85,
    materializeEndSec: 3.1,
    ascendEndSec: 4.05,
    pulseEndSec: 4.75,
    totalSec: 4.75,
  },
  palette: {
    skyZenithHex: '#07080b',
    skyHorizonHex: '#4b2321',
    skyStormHex: '#15171c',
    fogHex: '#140b0e',
    terrainObsidianHex: '#0c090d',
    crackCrimsonHex: '#e11d48',
    crackRoseGoldHex: '#fda4af',
    ringRoseGoldHex: '#fecdd3',
    ringCrimsonHex: '#f43f5e',
    coreCrimsonHex: '#e11d48',
    coreRoseHotHex: '#ffe4e6',
    smokeBlackHex: '#0a090c',
    smokeCrimsonTintHex: '#881337',
    emberCrimsonHex: '#fb7185',
    emberRoseGoldHex: '#fed7aa',
    beamCrimsonHex: '#e11d48',
    beamRoseGoldHex: '#fecdd3',
  },
  craterCenter: [0, -1.65, -1.2],
  innerRingRadius: 2.35,
  outerRingRadius: 4.15,
  fissureReachRadius: 15.0,
};
