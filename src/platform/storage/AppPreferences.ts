import type { AppLocale } from '../i18n/types';

export interface PendingDiscoveryPresentation {
  cardId: string;
  isNew: boolean;
  totalOwnedCount: number;
  duplicateCount: number;
  remainingBalance: number;
  transactionId: string;
  confirmedAt: number;
}

export interface AppPreferences {
  playerName: string;
  startedAt: number;
  locale: AppLocale;
  soundEnabled: boolean;
  musicEnabled: boolean;
  animationsEnabled: boolean;
  visualEffectsEnabled: boolean;
  highContrast: boolean;
  reducedMotion: boolean;
  totalQuizAttempts: number;
  correctQuizAttempts: number;
  dailyQuestionDateKey: string | null;
  pendingDiscovery: PendingDiscoveryPresentation | null;
}

export function createDefaultPreferences(now: number = Date.now()): AppPreferences {
  return {
    playerName: '',
    startedAt: now,
    locale: 'es',
    soundEnabled: true,
    musicEnabled: false,
    animationsEnabled: true,
    visualEffectsEnabled: true,
    highContrast: false,
    reducedMotion: false,
    totalQuizAttempts: 0,
    correctQuizAttempts: 0,
    dailyQuestionDateKey: null,
    pendingDiscovery: null,
  };
}

function normalizePendingDiscovery(
  raw: unknown,
): PendingDiscoveryPresentation | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }
  const obj = raw as Partial<PendingDiscoveryPresentation>;
  if (
    typeof obj.cardId !== 'string' ||
    obj.cardId.length === 0 ||
    typeof obj.isNew !== 'boolean' ||
    typeof obj.totalOwnedCount !== 'number' ||
    !Number.isFinite(obj.totalOwnedCount) ||
    obj.totalOwnedCount < 1 ||
    typeof obj.duplicateCount !== 'number' ||
    !Number.isFinite(obj.duplicateCount) ||
    obj.duplicateCount < 0 ||
    typeof obj.remainingBalance !== 'number' ||
    !Number.isFinite(obj.remainingBalance) ||
    obj.remainingBalance < 0 ||
    typeof obj.transactionId !== 'string' ||
    obj.transactionId.length === 0
  ) {
    return null;
  }
  return {
    cardId: obj.cardId,
    isNew: obj.isNew,
    totalOwnedCount: Math.floor(obj.totalOwnedCount),
    duplicateCount: Math.floor(obj.duplicateCount),
    remainingBalance: Math.floor(obj.remainingBalance),
    transactionId: obj.transactionId,
    confirmedAt:
      typeof obj.confirmedAt === 'number' && Number.isFinite(obj.confirmedAt)
        ? obj.confirmedAt
        : 0,
  };
}

export function normalizeAppPreferences(
  raw: Partial<AppPreferences> | null | undefined,
  fallbackNow: number = Date.now(),
): AppPreferences {
  const defaults = createDefaultPreferences(fallbackNow);
  if (!raw || typeof raw !== 'object') {
    return defaults;
  }

  const locale: AppLocale =
    raw.locale === 'es' || raw.locale === 'fr' || raw.locale === 'en'
      ? raw.locale
      : defaults.locale;

  return {
    playerName: typeof raw.playerName === 'string' ? raw.playerName : defaults.playerName,
    startedAt:
      typeof raw.startedAt === 'number' && Number.isFinite(raw.startedAt) && raw.startedAt > 0
        ? raw.startedAt
        : defaults.startedAt,
    locale,
    soundEnabled:
      typeof raw.soundEnabled === 'boolean' ? raw.soundEnabled : defaults.soundEnabled,
    musicEnabled:
      typeof raw.musicEnabled === 'boolean' ? raw.musicEnabled : defaults.musicEnabled,
    animationsEnabled:
      typeof raw.animationsEnabled === 'boolean'
        ? raw.animationsEnabled
        : defaults.animationsEnabled,
    visualEffectsEnabled:
      typeof raw.visualEffectsEnabled === 'boolean'
        ? raw.visualEffectsEnabled
        : defaults.visualEffectsEnabled,
    highContrast:
      typeof raw.highContrast === 'boolean' ? raw.highContrast : defaults.highContrast,
    reducedMotion:
      typeof raw.reducedMotion === 'boolean' ? raw.reducedMotion : defaults.reducedMotion,
    totalQuizAttempts:
      typeof raw.totalQuizAttempts === 'number' && raw.totalQuizAttempts >= 0
        ? Math.floor(raw.totalQuizAttempts)
        : defaults.totalQuizAttempts,
    correctQuizAttempts:
      typeof raw.correctQuizAttempts === 'number' && raw.correctQuizAttempts >= 0
        ? Math.floor(raw.correctQuizAttempts)
        : defaults.correctQuizAttempts,
    dailyQuestionDateKey:
      typeof raw.dailyQuestionDateKey === 'string' && raw.dailyQuestionDateKey.length > 0
        ? raw.dailyQuestionDateKey
        : null,
    pendingDiscovery: normalizePendingDiscovery(raw.pendingDiscovery),
  };
}
