import type { RarityId } from '@/src/core';

export interface MasterCardSpecification {
  readonly aspectRatio: '2:3';
  readonly targetWidthPx: 768;
  readonly targetHeightPx: 1152;
  readonly artworkHeightPercent: 75;
  readonly plaqueHeightPercent: 25;
  readonly format: 'webp';
  readonly textEmbeddedInImage: false;
}

export const MASTER_CARD_SPEC: MasterCardSpecification = {
  aspectRatio: '2:3',
  targetWidthPx: 768,
  targetHeightPx: 1152,
  artworkHeightPercent: 75,
  plaqueHeightPercent: 25,
  format: 'webp',
  textEmbeddedInImage: false,
};

export type RarityFrameTreatment =
  | 'slate_matte'
  | 'emerald_etched'
  | 'sapphire_beveled'
  | 'amethyst_filigree'
  | 'amber_gilded'
  | 'crimson_crown';

export interface RarityCardDesignSpec {
  readonly rarity: RarityId;
  readonly rankPips: 1 | 2 | 3 | 4 | 5 | 6;
  readonly treatment: RarityFrameTreatment;
  readonly lightingMood: {
    readonly es: string;
    readonly fr: string;
    readonly en: string;
  };
  readonly frameDescription: {
    readonly es: string;
    readonly fr: string;
    readonly en: string;
  };
  readonly borderColor: string;
  readonly innerRimColor: string;
  readonly cornerAccentColor: string;
  readonly plaqueBackground: string;
  readonly plaqueBorderTop: string;
  readonly accentTextColor: string;
  readonly subtleGlowShadow: string;
  readonly headerGradient: string;
}

