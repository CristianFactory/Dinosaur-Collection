import type { CardDefinition } from './card';
import type { CollectionConfig } from './collection';
import type { CreditRulesConfig } from './credits';
import type { LocalizedText, SupportedLocale } from './i18n';
import type { RarityDefinition, RarityId } from './rarity';

export interface ThemePalette {
  background: string;
  surface: string;
  surfaceElevated: string;
  accent: string;
  accentSecondary: string;
  textPrimary: string;
  textSecondary: string;
}

export interface ThemePack<TMetadata> {
  id: string;
  appName: LocalizedText;
  defaultLocale: SupportedLocale;
  supportedLocales: readonly SupportedLocale[];
  palette: ThemePalette;
  creditRules: CreditRulesConfig;
  rarities: Record<RarityId, RarityDefinition>;
  collections: readonly CollectionConfig[];
  cards: readonly CardDefinition<TMetadata>[];
}
