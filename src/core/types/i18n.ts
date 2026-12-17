export type SupportedLocale = 'es' | 'en' | 'fr' | (string & {});

export type LocalizedText = {
  es: string;
} & Partial<Record<string, string>>;
