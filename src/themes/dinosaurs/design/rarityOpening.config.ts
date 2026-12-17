import type { RarityId } from '@/src/core';

export interface RarityOpeningTimings {
  /** Phase 1: Dark chamber + faint center energy accumulation (~1s) */
  readonly phase1StartMs: number;
  /** Phase 2: Rarity color identity + rays + waves + portal buildup */
  readonly phase2RarityMs: number;
  /** Phase 3: Peak flash + 3D card-back to real DinosaurCard flip */
  readonly phase3RevealMs: number;
  /** Total orientative duration from Start -> Result */
  readonly totalMs: number;
}

export interface RarityOpeningSpec {
  readonly rarity: RarityId;
  readonly materialLabel: {
    readonly es: string;
    readonly fr: string;
    readonly en: string;
  };
  readonly timings: RarityOpeningTimings;
  /** Primary & secondary energy hex colors (used for clean CSS radial/glow gradients) */
  readonly primaryHex: string;
  readonly secondaryHex: string;
  readonly accentHex: string;
  /** Tailwind utility classes for Phase 2/3/4 stage visuals */
  readonly chamberGradientClass: string;
  readonly coreGlowClass: string;
  readonly ringColorClass: string;
  readonly secondaryRingColorClass: string;
  readonly rayConicClass: string | null;
  readonly waveCount: 1 | 2 | 3 | 4;
  readonly particleCount: number;
  readonly particlePrimaryClass: string;
  readonly particleSecondaryClass: string;
  readonly hasCrystallineShards: boolean;
  readonly hasPortalRing: boolean;
  readonly hasMalachiteVeins: boolean;
  readonly hasObsidianFissures: boolean;
  readonly hasLightSweep: boolean;
  readonly flashOverlayClass: string;
  readonly shakeAmplitudePx: 0 | 1.5 | 2.5 | 3.5;
  readonly badgeTextClass: string;
  readonly cardBackBorderClass: string;
  readonly cardBackSurfaceClass: string;
  readonly cardBackCrestClass: string;
}

