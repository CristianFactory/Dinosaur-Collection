import { MotionConfig } from 'motion/react';
import { AppProvider, useApp } from './ui/state/AppContext';
import { useMotionPreferences } from './ui/hooks/useMotionPreferences';
import { MuseumShell } from './ui/components/MuseumShell';
import { SpecimenDetailModal } from './ui/components/SpecimenDetailModal';
import { CreditsModal } from './ui/components/CreditsModal';
import { CinematicCardOpeningOverlay } from './ui/components/CinematicCardOpeningOverlay';
import { HomeView } from './ui/views/HomeView';
import { CollectionView } from './ui/views/CollectionView';
import { DiscoverView } from './ui/views/DiscoverView';
import { LearnView } from './ui/views/LearnView';
import { ProfileView } from './ui/views/ProfileView';

function MainAppContent() {
  const { state } = useApp();
  const { disableMotion } = useMotionPreferences(state.preferences);

  if (state.initError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0B0D11] p-6 text-center">
        <div className="max-w-md rounded-2xl border border-rose-500/40 bg-[#12161E] p-6 space-y-3">
          <h1 className="font-[family-name:var(--font-display)] text-xl font-bold text-[#F4F1EA]">
            Dinosaur Collection
          </h1>
          <p role="alert" className="text-sm text-rose-200">
            {state.initError}
          </p>
        </div>
      </div>
    );
  }

  if (!state.initialized) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0B0D11] p-6">
        <p className="font-[family-name:var(--font-display)] text-base tracking-widest uppercase text-amber-400">
          Dinosaur Collection
        </p>
      </div>
    );
  }

  return (
    <MotionConfig reducedMotion={disableMotion ? 'always' : 'user'}>
      <MuseumShell>
        {state.activeTab === 'home' && <HomeView />}
        {state.activeTab === 'collection' && <CollectionView />}
        {state.activeTab === 'discover' && <DiscoverView />}
        {state.activeTab === 'learn' && <LearnView />}
        {state.activeTab === 'profile' && <ProfileView />}
        <SpecimenDetailModal />
        <CreditsModal />
        {state.activeDiscoveryOpening && (
          <CinematicCardOpeningOverlay opening={state.activeDiscoveryOpening} />
        )}
      </MuseumShell>
    </MotionConfig>
  );
}

export default function App() {
  return (
    <AppProvider>
      <MainAppContent />
    </AppProvider>
  );
}
