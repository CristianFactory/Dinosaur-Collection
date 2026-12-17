import { Coins, PlayCircle, X } from 'lucide-react';
import type { MockAdScenario } from '@/src/platform';
import { getDinosaurById } from '@/src/themes/dinosaurs';
import { useApp } from '../state/AppContext';

export function CreditsModal() {
  const { controller, state } = useApp();
  const {
    isCreditsModalOpen,
    dictionary,
    locale,
    balance,
    transactions,
    adInFlight,
    adNotice,
    isMockAdProvider,
    mockAdScenario,
  } = state;

  if (!isCreditsModalOpen) {
    return null;
  }

  const dateFormatter = new Intl.DateTimeFormat(locale, {
    dateStyle: 'short',
    timeStyle: 'short',
  });

  const scenarios: readonly { id: MockAdScenario; label: string }[] = [
    { id: 'REWARDED', label: dictionary.credits.adScenarioRewarded },
    { id: 'CANCELLED', label: dictionary.credits.adScenarioCancelled },
    { id: 'LOAD_ERROR', label: dictionary.credits.adScenarioLoadError },
    { id: 'SHOW_ERROR', label: dictionary.credits.adScenarioShowError },
    { id: 'NOT_READY', label: dictionary.credits.adScenarioNotReady },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={dictionary.credits.title}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 p-0 sm:p-4 backdrop-blur-xs"
      onClick={() => controller.closeCreditsModal()}
    >
      <div
        className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl sm:rounded-2xl border border-slate-700 bg-[#12161E] p-5 sm:p-7 space-y-6"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <h2 className="font-[family-name:var(--font-display)] text-xl sm:text-2xl font-bold text-[#F4F1EA]">
              {dictionary.credits.title}
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-slate-400 museum-muted">
              {dictionary.credits.subtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={() => controller.closeCreditsModal()}
            aria-label={dictionary.ui.closeButton}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-700 bg-[#0B0D11] text-slate-300 hover:border-slate-500 hover:text-white shrink-0"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Balance & Earn Action */}
        <section className="rounded-2xl border border-slate-800 bg-[#0B0D11] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs text-slate-400">
                {dictionary.credits.balanceLabel}
              </p>
              <div className="mt-1 flex items-baseline gap-2">
                <Coins className="h-5 w-5 text-amber-400" aria-hidden="true" />
                <span className="font-mono text-3xl font-bold tabular-nums text-[#F4F1EA]">
                  {balance}
                </span>
                <span className="text-sm text-amber-400">
                  {dictionary.ui.creditsLabel}
                </span>
              </div>
            </div>

            <button
              type="button"
              disabled={adInFlight}
              onClick={() => void controller.watchRewardedAd()}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-amber-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-amber-500 disabled:opacity-50 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400"
            >
              <PlayCircle className="h-4 w-4" aria-hidden="true" />
              <span>{dictionary.credits.earnCreditButton}</span>
            </button>
          </div>

          {adNotice && (
            <p
              role="status"
              className={`rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed ${
                adNotice.kind === 'success'
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                  : adNotice.kind === 'error'
                    ? 'border-rose-500/40 bg-rose-500/10 text-rose-200'
                    : 'border-slate-700 bg-slate-900 text-slate-300'
              }`}
            >
              {adNotice.text}
            </p>
          )}

          {/* Development Mock Provider Controls */}
          {isMockAdProvider && (
            <div className="border-t border-slate-800/80 pt-3 space-y-2">
              <p className="text-[11px] text-slate-400">
                {dictionary.credits.adSimNotice}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <label
                  htmlFor="mock-ad-scenario"
                  className="text-xs text-slate-300"
                >
                  {dictionary.credits.adSimScenarioLabel}:
                </label>
                <select
                  id="mock-ad-scenario"
                  value={mockAdScenario}
                  onChange={(e) =>
                    controller.setMockAdScenario(
                      e.target.value as MockAdScenario,
                    )
                  }
                  className="min-h-[36px] rounded-lg border border-slate-700 bg-[#12161E] px-2.5 text-xs text-slate-200 focus:border-amber-500 focus:outline-none"
                >
                  {scenarios.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}
        </section>

        {/* How It Works */}
        <section className="space-y-2">
          <h3 className="font-[family-name:var(--font-display)] text-sm font-bold text-[#F4F1EA]">
            {dictionary.credits.howItWorksTitle}
          </h3>
          <ul className="space-y-1.5 text-xs text-slate-300">
            <li>01. {dictionary.credits.ruleAdReward}</li>
            <li>02. {dictionary.credits.ruleUnlockCost}</li>
            <li>03. {dictionary.credits.ruleDuplicates}</li>
          </ul>
        </section>

        {/* Transaction History Ledger */}
        <section className="space-y-3">
          <h3 className="font-[family-name:var(--font-display)] text-sm font-bold text-[#F4F1EA]">
            {dictionary.credits.ledgerTitle}
          </h3>

          {transactions.length === 0 ? (
            <p className="rounded-xl border border-slate-800 bg-[#0B0D11] p-4 text-xs text-slate-400">
              {dictionary.credits.ledgerEmpty}
            </p>
          ) : (
            <ul className="divide-y divide-slate-800 rounded-xl border border-slate-800 bg-[#0B0D11]">
              {transactions.map((tx) => {
                const dino = tx.referenceId
                  ? getDinosaurById(tx.referenceId)
                  : undefined;
                const reasonLabel =
                  tx.type === 'AD_REWARD'
                    ? dictionary.credits.txAdReward
                    : tx.type === 'CARD_UNLOCK'
                      ? `${dictionary.credits.txCardUnlock}${
                          dino
                            ? ` · ${dino.metadata.commonName[locale] ?? dino.metadata.commonName.es}`
                            : ''
                        }`
                      : dictionary.credits.txMilestone;

                return (
                  <li
                    key={tx.id}
                    className="flex items-center justify-between gap-3 px-4 py-3 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-[#F4F1EA]">
                        {reasonLabel}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        {dateFormatter.format(new Date(tx.createdAt))}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p
                        className={`font-mono text-sm font-semibold tabular-nums ${
                          tx.amount >= 0 ? 'text-emerald-400' : 'text-amber-400'
                        }`}
                      >
                        {tx.amount >= 0 ? `+${tx.amount}` : tx.amount}
                      </p>
                      <p className="font-mono text-[11px] tabular-nums text-slate-400">
                        {dictionary.credits.txBalanceAfter.replace(
                          '{balance}',
                          String(tx.balanceAfter),
                        )}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