export const RARITY_OPENING_CONFIG: Readonly<Record<RarityId, RarityOpeningSpec>> = {
  common: {
    rarity: 'common',
    materialLabel: {
      es: 'Pizarra',
      fr: 'Ardoise',
      en: 'Slate',
    },
    timings: {
      phase1StartMs: 750,
      phase2RarityMs: 900,
      phase3RevealMs: 850,
      totalMs: 2500,
    },
    primaryHex: '#94A3B8',
    secondaryHex: '#E2E8F0',
    accentHex: '#CBD5E1',
    chamberGradientClass:
      'bg-[radial-gradient(circle_at_50%_46%,rgba(148,163,184,0.22)_0%,rgba(51,65,85,0.14)_34%,rgba(4,6,10,0.98)_76%)]',
    coreGlowClass:
      'bg-[radial-gradient(circle,rgba(241,245,249,0.85)_0%,rgba(148,163,184,0.45)_45%,transparent_72%)]',
    ringColorClass: 'border-slate-300/45',
    secondaryRingColorClass: 'border-slate-400/25',
    rayConicClass: null,
    waveCount: 1,
    particleCount: 6,
    particlePrimaryClass: 'bg-slate-200/80',
    particleSecondaryClass: 'bg-slate-400/70',
    hasCrystallineShards: false,
    hasPortalRing: false,
    hasMalachiteVeins: false,
    hasObsidianFissures: false,
    hasLightSweep: false,
    flashOverlayClass: 'bg-slate-100/40',
    shakeAmplitudePx: 0,
    badgeTextClass: 'text-slate-200',
    cardBackBorderClass: 'border-slate-500/85',
    cardBackSurfaceClass:
      'bg-[radial-gradient(circle_at_50%_42%,#242C38_0%,#11161F_65%,#090B10_100%)]',
    cardBackCrestClass: 'text-slate-300 border-slate-400/40',
  },

  uncommon: {
    rarity: 'uncommon',
    materialLabel: {
      es: 'Malaquita',
      fr: 'Malachite',
      en: 'Malachite',
    },
    timings: {
      phase1StartMs: 850,
      phase2RarityMs: 1150,
      phase3RevealMs: 1000,
      totalMs: 3000,
    },
    primaryHex: '#10B981',
    secondaryHex: '#6EE7B7',
    accentHex: '#34D399',
    chamberGradientClass:
      'bg-[radial-gradient(circle_at_50%_46%,rgba(16,185,129,0.34)_0%,rgba(6,78,59,0.22)_38%,rgba(3,7,6,0.98)_78%)]',
    coreGlowClass:
      'bg-[radial-gradient(circle,rgba(167,243,208,0.9)_0%,rgba(16,185,129,0.58)_44%,transparent_74%)]',
    ringColorClass: 'border-emerald-400/70',
    secondaryRingColorClass: 'border-teal-300/40',
    rayConicClass:
      'bg-[conic-gradient(from_0deg,transparent_0deg_35deg,rgba(16,185,129,0.18)_52deg,transparent_70deg_155deg,rgba(110,231,183,0.2)_172deg,transparent_192deg_275deg,rgba(16,185,129,0.16)_292deg,transparent_312deg_360deg)]',
    waveCount: 2,
    particleCount: 8,
    particlePrimaryClass: 'bg-emerald-300/90 shadow-[0_0_8px_rgba(52,211,153,0.8)]',
    particleSecondaryClass: 'bg-teal-200/80',
    hasCrystallineShards: false,
    hasPortalRing: false,
    hasMalachiteVeins: true,
    hasObsidianFissures: false,
    hasLightSweep: false,
    flashOverlayClass: 'bg-emerald-200/45',
    shakeAmplitudePx: 0,
    badgeTextClass: 'text-emerald-300',
    cardBackBorderClass: 'border-emerald-500/85',
    cardBackSurfaceClass:
      'bg-[radial-gradient(circle_at_50%_42%,#0D2A22_0%,#081915_65%,#050C0A_100%)]',
    cardBackCrestClass: 'text-emerald-300 border-emerald-400/50',
  },

  rare: {
    rarity: 'rare',
    materialLabel: {
      es: 'Zafiro',
      fr: 'Saphir',
      en: 'Sapphire',
    },
    timings: {
      phase1StartMs: 950,
      phase2RarityMs: 1450,
      phase3RevealMs: 1100,
      totalMs: 3500,
    },
    primaryHex: '#3B82F6',
    secondaryHex: '#BAE6FD',
    accentHex: '#60A5FA',
    chamberGradientClass:
      'bg-[radial-gradient(circle_at_50%_46%,rgba(59,130,246,0.42)_0%,rgba(30,58,138,0.26)_42%,rgba(4,6,14,0.98)_80%)]',
    coreGlowClass:
      'bg-[radial-gradient(circle,rgba(224,242,254,0.95)_0%,rgba(59,130,246,0.68)_42%,transparent_74%)]',
    ringColorClass: 'border-blue-400/85',
    secondaryRingColorClass: 'border-sky-300/60',
    rayConicClass:
      'bg-[conic-gradient(from_0deg,transparent_0deg_24deg,rgba(59,130,246,0.26)_38deg,transparent_54deg_114deg,rgba(186,230,253,0.3)_128deg,transparent_144deg_204deg,rgba(37,99,235,0.25)_218deg,transparent_234deg_294deg,rgba(147,197,253,0.28)_308deg,transparent_324deg_360deg)]',
    waveCount: 3,
    particleCount: 10,
    particlePrimaryClass: 'bg-sky-200 shadow-[0_0_10px_rgba(96,165,250,0.95)]',
    particleSecondaryClass: 'bg-blue-400/90 shadow-[0_0_8px_rgba(59,130,246,0.8)]',
    hasCrystallineShards: true,
    hasPortalRing: true,
    hasMalachiteVeins: false,
    hasObsidianFissures: false,
    hasLightSweep: false,
    flashOverlayClass: 'bg-sky-200/55',
    shakeAmplitudePx: 0,
    badgeTextClass: 'text-sky-300',
    cardBackBorderClass: 'border-blue-400/90',
    cardBackSurfaceClass:
      'bg-[radial-gradient(circle_at_50%_42%,#102247_0%,#0A1429_65%,#050914_100%)]',
    cardBackCrestClass: 'text-sky-300 border-blue-300/55',
  },

  epic: {
    rarity: 'epic',
    materialLabel: {
      es: 'Amatista',
      fr: 'Améthyste',
      en: 'Amethyst',
    },
    timings: {
      phase1StartMs: 1000,
      phase2RarityMs: 1800,
      phase3RevealMs: 1200,
      totalMs: 4000,
    },
    primaryHex: '#8B5CF6',
    secondaryHex: '#EDE9FE',
    accentHex: '#C4B5FD',
    chamberGradientClass:
      'bg-[radial-gradient(circle_at_50%_46%,rgba(139,92,246,0.52)_0%,rgba(88,28,135,0.3)_44%,rgba(8,5,16,0.98)_82%)]',
    coreGlowClass:
      'bg-[radial-gradient(circle,rgba(245,243,255,0.96)_0%,rgba(167,139,250,0.72)_38%,rgba(109,40,217,0.34)_58%,transparent_76%)]',
    ringColorClass: 'border-violet-400/90',
    secondaryRingColorClass: 'border-purple-300/65',
    rayConicClass:
      'bg-[conic-gradient(from_0deg,transparent_0deg_18deg,rgba(167,139,250,0.3)_30deg,transparent_44deg_90deg,rgba(221,214,254,0.34)_104deg,transparent_120deg_180deg,rgba(139,92,246,0.3)_194deg,transparent_210deg_270deg,rgba(216,180,254,0.34)_284deg,transparent_300deg_360deg)]',
    waveCount: 3,
    particleCount: 12,
    particlePrimaryClass: 'bg-violet-200 shadow-[0_0_12px_rgba(167,139,250,0.95)]',
    particleSecondaryClass: 'bg-purple-400 shadow-[0_0_10px_rgba(139,92,246,0.9)]',
    hasCrystallineShards: true,
    hasPortalRing: true,
    hasMalachiteVeins: false,
    hasObsidianFissures: false,
    hasLightSweep: false,
    flashOverlayClass: 'bg-violet-200/65',
    shakeAmplitudePx: 1.5,
    badgeTextClass: 'text-violet-200',
    cardBackBorderClass: 'border-violet-400/90',
    cardBackSurfaceClass:
      'bg-[radial-gradient(circle_at_50%_42%,#241646_0%,#140D29_65%,#090512_100%)]',
    cardBackCrestClass: 'text-violet-200 border-violet-300/60',
  },

  legendary: {
    rarity: 'legendary',
    materialLabel: {
      es: 'Oro antiguo',
      fr: 'Or antique',
      en: 'Antique Gold',
    },
    timings: {
      phase1StartMs: 1050,
      phase2RarityMs: 2150,
      phase3RevealMs: 1300,
      totalMs: 4500,
    },
    primaryHex: '#F59E0B',
    secondaryHex: '#FEF3C7',
    accentHex: '#FBBF24',
    chamberGradientClass:
      'bg-[radial-gradient(circle_at_50%_46%,rgba(245,158,11,0.56)_0%,rgba(146,64,14,0.32)_44%,rgba(12,8,3,0.98)_82%)]',
    coreGlowClass:
      'bg-[radial-gradient(circle,rgba(255,251,235,0.98)_0%,rgba(251,191,36,0.78)_38%,rgba(180,83,9,0.36)_62%,transparent_78%)]',
    ringColorClass: 'border-amber-300/95',
    secondaryRingColorClass: 'border-yellow-200/75',
    rayConicClass:
      'bg-[conic-gradient(from_0deg,transparent_0deg_14deg,rgba(251,191,36,0.36)_26deg,transparent_40deg_76deg,rgba(254,243,199,0.4)_90deg,transparent_106deg_144deg,rgba(245,158,11,0.36)_158deg,transparent_174deg_216deg,rgba(253,230,138,0.4)_230deg,transparent_246deg_288deg,rgba(245,158,11,0.34)_302deg,transparent_318deg_360deg)]',
    waveCount: 4,
    particleCount: 14,
    particlePrimaryClass: 'bg-amber-200 shadow-[0_0_12px_rgba(251,191,36,0.95)]',
    particleSecondaryClass: 'bg-yellow-100 shadow-[0_0_10px_rgba(253,230,138,0.9)]',
    hasCrystallineShards: true,
    hasPortalRing: true,
    hasMalachiteVeins: false,
    hasObsidianFissures: false,
    hasLightSweep: true,
    flashOverlayClass: 'bg-amber-100/75',
    shakeAmplitudePx: 2.5,
    badgeTextClass: 'text-amber-200',
    cardBackBorderClass: 'border-amber-400',
    cardBackSurfaceClass:
      'bg-[radial-gradient(circle_at_50%_42%,#36240B_0%,#1D1306_65%,#0B0702_100%)]',
    cardBackCrestClass: 'text-amber-200 border-amber-300/70',
  },

  mythic: {
    rarity: 'mythic',
    materialLabel: {
      es: 'Obsidiana',
      fr: 'Obsidienne',
      en: 'Obsidian',
    },
    timings: {
      phase1StartMs: 1150,
      phase2RarityMs: 2450,
      phase3RevealMs: 1400,
      totalMs: 5000,
    },
    primaryHex: '#F43F5E',
    secondaryHex: '#FECDD3',
    accentHex: '#FDA4AF',
    chamberGradientClass:
      'bg-[radial-gradient(circle_at_50%_46%,rgba(225,29,72,0.58)_0%,rgba(136,19,55,0.34)_38%,rgba(10,3,7,0.99)_78%)]',
    coreGlowClass:
      'bg-[radial-gradient(circle,rgba(255,241,242,0.98)_0%,rgba(251,113,133,0.82)_34%,rgba(190,18,60,0.44)_60%,transparent_78%)]',
    ringColorClass: 'border-rose-400',
    secondaryRingColorClass: 'border-amber-200/85',
    rayConicClass:
      'bg-[conic-gradient(from_0deg,transparent_0deg_12deg,rgba(244,63,94,0.4)_22deg,transparent_36deg_68deg,rgba(254,205,211,0.42)_80deg,transparent_94deg_130deg,rgba(225,29,72,0.38)_142deg,transparent_156deg_195deg,rgba(251,191,36,0.28)_208deg,transparent_222deg_260deg,rgba(254,205,211,0.42)_274deg,transparent_288deg_322deg,rgba(244,63,94,0.38)_334deg,transparent_348deg_360deg)]',
    waveCount: 4,
    particleCount: 16,
    particlePrimaryClass: 'bg-rose-400 shadow-[0_0_14px_rgba(244,63,94,0.98)]',
    particleSecondaryClass: 'bg-amber-200 shadow-[0_0_12px_rgba(254,205,211,0.95)]',
    hasCrystallineShards: true,
    hasPortalRing: true,
    hasMalachiteVeins: false,
    hasObsidianFissures: true,
    hasLightSweep: true,
    flashOverlayClass: 'bg-rose-100/85',
    shakeAmplitudePx: 3.5,
    badgeTextClass: 'text-rose-200',
    cardBackBorderClass: 'border-rose-400',
    cardBackSurfaceClass:
      'bg-[radial-gradient(circle_at_50%_42%,#2C0E1A_0%,#14060C_64%,#060306_100%)]',
    cardBackCrestClass: 'text-rose-200 border-amber-200/75',
  },
};

export function getRarityOpeningSpec(rarity: RarityId): RarityOpeningSpec {
  return RARITY_OPENING_CONFIG[rarity];
}
