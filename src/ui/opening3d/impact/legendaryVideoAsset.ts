export const LEGENDARY_IMPACT_VIDEO_URL =
  '/assets/opening/legendary-impact/legendary-impact.mp4';

export const LEGENDARY_VIDEO_DURATION_SEC = 10.027;
export const LEGENDARY_VIDEO_HANDOFF_PREPARE_SEC = 7.2;
export const LEGENDARY_VIDEO_FADEOUT_MS = 480;

let cachedBlobUrl: string | null = null;
let inFlightPreload: Promise<string> | null = null;
let preloadAttempted = false;

/**
 * Preloads the vertical 9:16 Legendary meteor-impact video once per app session
 * into a persistent in-memory Blob URL (sourced cleanly from network or PWA
 * Service Worker cache when offline) so playback starts instantaneously
 * without duplicate HTTP range downloads across repeated openings.
 */
export async function preloadLegendaryImpactVideo(): Promise<string> {
  if (cachedBlobUrl) {
    return cachedBlobUrl;
  }
  if (inFlightPreload) {
    return inFlightPreload;
  }
  if (typeof fetch !== 'function' || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
    preloadAttempted = true;
    return LEGENDARY_IMPACT_VIDEO_URL;
  }

  inFlightPreload = (async () => {
    try {
      const response = await fetch(LEGENDARY_IMPACT_VIDEO_URL, {
        cache: 'force-cache',
      });
      if (!response.ok) {
        return LEGENDARY_IMPACT_VIDEO_URL;
      }
      const blob = await response.blob();
      if (blob.size <= 0) {
        return LEGENDARY_IMPACT_VIDEO_URL;
      }
      cachedBlobUrl = URL.createObjectURL(blob);
      preloadAttempted = true;
      return cachedBlobUrl;
    } catch {
      return LEGENDARY_IMPACT_VIDEO_URL;
    } finally {
      inFlightPreload = null;
    }
  })();

  return inFlightPreload;
}

export function getCachedLegendaryVideoSrc(): string {
  return cachedBlobUrl ?? LEGENDARY_IMPACT_VIDEO_URL;
}

export function hasLegendaryVideoPreloaded(): boolean {
  return Boolean(cachedBlobUrl) || preloadAttempted;
}

export function __resetLegendaryVideoCacheForTests(): void {
  if (
    cachedBlobUrl &&
    typeof URL !== 'undefined' &&
    typeof URL.revokeObjectURL === 'function'
  ) {
    URL.revokeObjectURL(cachedBlobUrl);
  }
  cachedBlobUrl = null;
  inFlightPreload = null;
  preloadAttempted = false;
}
