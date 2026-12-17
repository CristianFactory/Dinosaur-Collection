import type { AppLocale } from '@/src/platform';
import { dinosaurLabelsEn } from './en';
import { dinosaurLabelsEs, type DinosaurThemeLabels } from './es';
import { dinosaurLabelsFr } from './fr';

export const DINOSAUR_THEME_LABELS: Record<AppLocale, DinosaurThemeLabels> = {
  es: dinosaurLabelsEs,
  fr: dinosaurLabelsFr,
  en: dinosaurLabelsEn,
};

export function getDinosaurThemeLabels(locale: AppLocale): DinosaurThemeLabels {
  return DINOSAUR_THEME_LABELS[locale] ?? dinosaurLabelsEs;
}

export * from './es';
export * from './fr';
export * from './en';
