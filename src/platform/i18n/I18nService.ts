import type { LocalizedText } from '@/src/core';
import { enDictionary } from './en';
import { esDictionary } from './es';
import { frDictionary } from './fr';
import type { AppDictionary, AppLocale } from './types';

export const APP_DICTIONARIES: Record<AppLocale, AppDictionary> = {
  es: esDictionary,
  fr: frDictionary,
  en: enDictionary,
};

export type LocaleChangeListener = (locale: AppLocale) => void;

export class I18nService {
  private locale: AppLocale;
  private readonly fallbackLocale: AppLocale;
  private readonly dictionaries: Record<AppLocale, AppDictionary>;
  private readonly listeners = new Set<LocaleChangeListener>();

  constructor(
    initialLocale: AppLocale = 'es',
    fallbackLocale: AppLocale = 'es',
    dictionaries: Record<AppLocale, AppDictionary> = APP_DICTIONARIES,
  ) {
    this.locale = initialLocale;
    this.fallbackLocale = fallbackLocale;
    this.dictionaries = dictionaries;
  }

  public getLocale(): AppLocale {
    return this.locale;
  }

  public getSupportedLocales(): AppLocale[] {
    return Object.keys(this.dictionaries) as AppLocale[];
  }

  public setLocale(nextLocale: AppLocale): void {
    if (!this.dictionaries[nextLocale]) {
      throw new Error(`Unsupported locale "${nextLocale}"`);
    }
    if (this.locale === nextLocale) {
      return;
    }
    this.locale = nextLocale;
    for (const listener of this.listeners) {
      listener(nextLocale);
    }
  }

  public subscribe(listener: LocaleChangeListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public getDictionary(): AppDictionary {
    return this.dictionaries[this.locale] ?? this.dictionaries[this.fallbackLocale];
  }

  public t<
    NSection extends keyof AppDictionary,
    TKey extends keyof AppDictionary[NSection],
  >(
    section: NSection,
    key: TKey,
    params?: Record<string, string | number>,
  ): string {
    const dict = this.getDictionary();
    const fallbackDict = this.dictionaries[this.fallbackLocale];
    const raw =
      (dict[section][key] as unknown as string | undefined) ??
      (fallbackDict[section][key] as unknown as string);

    if (!params) {
      return raw;
    }

    return Object.entries(params).reduce(
      (acc, [paramKey, value]) =>
        acc.replace(new RegExp(`\\{${paramKey}\\}`, 'g'), String(value)),
      raw,
    );
  }

  public resolveLocalizedText(text: LocalizedText): string {
    return (
      text[this.locale] ??
      text[this.fallbackLocale] ??
      text.es
    );
  }
}
