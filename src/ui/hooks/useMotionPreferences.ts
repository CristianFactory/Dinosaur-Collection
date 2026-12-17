import { useEffect, useState } from 'react';
import type { AppPreferences } from '@/src/platform';

export interface ResolvedMotionSettings {
  osReducedMotion: boolean;
  disableMotion: boolean;
  effectsEnabled: boolean;
}

export function useMotionPreferences(
  preferences: AppPreferences,
): ResolvedMotionSettings {
  const [osReducedMotion, setOsReducedMotion] = useState<boolean>(() => {
    if (
      typeof window === 'undefined' ||
      typeof window.matchMedia !== 'function'
    ) {
      return false;
    }
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      typeof window.matchMedia !== 'function'
    ) {
      return;
    }
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handleChange = (event: MediaQueryListEvent) => {
      setOsReducedMotion(event.matches);
    };
    setOsReducedMotion(mediaQuery.matches);
    mediaQuery.addEventListener('change', handleChange);
    return () => {
      mediaQuery.removeEventListener('change', handleChange);
    };
  }, []);

  const disableMotion =
    preferences.reducedMotion ||
    !preferences.animationsEnabled ||
    osReducedMotion;

  return {
    osReducedMotion,
    disableMotion,
    effectsEnabled: preferences.visualEffectsEnabled,
  };
}
