import { Capacitor } from '@capacitor/core';
import { App as CapacitorApp } from '@capacitor/app';
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  AppController,
  type AppStateSnapshot,
} from './AppController';

interface AppContextValue {
  controller: AppController;
  state: AppStateSnapshot;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({
  children,
  controller: injectedController,
}: {
  children: ReactNode;
  controller?: AppController;
}) {
  const controller = useMemo(
    () => injectedController ?? new AppController(),
    [injectedController],
  );
  const [state, setState] = useState<AppStateSnapshot>(() =>
    controller.getSnapshot(),
  );

  useEffect(() => {
    const unsubscribe = controller.subscribe(setState);
    void controller.initialize();
    return () => {
      unsubscribe();
      if (!injectedController) {
        controller.dispose();
      }
    };
  }, [controller, injectedController]);

  // Apply accessibility classes cleanly on document root
  useEffect(() => {
    const root = document.documentElement;
    root.lang = state.locale;
    root.classList.toggle('high-contrast', state.preferences.highContrast);
    root.classList.toggle(
      'reduced-motion',
      state.preferences.reducedMotion || !state.preferences.animationsEnabled,
    );
  }, [
    state.locale,
    state.preferences.highContrast,
    state.preferences.reducedMotion,
    state.preferences.animationsEnabled,
  ]);

  // Android native @capacitor/app hardware Back button + desktop Escape integration
  useEffect(() => {
    let lastHomeBackAt = 0;
    let removed = false;
    let backHandle: { remove: () => Promise<void> } | null = null;

    if (Capacitor.isNativePlatform()) {
      void CapacitorApp.addListener('backButton', () => {
        const current = controller.getSnapshot();
        // Never interrupt in-flight storage commits or active ad sessions
        if (current.unlockInFlight || current.adInFlight) {
          return;
        }
        if (controller.handleBackAction()) {
          lastHomeBackAt = 0;
          return;
        }
        // Require intentional double-press on Home root to minimize without accidental exit
        const now = Date.now();
        if (now - lastHomeBackAt < 1800) {
          lastHomeBackAt = 0;
          void CapacitorApp.minimizeApp();
        } else {
          lastHomeBackAt = now;
        }
      }).then((handle) => {
        if (removed) {
          void handle.remove();
        } else {
          backHandle = handle;
        }
      });
    }

    const onEscapeKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        controller.closeSpecimenDetail();
        controller.closeCreditsModal();
      }
    };
    window.addEventListener('keydown', onEscapeKey);

    return () => {
      removed = true;
      if (backHandle) {
        void backHandle.remove();
      }
      window.removeEventListener('keydown', onEscapeKey);
    };
  }, [controller]);

  const value = useMemo(
    () => ({ controller, state }),
    [controller, state],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return ctx;
}
