import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Coins,
  Compass,
  History,
  LayoutGrid,
  RefreshCw,
} from 'lucide-react';
import {
  DinosaurCard,
  DINOSAUR_CARDS,
  getDinosaurById,
} from '@/src/themes/dinosaurs';
import { useApp } from '../state/AppContext';
import { useMotionPreferences } from '../hooks/useMotionPreferences';

export function HomeView() {
  const { controller, state } = useApp();
  const {
    dictionary,
    locale,
    balance,
    unlockCost,
    progress,
    inventory,
    featuredCardId,
    featuredMode,
    preferences,
  } = state;

  const featuredCard =
    getDinosaurById(featuredCardId) ?? DINOSAUR_CARDS[0];
  const featuredEntry = inventory[featuredCard.id];
  const isFeaturedCatalogPreview = featuredMode === 'catalog_preview';
  const { disableMotion, effectsEnabled } = useMotionPreferences(preferences);

  const featuredModeLabel =
    featuredMode === 'last_unlocked'
      ? dictionary.home.featuredLastUnlocked
      : featuredMode === 'random_unlocked'
        ? dictionary.home.featuredRandom
        : dictionary.home.featuredCatalogPreview;

  const handleFeaturedClick = () => {
    if (isFeaturedCatalogPreview && !featuredEntry) {
      controller.setActiveTab('discover');
      return;
    }
    controller.openSpecimenDetail(featuredCard.id);
  };

  return (
    <div className="space-y-6">
      {/* Subtle Museum Header Context */}
      <section className="flex flex-col gap-1 border-b border-slate-800/70 pb-4">
        <p className="text-xs font-medium tracking-wider uppercase text-amber-400/90">
          {dictionary.home.subtitle}
        </p>
        <h1 className="text-balance font-[family-name:var(--font-display)] text-2xl sm:text-3xl font-bold tracking-tight text-[#F4F1EA]">
          {preferences.playerName
            ? preferences.playerName
            : dictionary.profile.defaultCollectorName}
        </h1>
      </section>

      {/* Primary Two-Column Layout: Left Metrics & Actions, Right Featured Specimen */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left Column: Credits + Progress + Quick Actions */}
        <div className="space-y-6 lg:col-span-7">
          {/* Credits Panel */}
          <section className="museum-surface rounded-2xl border border-slate-800 bg-[#12161E] p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-slate-400 museum-muted">
                  {dictionary.home.creditsAvailable}
                </p>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="font-mono text-3xl sm:text-4xl font-semibold tabular-nums text-[#F4F1EA]">
                    {balance}
                  </span>
                  <span className="text-sm text-amber-400 font-medium">
                    {dictionary.ui.creditsLabel}
                  </span>
                </div>
                <p className="mt-2 text-xs text-slate-400 museum-muted">
                  {dictionary.credits.ruleAdReward} ·{' '}
                  {dictionary.ui.unlockCostLabel.replace('{cost}', String(unlockCost))}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => controller.openCreditsModal()}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-amber-600 px-4 py-2 text-xs sm:text-sm font-semibold text-white transition-colors hover:bg-amber-500 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400"
                >
                  <Coins className="h-4 w-4" aria-hidden="true" />
                  <span>{dictionary.home.getCreditsCta}</span>
                </button>
                <button
                  type="button"
                  onClick={() => controller.openCreditsModal()}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-700 bg-[#0B0D11] px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-slate-500 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400"
                >
                  <History className="h-4 w-4 text-slate-400" aria-hidden="true" />
                  <span>{dictionary.home.viewHistory}</span>
                </button>
              </div>
            </div>
          </section>

          {/* Collection Progress Panel */}
          <section className="museum-surface rounded-2xl border border-slate-800 bg-[#12161E] p-5 sm:p-6 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-[family-name:var(--font-display)] text-lg font-bold text-[#F4F1EA]">
                  {dictionary.home.collectionProgressTitle}
                </h2>
                <p className="mt-1 text-sm text-slate-300 museum-muted">
                  {dictionary.home.unlockedRatio
                    .replace('{count}', String(progress.uniqueUnlocked))
                    .replace('{total}', String(progress.totalCards))}
                </p>
              </div>
              <span className="font-mono text-xl font-semibold tabular-nums text-amber-400">
                {progress.completionPercentage}%
              </span>
            </div>

            <div
              role="progressbar"
              aria-valuenow={progress.uniqueUnlocked}
              aria-valuemin={0}
              aria-valuemax={progress.totalCards}
              aria-label={dictionary.home.collectionProgressTitle}
              className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800/90"
            >
              <div
                className="h-full rounded-full bg-gradient-to-r from-amber-600 to-amber-400 transition-all duration-300"
                style={{
                  width: `${Math.min(100, Math.max(0, progress.completionPercentage))}%`,
                }}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs text-slate-400 museum-muted">
              <div className="flex items-center gap-3">
                <span>
                  {dictionary.home.duplicatesLabel}:{' '}
                  <strong className="font-mono tabular-nums text-slate-200">
                    {progress.totalDuplicates}
                  </strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {dictionary.stats.totalCopies}:{' '}
                  <strong className="font-mono tabular-nums text-slate-200">
                    {progress.totalCopiesObtained}
                  </strong>
                </span>
              </div>

              <button
                type="button"
                onClick={() => controller.setActiveTab('collection')}
                className="inline-flex min-h-[40px] items-center gap-1.5 text-xs font-semibold text-amber-400 transition-colors hover:text-amber-300 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 rounded-md px-1"
              >
                <span>{dictionary.home.openCollection}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </section>

          {/* Quick Actions (4 concise museum destinations) */}
          <section className="space-y-3">
            <h2 className="font-[family-name:var(--font-display)] text-base font-bold text-[#F4F1EA]">
              {dictionary.home.quickActionsTitle}
            </h2>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => controller.setActiveTab('collection')}
                className="museum-surface flex min-h-[64px] items-center gap-3 rounded-xl border border-slate-800 bg-[#12161E] p-3.5 text-left transition-colors hover:border-slate-600 focus-visible:outline-2 focus-visible:outline-amber-400"
              >
                <LayoutGrid className="h-5 w-5 shrink-0 text-amber-400" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[#F4F1EA]">
                    {dictionary.home.quickCollection}
                  </p>
                  <p className="truncate font-mono text-xs tabular-nums text-slate-400">
                    {progress.uniqueUnlocked}/{progress.totalCards}
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => controller.setActiveTab('discover')}
                className="museum-surface flex min-h-[64px] items-center gap-3 rounded-xl border border-amber-500/35 bg-[#12161E] p-3.5 text-left transition-colors hover:border-amber-400/70 focus-visible:outline-2 focus-visible:outline-amber-400"
              >
                <Compass className="h-5 w-5 shrink-0 text-amber-400" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[#F4F1EA]">
                    {dictionary.home.quickDiscover}
                  </p>
                  <p className="truncate font-mono text-xs tabular-nums text-amber-300">
                    {unlockCost} {dictionary.ui.creditsLabel.toLowerCase()}
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  controller.setLearnMode('daily');
                  controller.setActiveTab('learn');
                }}
                className="museum-surface flex min-h-[64px] items-center gap-3 rounded-xl border border-slate-800 bg-[#12161E] p-3.5 text-left transition-colors hover:border-slate-600 focus-visible:outline-2 focus-visible:outline-amber-400"
              >
                <BookOpen className="h-5 w-5 shrink-0 text-emerald-400" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[#F4F1EA]">
                    {dictionary.home.quickDailyQuestion}
                  </p>
                  <p className="truncate text-xs text-slate-400">
                    {state.dailyCompletedToday
                      ? dictionary.statsExtended.milestoneAchieved
                      : dictionary.educational.quizOfflineReady}
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => controller.setActiveTab('profile')}
                className="museum-surface flex min-h-[64px] items-center gap-3 rounded-xl border border-slate-800 bg-[#12161E] p-3.5 text-left transition-colors hover:border-slate-600 focus-visible:outline-2 focus-visible:outline-amber-400"
              >
                <BarChart3 className="h-5 w-5 shrink-0 text-slate-300" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[#F4F1EA]">
                    {dictionary.home.quickStats}
                  </p>
                  <p className="truncate font-mono text-xs tabular-nums text-slate-400">
                    {state.stats.correctPercentage}%
                  </p>
                </div>
              </button>
            </div>
          </section>
        </div>

        {/* Right Column: Dynamic Featured Specimen */}
        <section className="museum-surface rounded-2xl border border-slate-800 bg-[#12161E] p-5 sm:p-6 lg:col-span-5 flex flex-col items-center">
          <div className="flex w-full items-center justify-between gap-2 pb-4">
            <div className="min-w-0">
              <h2 className="font-[family-name:var(--font-display)] text-lg font-bold text-[#F4F1EA]">
                {dictionary.home.featuredTitle}
              </h2>
              <p className="truncate text-xs text-slate-400 museum-muted">
                {featuredModeLabel}
              </p>
            </div>
            <button
              type="button"
              onClick={() => controller.rotateFeaturedCard()}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0B0D11] px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-slate-500 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400"
            >
              <RefreshCw className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
              <span>{dictionary.home.rotateFeatured}</span>
            </button>
          </div>

          <div className="py-2">
            <DinosaurCard
              card={featuredCard}
              locale={locale}
              isLocked={false}
              duplicateCount={featuredEntry ? Math.max(0, featuredEntry.count - 1) : 0}
              size="md"
              disableMotion={disableMotion}
              effectIntensity="detail"
              effectsEnabled={effectsEnabled}
              onSelect={handleFeaturedClick}
            />
          </div>
        </section>
      </div>
    </div>
  );
}
