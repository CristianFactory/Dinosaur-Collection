import type { RarityId } from '@/src/core';
import {
  MASTER_CARD_SPEC,
  RARITY_CARD_DESIGNS,
  type MasterCardSpecification,
  type RarityCardDesignSpec,
} from './cardDesign.config';

export type CardEffectIntensity = 'gallery' | 'detail' | 'discovery';

export type RarityMaterialId =
  | 'slate'
  | 'malachite'
  | 'sapphire'
  | 'amethyst'
  | 'antique_gold'
  | 'obsidian';

export interface RarityDiscoveryChoreography {
  readonly revealDurationSec: number;
  readonly initialScale: number;
  readonly initialY: number;
  readonly initialRotateY: number;
  readonly ease: readonly [number, number, number, number];
  readonly backdropRadialClass: string;
  readonly burstRingClass: string;
  readonly hasCrownRayBurst: boolean;
  readonly crownRayColorClass: string;
  readonly hasFlashPulse: boolean;
  readonly flashColorClass: string;
  readonly sweepOnRevealClass: string | null;
}

export interface RarityEffectSpec {
  readonly rarity: RarityId;
  readonly materialId: RarityMaterialId;
  readonly masterSpec: MasterCardSpecification;
  readonly baseDesign: RarityCardDesignSpec;
  /** Material bezel texture class rendered strictly in the perimeter frame (never covering artwork) */
  readonly frameMaterialClass: string;
  /** Animated or static rim illumination layer inside <article> behind the inset-1.5 plaque */
  readonly rimAnimatedClass: Record<CardEffectIntensity, string | null>;
  /** Static fallback rim highlight used when animations/reduced-motion are disabled */
  readonly rimStaticClass: Record<CardEffectIntensity, string | null>;
  /** Outer ambient aura behind the card (zero layout impact) */
  readonly outerAuraAnimatedClass: Record<CardEffectIntensity, string | null>;
  readonly outerAuraStaticClass: Record<CardEffectIntensity, string | null>;
  /** Corner diamond glints (rare, legendary, mythic in detail & discovery) */
  readonly hasCornerSparkles: Record<CardEffectIntensity, boolean>;
  readonly cornerSparkleColorClass: string;
  /** Subtle occasional museum-glass light sweep (legendary & mythic in detail & discovery) */
  readonly glassSweepClass: Record<CardEffectIntensity, string | null>;
  /** Perimeter floating motes outside the artwork window */
  readonly particleCount: Record<CardEffectIntensity, number>;
  readonly particlePrimaryClass: string;
  readonly particleSecondaryClass: string;
  /** Discovery stage reveal choreography */
  readonly discovery: RarityDiscoveryChoreography;
}