export const RARITY_CARD_DESIGNS: Readonly<Record<RarityId, RarityCardDesignSpec>> = {
  common: {
    rarity: 'common',
    rankPips: 1,
    treatment: 'slate_matte',
    lightingMood: {
      es: 'Luz natural diurna clara de campo',
      fr: 'Lumière naturelle de terrain claire',
      en: 'Crisp natural midday field light',
    },
    frameDescription: {
      es: 'Marco mineral pizarra mate, filete fino de 1 px y placa sobria de museo.',
      fr: 'Cadre ardoise mat discret, filet fin 1 px et cartouche sobre.',
      en: 'Discreet matte slate frame, clean 1 px hairline trim, and restrained museum plaque.',
    },
    borderColor: '#475569',
    innerRimColor: 'rgba(148, 163, 184, 0.22)',
    cornerAccentColor: '#64748B',
    plaqueBackground: 'linear-gradient(180deg, #141820 0%, #0F131A 100%)',
    plaqueBorderTop: 'rgba(148, 163, 184, 0.25)',
    accentTextColor: '#CBD5E1',
    subtleGlowShadow: '0 10px 24px -12px rgba(15, 23, 42, 0.8)',
    headerGradient: 'linear-gradient(90deg, rgba(100,116,139,0.12), transparent)',
  },
  uncommon: {
    rarity: 'uncommon',
    rankPips: 2,
    treatment: 'emerald_etched',
    lightingMood: {
      es: 'Luz dorada oblicua con bruma ambiental',
      fr: 'Lumière dorée oblique et brume légère',
      en: 'Warm directional sunbeams through light mist',
    },
    frameDescription: {
      es: 'Marco verde malaquita grabado con doble filete interior y mayor contraste.',
      fr: 'Cadre vert malachite gravé à double filet intérieur et contraste renforcé.',
      en: 'Etched malachite frame with double hairline inlay and heightened tonal contrast.',
    },
    borderColor: '#10B981',
    innerRimColor: 'rgba(52, 211, 153, 0.35)',
    cornerAccentColor: '#34D399',
    plaqueBackground: 'linear-gradient(180deg, #101C1B 0%, #0B1413 100%)',
    plaqueBorderTop: 'rgba(52, 211, 153, 0.35)',
    accentTextColor: '#6EE7B7',
    subtleGlowShadow: '0 14px 28px -12px rgba(16, 185, 129, 0.24)',
    headerGradient: 'linear-gradient(90deg, rgba(16,185,129,0.18), transparent)',
  },
  rare: {
    rarity: 'rare',
    rankPips: 3,
    treatment: 'sapphire_beveled',
    lightingMood: {
      es: 'Iluminación dramática tras tormenta con contraluz marcado',
      fr: 'Éclairage dramatique d’après-orage avec contre-jour net',
      en: 'Dramatic storm-clearing backlighting and crisp rim highlights',
    },
    frameDescription: {
      es: 'Marco zafiro biselado con escuadras metálicas en esquinas y brillo sutil.',
      fr: 'Cadre saphir biseauté à équerres métalliques d’angle et halo subtil.',
      en: 'Beveled sapphire frame with metallic corner brackets and subtle rim luminescence.',
    },
    borderColor: '#3B82F6',
    innerRimColor: 'rgba(96, 165, 250, 0.45)',
    cornerAccentColor: '#60A5FA',
    plaqueBackground: 'linear-gradient(180deg, #111A2B 0%, #0B111E 100%)',
    plaqueBorderTop: 'rgba(96, 165, 250, 0.42)',
    accentTextColor: '#93C5FD',
    subtleGlowShadow: '0 16px 34px -12px rgba(59, 130, 246, 0.32)',
    headerGradient: 'linear-gradient(90deg, rgba(59,130,246,0.22), transparent)',
  },
  epic: {
    rarity: 'epic',
    rankPips: 4,
    treatment: 'amethyst_filigree',
    lightingMood: {
      es: 'Claroscuro cinematográfico con haces volumétricos',
      fr: 'Clair-obscur cinématographique à faisceaux volumétriques',
      en: 'Cinematic chiaroscuro with volumetric canopy light rays',
    },
    frameDescription: {
      es: 'Marco amatista trabajado con doble moldura, cheurones de esquina y aura moderada.',
      fr: 'Cadre améthyste élaboré à double moulure, chevrons d’angle et aura modérée.',
      en: 'Elaborate amethyst double-molded frame with corner chevrons and controlled inner glow.',
    },
    borderColor: '#8B5CF6',
    innerRimColor: 'rgba(167, 139, 250, 0.55)',
    cornerAccentColor: '#C4B5FD',
    plaqueBackground: 'linear-gradient(180deg, #19142B 0%, #100D1E 100%)',
    plaqueBorderTop: 'rgba(167, 139, 250, 0.48)',
    accentTextColor: '#DDD6FE',
    subtleGlowShadow: '0 18px 38px -10px rgba(139, 92, 246, 0.38)',
    headerGradient: 'linear-gradient(90deg, rgba(139,92,246,0.26), rgba(167,139,250,0.06))',
  },
  legendary: {
    rarity: 'legendary',
    rankPips: 5,
    treatment: 'amber_gilded',
    lightingMood: {
      es: 'Contraluz dorado de atardecer y reflejos especulares épicos',
      fr: 'Contre-jour doré crépusculaire et reflets spectaculaires',
      en: 'Epic golden-hour backlighting and luminous atmospheric reflections',
    },
    frameDescription: {
      es: 'Marco premium dorado antiguo con medallones angulares y detalles luminosos elegantes.',
      fr: 'Cadre premium or antique avec médaillons d’angle et éclats lumineux élégants.',
      en: 'Premium antique-gold frame with corner medallions and refined luminous accents.',
    },
    borderColor: '#F59E0B',
    innerRimColor: 'rgba(251, 191, 36, 0.65)',
    cornerAccentColor: '#FDE68A',
    plaqueBackground: 'linear-gradient(180deg, #21180B 0%, #140F07 100%)',
    plaqueBorderTop: 'rgba(251, 191, 36, 0.58)',
    accentTextColor: '#FDE68A',
    subtleGlowShadow: '0 20px 44px -10px rgba(245, 158, 11, 0.42)',
    headerGradient: 'linear-gradient(90deg, rgba(245,158,11,0.28), rgba(251,191,36,0.08))',
  },
  mythic: {
    rarity: 'mythic',
    rankPips: 6,
    treatment: 'crimson_crown',
    lightingMood: {
      es: 'Crepúsculo monumental con iluminación de borde dorada y bruma atmosférica',
      fr: 'Crépuscule monumental à rétroéclairage doré et brume atmosphérique',
      en: 'Monumental dusk rim-lighting with deep atmospheric museum drama',
    },
    frameDescription: {
      es: 'Edición exclusiva de museo en obsidiana, oro rosa y carmesí con cresta prismática.',
      fr: 'Édition exclusive obsidienne, or rose et cramoisi avec crête prismatique.',
      en: 'Exclusive obsidian, rose-gold, and crimson museum edition with prismatic crest detail.',
    },
    borderColor: '#F43F5E',
    innerRimColor: 'rgba(251, 113, 133, 0.72)',
    cornerAccentColor: '#FECDD3',
    plaqueBackground:
      'linear-gradient(180deg, #241019 0%, #150A10 60%, #1B120C 100%)',
    plaqueBorderTop: 'rgba(253, 164, 175, 0.65)',
    accentTextColor: '#FFE4E6',
    subtleGlowShadow: '0 22px 48px -10px rgba(244, 63, 94, 0.48)',
    headerGradient:
      'linear-gradient(90deg, rgba(244,63,94,0.32), rgba(245,158,11,0.14))',
  },
};
