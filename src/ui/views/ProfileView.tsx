import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Check,
  Database,
  Globe,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import type { RarityId } from '@/src/core';
import { detectStoragePlatform, type AppLocale } from '@/src/platform';
import { DINOSAUR_COLLECTION_CONFIG } from '@/src/themes/dinosaurs';
import { useApp } from '../state/AppContext';
import { getCollectorRankKey } from '../state/collectionSelectors';
import { PWAInstallButton } from '../components/PWAInstallButton';

const RARITY_ORDER: readonly RarityId[] = [
  'common',
  'uncommon',
  'rare',
  'epic',
  'legendary',
  'mythic',
];

const RARITY_BAR_COLORS: Record<RarityId, string> = {
  common: '#64748B',
  uncommon: '#10B981',
  rare: '#3B82F6',
  epic: '#8B5CF6',
  legendary: '#D97706',
  mythic: '#E11D48',
};

export function ProfileView() {
  const { controller, state } = useApp();
  const {
    dictionary,
    locale,
    preferences,
    progress,
    stats,
    claimedMilestones,
  } = state;

  const [nameInput, setNameInput] = useState(preferences.playerName);
  const [nameSaved, setNameSaved] = useState(false);
  const [resetStep, setResetStep] = useState<0 | 1 | 2>(0);
  const [resetDoneNotice, setResetDoneNotice] = useState(false);

  useEffect(() => {
    setNameInput(preferences.playerName);
  }, [preferences.playerName]);

  const rankKey = getCollectorRankKey(progress.uniqueUnlocked);
  const rankTitle = dictionary.profile[rankKey];
  const startedFormatted = new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
  }).format(new Date(preferences.startedAt));

  const storageBackendLabel =
    detectStoragePlatform() === 'sqlite' ? 'Capacitor SQLite' : 'IndexedDB';

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    await controller.updatePlayerName(nameInput);
    setNameSaved(true);
    window.setTimeout(() => setNameSaved(false), 2400);
  };

  const handleConfirmReset = async () => {
    await controller.resetCollection();
    setResetStep(0);
    setResetDoneNotice(true);
    window.setTimeout(() => setResetDoneNotice(false), 3500);
  };

  const settingsToggles: readonly {
    key:
      | 'soundEnabled'
      | 'musicEnabled'
      | 'animationsEnabled'
      | 'visualEffectsEnabled'
      | 'highContrast'
      | 'reducedMotion';
    label: string;
    checked: boolean;
  }[] = [
    {
      key: 'soundEnabled',
      label: dictionary.settingsExtended.soundLabel,
      checked: preferences.soundEnabled,
    },
    {
      key: 'musicEnabled',
      label: dictionary.settingsExtended.musicLabel,
      checked: preferences.musicEnabled,
    },
    {
      key: 'animationsEnabled',
      label: dictionary.settingsExtended.animationsLabel,
      checked: preferences.animationsEnabled,
    },
    {
      key: 'visualEffectsEnabled',
      label: dictionary.settingsExtended.visualEffectsLabel,
      checked: preferences.visualEffectsEnabled,
    },
    {
      key: 'highContrast',
      label: dictionary.settingsExtended.highContrastLabel,
      checked: preferences.highContrast,
    },
    {
      key: 'reducedMotion',
      label: dictionary.settingsExtended.reducedMotionLabel,
      checked: preferences.reducedMotion,
    },
  ];

  // SVG Donut math
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset =
    circumference - (progress.completionPercentage / 100) * circumference;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="border-b border-slate-800/70 pb-4">
        <h1 className="font-[family-name:var(--font-display)] text-2xl font-bold text-[#F4F1EA]">
          {dictionary.profile.title}
        </h1>
        <p className="mt-1 text-sm text-slate-400 museum-muted">
          {dictionary.profile.subtitle}
        </p>
      </div>

      {/* Local Collector Profile */}
      <section className="museum-surface rounded-2xl border border-slate-800 bg-[#12161E] p-5 sm:p-6 space-y-5">
        <form
          onSubmit={(e) => void handleSaveName(e)}
          className="flex flex-col gap-3 sm:flex-row sm:items-end"
        >
          <div className="flex-1 space-y-1.5">
            <label
              htmlFor="collector-name-input"
              className="block text-xs font-medium text-slate-300"
            >
              {dictionary.profile.collectorNameLabel}
            </label>
            <input
              id="collector-name-input"
              type="text"
              maxLength={48}
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder={dictionary.profile.collectorNamePlaceholder}
              className="min-h-[44px] w-full rounded-xl border border-slate-700 bg-[#0B0D11] px-3.5 text-sm text-[#F4F1EA] placeholder:text-slate-500 focus:border-amber-500 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-amber-600 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-amber-500 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400"
          >
            {nameSaved && <Check className="h-4 w-4" aria-hidden="true" />}
            <span>{dictionary.profile.saveNameButton}</span>
          </button>
        </form>

        {nameSaved && (
          <p role="status" className="text-xs text-emerald-300">
            {dictionary.profile.nameSavedNotice}
          </p>
        )}

        <dl className="grid grid-cols-1 gap-4 border-t border-slate-800 pt-4 sm:grid-cols-3 text-sm">
          <div>
            <dt className="text-xs text-slate-400">
              {dictionary.profile.rankLabel}
            </dt>
            <dd className="mt-1 flex items-center gap-2 font-semibold text-amber-300">
              <Award className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{rankTitle}</span>
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-400">
              {dictionary.profile.startedAtLabel}
            </dt>
            <dd className="mt-1 font-medium text-[#F4F1EA]">
              {startedFormatted}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-400">
              {dictionary.stats.collectionProgress}
            </dt>
            <dd className="mt-1 font-mono font-semibold tabular-nums text-[#F4F1EA]">
              {progress.uniqueUnlocked} / {progress.totalCards} (
              {progress.completionPercentage}%)
            </dd>
          </div>
        </dl>
      </section>

      {/* Statistics & Visual Charts */}
      <section className="museum-surface rounded-2xl border border-slate-800 bg-[#12161E] p-5 sm:p-6 space-y-6">
        <h2 className="font-[family-name:var(--font-display)] text-lg font-bold text-[#F4F1EA]">
          {dictionary.profile.statsSectionTitle}
        </h2>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center">
          {/* Completion Ring Chart */}
          <div className="flex items-center gap-5 lg:col-span-4">
            <svg
              width="96"
              height="96"
              viewBox="0 0 96 96"
              aria-label={`${dictionary.stats.collectionProgress}: ${progress.completionPercentage}%`}
              className="shrink-0"
            >
              <circle
                cx="48"
                cy="48"
                r={radius}
                fill="none"
                stroke="#1E293B"
                strokeWidth="8"
              />
              <circle
                cx="48"
                cy="48"
                r={radius}
                fill="none"
                stroke="#D97706"
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                transform="rotate(-90 48 48)"
              />
              <text
                x="48"
                y="52"
                textAnchor="middle"
                className="fill-[#F4F1EA] font-mono text-sm font-bold"
              >
                {Math.round(progress.completionPercentage)}%
              </text>
            </svg>
            <div className="space-y-1 text-xs">
              <p className="text-slate-400">
                {dictionary.stats.uniqueUnlocked}
              </p>
              <p className="font-mono text-2xl font-bold tabular-nums text-[#F4F1EA]">
                {progress.uniqueUnlocked}/{progress.totalCards}
              </p>
              <p className="text-slate-400">
                {dictionary.stats.duplicatesCount}:{' '}
                <strong className="font-mono tabular-nums text-slate-200">
                  {progress.totalDuplicates}
                </strong>
              </p>
            </div>
          </div>

          {/* Real Computed KPI Figures */}
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:col-span-8">
            <div className="rounded-xl border border-slate-800 bg-[#0B0D11] p-3">
              <dt className="text-[11px] text-slate-400">
                {dictionary.stats.creditsEarned}
              </dt>
              <dd className="mt-1 font-mono text-lg font-semibold tabular-nums text-emerald-400">
                {stats.creditsEarned}
              </dd>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#0B0D11] p-3">
              <dt className="text-[11px] text-slate-400">
                {dictionary.stats.creditsSpent}
              </dt>
              <dd className="mt-1 font-mono text-lg font-semibold tabular-nums text-amber-400">
                {stats.creditsSpent}
              </dd>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#0B0D11] p-3">
              <dt className="text-[11px] text-slate-400">
                {dictionary.statsExtended.adsCompleted}
              </dt>
              <dd className="mt-1 font-mono text-lg font-semibold tabular-nums text-[#F4F1EA]">
                {stats.adsCompleted}
              </dd>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#0B0D11] p-3">
              <dt className="text-[11px] text-slate-400">
                {dictionary.statsExtended.questionsAnswered}
              </dt>
              <dd className="mt-1 font-mono text-lg font-semibold tabular-nums text-[#F4F1EA]">
                {stats.questionsAnswered}
              </dd>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#0B0D11] p-3">
              <dt className="text-[11px] text-slate-400">
                {dictionary.statsExtended.correctPercentage}
              </dt>
              <dd className="mt-1 font-mono text-lg font-semibold tabular-nums text-emerald-400">
                {stats.correctPercentage}%
              </dd>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#0B0D11] p-3">
              <dt className="text-[11px] text-slate-400">
                {dictionary.stats.totalCopies}
              </dt>
              <dd className="mt-1 font-mono text-lg font-semibold tabular-nums text-[#F4F1EA]">
                {progress.totalCopiesObtained}
              </dd>
            </div>
          </dl>
        </div>

        {/* Rarity Breakdown Visual Bar Chart */}
        <div className="space-y-3 border-t border-slate-800 pt-5">
          <h3 className="text-sm font-semibold text-slate-200">
            {dictionary.statsExtended.rarityDistributionTitle}
          </h3>
          <div className="space-y-2.5">
            {RARITY_ORDER.map((rarity) => {
              const bucket = progress.byRarity[rarity];
              const pct =
                bucket.totalAvailable > 0
                  ? (bucket.unlockedUnique / bucket.totalAvailable) * 100
                  : 0;
              return (
                <div key={rarity} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-300">
                      {dictionary.rarities[rarity]}
                    </span>
                    <span className="font-mono tabular-nums text-slate-400">
                      {dictionary.statsExtended.rarityProgressFormat
                        .replace('{unlocked}', String(bucket.unlockedUnique))
                        .replace('{total}', String(bucket.totalAvailable))}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: RARITY_BAR_COLORS[rarity],
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Milestones */}
        <div className="space-y-2.5 border-t border-slate-800 pt-5">
          <h3 className="text-sm font-semibold text-slate-200">
            {dictionary.statsExtended.milestoneSectionTitle}
          </h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {DINOSAUR_COLLECTION_CONFIG.milestones.map((ms) => {
              const achieved = Boolean(claimedMilestones[ms.id]);
              return (
                <div
                  key={ms.id}
                  className={`rounded-xl border p-3.5 text-xs ${
                    achieved
                      ? 'border-emerald-500/40 bg-emerald-500/10'
                      : 'border-slate-800 bg-[#0B0D11]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#F4F1EA]">
                      {ms.title[locale] ?? ms.title.es}
                    </span>
                    <span
                      className={`font-mono ${
                        achieved ? 'text-emerald-300' : 'text-slate-400'
                      }`}
                    >
                      {achieved
                        ? dictionary.statsExtended.milestoneAchieved
                        : dictionary.statsExtended.milestonePending}
                    </span>
                  </div>
                  <p className="mt-1 text-slate-400">
                    {ms.description[locale] ?? ms.description.es}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Settings: Language, Audio, Animations, Accessibility */}
      <section className="museum-surface rounded-2xl border border-slate-800 bg-[#12161E] p-5 sm:p-6 space-y-5">
        <h2 className="font-[family-name:var(--font-display)] text-lg font-bold text-[#F4F1EA]">
          {dictionary.profile.settingsSectionTitle}
        </h2>

        {/* Language Switcher */}
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between border-b border-slate-800 pb-4">
          <div className="flex items-center gap-2 text-sm text-slate-200">
            <Globe className="h-4 w-4 text-amber-400" aria-hidden="true" />
            <span>{dictionary.settings.languageLabel}</span>
          </div>

          <div
            role="group"
            aria-label={dictionary.settings.languageLabel}
            className="flex items-center gap-1 rounded-xl border border-slate-800 bg-[#0B0D11] p-1 self-start sm:self-auto"
          >
            {(
              [
                { id: 'es', label: dictionary.settings.languageSpanish },
                { id: 'fr', label: dictionary.settings.languageFrench },
                { id: 'en', label: dictionary.settings.languageEnglish },
              ] as const
            ).map((lang) => (
              <button
                key={lang.id}
                type="button"
                onClick={() => void controller.setLocale(lang.id as AppLocale)}
                aria-pressed={locale === lang.id}
                className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  locale === lang.id
                    ? 'bg-amber-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {lang.label}
              </button>
            ))}
          </div>
        </div>

        {/* Toggle Controls */}
        <div className="divide-y divide-slate-800/70">
          {settingsToggles.map((item) => (
            <div
              key={item.key}
              className="flex min-h-[52px] items-center justify-between gap-4 py-2"
            >
              <span className="text-sm text-slate-200">{item.label}</span>
              <button
                type="button"
                role="switch"
                aria-checked={item.checked}
                aria-label={item.label}
                onClick={() =>
                  void controller.updateSettings({ [item.key]: !item.checked })
                }
                className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors focus-visible:outline-2 focus-visible:outline-amber-400 ${
                  item.checked
                    ? 'border-amber-500 bg-amber-600'
                    : 'border-slate-700 bg-[#0B0D11]'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${
                    item.checked ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
          ))}
        </div>

        {/* Storage Backend Notice */}
        <div className="flex items-center justify-between border-t border-slate-800 pt-4 text-xs text-slate-400">
          <span className="inline-flex items-center gap-2">
            <Database className="h-4 w-4 text-slate-500" aria-hidden="true" />
            <span>{dictionary.settings.storageBackendLabel}</span>
          </span>
          <span className="font-mono text-slate-300">{storageBackendLabel}</span>
        </div>
      </section>

      {/* PWA Device Installation */}
      <PWAInstallButton variant="card" />

      {/* App Info & Privacy Policy */}
      <section className="museum-surface rounded-2xl border border-slate-800 bg-[#12161E] p-5 sm:p-6 space-y-5">
        <h2 className="font-[family-name:var(--font-display)] text-lg font-bold text-[#F4F1EA]">
          {dictionary.profile.infoSectionTitle}
        </h2>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-slate-800 bg-[#0B0D11] p-4 space-y-2">
            <h3 className="text-sm font-semibold text-[#F4F1EA]">
              {dictionary.settingsExtended.appInfoTitle}
            </h3>
            <p className="font-mono text-[11px] text-amber-400">
              {dictionary.settingsExtended.appInfoVersion}
            </p>
            <p className="text-xs leading-relaxed text-slate-400">
              {dictionary.settingsExtended.appInfoBody}
            </p>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#0B0D11] p-4 space-y-2">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-[#F4F1EA]">
              <ShieldCheck
                className="h-4 w-4 text-emerald-400"
                aria-hidden="true"
              />
              <span>{dictionary.settingsExtended.privacyTitle}</span>
            </h3>
            <p className="text-xs leading-relaxed text-slate-400">
              {dictionary.settingsExtended.privacyBody}
            </p>
          </div>
        </div>
      </section>

      {/* Danger Zone: Double Confirmation Collection Reset */}
      <section className="rounded-2xl border border-rose-500/30 bg-[#150E12] p-5 sm:p-6 space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-rose-200">
              {dictionary.settingsExtended.dangerZoneTitle}
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              {dictionary.settingsExtended.resetStep1Body}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setResetStep(1)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-rose-500/50 bg-rose-600/20 px-4 py-2 text-xs font-semibold text-rose-200 transition-colors hover:bg-rose-600/35 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-rose-400"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            <span>{dictionary.settingsExtended.resetButton}</span>
          </button>
        </div>

        {resetDoneNotice && (
          <p role="status" className="text-xs font-medium text-emerald-300">
            {dictionary.settingsExtended.resetSuccessNotice}
          </p>
        )}
      </section>

      {/* Double Confirmation Modal */}
      {resetStep > 0 && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={
            resetStep === 1
              ? dictionary.settingsExtended.resetStep1Title
              : dictionary.settingsExtended.resetStep2Title
          }
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border border-rose-500/40 bg-[#12161E] p-6 space-y-4">
            <div className="flex items-center gap-3 text-rose-300">
              <AlertTriangle className="h-6 w-6 shrink-0" aria-hidden="true" />
              <h3 className="font-[family-name:var(--font-display)] text-lg font-bold text-[#F4F1EA]">
                {resetStep === 1
                  ? dictionary.settingsExtended.resetStep1Title
                  : dictionary.settingsExtended.resetStep2Title}
              </h3>
            </div>

            <p className="text-sm leading-relaxed text-slate-300">
              {resetStep === 1
                ? dictionary.settingsExtended.resetStep1Body
                : dictionary.settingsExtended.resetStep2Body}
            </p>

            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end pt-2">
              <button
                type="button"
                onClick={() => setResetStep(0)}
                className="min-h-[44px] rounded-xl border border-slate-700 bg-[#0B0D11] px-4 py-2 text-xs font-semibold text-slate-200 hover:border-slate-500"
              >
                {dictionary.settingsExtended.resetCancel}
              </button>

              {resetStep === 1 ? (
                <button
                  type="button"
                  onClick={() => setResetStep(2)}
                  className="min-h-[44px] rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-500"
                >
                  {dictionary.settingsExtended.resetStep1Confirm}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleConfirmReset()}
                  className="min-h-[44px] rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-500"
                >
                  {dictionary.settingsExtended.resetStep2Confirm}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
