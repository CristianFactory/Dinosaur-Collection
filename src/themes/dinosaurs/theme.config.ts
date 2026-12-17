import type {
  CollectionConfig,
  RarityDefinition,
  RarityId,
  ThemePack,
  ThemePalette,
} from '@/src/core';
import { DINOSAUR_COLLECTION_ID } from './data/builder';
import { DINOSAUR_CARDS } from './dinosaurs.data';
import { dinosaurLabelsEn } from './locales/en';
import { dinosaurLabelsEs } from './locales/es';
import { dinosaurLabelsFr } from './locales/fr';
import type { DinosaurMetadata } from './types';

export const DINOSAUR_PALETTE: ThemePalette = {
  background: '#0F1115',
  surface: '#171B22',
  surfaceElevated: '#1F2530',
  accent: '#D97706',
  accentSecondary: '#10B981',
  textPrimary: '#F8FAFC',
  textSecondary: '#94A3B8',
};

export const DINOSAUR_RARITIES: Record<RarityId, RarityDefinition> = {
  common: {
    id: 'common',
    order: 1,
    label: { es: 'Común', fr: 'Commune', en: 'Common' },
    weight: 45,
    visual: {
      primaryColor: '#64748B',
      secondaryColor: '#94A3B8',
      glowColor: 'rgba(148, 163, 184, 0.25)',
      badgeTextColor: '#F8FAFC',
      revealTier: 'standard',
    },
  },
  uncommon: {
    id: 'uncommon',
    order: 2,
    label: { es: 'Poco común', fr: 'Peu commune', en: 'Uncommon' },
    weight: 25,
    visual: {
      primaryColor: '#059669',
      secondaryColor: '#34D399',
      glowColor: 'rgba(52, 211, 153, 0.3)',
      badgeTextColor: '#ECFDF5',
      revealTier: 'standard',
    },
  },
  rare: {
    id: 'rare',
    order: 3,
    label: { es: 'Rara', fr: 'Rare', en: 'Rare' },
    weight: 15,
    visual: {
      primaryColor: '#2563EB',
      secondaryColor: '#60A5FA',
      glowColor: 'rgba(96, 165, 250, 0.35)',
      badgeTextColor: '#EFF6FF',
      revealTier: 'enhanced',
    },
  },
  epic: {
    id: 'epic',
    order: 4,
    label: { es: 'Épica', fr: 'Épique', en: 'Epic' },
    weight: 9,
    visual: {
      primaryColor: '#7C3AED',
      secondaryColor: '#A78BFA',
      glowColor: 'rgba(167, 139, 250, 0.45)',
      badgeTextColor: '#F5F3FF',
      revealTier: 'enhanced',
    },
  },
  legendary: {
    id: 'legendary',
    order: 5,
    label: { es: 'Legendaria', fr: 'Légendaire', en: 'Legendary' },
    weight: 5,
    visual: {
      primaryColor: '#D97706',
      secondaryColor: '#FBBF24',
      glowColor: 'rgba(251, 191, 36, 0.5)',
      badgeTextColor: '#FFFBEB',
      revealTier: 'cinematic',
    },
  },
  mythic: {
    id: 'mythic',
    order: 6,
    label: { es: 'Mítica', fr: 'Mythique', en: 'Mythic' },
    weight: 1,
    visual: {
      primaryColor: '#E11D48',
      secondaryColor: '#FB7185',
      glowColor: 'rgba(251, 113, 133, 0.6)',
      badgeTextColor: '#FFF1F2',
      revealTier: 'cinematic',
    },
  },
};

export const DINOSAUR_COLLECTION_CONFIG: CollectionConfig = {
  id: DINOSAUR_COLLECTION_ID,
  name: {
    es: dinosaurLabelsEs.collectionName,
    fr: dinosaurLabelsFr.collectionName,
    en: dinosaurLabelsEn.collectionName,
  },
  description: {
    es: dinosaurLabelsEs.collectionDescription,
    fr: dinosaurLabelsFr.collectionDescription,
    en: dinosaurLabelsEn.collectionDescription,
  },
  totalExpectedCards: 100,
  milestones: [
    {
      id: 'milestone_dinosaurs_50',
      collectionId: DINOSAUR_COLLECTION_ID,
      requiredUniqueCount: 50,
      title: {
        es: dinosaurLabelsEs.milestoneHalfTitle,
        fr: dinosaurLabelsFr.milestoneHalfTitle,
        en: dinosaurLabelsEn.milestoneHalfTitle,
      },
      description: {
        es: dinosaurLabelsEs.milestoneHalfDescription,
        fr: dinosaurLabelsFr.milestoneHalfDescription,
        en: dinosaurLabelsEn.milestoneHalfDescription,
      },
      rewardCredits: 0,
    },
    {
      id: 'milestone_dinosaurs_100',
      collectionId: DINOSAUR_COLLECTION_ID,
      requiredUniqueCount: 100,
      title: {
        es: dinosaurLabelsEs.milestoneCompleteTitle,
        fr: dinosaurLabelsFr.milestoneCompleteTitle,
        en: dinosaurLabelsEn.milestoneCompleteTitle,
      },
      description: {
        es: dinosaurLabelsEs.milestoneCompleteDescription,
        fr: dinosaurLabelsFr.milestoneCompleteDescription,
        en: dinosaurLabelsEn.milestoneCompleteDescription,
      },
      rewardCredits: 0,
    },
  ],
};

export const DINOSAUR_THEME_PACK: ThemePack<DinosaurMetadata> = {
  id: 'theme_dinosaurs_v1',
  appName: {
    es: dinosaurLabelsEs.appName,
    fr: dinosaurLabelsFr.appName,
    en: dinosaurLabelsEn.appName,
  },
  defaultLocale: 'es',
  supportedLocales: ['es', 'fr', 'en'],
  palette: DINOSAUR_PALETTE,
  creditRules: {
    unlockCost: 10,
    rewardPerAd: 10,
  },
  rarities: DINOSAUR_RARITIES,
  collections: [DINOSAUR_COLLECTION_CONFIG],
  cards: DINOSAUR_CARDS,
};
