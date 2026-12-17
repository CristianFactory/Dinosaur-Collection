import type { LocalizedText } from './i18n';

export type RarityId =
  | 'common'
  | 'uncommon'
  | 'rare'
  | 'epic'
  | 'legendary'
  | 'mythic';

export type RarityRevealTier = 'standard' | 'enhanced' | 'cinematic';

export interface RarityVisualConfig {
  primaryColor: string;
  secondaryColor: string;
  glowColor: string;
  badgeTextColor: string;
  revealTier: RarityRevealTier;
}

export interface RarityDefinition {
  id: RarityId;
  order: number;
  label: LocalizedText;
  /** Relative drop weight (e.g., 45, 25, 15, 9, 5, 1). Normalized at runtime. */
  weight: number;
  visual: RarityVisualConfig;
}
