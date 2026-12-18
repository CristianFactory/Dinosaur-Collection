import type { ReactNode } from 'react';
import {
  BookOpen,
  Compass,
  Coins,
  Home,
  LayoutGrid,
  User,
} from 'lucide-react';
import { useApp } from '../state/AppContext';
import type { MainTabId } from '../state/AppController';
import { PWAInstallButton } from './PWAInstallButton';
import { OfflineIndicator } from './OfflineIndicator';
import { BrandLogo } from './BrandLogo';

interface MuseumShellProps {
  children: ReactNode;
}

export function MuseumShell({ children }: MuseumShellProps) {
  const { controller, state } = useApp();
  const { dictionary, activeTab, balance, activeDiscoveryOpening } = state;
  const isFullscreenOpening = Boolean(activeDiscoveryOpening);

  const navItems: readonly {
    id: MainTabId;
    label: string;
    Icon: typeof Home;
  }[] = [
    { id: 'home', label: dictionary.nav.home, Icon: Home },
    { id: 'collection', label: dictionary.nav.collection, Icon: LayoutGrid },
    { id: 'discover', label: dictionary.nav.discover, Icon: Compass },
    { id: 'learn', label: dictionary.nav.learn, Icon: BookOpen },
    { id: 'profile', label: dictionary.nav.profile, Icon: User },
  ];

  return (
    <div className="h-[100dvh] min-h-0 overflow-hidden bg-[#0B0D11] text-[#F4F1EA] flex flex-col">
      {/* Compact Museum Top Bar (hidden during fullscreen card opening) */}
      {!isFullscreenOpening && (
        <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#0B0D11]/92 backdrop-blur-md pt-safe">
          <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
            <button
              type="button"
              onClick={() => controller.setActiveTab('home')}
              className="flex min-h-[44px] items-center text-left whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 rounded-lg"
            >
              <BrandLogo variant="header" />
            </button>

            {/* Desktop Inline Navigation */}
            <nav
              aria-label="Primary"
              className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-400"
            >
              {navItems.map(({ id, label }) => {
                const active = activeTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => controller.setActiveTab(id)}
                    className={`whitespace-nowrap shrink-0 py-1.5 border-b-2 transition-colors focus-visible:outline-2 focus-visible:outline-amber-400 ${
                      active
                        ? 'border-amber-500 text-[#F4F1EA]'
                        : 'border-transparent hover:text-slate-200'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </nav>

            {/* Primary Action: Install, Credits & Profile quick access */}
            <div className="flex items-center gap-2 shrink-0">
              <PWAInstallButton variant="compact" />
              <button
                type="button"
                onClick={() => controller.openCreditsModal()}
                aria-label={`${dictionary.ui.creditsLabel}: ${balance}`}
                className="flex min-h-[40px] items-center gap-2 rounded-lg border border-amber-500/35 bg-[#12161E] px-3 py-1.5 text-xs font-semibold text-amber-300 transition-colors hover:border-amber-400/60 hover:bg-amber-500/10 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400"
              >
                <Coins className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                <span className="font-mono tabular-nums text-sm text-[#F4F1EA]">
                  {balance}
                </span>
              </button>

              <button
                type="button"
                onClick={() => controller.setActiveTab('profile')}
                aria-label={dictionary.nav.profile}
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-800 bg-[#12161E] text-slate-300 transition-colors hover:border-slate-600 hover:text-white md:hidden focus-visible:outline-2 focus-visible:outline-amber-400"
              >
                <User className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </header>
      )}

      {/* Main Scrollable Content Area */}
      <main className="mx-auto w-full max-w-6xl min-h-0 flex-1 overflow-y-auto overscroll-y-contain px-4 pt-5 pb-28 sm:px-6 md:pb-12">
        {children}
      </main>

      {/* Fixed 5-Tab Mobile Bottom Navigation Bar */}
      {!isFullscreenOpening && (
        <nav
          aria-label="Mobile navigation"
          className="fixed bottom-0 left-0 right-0 z-30 border-t border-slate-800/90 bg-[#0B0D11]/95 backdrop-blur-md pb-safe md:hidden"
        >
          <div className="mx-auto grid h-16 max-w-lg grid-cols-5 items-center px-1">
            {navItems.map(({ id, label, Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => controller.setActiveTab(id)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex min-h-[44px] flex-col items-center justify-center gap-1 rounded-lg px-1 py-1 transition-colors focus-visible:outline-2 focus-visible:outline-amber-400 ${
                    active ? 'text-amber-400' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Icon
                    className="h-5 w-5"
                    strokeWidth={active ? 2.2 : 1.75}
                    aria-hidden="true"
                  />
                  <span className="max-w-full truncate text-[10px] font-medium tracking-tight">
                    {label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      )}
      {!isFullscreenOpening && <OfflineIndicator />}
    </div>
  );
}
