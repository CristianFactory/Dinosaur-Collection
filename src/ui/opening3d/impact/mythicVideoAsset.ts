export const MYTHIC_APOCALYPSE_VIDEO_URL =
  '/assets/opening/mythic-apocalypse/mythic-apocalypse.mp4';

export const MYTHIC_VIDEO_DURATION_SEC = 10.027;
export const MYTHIC_VIDEO_HANDOFF_PREPARE_SEC = 7.0;
export const MYTHIC_VIDEO_FADEOUT_MS = 520;

let cachedMythicBlobUrl: string | null = null;
let inFlightMythicPreload: Promise<string> | null = null;
let mythicPreloadAttempted = false;

/**
 * Preloads the vertical 9:16 Mythic Apocalypse video once per app session
 * into a persistent in-memory Blob URL (backed by browser/Workbox offline cache)
 * so Android WebView playback starts instantaneously without repeat downloads.
 */
export async function preloadMythicApocalypseVideo(): Promise<string> {
  if (cachedMythicBlobUrl) {
    return cachedMythicBlobUrl;
  }
  if (inFlightMythicPreload) {
    return inFlightMythicPreload;
  }
  if (
    typeof fetch !== 'function' ||
    typeof URL === 'undefined' ||
    typeof URL.createObjectURL !== 'function'
  ) {
    mythicPreloadAttempted = true;
    return MYTHIC_APOCALYPSE_VIDEO_URL;
  }

  inFlightMythicPreload = (async () => {
    try {
      const response = await fetch(MYTHIC_APOCALYPSE_VIDEO_URL, {
        cache: 'force-cache',
      });
      if (!response.ok) {
        return MYTHIC_APOCALYPSE_VIDEO_URL;
      }
      const blob = await response.blob();
      if (blob.size <= 0) {
        return MYTHIC_APOCALYPSE_VIDEO_URL;
      }
      cachedMythicBlobUrl = URL.createObjectURL(blob);
      mythicPreloadAttempted = true;
      return cachedMythicBlobUrl;
    } catch {
      return MYTHIC_APOCALYPSE_VIDEO_URL;
    } finally {
      inFlightMythicPreload = null;
    }
  })();

  return inFlightMythicPreload;
}

export function getCachedMythicVideoSrc(): string {
  return cachedMythicBlobUrl ?? MYTHIC_APOCALYPSE_VIDEO_URL;
}

export function hasMythicVideoPreloaded(): boolean {
  return Boolean(cachedMythicBlobUrl) || mythicPreloadAttempted;
}

export function __resetMythicVideoCacheForTests(): void {
  if (
    cachedMythicBlobUrl &&
    typeof URL !== 'undefined' &&
    typeof URL.revokeObjectURL === 'function'
  ) {
    URL.revokeObjectURL(cachedMythicBlobUrl);
  }
  cachedMythicBlobUrl = null;
  inFlightMythicPreload = null;
  mythicPreloadAttempted = false;
}