export const RARITY_EFFECTS_CONFIG: Readonly<Record<RarityId, RarityEffectSpec>> = {
  common: {
    rarity: 'common',
    materialId: 'slate',
    masterSpec: MASTER_CARD_SPEC,
    baseDesign: RARITY_CARD_DESIGNS.common,
    frameMaterialClass: 'dino-material-slate',
    rimAnimatedClass: {
      gallery: null,
      detail: null,
      discovery: null,
    },
    rimStaticClass: {
      gallery: null,
      detail: null,
      discovery: null,
    },
    outerAuraAnimatedClass: {
      gallery: null,
      detail: null,
      discovery: null,
    },
    outerAuraStaticClass: {
      gallery: null,
      detail: null,
      discovery: null,
    },
    hasCornerSparkles: {
      gallery: false,
      detail: false,
      discovery: false,
    },
    cornerSparkleColorClass: 'text-slate-300',
    glassSweepClass: {
      gallery: null,
      detail: null,
      discovery: null,
    },
    particleCount: {
      gallery: 0,
      detail: 0,
      discovery: 0,
    },
    particlePrimaryClass: 'bg-slate-400/60',
    particleSecondaryClass: 'bg-slate-300/40',
    discovery: {
      revealDurationSec: 0.36,
      initialScale: 0.96,
      initialY: 14,
      initialRotateY: 0,
      ease: [0.16, 1, 0.3, 1],
      backdropRadialClass:
        'bg-[radial-gradient(circle,rgba(100,116,139,0.2)_0%,transparent_68%)]',
      burstRingClass: 'border-slate-500/35',
      hasCrownRayBurst: false,
      crownRayColorClass: '',
      hasFlashPulse: false,
      flashColorClass: '',
      sweepOnRevealClass: null,
    },
  },

  uncommon: {
    rarity: 'uncommon',
    materialId: 'malachite',
    masterSpec: MASTER_CARD_SPEC,
    baseDesign: RARITY_CARD_DESIGNS.uncommon,
    frameMaterialClass: 'dino-material-malachite',
    rimAnimatedClass: {
      gallery: null,
      detail: 'dino-rim-malachite-breathe',
      discovery: 'dino-rim-malachite-breathe',
    },
    rimStaticClass: {
      gallery: 'bg-emerald-500/12',
      detail: 'bg-emerald-400/25',
      discovery: 'bg-emerald-400/30',
    },
    outerAuraAnimatedClass: {
      gallery: null,
      detail: 'dino-aura-uncommon',
      discovery: 'dino-aura-uncommon',
    },
    outerAuraStaticClass: {
      gallery: null,
      detail: 'dino-aura-uncommon',
      discovery: 'dino-aura-uncommon',
    },
    hasCornerSparkles: {
      gallery: false,
      detail: false,
      discovery: false,
    },
    cornerSparkleColorClass: 'text-emerald-300',
    glassSweepClass: {
      gallery: null,
      detail: null,
      discovery: null,
    },
    particleCount: {
      gallery: 0,
      detail: 0,
      discovery: 0,
    },
    particlePrimaryClass: 'bg-emerald-400/80',
    particleSecondaryClass: 'bg-teal-300/70',
    discovery: {
      revealDurationSec: 0.5,
      initialScale: 0.92,
      initialY: 16,
      initialRotateY: -6,
      ease: [0.16, 1, 0.3, 1],
      backdropRadialClass:
        'bg-[radial-gradient(circle,rgba(16,185,129,0.32)_0%,rgba(6,78,59,0.12)_48%,transparent_72%)]',
      burstRingClass: 'border-emerald-400/55',
      hasCrownRayBurst: false,
      crownRayColorClass: '',
      hasFlashPulse: false,
      flashColorClass: '',
      sweepOnRevealClass: null,
    },
  },

  rare: {
    rarity: 'rare',
    materialId: 'sapphire',
    masterSpec: MASTER_CARD_SPEC,
    baseDesign: RARITY_CARD_DESIGNS.rare,
    frameMaterialClass: 'dino-material-sapphire',
    rimAnimatedClass: {
      gallery: null,
      detail: 'dino-rim-orbit-base dino-rim-sapphire-orbit',
      discovery: 'dino-rim-orbit-base dino-rim-sapphire-orbit',
    },
    rimStaticClass: {
      gallery: 'bg-blue-400/15',
      detail: 'bg-blue-400/30',
      discovery: 'bg-blue-400/35',
    },
    outerAuraAnimatedClass: {
      gallery: null,
      detail: 'dino-aura-rare',
      discovery: 'dino-aura-rare',
    },
    outerAuraStaticClass: {
      gallery: null,
      detail: 'dino-aura-rare',
      discovery: 'dino-aura-rare',
    },
    hasCornerSparkles: {
      gallery: false,
      detail: true,
      discovery: true,
    },
    cornerSparkleColorClass: 'text-blue-200',
    glassSweepClass: {
      gallery: null,
      detail: null,
      discovery: null,
    },
    particleCount: {
      gallery: 0,
      detail: 0,
      discovery: 0,
    },
    particlePrimaryClass: 'bg-blue-300/85',
    particleSecondaryClass: 'bg-sky-200/75',
    discovery: {
      revealDurationSec: 0.64,
      initialScale: 0.89,
      initialY: 18,
      initialRotateY: -12,
      ease: [0.16, 1, 0.3, 1],
      backdropRadialClass:
        'bg-[radial-gradient(circle,rgba(59,130,246,0.38)_0%,rgba(30,58,138,0.16)_50%,transparent_74%)]',
      burstRingClass: 'border-blue-400/70',
      hasCrownRayBurst: false,
      crownRayColorClass: '',
      hasFlashPulse: true,
      flashColorClass: 'bg-blue-400/20',
      sweepOnRevealClass: null,
    },
  },

  epic: {
    rarity: 'epic',
    materialId: 'amethyst',
    masterSpec: MASTER_CARD_SPEC,
    baseDesign: RARITY_CARD_DESIGNS.epic,
    frameMaterialClass: 'dino-material-amethyst',
    rimAnimatedClass: {
      gallery: null,
      detail: 'dino-rim-orbit-base dino-rim-amethyst-orbit',
      discovery: 'dino-rim-orbit-base dino-rim-amethyst-orbit',
    },
    rimStaticClass: {
      gallery: 'bg-violet-400/18',
      detail: 'bg-violet-400/35',
      discovery: 'bg-violet-400/40',
    },
    outerAuraAnimatedClass: {
      gallery: 'dino-aura-amethyst-static',
      detail: 'dino-aura-amethyst',
      discovery: 'dino-aura-amethyst',
    },
    outerAuraStaticClass: {
      gallery: 'dino-aura-amethyst-static',
      detail: 'dino-aura-amethyst-static',
      discovery: 'dino-aura-amethyst-static',
    },
    hasCornerSparkles: {
      gallery: false,
      detail: false,
      discovery: true,
    },
    cornerSparkleColorClass: 'text-violet-200',
    glassSweepClass: {
      gallery: null,
      detail: null,
      discovery: null,
    },
    particleCount: {
      gallery: 0,
      detail: 5,
      discovery: 8,
    },
    particlePrimaryClass: 'bg-violet-300/90 shadow-[0_0_8px_rgba(167,139,250,0.85)]',
    particleSecondaryClass: 'bg-purple-200/80 shadow-[0_0_6px_rgba(221,214,254,0.75)]',
    discovery: {
      revealDurationSec: 0.78,
      initialScale: 0.85,
      initialY: 22,
      initialRotateY: 14,
      ease: [0.16, 1, 0.3, 1],
      backdropRadialClass:
        'bg-[radial-gradient(circle,rgba(139,92,246,0.48)_0%,rgba(91,33,182,0.2)_50%,transparent_75%)]',
      burstRingClass: 'border-violet-400/80',
      hasCrownRayBurst: false,
      crownRayColorClass: '',
      hasFlashPulse: true,
      flashColorClass: 'bg-violet-400/24',
      sweepOnRevealClass: null,
    },
  },

  legendary: {
    rarity: 'legendary',
    materialId: 'antique_gold',
    masterSpec: MASTER_CARD_SPEC,
    baseDesign: RARITY_CARD_DESIGNS.legendary,
    frameMaterialClass: 'dino-material-antique-gold',
    rimAnimatedClass: {
      gallery: null,
      detail: 'dino-rim-orbit-base dino-rim-gold-orbit',
      discovery: 'dino-rim-orbit-base dino-rim-gold-orbit',
    },
    rimStaticClass: {
      gallery: 'bg-amber-300/22',
      detail: 'bg-amber-300/40',
      discovery: 'bg-amber-300/45',
    },
    outerAuraAnimatedClass: {
      gallery: 'dino-aura-gold-static',
      detail: 'dino-aura-gold',
      discovery: 'dino-aura-gold',
    },
    outerAuraStaticClass: {
      gallery: 'dino-aura-gold-static',
      detail: 'dino-aura-gold-static',
      discovery: 'dino-aura-gold-static',
    },
    hasCornerSparkles: {
      gallery: false,
      detail: true,
      discovery: true,
    },
    cornerSparkleColorClass: 'text-amber-200',
    glassSweepClass: {
      gallery: null,
      detail: 'dino-glass-sweep-gold',
      discovery: 'dino-glass-sweep-gold',
    },
    particleCount: {
      gallery: 0,
      detail: 4,
      discovery: 8,
    },
    particlePrimaryClass: 'bg-amber-200/95 shadow-[0_0_9px_rgba(251,191,36,0.9)]',
    particleSecondaryClass: 'bg-yellow-100/85 shadow-[0_0_7px_rgba(253,230,138,0.85)]',
    discovery: {
      revealDurationSec: 0.94,
      initialScale: 0.8,
      initialY: 24,
      initialRotateY: -18,
      ease: [0.16, 1, 0.3, 1],
      backdropRadialClass:
        'bg-[radial-gradient(circle,rgba(245,158,11,0.52)_0%,rgba(180,83,9,0.22)_52%,transparent_76%)]',
      burstRingClass: 'border-amber-300/85',
      hasCrownRayBurst: true,
      crownRayColorClass:
        'bg-[conic-gradient(from_0deg,transparent_0deg_20deg,rgba(251,191,36,0.22)_32deg,transparent_46deg_110deg,rgba(253,230,138,0.24)_124deg,transparent_138deg_200deg,rgba(245,158,11,0.2)_214deg,transparent_228deg_295deg,rgba(254,243,199,0.24)_310deg,transparent_326deg_360deg)]',
      hasFlashPulse: true,
      flashColorClass: 'bg-amber-300/28',
      sweepOnRevealClass: 'dino-glass-sweep-gold',
    },
  },

  mythic: {
    rarity: 'mythic',
    materialId: 'obsidian',
    masterSpec: MASTER_CARD_SPEC,
    baseDesign: RARITY_CARD_DESIGNS.mythic,
    frameMaterialClass: 'dino-material-obsidian',
    rimAnimatedClass: {
      gallery: null,
      detail: 'dino-rim-orbit-base dino-rim-mythic-orbit',
      discovery: 'dino-rim-orbit-base dino-rim-mythic-orbit',
    },
    rimStaticClass: {
      gallery: 'bg-rose-400/24',
      detail: 'bg-rose-300/45',
      discovery: 'bg-rose-300/50',
    },
    outerAuraAnimatedClass: {
      gallery: 'dino-aura-mythic-static',
      detail: 'dino-aura-mythic',
      discovery: 'dino-aura-mythic',
    },
    outerAuraStaticClass: {
      gallery: 'dino-aura-mythic-static',
      detail: 'dino-aura-mythic-static',
      discovery: 'dino-aura-mythic-static',
    },
    hasCornerSparkles: {
      gallery: false,
      detail: true,
      discovery: true,
    },
    cornerSparkleColorClass: 'text-rose-200',
    glassSweepClass: {
      gallery: null,
      detail: 'dino-glass-sweep-mythic',
      discovery: 'dino-glass-sweep-mythic',
    },
    particleCount: {
      gallery: 0,
      detail: 7,
      discovery: 12,
    },
    particlePrimaryClass: 'bg-rose-300 shadow-[0_0_10px_rgba(244,63,94,0.95)]',
    particleSecondaryClass: 'bg-amber-200 shadow-[0_0_9px_rgba(254,205,211,0.9)]',
    discovery: {
      revealDurationSec: 1.15,
      initialScale: 0.74,
      initialY: 28,
      initialRotateY: 22,
      ease: [0.16, 1, 0.3, 1],
      backdropRadialClass:
        'bg-[radial-gradient(circle,rgba(254,205,211,0.34)_0%,rgba(244,63,94,0.48)_34%,rgba(136,19,55,0.28)_58%,transparent_78%)]',
      burstRingClass: 'border-rose-300/95',
      hasCrownRayBurst: true,
      crownRayColorClass:
        'bg-[conic-gradient(from_0deg,transparent_0deg_15deg,rgba(244,63,94,0.3)_28deg,transparent_42deg_78deg,rgba(254,205,211,0.34)_92deg,transparent_106deg_145deg,rgba(225,29,72,0.28)_158deg,transparent_174deg_215deg,rgba(251,191,36,0.22)_228deg,transparent_242deg_285deg,rgba(254,205,211,0.34)_298deg,transparent_314deg_360deg)]',
      hasFlashPulse: true,
      flashColorClass: 'bg-rose-300/35',
      sweepOnRevealClass: 'dino-glass-sweep-mythic',
    },
  },
};

export function getRarityEffectSpec(rarity: RarityId): RarityEffectSpec {
  return RARITY_EFFECTS_CONFIG[rarity];
}
