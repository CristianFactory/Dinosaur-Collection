import { useState } from 'react';
import { Download, ExternalLink, Share, Smartphone } from 'lucide-react';
import { useApp } from '../state/AppContext';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'card';
}

export function PWAInstallButton({ variant = 'compact' }: PWAInstallButtonProps) {
  const { state } = useApp();
  const { dictionary } = state;
  const {
    isInstallable,
    isInstalled,
    isIOS,
    isInIframe,
    isNativeApp,
    install,
  } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isNativeApp) {
    return null;
  }

  // Compact header button: only appears when installable (Chromium) or iOS Safari, and hides once installed
  if (variant === 'compact') {
    if (isInstalled) {
      return null;
    }

    if (!isInstallable && !isIOS) {
      return null;
    }

    return (
      <>
        {isInstallable ? (
          <button
            type="button"
            onClick={() => void install()}
            className="flex min-h-[40px] items-center gap-1.5 rounded-lg border border-amber-500/45 bg-amber-600/20 px-3 py-1.5 text-xs font-semibold text-amber-200 transition-colors hover:bg-amber-600/35 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400"
          >
            <Download className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
            <span className="hidden sm:inline">{dictionary.pwa.installButton}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setShowIOSGuide(true)}
            className="flex min-h-[40px] items-center gap-1.5 rounded-lg border border-amber-500/45 bg-amber-600/20 px-3 py-1.5 text-xs font-semibold text-amber-200 transition-colors hover:bg-amber-600/35 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400"
          >
            <Download className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
            <span className="hidden sm:inline">
              {dictionary.pwa.installOnIOSButton}
            </span>
          </button>
        )}

        {showIOSGuide && (
          <IOSInstallModal
            title={dictionary.pwa.iosGuideTitle}
            step1={dictionary.pwa.iosGuideStep1}
            step2={dictionary.pwa.iosGuideStep2}
            closeLabel={dictionary.pwa.iosGuideClose}
            onClose={() => setShowIOSGuide(false)}
          />
        )}
      </>
    );
  }

  // Card variant for Profile/Settings view: always gives clear install action or browser/iframe guidance
  return (
    <section className="museum-surface rounded-2xl border border-slate-800 bg-[#12161E] p-5 sm:p-6 space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <h2 className="flex items-center gap-2 font-[family-name:var(--font-display)] text-lg font-bold text-[#F4F1EA]">
            <Smartphone className="h-5 w-5 text-amber-400" aria-hidden="true" />
            <span>{dictionary.pwa.sectionTitle}</span>
          </h2>
          <p className="text-xs leading-relaxed text-slate-400">
            {isInstalled
              ? dictionary.pwa.sectionInstalledDesc
              : dictionary.pwa.sectionReadyDesc}
          </p>
        </div>

        {!isInstalled && isInstallable && (
          <button
            type="button"
            onClick={() => void install()}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-amber-600 px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-amber-500 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>{dictionary.pwa.installButton}</span>
          </button>
        )}

        {!isInstalled && !isInstallable && isIOS && (
          <button
            type="button"
            onClick={() => setShowIOSGuide(true)}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-amber-600 px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-amber-500 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400"
          >
            <Share className="h-4 w-4" aria-hidden="true" />
            <span>{dictionary.pwa.installOnIOSButton}</span>
          </button>
        )}

        {isInstalled && (
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-300 whitespace-nowrap shrink-0">
            {dictionary.pwa.installedBadge}
          </span>
        )}
      </div>

      {!isInstalled && !isInstallable && !isIOS && (
        <div className="rounded-xl border border-slate-800 bg-[#0B0D11] p-4 space-y-3">
          <p className="text-xs font-semibold text-[#F4F1EA]">
            {dictionary.pwa.sectionBrowserHintTitle}
          </p>
          <p className="text-xs leading-relaxed text-slate-400">
            {dictionary.pwa.sectionBrowserHintBody}
          </p>
          {isInIframe && (
            <a
              href={typeof window !== 'undefined' ? window.location.href : '/'}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3.5 py-2 text-xs font-semibold text-amber-300 transition-colors hover:bg-amber-500/20"
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{dictionary.pwa.openStandaloneTabButton}</span>
            </a>
          )}
        </div>
      )}

      {showIOSGuide && (
        <IOSInstallModal
          title={dictionary.pwa.iosGuideTitle}
          step1={dictionary.pwa.iosGuideStep1}
          step2={dictionary.pwa.iosGuideStep2}
          closeLabel={dictionary.pwa.iosGuideClose}
          onClose={() => setShowIOSGuide(false)}
        />
      )}
    </section>
  );
}

function IOSInstallModal({
  title,
  step1,
  step2,
  closeLabel,
  onClose,
}: {
  title: string;
  step1: string;
  step2: string;
  closeLabel: string;
  onClose: () => void;
}) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-sm rounded-2xl border border-amber-500/35 bg-[#12161E] p-6 shadow-2xl space-y-4">
        <div className="flex items-center gap-2.5 text-amber-400">
          <Share className="h-5 w-5 shrink-0" aria-hidden="true" />
          <h3 className="font-[family-name:var(--font-display)] text-lg font-bold text-[#F4F1EA]">
            {title}
          </h3>
        </div>

        <div className="space-y-2 text-sm leading-relaxed text-slate-300">
          <p>{step1}</p>
          <p>{step2}</p>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="min-h-[44px] w-full rounded-xl bg-amber-600 py-2 text-sm font-semibold text-white transition-colors hover:bg-amber-500 focus-visible:outline-2 focus-visible:outline-amber-400"
        >
          {closeLabel}
        </button>
      </div>
    </div>
  );
}
