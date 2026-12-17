import { useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import {
  CheckCircle2,
  Coins,
  Compass,
  CopyCheck,
  Eye,
  Sparkles,
} from 'lucide-react';
import type { RarityId } from '@/src/core';
import {
  DINOSAUR_THEME_PACK,
} from '@/src/themes/dinosaurs';
import { DiscoveryRevealStage } from '../components/DiscoveryRevealStage';
import { useMotionPreferences } from '../hooks/useMotionPreferences';
import { preloadLegendaryImpactVideo } from '../opening3d/impact/legendaryVideoAsset';
import { preloadMythicApocalypseVideo } from '../opening3d/impact/mythicVideoAsset';
import { useApp } from '../state/AppContext';

const RARITY_LIST: readonly RarityId[] = [
  'common',
  'uncommon',
  'rare',
  'epic',
  'legendary',
  'mythic',
];

export function DiscoverView() {
  const { controller, state } = useApp();
  const {
    dictionary,
    locale,
    balance,
    unlockCost,
    unlockInFlight,
    activeDiscoveryOpening,
    lastUnlockResult,
    discoverError,
    preferences,
  } = state;

  const ritualLockRef = useRef(false);
  const { disableMotion, effectsEnabled } = useMotionPreferences(preferences);

  useEffect(() => {
    void import('../opening3d/DinosaurImpactStage3D');
    void import('../opening3d/MythicApocalypseStage3D');
    void import('../opening3d/MythicOpeningStage3D');
    void preloadLegendaryImpactVideo();
    void preloadMythicApocalypseVideo();
  }, []);

  const handleStartDiscovery = async () => {
    if (
      ritualLockRef.current ||
      unlockInFlight ||
      activeDiscoveryOpening ||
      balance < unlockCost
    ) {
      return;
    }

    ritualLockRef.current = true;
    controller.clearLastUnlockResult();

    try {
      await controller.discoverRandomCard();
    } finally {
      ritualLockRef.current = false;
    }
  };

  const hasEnoughCredits = balance >= unlockCost;
  const isBusy = unlockInFlight || Boolean(activeDiscoveryOpening);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between border-b border-slate-800/70 pb-4">
        <div>
          <h1 className="font-[family-name:var(--font-display)] text-2xl font-bold text-[#F4F1EA]">
            {dictionary.discover.title}
          </h1>
          <p className="mt-1 text-sm text-slate-400 museum-muted">
            {dictionary.discover.subtitle}
          </p>
        </div>
        <div className="font-mono text-xs tabular-nums text-amber-300">
          {dictionary.home.creditsAvailable}:{' '}
          <strong className="text-sm text-[#F4F1EA]">{balance}</strong>
        </div>
      </div>

      {/* Main Discovery Stage */}
      <section className="museum-surface rounded-2xl border border-slate-800 bg-[#12161E] p-6 sm:p-8">
        {lastUnlockResult ? (
          <motion.div
            initial={disableMotion ? false : { opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: disableMotion ? 0.01 : 0.45 }}
            className="mx-auto flex max-w-xl flex-col items-center text-center space-y-6"
          >
            {/* Distinct New vs Duplicate Header */}
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 text-sm font-semibold">
                {lastUnlockResult.isNew ? (
                  <>
                    <CheckCircle2
                      className="h-5 w-5 text-emerald-400"
                      aria-hidden="true"
                    />
                    <span className="text-emerald-300">
                      {dictionary.discover.resultNewTitle}
                    </span>
                  </>
                ) : (
                  <>
                    <CopyCheck
                      className="h-5 w-5 text-amber-400"
                      aria-hidden="true"
                    />
                    <span className="text-amber-300">
                      {dictionary.discover.resultDuplicateTitle}
                    </span>
                  </>
                )}
              </div>

              <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold text-[#F4F1EA]">
                {lastUnlockResult.card.metadata.commonName[locale] ??
                  lastUnlockResult.card.metadata.commonName.es}{' '}
                <span className="text-base font-normal text-amber-400">
                  · {dictionary.rarities[lastUnlockResult.card.rarity]}
                </span>
              </h2>

              <p className="text-xs font-mono tabular-nums text-slate-300">
                {dictionary.discover.copiesNowLabel.replace(
                  '{count}',
                  String(lastUnlockResult.totalOwnedCount),
                )}
              </p>

              {!lastUnlockResult.isNew && (
                <p className="mx-auto max-w-md text-xs text-slate-400 museum-muted">
                  {dictionary.discover.resultDuplicateNote}
                </p>
              )}
            </div>

            {/* Revealed Specimen Card with Rarity-Specific Discovery Choreography */}
            <DiscoveryRevealStage
              key={`${lastUnlockResult.card.id}:${lastUnlockResult.totalOwnedCount}`}
              card={lastUnlockResult.card}
              locale={locale}
              duplicateCount={lastUnlockResult.duplicateCount}
              isNew={lastUnlockResult.isNew}
              disableMotion={disableMotion}
              effectsEnabled={effectsEnabled}
              onSelect={(c) => controller.openSpecimenDetail(c.id)}
            />

            {/* Post-Reveal Actions */}
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() =>
                  controller.openSpecimenDetail(lastUnlockResult.card.id)
                }
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-700 bg-[#0B0D11] px-4 py-2 text-sm font-medium text-slate-200 transition-colors hover:border-slate-500 focus-visible:outline-2 focus-visible:outline-amber-400"
              >
                <Eye className="h-4 w-4 text-amber-400" aria-hidden="true" />
                <span>{dictionary.discover.inspectSpecimen}</span>
              </button>

              {hasEnoughCredits ? (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={handleStartDiscovery}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-amber-600 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-amber-500 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-amber-400"
                >
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  <span>{dictionary.discover.discoverAnother}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => controller.openCreditsModal()}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-amber-600 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-amber-500 focus-visible:outline-2 focus-visible:outline-amber-400"
                >
                  <Coins className="h-4 w-4" aria-hidden="true" />
                  <span>{dictionary.discover.getMoreCredits}</span>
                </button>
              )}
            </div>
          </motion.div>
        ) : (
          <div className="mx-auto flex max-w-md flex-col items-center py-6 text-center space-y-5">
            <div className="flex h-20 w-20 items-center justify-center rounded-2xl border border-amber-500/35 bg-amber-500/10 text-amber-400">
              <Compass className="h-10 w-10" aria-hidden="true" />
            </div>

            {hasEnoughCredits ? (
              <>
                <div className="space-y-2">
                  <h2 className="font-[family-name:var(--font-display)] text-xl font-bold text-[#F4F1EA]">
                    {dictionary.discover.readyHeading}
                  </h2>
                  <p className="text-sm leading-relaxed text-slate-400 museum-muted">
                    {dictionary.discover.readyDescription}
                  </p>
                </div>

                {discoverError && (
                  <p
                    role="alert"
                    className="w-full rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200"
                  >
                    {discoverError}
                  </p>
                )}

                <button
                  type="button"
                  disabled={isBusy}
                  onClick={handleStartDiscovery}
                  className="inline-flex min-h-[50px] w-full max-w-xs items-center justify-center gap-2.5 rounded-xl bg-amber-600 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-amber-500 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-amber-400"
                >
                  <Compass className="h-5 w-5" aria-hidden="true" />
                  <span>{dictionary.discover.discoverButton}</span>
                </button>
              </>
            ) : (
              <>
                <div className="space-y-2">
                  <h2 className="font-[family-name:var(--font-display)] text-xl font-bold text-[#F4F1EA]">
                    {dictionary.discover.insufficientTitle}
                  </h2>
                  <p className="text-sm leading-relaxed text-slate-300">
                    {dictionary.discover.insufficientDescription
                      .replace('{balance}', String(balance))
                      .replace('{cost}', String(unlockCost))}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => controller.openCreditsModal()}
                  className="inline-flex min-h-[50px] w-full max-w-xs items-center justify-center gap-2 rounded-xl bg-amber-600 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-amber-500 focus-visible:outline-2 focus-visible:outline-amber-400"
                >
                  <Coins className="h-5 w-5" aria-hidden="true" />
                  <span>{dictionary.discover.getMoreCredits}</span>
                </button>
              </>
            )}
          </div>
        )}
      </section>

      {/* Transparent Rarity Drop Rates */}
      <section className="museum-surface rounded-2xl border border-slate-800 bg-[#12161E] p-5 space-y-3">
        <div>
          <h2 className="font-[family-name:var(--font-display)] text-base font-bold text-[#F4F1EA]">
            {dictionary.discover.probabilitiesTitle}
          </h2>
          <p className="text-xs text-slate-400 museum-muted">
            {dictionary.discover.probabilitiesNote}
          </p>
        </div>

        <dl className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
          {RARITY_LIST.map((rarity) => {
            const def = DINOSAUR_THEME_PACK.rarities[rarity];
            return (
              <div
                key={rarity}
                className="rounded-xl border border-slate-800 bg-[#0B0D11] px-3 py-2.5"
              >
                <dt className="text-xs text-slate-400">
                  {dictionary.rarities[rarity]}
                </dt>
                <dd className="mt-1 font-mono text-base font-semibold tabular-nums text-[#F4F1EA]">
                  {def.weight}%
                </dd>
              </div>
            );
          })}
        </dl>
      </section>
    </div>
  );
}
