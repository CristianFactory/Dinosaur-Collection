import {
  BookOpen,
  Coins,
  Compass,
  Lock,
  X,
} from 'lucide-react';
import {
  DinosaurCard,
  getDinosaurById,
  getDinosaurThemeLabels,
} from '@/src/themes/dinosaurs';
import type { EstimatedRange } from '@/src/themes/dinosaurs';
import { useApp } from '../state/AppContext';
import { useMotionPreferences } from '../hooks/useMotionPreferences';

function formatRange(
  range: EstimatedRange | null,
  unit: string,
  unknownLabel: string,
): string {
  if (!range) {
    return unknownLabel;
  }
  const prefix = range.isApproximate ? '~' : '';
  if (range.min === range.max) {
    return `${prefix}${range.min} ${unit}`;
  }
  return `${prefix}${range.min}–${range.max} ${unit}`;
}

export function SpecimenDetailModal() {
  const { controller, state } = useApp();
  const {
    selectedSpecimenId,
    inventory,
    locale,
    dictionary,
    balance,
    unlockCost,
    preferences,
  } = state;

  const { disableMotion, effectsEnabled } = useMotionPreferences(preferences);

  if (!selectedSpecimenId) {
    return null;
  }

  const card = getDinosaurById(selectedSpecimenId);
  if (!card) {
    return null;
  }

  const entry = inventory[card.id];
  const isLocked = !entry || entry.count === 0;
  const duplicateCount = entry ? Math.max(0, entry.count - 1) : 0;
  const labels = getDinosaurThemeLabels(locale);
  const i18n = controller.getI18n();

  const commonName =
    card.metadata.commonName[locale] ?? card.metadata.commonName.es;

  const discoveryDateFormatted = entry
    ? new Intl.DateTimeFormat(locale, {
        dateStyle: 'medium',
      }).format(new Date(entry.firstUnlockedAt))
    : null;

  const hasEnoughCredits = balance >= unlockCost;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={
        isLocked
          ? `${dictionary.collection.specimenDetailTitle} #${String(card.cardNumber).padStart(3, '0')}`
          : commonName
      }
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 p-0 sm:p-4 backdrop-blur-xs"
      onClick={() => controller.closeSpecimenDetail()}
    >
      <div
        className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-t-3xl sm:rounded-2xl border border-slate-700 bg-[#12161E] p-5 sm:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
          <div className="min-w-0">
            <p className="font-mono text-xs tabular-nums text-amber-400">
              {String(card.cardNumber).padStart(3, '0')}/100 ·{' '}
              {dictionary.rarities[card.rarity]}
            </p>
            <h2 className="mt-1 font-[family-name:var(--font-display)] text-xl sm:text-2xl font-bold text-[#F4F1EA]">
              {isLocked ? dictionary.ui.lockedCardLabel : commonName}
            </h2>
            {!isLocked && (
              <p className="mt-0.5 text-sm italic text-slate-400">
                {card.metadata.scientificName} ·{' '}
                {labels.periods[card.metadata.geologicalPeriod]} (
                {card.metadata.ageMillionYears} {dictionary.collection.ageSuffix})
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={() => controller.closeSpecimenDetail()}
            aria-label={dictionary.ui.closeButton}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-700 bg-[#0B0D11] text-slate-300 hover:border-slate-500 hover:text-white shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="mt-5 grid grid-cols-1 gap-6 md:grid-cols-12">
          <div className="flex items-start justify-center py-2 md:col-span-5">
            <DinosaurCard
              card={card}
              locale={locale}
              isLocked={isLocked}
              duplicateCount={duplicateCount}
              size="md"
              disableMotion={disableMotion}
              effectIntensity="detail"
              effectsEnabled={effectsEnabled}
            />
          </div>

          {isLocked ? (
            <div className="flex flex-col justify-between space-y-5 md:col-span-7">
              <div className="space-y-4">
                <div className="flex items-center gap-2.5 text-amber-300">
                  <Lock className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <h3 className="font-[family-name:var(--font-display)] text-base font-bold text-[#F4F1EA]">
                    {dictionary.collection.lockedSpecimenBanner}
                  </h3>
                </div>

                <p className="text-sm leading-relaxed text-slate-300">
                  {dictionary.collection.lockedCostExplanation.replace(
                    '{cost}',
                    String(unlockCost),
                  )}
                </p>
                <p className="text-xs leading-relaxed text-slate-400 museum-muted">
                  {dictionary.collection.lockedExpeditionHint}
                </p>

                <dl className="grid grid-cols-2 gap-3 border-y border-slate-800 py-3.5 text-sm">
                  <div>
                    <dt className="text-xs text-slate-400">
                      {dictionary.ui.unlockCostLabel.replace(
                        '{cost}',
                        String(unlockCost),
                      )}
                    </dt>
                    <dd className="mt-0.5 font-mono text-base font-semibold tabular-nums text-amber-400">
                      {unlockCost} {dictionary.ui.creditsLabel}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-400">
                      {dictionary.home.creditsAvailable}
                    </dt>
                    <dd className="mt-0.5 font-mono text-base font-semibold tabular-nums text-[#F4F1EA]">
                      {balance} {dictionary.ui.creditsLabel}
                    </dd>
                  </div>
                </dl>

                {!hasEnoughCredits && (
                  <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 space-y-2">
                    <p className="text-sm font-semibold text-amber-200">
                      {dictionary.collection.insufficientCreditsHeading}
                    </p>
                    <p className="text-xs text-slate-300">
                      {dictionary.collection.currentBalanceInline
                        .replace('{balance}', String(balance))
                        .replace('{cost}', String(unlockCost))}
                    </p>
                  </div>
                )}
              </div>

              <div className="flex flex-col gap-2.5 pt-2">
                {hasEnoughCredits ? (
                  <button
                    type="button"
                    onClick={() => {
                      controller.closeSpecimenDetail();
                      controller.setActiveTab('discover');
                    }}
                    className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-amber-600 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-amber-500 focus-visible:outline-2 focus-visible:outline-amber-400"
                  >
                    <Compass className="h-4 w-4" aria-hidden="true" />
                    <span>{dictionary.collection.unlockNowButton}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      controller.closeSpecimenDetail();
                      controller.openCreditsModal();
                    }}
                    className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-amber-600 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-amber-500 focus-visible:outline-2 focus-visible:outline-amber-400"
                  >
                    <Coins className="h-4 w-4" aria-hidden="true" />
                    <span>{dictionary.collection.goToAdsButton}</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-4 text-sm text-slate-300 md:col-span-7">
              {/* Ownership & Period Summary */}
              <dl className="grid grid-cols-2 gap-3 border-b border-slate-800 pb-4 text-xs sm:grid-cols-3">
                <div>
                  <dt className="text-slate-400">{dictionary.educational.diet}</dt>
                  <dd className="mt-1 font-medium text-[#F4F1EA]">
                    {labels.diets[card.metadata.diet]}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">
                    {dictionary.collection.copiesOwnedLabel}
                  </dt>
                  <dd className="mt-1 font-mono font-semibold tabular-nums text-[#F4F1EA]">
                    ×{entry.count}
                  </dd>
                </div>
                {discoveryDateFormatted && (
                  <div>
                    <dt className="text-slate-400">
                      {dictionary.collection.discoveryDateLabel}
                    </dt>
                    <dd className="mt-1 font-medium text-[#F4F1EA]">
                      {discoveryDateFormatted}
                    </dd>
                  </div>
                )}
              </dl>

              {/* Scientific Dimensions & Habitat */}
              <dl className="grid grid-cols-1 gap-3 border-b border-slate-800 pb-4 text-xs sm:grid-cols-2">
                <div>
                  <dt className="text-slate-400">
                    {dictionary.collection.dimensionsLabel}
                  </dt>
                  <dd className="mt-1 text-slate-200">
                    {formatRange(
                      card.metadata.lengthMeters,
                      'm',
                      dictionary.educational.weightUnknown,
                    )}
                    {card.metadata.weightKg
                      ? ` · ${formatRange(
                          card.metadata.weightKg,
                          'kg',
                          dictionary.educational.weightUnknown,
                        )}`
                      : ''}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">
                    {dictionary.educational.continents}
                  </dt>
                  <dd className="mt-1 text-slate-200">
                    {card.metadata.continents
                      .map((c) => labels.continents[c])
                      .join(', ')}{' '}
                    ({i18n.resolveLocalizedText(card.metadata.geographicRegion)})
                  </dd>
                </div>
              </dl>

              {/* Scientific Summary */}
              <div className="space-y-1.5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  {dictionary.educational.educationalSummary}
                </h3>
                <p className="leading-relaxed text-slate-200">
                  {i18n.resolveLocalizedText(card.educationalSummary)}
                </p>
                <p className="text-xs leading-relaxed text-slate-400">
                  {i18n.resolveLocalizedText(card.metadata.physicalCharacteristics)}
                </p>
              </div>

              {/* Curiosity */}
              <div className="space-y-1">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-amber-400">
                  {dictionary.educational.curiosity}
                </h4>
                <p className="text-xs leading-relaxed text-slate-300">
                  {i18n.resolveLocalizedText(card.curiosity)}
                </p>
              </div>

              {/* Evidence & Sources */}
              <div className="space-y-1.5 border-t border-slate-800 pt-3 text-xs">
                <p className="text-slate-400">
                  <strong className="text-slate-300">
                    {dictionary.collection.evidenceStatusLabel}:
                  </strong>{' '}
                  {labels.evidenceStatuses[card.metadata.evidenceStatus]} —{' '}
                  {i18n.resolveLocalizedText(
                    card.metadata.scientificUncertaintyNote,
                  )}
                </p>
                <p className="text-slate-400">
                  <strong className="text-slate-300">
                    {dictionary.collection.sourcesLabel}:
                  </strong>{' '}
                  {card.metadata.scientificSources.join('; ')}
                </p>
              </div>

              {/* Action: Consult Species Educational Question */}
              <button
                type="button"
                onClick={() => controller.openSpecimenQuestion(card.id)}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-2.5 text-sm font-semibold text-emerald-200 transition-colors hover:bg-emerald-500/25 focus-visible:outline-2 focus-visible:outline-emerald-400"
              >
                <BookOpen className="h-4 w-4" aria-hidden="true" />
                <span>{dictionary.collection.answerSpecimenQuiz}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
