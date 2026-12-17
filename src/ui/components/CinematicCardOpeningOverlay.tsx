import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { motion } from 'motion/react';
import { CheckCircle2, CopyCheck, FastForward } from 'lucide-react';
import type { UnlockResult } from '@/src/core';
import {
  DinosaurCard,
  getRarityOpeningSpec,
  type DinosaurMetadata,
} from '@/src/themes/dinosaurs';
import { BrandLogo } from './BrandLogo';
import { DiscoveryRevealStage } from './DiscoveryRevealStage';
import {
  OPENING_BRAND_INTRO_DURATION_MS,
  OpeningBrandIntro,
} from './OpeningBrandIntro';
import { useMotionPreferences } from '../hooks/useMotionPreferences';
import {
  getCachedLegendaryVideoSrc,
  getCachedMythicVideoSrc,
  getDinosaurImpactProfile,
  LEGENDARY_VIDEO_DURATION_SEC,
  LEGENDARY_VIDEO_FADEOUT_MS,
  LEGENDARY_VIDEO_HANDOFF_PREPARE_SEC,
  MYTHIC_VIDEO_DURATION_SEC,
  MYTHIC_VIDEO_FADEOUT_MS,
  MYTHIC_VIDEO_HANDOFF_PREPARE_SEC,
  preloadLegendaryImpactVideo,
  preloadMythicApocalypseVideo,
  probeWebGLCapabilities,
  type DinosaurImpactPhase,
  type DinosaurImpactRevealStage,
  type DinosaurImpactStage,
  type MythicApocalypseRevealStage,
  type MythicApocalypseStage,
  type MythicObsidianStage,
  type MythicStagePhase,
  type OpeningQualityTier,
} from '../opening3d';
import { useApp } from '../state/AppContext';

export type OpeningSequencePhase = 'start' | 'rarity' | 'reveal' | 'result';
export type LegendaryVideoStage =
  | 'inactive'
  | 'preparing'
  | 'playing'
  | 'awaiting-3d'
  | 'crossfading'
  | 'handed-off'
  | 'fallback-3d';

export type MythicApocalypseVideoStage =
  | 'inactive'
  | 'preparing'
  | 'playing'
  | 'awaiting-3d'
  | 'crossfading'
  | 'handed-off'
  | 'fallback-mythic-3d';

const LazyDinosaurImpactStage3D = lazy(
  () => import('../opening3d/DinosaurImpactStage3D'),
);
const LazyMythicApocalypseStage3D = lazy(
  () => import('../opening3d/MythicApocalypseStage3D'),
);
const LazyMythicOpeningStage3D = lazy(
  () => import('../opening3d/MythicOpeningStage3D'),
);

interface ConvergingParticlePreset {
  readonly px: string;
  readonly py: string;
  readonly delay: string;
  readonly sizeClass: string;
}

const CONVERGING_PARTICLES: readonly ConvergingParticlePreset[] = [
  { px: '-150px', py: '-190px', delay: '0s', sizeClass: 'h-2 w-2' },
  { px: '145px', py: '-185px', delay: '0.18s', sizeClass: 'h-1.5 w-1.5' },
  { px: '-170px', py: '120px', delay: '0.32s', sizeClass: 'h-2 w-2' },
  { px: '165px', py: '130px', delay: '0.45s', sizeClass: 'h-1.5 w-1.5' },
  { px: '0px', py: '-220px', delay: '0.12s', sizeClass: 'h-2.5 w-2.5' },
  { px: '0px', py: '210px', delay: '0.52s', sizeClass: 'h-2 w-2' },
  { px: '-195px', py: '-30px', delay: '0.26s', sizeClass: 'h-1.5 w-1.5' },
  { px: '195px', py: '-25px', delay: '0.62s', sizeClass: 'h-2 w-2' },
  { px: '-115px', py: '-125px', delay: '0.74s', sizeClass: 'h-1.5 w-1.5' },
  { px: '120px', py: '-120px', delay: '0.84s', sizeClass: 'h-2 w-2' },
  { px: '-125px', py: '165px', delay: '0.4s', sizeClass: 'h-1.5 w-1.5' },
  { px: '130px', py: '170px', delay: '0.92s', sizeClass: 'h-2 w-2' },
  { px: '-75px', py: '-210px', delay: '0.58s', sizeClass: 'h-1.5 w-1.5' },
  { px: '80px', py: '205px', delay: '0.22s', sizeClass: 'h-2 w-2' },
  { px: '-185px', py: '60px', delay: '0.68s', sizeClass: 'h-1.5 w-1.5' },
  { px: '185px', py: '65px', delay: '0.15s', sizeClass: 'h-2 w-2' },
];

const SHARD_ANGLES = [18, 74, 136, 198, 252, 314] as const;

function isLowSpecDevice(): boolean {
  if (typeof navigator === 'undefined') {
    return false;
  }
  const cores = navigator.hardwareConcurrency ?? 4;
  const mem = (navigator as unknown as { deviceMemory?: number }).deviceMemory ?? 4;
  return cores <= 2 || mem <= 2;
}

export interface CinematicCardOpeningOverlayProps {
  opening: {
    result: UnlockResult<DinosaurMetadata>;
    recovered: boolean;
  };
}

export function CinematicCardOpeningOverlay({
  opening,
}: CinematicCardOpeningOverlayProps) {
  const { controller, state } = useApp();
  const { dictionary, locale, preferences } = state;
  const { disableMotion, effectsEnabled } = useMotionPreferences(preferences);
  const { result, recovered } = opening;
  const spec = getRarityOpeningSpec(result.card.rarity);
  const audio = controller.getAudio();

  const webglProbe = useMemo(() => probeWebGLCapabilities(), []);
  const impactProfile = useMemo(
    () => getDinosaurImpactProfile(result.card.rarity),
    [result.card.rarity],
  );
  const useImpact3D =
    Boolean(impactProfile) &&
    !recovered &&
    !disableMotion &&
    effectsEnabled &&
    webglProbe.supported;
  const shouldUseLegendaryVideo =
    useImpact3D && result.card.rarity === 'legendary';
  const useMythic3D =
    !useImpact3D &&
    result.card.rarity === 'mythic' &&
    !recovered &&
    !disableMotion &&
    effectsEnabled &&
    webglProbe.supported;
  const useAny3D = useImpact3D || useMythic3D;

  const initialPhase: OpeningSequencePhase =
    recovered || disableMotion ? 'result' : 'start';
  const [phase, setPhase] = useState<OpeningSequencePhase>(initialPhase);
  const [impactPhase, setImpactPhase] = useState<DinosaurImpactPhase>(
    recovered || disableMotion ? 'result' : 'sky',
  );
  const [impactRevealStage, setImpactRevealStage] =
    useState<DinosaurImpactRevealStage>('dissipate');
  const [qualityTier, setQualityTier] = useState<OpeningQualityTier>('high');

  // Legendary Video -> Three.js Crater Handoff pipeline state
  const [videoStage, setVideoStage] = useState<LegendaryVideoStage>(() =>
    shouldUseLegendaryVideo ? 'preparing' : 'inactive',
  );
  const [videoSrc] = useState<string>(() => getCachedLegendaryVideoSrc());
  const [prepareHandoff3D, setPrepareHandoff3D] = useState(false);
  const [handoffSceneReady, setHandoffSceneReady] = useState(false);
  const [mutedFallbackAudio, setMutedFallbackAudio] = useState(false);

  // Mythic Apocalypse Video -> Three.js Crater Handoff pipeline state (independent of Legendary)
  const [mythicVideoStage, setMythicVideoStage] =
    useState<MythicApocalypseVideoStage>(() =>
      useMythic3D ? 'preparing' : 'inactive',
    );
  const [mythicVideoSrc] = useState<string>(() => getCachedMythicVideoSrc());
  const [prepareMythicHandoff3D, setPrepareMythicHandoff3D] = useState(false);
  const [mythicHandoffSceneReady, setMythicHandoffSceneReady] = useState(false);
  const [mythicMutedFallbackAudio, setMythicMutedFallbackAudio] = useState(false);
  const [mythicRevealStage, setMythicRevealStage] =
    useState<MythicApocalypseRevealStage>('crater-focus');

  const hasVideoBrandIntro =
    (shouldUseLegendaryVideo || useMythic3D) &&
    !recovered &&
    !disableMotion;
  const [brandIntroStage, setBrandIntroStage] = useState<
    'active' | 'fading' | 'done'
  >(() => (hasVideoBrandIntro ? 'active' : 'done'));
  const brandIntroStageRef = useRef(brandIntroStage);
  brandIntroStageRef.current = brandIntroStage;

  const timersRef = useRef<number[]>([]);
  const brandIntroTimersRef = useRef<number[]>([]);
  const videoTimersRef = useRef<number[]>([]);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const videoStageRef = useRef<LegendaryVideoStage>(videoStage);
  videoStageRef.current = videoStage;
  const handoffSceneReadyRef = useRef(handoffSceneReady);
  handoffSceneReadyRef.current = handoffSceneReady;
  const fallbackAudioCueRef = useRef({
    sky: false,
    meteor: false,
    descent: false,
    impact: false,
  });

  const mythicVideoTimersRef = useRef<number[]>([]);
  const mythicVideoRef = useRef<HTMLVideoElement | null>(null);
  const mythicVideoStageRef =
    useRef<MythicApocalypseVideoStage>(mythicVideoStage);
  mythicVideoStageRef.current = mythicVideoStage;
  const mythicHandoffSceneReadyRef = useRef(mythicHandoffSceneReady);
  mythicHandoffSceneReadyRef.current = mythicHandoffSceneReady;
  const mythicFallbackCueRef = useRef({
    eclipse: false,
    fracture: false,
    impact: false,
  });

  const mythicApocalypse3DRef = useRef<MythicApocalypseStage | null>(null);
  const stage3DRef = useRef<MythicObsidianStage | null>(null);
  const impact3DRef = useRef<DinosaurImpactStage | null>(null);
  const lowSpec = useMemo(() => isLowSpecDevice(), []);

  const clearVideoTimers = useCallback(() => {
    for (const id of videoTimersRef.current) {
      window.clearTimeout(id);
    }
    videoTimersRef.current = [];
  }, []);

  const stopAndReleaseVideoElement = useCallback(() => {
    const el = videoRef.current;
    if (!el) {
      return;
    }
    try {
      el.pause();
      el.removeAttribute('src');
      el.load();
    } catch {
      // Ignore media cleanup errors in constrained environments
    }
  }, []);

  const triggerVideoFallbackTo3D = useCallback(() => {
    if (
      videoStageRef.current === 'fallback-3d' ||
      videoStageRef.current === 'handed-off' ||
      videoStageRef.current === 'inactive'
    ) {
      return;
    }
    clearVideoTimers();
    stopAndReleaseVideoElement();
    setMutedFallbackAudio(false);
    setPrepareHandoff3D(false);
    setVideoStage('fallback-3d');
  }, [clearVideoTimers, stopAndReleaseVideoElement]);

  const clearBrandIntroTimers = useCallback(() => {
    for (const id of brandIntroTimersRef.current) {
      window.clearTimeout(id);
    }
    brandIntroTimersRef.current = [];
  }, []);

  // Preload legendary asset once in case user jumped straight to discovery
  useEffect(() => {
    if (!shouldUseLegendaryVideo) {
      return;
    }
    void preloadLegendaryImpactVideo();
  }, [shouldUseLegendaryVideo]);

  // Brief pre-video animated brand intro for Legendary & Mythic (never covers video action)
  useEffect(() => {
    clearBrandIntroTimers();
    if (!hasVideoBrandIntro) {
      brandIntroStageRef.current = 'done';
      setBrandIntroStage('done');
      return;
    }

    brandIntroStageRef.current = 'active';
    setBrandIntroStage('active');
    const totalMs = shouldUseLegendaryVideo
      ? OPENING_BRAND_INTRO_DURATION_MS.legendary
      : OPENING_BRAND_INTRO_DURATION_MS.mythic;
    const fadeMs = Math.max(240, totalMs - 280);

    const fadeTimer = window.setTimeout(() => {
      if (brandIntroStageRef.current === 'active') {
        brandIntroStageRef.current = 'fading';
        setBrandIntroStage('fading');
      }
    }, fadeMs);

    const doneTimer = window.setTimeout(() => {
      brandIntroStageRef.current = 'done';
      setBrandIntroStage('done');
    }, totalMs);

    brandIntroTimersRef.current = [fadeTimer, doneTimer];
    return () => {
      clearBrandIntroTimers();
    };
  }, [
    clearBrandIntroTimers,
    hasVideoBrandIntro,
    result.transactionId,
    shouldUseLegendaryVideo,
  ]);

  // Safety timeout while waiting for <video> initial frame readiness (starts after brand intro finishes)
  useEffect(() => {
    if (
      !shouldUseLegendaryVideo ||
      videoStage !== 'preparing' ||
      brandIntroStage !== 'done'
    ) {
      return;
    }
    const readyTimeout = window.setTimeout(() => {
      if (videoStageRef.current === 'preparing') {
        triggerVideoFallbackTo3D();
      }
    }, 4500);
    videoTimersRef.current.push(readyTimeout);
    return () => {
      window.clearTimeout(readyTimeout);
    };
  }, [
    brandIntroStage,
    shouldUseLegendaryVideo,
    triggerVideoFallbackTo3D,
    videoStage,
  ]);

  // Complete handoff once Three.js crater scene is compiled and ready
  useEffect(() => {
    if (videoStage === 'awaiting-3d' && handoffSceneReady) {
      setVideoStage('crossfading');
    }
  }, [handoffSceneReady, videoStage]);

  // Safety timeout if awaiting-3d stalls unexpectedly
  useEffect(() => {
    if (videoStage !== 'awaiting-3d') {
      return;
    }
    const waitTimer = window.setTimeout(() => {
      if (videoStageRef.current === 'awaiting-3d') {
        setVideoStage('crossfading');
      }
    }, 1600);
    return () => {
      window.clearTimeout(waitTimer);
    };
  }, [videoStage]);

  // Smooth opacity dissolve of video's paused final crater frame into live Three.js crater
  useEffect(() => {
    if (videoStage !== 'crossfading') {
      return;
    }
    setPhase('reveal');
    setImpactPhase('reveal');
    setImpactRevealStage('dissipate');

    const finishFadeTimer = window.setTimeout(() => {
      stopAndReleaseVideoElement();
      setVideoStage('handed-off');
    }, LEGENDARY_VIDEO_FADEOUT_MS + 40);

    return () => {
      window.clearTimeout(finishFadeTimer);
    };
  }, [stopAndReleaseVideoElement, videoStage]);

  // Unmount cleanup for video resources & timers
  useEffect(() => {
    return () => {
      clearVideoTimers();
      stopAndReleaseVideoElement();
    };
  }, [clearVideoTimers, stopAndReleaseVideoElement]);

  // --- MYTHIC APOCALYPSE VIDEO -> THREE.JS HANDOFF PIPELINE (INDEPENDENT OF LEGENDARY) ---
  const clearMythicVideoTimers = useCallback(() => {
    for (const id of mythicVideoTimersRef.current) {
      window.clearTimeout(id);
    }
    mythicVideoTimersRef.current = [];
  }, []);

  const stopAndReleaseMythicVideoElement = useCallback(() => {
    const el = mythicVideoRef.current;
    if (!el) {
      return;
    }
    try {
      el.pause();
      el.removeAttribute('src');
      el.load();
    } catch {
      // Ignore media cleanup errors
    }
  }, []);

  const triggerMythicFallbackToOld3D = useCallback(() => {
    if (
      mythicVideoStageRef.current === 'fallback-mythic-3d' ||
      mythicVideoStageRef.current === 'handed-off' ||
      mythicVideoStageRef.current === 'inactive'
    ) {
      return;
    }
    clearMythicVideoTimers();
    stopAndReleaseMythicVideoElement();
    setMythicMutedFallbackAudio(false);
    setPrepareMythicHandoff3D(false);
    setMythicVideoStage('fallback-mythic-3d');
  }, [clearMythicVideoTimers, stopAndReleaseMythicVideoElement]);

  useEffect(() => {
    if (!useMythic3D) {
      return;
    }
    void preloadMythicApocalypseVideo();
  }, [useMythic3D]);

  useEffect(() => {
    if (
      !useMythic3D ||
      mythicVideoStage !== 'preparing' ||
      brandIntroStage !== 'done'
    ) {
      return;
    }
    const readyTimeout = window.setTimeout(() => {
      if (mythicVideoStageRef.current === 'preparing') {
        triggerMythicFallbackToOld3D();
      }
    }, 4500);
    mythicVideoTimersRef.current.push(readyTimeout);
    return () => {
      window.clearTimeout(readyTimeout);
    };
  }, [
    brandIntroStage,
    mythicVideoStage,
    triggerMythicFallbackToOld3D,
    useMythic3D,
  ]);

  useEffect(() => {
    if (mythicVideoStage === 'awaiting-3d' && mythicHandoffSceneReady) {
      setMythicVideoStage('crossfading');
    }
  }, [mythicHandoffSceneReady, mythicVideoStage]);

  useEffect(() => {
    if (mythicVideoStage !== 'awaiting-3d') {
      return;
    }
    const waitTimer = window.setTimeout(() => {
      if (mythicVideoStageRef.current === 'awaiting-3d') {
        setMythicVideoStage('crossfading');
      }
    }, 1600);
    return () => {
      window.clearTimeout(waitTimer);
    };
  }, [mythicVideoStage]);

  useEffect(() => {
    if (mythicVideoStage !== 'crossfading') {
      return;
    }
    setPhase('reveal');
    setMythicRevealStage('crater-focus');

    const finishFadeTimer = window.setTimeout(() => {
      stopAndReleaseMythicVideoElement();
      setMythicVideoStage('handed-off');
    }, MYTHIC_VIDEO_FADEOUT_MS + 40);

    return () => {
      window.clearTimeout(finishFadeTimer);
    };
  }, [mythicVideoStage, stopAndReleaseMythicVideoElement]);

  useEffect(() => {
    return () => {
      clearMythicVideoTimers();
      stopAndReleaseMythicVideoElement();
    };
  }, [clearMythicVideoTimers, stopAndReleaseMythicVideoElement]);

  // Dinosaur Impact 3D Stage phase callbacks (Legendary full fallback + crater handoff reveal)
  const handleImpactPhaseChange = useCallback(
    (nextImpactPhase: DinosaurImpactPhase) => {
      const isVideoFallbackMode =
        !shouldUseLegendaryVideo || videoStageRef.current === 'fallback-3d';
      setImpactPhase(nextImpactPhase);
      if (nextImpactPhase === 'sky') {
        setPhase('start');
        setImpactRevealStage('dissipate');
        controller.setDiscoveryOpeningCanDismiss(false);
        if (isVideoFallbackMode) {
          audio.playImpactSky(
            impactProfile ? impactProfile.timings.skyEndSec * 1000 : 1850,
          );
        }
      } else if (nextImpactPhase === 'meteor') {
        setPhase('rarity');
        if (isVideoFallbackMode) {
          const meteorMs = impactProfile
            ? (impactProfile.timings.meteorEndSec -
                impactProfile.timings.skyEndSec) *
              1000
            : 2500;
          audio.playImpactMeteorEntry(result.card.rarity, meteorMs);
        }
      } else if (nextImpactPhase === 'descent') {
        setPhase('rarity');
        if (isVideoFallbackMode) {
          const descentMs = impactProfile
            ? (impactProfile.timings.descentEndSec -
                impactProfile.timings.meteorEndSec) *
              1000
            : 1900;
          audio.playImpactDescent(result.card.rarity, descentMs);
        }
      } else if (nextImpactPhase === 'impact') {
        setPhase('rarity');
        if (isVideoFallbackMode) {
          audio.playImpactStrike(result.card.rarity);
        }
      } else if (nextImpactPhase === 'reveal') {
        setPhase('reveal');
        setImpactRevealStage('dissipate');
      } else if (nextImpactPhase === 'result') {
        setPhase('result');
        controller.setDiscoveryOpeningCanDismiss(true);
      }
    },
    [
      audio,
      controller,
      impactProfile,
      result.card.rarity,
      shouldUseLegendaryVideo,
    ],
  );

  const handleImpactRevealStageChange = useCallback(
    (nextRevealStage: DinosaurImpactRevealStage) => {
      setImpactRevealStage(nextRevealStage);
      if (nextRevealStage === 'materialize') {
        audio.playImpactRevealAwaken(result.card.rarity);
      } else if (nextRevealStage === 'present') {
        audio.playDiscoveryReveal(result.isNew, result.card.rarity);
      }
    },
    [audio, result.card.rarity, result.isNew],
  );

  const handleHandoffSceneReady = useCallback(() => {
    handoffSceneReadyRef.current = true;
    setHandoffSceneReady(true);
  }, []);

  // Mythic 3D Stage phase callbacks
  const handle3DPhaseChange = useCallback(
    (nextPhase: MythicStagePhase) => {
      setPhase(nextPhase);
      if (nextPhase === 'start') {
        controller.setDiscoveryOpeningCanDismiss(false);
        audio.playOpeningStart();
      } else if (nextPhase === 'rarity') {
        audio.playEnergyBuildup('mythic', 2270);
      } else if (nextPhase === 'reveal') {
        audio.playDiscoveryReveal(result.isNew, 'mythic');
      } else if (nextPhase === 'result') {
        controller.setDiscoveryOpeningCanDismiss(true);
      }
    },
    [audio, controller, result.isNew],
  );

  const handle3DFallbackToResult = useCallback(() => {
    clearVideoTimers();
    stopAndReleaseVideoElement();
    clearMythicVideoTimers();
    stopAndReleaseMythicVideoElement();
    if (shouldUseLegendaryVideo) {
      setVideoStage('handed-off');
    }
    if (useMythic3D) {
      setMythicVideoStage('handed-off');
    }
    setImpactPhase('result');
    setPhase('result');
    controller.setDiscoveryOpeningCanDismiss(true);
    audio.playDiscoveryReveal(result.isNew, result.card.rarity);
  }, [
    audio,
    clearMythicVideoTimers,
    clearVideoTimers,
    controller,
    result.card.rarity,
    result.isNew,
    shouldUseLegendaryVideo,
    stopAndReleaseMythicVideoElement,
    stopAndReleaseVideoElement,
    useMythic3D,
  ]);

  const handle3DCardHandoffReady = useCallback(() => {
    setImpactPhase('result');
    setPhase('result');
    controller.setDiscoveryOpeningCanDismiss(true);
  }, [controller]);

  const handleMythicHandoffSceneReady = useCallback(() => {
    mythicHandoffSceneReadyRef.current = true;
    setMythicHandoffSceneReady(true);
  }, []);

  const handleMythicRevealStageChange = useCallback(
    (nextStage: MythicApocalypseRevealStage) => {
      setMythicRevealStage(nextStage);
      if (nextStage === 'silhouette') {
        audio.playMythicMaterializeResonance();
      } else if (nextStage === 'pulse') {
        audio.playMythicApocalypseFanfare(result.isNew);
      } else if (nextStage === 'result') {
        setPhase('result');
        controller.setDiscoveryOpeningCanDismiss(true);
      }
    },
    [audio, controller, result.isNew],
  );

  const handleMythicVideoReadyToPlay = useCallback(() => {
    if (
      mythicVideoStageRef.current !== 'preparing' ||
      brandIntroStageRef.current !== 'done'
    ) {
      return;
    }
    const videoEl = mythicVideoRef.current;
    if (!videoEl) {
      triggerMythicFallbackToOld3D();
      return;
    }
    controller.setDiscoveryOpeningCanDismiss(false);
    videoEl.muted = !preferences.soundEnabled;
    const playPromise = videoEl.play();
    if (playPromise && typeof playPromise.then === 'function') {
      playPromise
        .then(() => {
          if (mythicVideoStageRef.current === 'preparing') {
            setMythicVideoStage('playing');
          }
        })
        .catch(() => {
          videoEl.muted = true;
          const retryPromise = videoEl.play();
          if (retryPromise && typeof retryPromise.then === 'function') {
            retryPromise
              .then(() => {
                if (mythicVideoStageRef.current === 'preparing') {
                  if (preferences.soundEnabled) {
                    setMythicMutedFallbackAudio(true);
                  }
                  setMythicVideoStage('playing');
                }
              })
              .catch(() => {
                triggerMythicFallbackToOld3D();
              });
          } else {
            triggerMythicFallbackToOld3D();
          }
        });
    } else {
      setMythicVideoStage('playing');
    }
  }, [controller, preferences.soundEnabled, triggerMythicFallbackToOld3D]);

  const beginMythicCraterHandoff = useCallback(
    (videoEl: HTMLVideoElement | null) => {
      if (
        mythicVideoStageRef.current !== 'playing' &&
        mythicVideoStageRef.current !== 'preparing'
      ) {
        return;
      }
      if (videoEl) {
        try {
          videoEl.pause();
        } catch {
          // Ignore pause failure
        }
      }
      setPrepareMythicHandoff3D(true);
      setMythicVideoStage(
        mythicHandoffSceneReadyRef.current ? 'crossfading' : 'awaiting-3d',
      );
    },
    [],
  );

  const handleMythicVideoTimeUpdate = useCallback(() => {
    const videoEl = mythicVideoRef.current;
    if (!videoEl || mythicVideoStageRef.current !== 'playing') {
      return;
    }
    const currentTime = videoEl.currentTime;

    if (
      currentTime >= MYTHIC_VIDEO_HANDOFF_PREPARE_SEC &&
      !prepareMythicHandoff3D
    ) {
      setPrepareMythicHandoff3D(true);
    }

    if (mythicMutedFallbackAudio && preferences.soundEnabled) {
      const cues = mythicFallbackCueRef.current;
      if (!cues.eclipse && currentTime >= 0.05) {
        cues.eclipse = true;
        audio.playMythicEclipseHum(1950);
      } else if (!cues.fracture && currentTime >= 2.0) {
        cues.fracture = true;
        audio.playMythicSkyFracture(2900);
      } else if (!cues.impact && currentTime >= 5.1) {
        cues.impact = true;
        audio.playMythicApocalypseImpact();
      }
    }

    const dur =
      Number.isFinite(videoEl.duration) && videoEl.duration > 0
        ? videoEl.duration
        : MYTHIC_VIDEO_DURATION_SEC;
    if (dur - currentTime <= 0.08) {
      beginMythicCraterHandoff(videoEl);
    }
  }, [
    audio,
    beginMythicCraterHandoff,
    mythicMutedFallbackAudio,
    preferences.soundEnabled,
    prepareMythicHandoff3D,
  ]);

  const handleMythicVideoEnded = useCallback(() => {
    beginMythicCraterHandoff(mythicVideoRef.current);
  }, [beginMythicCraterHandoff]);

  // <video> playback & transition event handlers for Legendary impact
  const handleVideoReadyToPlay = useCallback(() => {
    if (
      videoStageRef.current !== 'preparing' ||
      brandIntroStageRef.current !== 'done'
    ) {
      return;
    }
    const videoEl = videoRef.current;
    if (!videoEl) {
      triggerVideoFallbackTo3D();
      return;
    }
    controller.setDiscoveryOpeningCanDismiss(false);
    videoEl.muted = !preferences.soundEnabled;
    const playPromise = videoEl.play();
    if (playPromise && typeof playPromise.then === 'function') {
      playPromise
        .then(() => {
          if (videoStageRef.current === 'preparing') {
            setVideoStage('playing');
          }
        })
        .catch(() => {
          // Strict mobile WebView blocked unmuted autoplay: retry muted with procedural audio sync
          videoEl.muted = true;
          const retryPromise = videoEl.play();
          if (retryPromise && typeof retryPromise.then === 'function') {
            retryPromise
              .then(() => {
                if (videoStageRef.current === 'preparing') {
                  if (preferences.soundEnabled) {
                    setMutedFallbackAudio(true);
                  }
                  setVideoStage('playing');
                }
              })
              .catch(() => {
                triggerVideoFallbackTo3D();
              });
          } else {
            triggerVideoFallbackTo3D();
          }
        });
    } else {
      setVideoStage('playing');
    }
  }, [controller, preferences.soundEnabled, triggerVideoFallbackTo3D]);

  // Trigger buffered Legendary / Mythic video playback immediately once pre-video brand intro finishes
  useEffect(() => {
    if (brandIntroStage !== 'done') {
      return;
    }
    if (
      shouldUseLegendaryVideo &&
      videoStageRef.current === 'preparing' &&
      videoRef.current &&
      videoRef.current.readyState >= 2
    ) {
      handleVideoReadyToPlay();
    }
    if (
      useMythic3D &&
      mythicVideoStageRef.current === 'preparing' &&
      mythicVideoRef.current &&
      mythicVideoRef.current.readyState >= 2
    ) {
      handleMythicVideoReadyToPlay();
    }
  }, [
    brandIntroStage,
    handleMythicVideoReadyToPlay,
    handleVideoReadyToPlay,
    shouldUseLegendaryVideo,
    useMythic3D,
  ]);

  const beginCraterHandoff = useCallback((videoEl: HTMLVideoElement | null) => {
    if (
      videoStageRef.current !== 'playing' &&
      videoStageRef.current !== 'preparing'
    ) {
      return;
    }
    if (videoEl) {
      try {
        videoEl.pause();
      } catch {
        // Ignore pause failure
      }
    }
    setPrepareHandoff3D(true);
    setVideoStage(
      handoffSceneReadyRef.current ? 'crossfading' : 'awaiting-3d',
    );
  }, []);

  const handleVideoTimeUpdate = useCallback(() => {
    const videoEl = videoRef.current;
    if (!videoEl || videoStageRef.current !== 'playing') {
      return;
    }
    const currentTime = videoEl.currentTime;

    if (currentTime >= LEGENDARY_VIDEO_HANDOFF_PREPARE_SEC && !prepareHandoff3D) {
      setPrepareHandoff3D(true);
    }

    if (mutedFallbackAudio && preferences.soundEnabled) {
      const cues = fallbackAudioCueRef.current;
      if (!cues.sky && currentTime >= 0.05) {
        cues.sky = true;
        audio.playImpactSky(1400);
      } else if (!cues.meteor && currentTime >= 1.2) {
        cues.meteor = true;
        audio.playImpactMeteorEntry('legendary', 2100);
      } else if (!cues.descent && currentTime >= 3.2) {
        cues.descent = true;
        audio.playImpactDescent('legendary', 1600);
      } else if (!cues.impact && currentTime >= 4.75) {
        cues.impact = true;
        audio.playImpactStrike('legendary');
      }
    }

    const dur =
      Number.isFinite(videoEl.duration) && videoEl.duration > 0
        ? videoEl.duration
        : LEGENDARY_VIDEO_DURATION_SEC;
    if (dur - currentTime <= 0.08) {
      beginCraterHandoff(videoEl);
    }
  }, [
    audio,
    beginCraterHandoff,
    mutedFallbackAudio,
    preferences.soundEnabled,
    prepareHandoff3D,
  ]);

  const handleVideoEnded = useCallback(() => {
    beginCraterHandoff(videoRef.current);
  }, [beginCraterHandoff]);

  // Standard timer choreography (used when recovered, reducedMotion, or non-3D fallback/other rarities)
  useEffect(() => {
    if (useAny3D) {
      return () => {
        audio.stopOpeningAudio();
      };
    }

    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];

    if (recovered || disableMotion) {
      setPhase('result');
      controller.setDiscoveryOpeningCanDismiss(true);
      if (recovered && !disableMotion) {
        audio.playDiscoveryReveal(result.isNew, result.card.rarity);
      }
      return () => {
        audio.stopOpeningAudio();
      };
    }

    setPhase('start');
    controller.setDiscoveryOpeningCanDismiss(false);
    audio.playOpeningStart();

    const t1 = spec.timings.phase1StartMs;
    const t2 = t1 + spec.timings.phase2RarityMs;
    const t3 = t2 + spec.timings.phase3RevealMs;

    const rarityTimer = window.setTimeout(() => {
      setPhase('rarity');
      audio.playEnergyBuildup(result.card.rarity, spec.timings.phase2RarityMs);
    }, t1);

    const revealTimer = window.setTimeout(() => {
      setPhase('reveal');
      audio.playDiscoveryReveal(result.isNew, result.card.rarity);
    }, t2);

    const resultTimer = window.setTimeout(() => {
      setPhase('result');
      controller.setDiscoveryOpeningCanDismiss(true);
    }, t3);

    timersRef.current = [rarityTimer, revealTimer, resultTimer];

    return () => {
      for (const id of timersRef.current) {
        window.clearTimeout(id);
      }
      timersRef.current = [];
      audio.stopOpeningAudio();
    };
  }, [
    audio,
    controller,
    disableMotion,
    recovered,
    result.card.id,
    result.card.rarity,
    result.isNew,
    result.transactionId,
    spec.timings.phase1StartMs,
    spec.timings.phase2RarityMs,
    spec.timings.phase3RevealMs,
    useAny3D,
  ]);

  const handleSkipToResult = () => {
    if (phase === 'result') {
      return;
    }
    if (!useAny3D && phase !== 'reveal') {
      return;
    }
    clearBrandIntroTimers();
    brandIntroStageRef.current = 'done';
    setBrandIntroStage('done');
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
    clearVideoTimers();
    stopAndReleaseVideoElement();
    clearMythicVideoTimers();
    stopAndReleaseMythicVideoElement();
    if (shouldUseLegendaryVideo) {
      setVideoStage('handed-off');
    }
    if (useMythic3D) {
      setMythicVideoStage('handed-off');
    }
    audio.stopOpeningAudio();
    impact3DRef.current?.skipToResult();
    mythicApocalypse3DRef.current?.skipToResult();
    stage3DRef.current?.skipToResult();
    setImpactPhase('result');
    setPhase('result');
    controller.setDiscoveryOpeningCanDismiss(true);
  };

  const handleContinue = () => {
    if (phase !== 'result') {
      return;
    }
    void controller.acknowledgeDiscoveryOpening();
  };

  const handleInspectSpecimen = async () => {
    if (phase !== 'result') {
      return;
    }
    const cardId = result.card.id;
    await controller.acknowledgeDiscoveryOpening();
    controller.openSpecimenDetail(cardId);
  };

  const commonName =
    result.card.metadata.commonName[locale] ??
    result.card.metadata.commonName.es;
  const formattedNumber = String(result.card.cardNumber).padStart(3, '0');
  const rarityLabel = dictionary.rarities[result.card.rarity];
  const materialLabel = spec.materialLabel[locale] ?? spec.materialLabel.es;

  const activeParticlesCount = lowSpec
    ? Math.min(6, spec.particleCount)
    : spec.particleCount;
  const particles = CONVERGING_PARTICLES.slice(0, activeParticlesCount);

  const shouldShake =
    !useAny3D &&
    phase === 'rarity' &&
    !disableMotion &&
    effectsEnabled &&
    !lowSpec &&
    spec.shakeAmplitudePx > 0;

  const canSkipOpening = useAny3D ? phase !== 'result' : phase === 'reveal';

  const isVideoFallbackFull3D =
    !shouldUseLegendaryVideo || videoStage === 'fallback-3d';
  const isLegendaryVideoLayerMounted =
    shouldUseLegendaryVideo &&
    phase !== 'result' &&
    (videoStage === 'preparing' ||
      videoStage === 'playing' ||
      videoStage === 'awaiting-3d' ||
      videoStage === 'crossfading');
  const isLegendaryVideoBlockingHud =
    isLegendaryVideoLayerMounted && videoStage !== 'crossfading';
  const shouldMountImpact3D =
    useImpact3D &&
    Boolean(impactProfile) &&
    (isVideoFallbackFull3D ||
      prepareHandoff3D ||
      videoStage === 'awaiting-3d' ||
      videoStage === 'crossfading' ||
      videoStage === 'handed-off');
  const impactStartMode = isVideoFallbackFull3D ? 'full' : 'crater-handoff';
  const impactHandoffHold =
    !isVideoFallbackFull3D &&
    videoStage !== 'crossfading' &&
    videoStage !== 'handed-off';

  // Mythic Apocalypse Video + Three.js Handoff vs Old Mythic 3D Fallback
  const isMythicApocalypseFallbackOld3D =
    mythicVideoStage === 'fallback-mythic-3d';
  const isMythicVideoLayerMounted =
    useMythic3D &&
    phase !== 'result' &&
    (mythicVideoStage === 'preparing' ||
      mythicVideoStage === 'playing' ||
      mythicVideoStage === 'awaiting-3d' ||
      mythicVideoStage === 'crossfading');
  const isMythicVideoBlockingHud =
    isMythicVideoLayerMounted && mythicVideoStage !== 'crossfading';
  const shouldMountMythicApocalypse3D =
    useMythic3D &&
    !isMythicApocalypseFallbackOld3D &&
    (prepareMythicHandoff3D ||
      mythicVideoStage === 'awaiting-3d' ||
      mythicVideoStage === 'crossfading' ||
      mythicVideoStage === 'handed-off');
  const shouldMountOldMythicFallback3D =
    useMythic3D && isMythicApocalypseFallbackOld3D;
  const mythicApocalypseHandoffHold =
    mythicVideoStage !== 'crossfading' && mythicVideoStage !== 'handed-off';
  const isAnyVideoBlockingHud =
    isLegendaryVideoBlockingHud || isMythicVideoBlockingHud;

  const isBrandIntroOverlayVisible =
    hasVideoBrandIntro &&
    brandIntroStage !== 'done' &&
    phase !== 'result' &&
    videoStage !== 'fallback-3d' &&
    mythicVideoStage !== 'fallback-mythic-3d';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={dictionary.discover.openingChamberLabel}
      data-opening-phase={phase}
      data-impact-phase={useImpact3D ? impactPhase : undefined}
      data-impact-reveal-stage={
        useImpact3D && impactPhase === 'reveal' ? impactRevealStage : undefined
      }
      data-opening-rarity={result.card.rarity}
      data-opening-engine={
        useAny3D
          ? shouldUseLegendaryVideo && videoStage !== 'fallback-3d'
            ? 'legendary-video-webgl3d'
            : useMythic3D && !isMythicApocalypseFallbackOld3D
              ? 'mythic-apocalypse-video-webgl3d'
              : 'webgl-3d'
          : '2d-stage'
      }
      data-legendary-video-stage={
        shouldUseLegendaryVideo ? videoStage : undefined
      }
      data-mythic-video-stage={useMythic3D ? mythicVideoStage : undefined}
      data-mythic-reveal-stage={
        useMythic3D && !isMythicApocalypseFallbackOld3D && phase === 'reveal'
          ? mythicRevealStage
          : undefined
      }
      data-opening-quality={useAny3D ? qualityTier : undefined}
      className="fixed inset-0 z-50 flex h-[100dvh] flex-col justify-between overflow-hidden bg-[#04060d] text-[#F4F1EA] pt-safe pb-safe select-none"
    >
      {/* Layer 0: True Three.js + WebGL2 3D Stage (Legendary, Mythic Apocalypse Handoff, or Mythic Old Fallback) */}
      {shouldMountImpact3D && impactProfile ? (
        <Suspense
          fallback={
            <div
              aria-hidden="true"
              className="fixed inset-0 z-0 bg-[#04060d]"
            />
          }
        >
          <LazyDinosaurImpactStage3D
            card={result.card}
            locale={locale}
            rarityLabel={rarityLabel}
            profile={impactProfile}
            startMode={impactStartMode}
            handoffHold={impactHandoffHold}
            stageRef={impact3DRef}
            onPhaseChange={handleImpactPhaseChange}
            onRevealStageChange={handleImpactRevealStageChange}
            onHandoffSceneReady={handleHandoffSceneReady}
            onCardHandoffReady={handle3DCardHandoffReady}
            onFallbackToResult={handle3DFallbackToResult}
            onQualityTierChange={setQualityTier}
          />
        </Suspense>
      ) : shouldMountMythicApocalypse3D ? (
        <Suspense
          fallback={
            <div
              aria-hidden="true"
              className="fixed inset-0 z-0 bg-[#07080b]"
            />
          }
        >
          <LazyMythicApocalypseStage3D
            card={result.card}
            locale={locale}
            rarityLabel={rarityLabel}
            startMode="mythic-crater-handoff"
            handoffHold={mythicApocalypseHandoffHold}
            stageRef={mythicApocalypse3DRef}
            onRevealStageChange={handleMythicRevealStageChange}
            onHandoffSceneReady={handleMythicHandoffSceneReady}
            onCardHandoffReady={handle3DCardHandoffReady}
            onFallbackToResult={handle3DFallbackToResult}
            onQualityTierChange={setQualityTier}
          />
        </Suspense>
      ) : shouldMountOldMythicFallback3D ? (
        <Suspense
          fallback={
            <div
              aria-hidden="true"
              className="fixed inset-0 z-0 bg-[#040205]"
            />
          }
        >
          <LazyMythicOpeningStage3D
            card={result.card}
            locale={locale}
            rarityLabel={rarityLabel}
            stageRef={stage3DRef}
            onPhaseChange={handle3DPhaseChange}
            onCardHandoffReady={handle3DCardHandoffReady}
            onFallbackToResult={handle3DFallbackToResult}
            onQualityTierChange={setQualityTier}
          />
        </Suspense>
      ) : useMythic3D ? (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-0 bg-[#07080b]"
        />
      ) : (
        <>
          <div
            aria-hidden="true"
            className={`pointer-events-none fixed inset-0 transition-opacity duration-700 ${
              phase === 'start'
                ? 'bg-[radial-gradient(circle_at_50%_46%,rgba(245,158,11,0.1)_0%,rgba(12,15,22,0.96)_46%,#030406_100%)]'
                : spec.chamberGradientClass
            }`}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 opacity-20"
            style={{
              backgroundImage:
                'repeating-linear-gradient(180deg, transparent 0px, transparent 54px, rgba(148,163,184,0.08) 55px, transparent 56px)',
            }}
          />
          {phase === 'reveal' && !disableMotion && effectsEnabled && (
            <motion.div
              aria-hidden="true"
              initial={{ opacity: 0.95 }}
              animate={{ opacity: 0 }}
              transition={{ duration: 0.72, ease: 'easeOut' }}
              className={`pointer-events-none fixed inset-0 z-40 ${spec.flashOverlayClass}`}
            />
          )}
        </>
      )}

      {/* Layer 1: Fullscreen Vertical 9:16 Legendary Meteor-Impact Video (with seamless final-frame cross-dissolve into Three.js) */}
      {isLegendaryVideoLayerMounted && (
        <div
          aria-hidden="true"
          style={{ transitionDuration: `${LEGENDARY_VIDEO_FADEOUT_MS}ms` }}
          className={`pointer-events-none fixed inset-0 z-10 overflow-hidden bg-[#04060d] transition-opacity ease-out ${
            videoStage === 'crossfading' ? 'opacity-0' : 'opacity-100'
          }`}
        >
          <video
            ref={videoRef}
            src={videoSrc}
            playsInline
            preload="auto"
            disablePictureInPicture
            controls={false}
            muted={!preferences.soundEnabled}
            onLoadedData={handleVideoReadyToPlay}
            onCanPlay={handleVideoReadyToPlay}
            onTimeUpdate={handleVideoTimeUpdate}
            onEnded={handleVideoEnded}
            onError={triggerVideoFallbackTo3D}
            className="h-full w-full object-cover object-center"
          />
        </div>
      )}

      {/* Layer 1B: Fullscreen Vertical 9:16 Mythic Apocalypse Video (Eclipse -> Fracture -> Obsidian Meteor -> Impact -> Three.js Crater) */}
      {isMythicVideoLayerMounted && (
        <div
          aria-hidden="true"
          style={{ transitionDuration: `${MYTHIC_VIDEO_FADEOUT_MS}ms` }}
          className={`pointer-events-none fixed inset-0 z-10 overflow-hidden bg-[#07080b] transition-opacity ease-out ${
            mythicVideoStage === 'crossfading' ? 'opacity-0' : 'opacity-100'
          }`}
        >
          <video
            ref={mythicVideoRef}
            src={mythicVideoSrc}
            playsInline
            preload="auto"
            disablePictureInPicture
            controls={false}
            muted={!preferences.soundEnabled}
            onLoadedData={handleMythicVideoReadyToPlay}
            onCanPlay={handleMythicVideoReadyToPlay}
            onTimeUpdate={handleMythicVideoTimeUpdate}
            onEnded={handleMythicVideoEnded}
            onError={triggerMythicFallbackToOld3D}
            className="h-full w-full object-cover object-center"
          />
        </div>
      )}

      {/* Layer 1C: Pre-video Animated Brand Logo Intro (Legendary Gold / Mythic Crimson-RoseGold) */}
      {isBrandIntroOverlayVisible && (
        <div
          aria-hidden="true"
          style={{ transitionDuration: '280ms' }}
          className={`pointer-events-none fixed inset-0 z-30 flex items-center justify-center transition-opacity ease-out ${
            useMythic3D ? 'bg-[#07080b]' : 'bg-[#04060d]'
          } ${brandIntroStage === 'fading' ? 'opacity-0' : 'opacity-100'}`}
        >
          <OpeningBrandIntro
            theme={useMythic3D ? 'mythic' : 'legendary'}
            effectsEnabled={effectsEnabled}
            disableMotion={disableMotion}
            fadingOut={brandIntroStage === 'fading'}
            lowSpec={lowSpec}
          />
        </div>
      )}

      {/* Subtle dark readability scrim in Result phase when resting over 3D chamber */}
      {useAny3D && phase === 'result' && (
        <motion.div
          aria-hidden="true"
          initial={disableMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: disableMotion ? 0.01 : 0.65, ease: 'easeOut' }}
          className="pointer-events-none fixed inset-0 z-10 bg-[radial-gradient(circle_at_50%_45%,rgba(12,8,4,0.44)_0%,rgba(4,4,8,0.84)_78%)]"
        />
      )}

      {/* Top Chamber / Result Status Bar (No backdrop-filter over WebGL; hides chamber label during fullscreen video or brand intro) */}
      <div className="relative z-40 mx-auto flex w-full max-w-2xl shrink-0 items-center justify-between gap-3 px-4 pt-3 pb-1 min-h-[48px]">
        {phase === 'result' ? (
          <motion.div
            initial={disableMotion ? false : { opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: disableMotion ? 0.01 : 0.28, ease: 'easeOut' }}
            className="flex w-full items-center justify-between gap-2"
          >
            <div className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold tracking-wider min-w-0">
              {result.isNew ? (
                <>
                  <CheckCircle2
                    className="h-4 w-4 sm:h-5 sm:w-5 shrink-0 text-emerald-400"
                    aria-hidden="true"
                  />
                  <span className="truncate text-emerald-300">
                    {dictionary.discover.openingNewBanner}
                  </span>
                </>
              ) : (
                <>
                  <CopyCheck
                    className="h-4 w-4 sm:h-5 sm:w-5 shrink-0 text-amber-400"
                    aria-hidden="true"
                  />
                  <span className="truncate text-amber-300">
                    {dictionary.discover.openingDuplicateBanner}
                  </span>
                </>
              )}
            </div>
            <div className="flex items-center gap-1.5 font-mono text-[11px] tabular-nums text-slate-300 shrink-0">
              <span>
                {dictionary.discover.openingCatalogNumber.replace(
                  '{number}',
                  formattedNumber,
                )}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {dictionary.discover.openingTotalCopies.replace(
                  '{count}',
                  String(result.totalOwnedCount),
                )}
              </span>
            </div>
          </motion.div>
        ) : (
          <>
            {!isAnyVideoBlockingHud && !isBrandIntroOverlayVisible ? (
              <span className="text-[11px] font-medium tracking-[0.18em] uppercase text-slate-400">
                {dictionary.discover.openingChamberLabel}
              </span>
            ) : (
              <span aria-hidden="true" />
            )}

            {canSkipOpening ? (
              <button
                type="button"
                onClick={handleSkipToResult}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-700/80 bg-black/75 px-3.5 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:border-slate-500 hover:text-white focus-visible:outline-2 focus-visible:outline-amber-400"
              >
                <FastForward className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{dictionary.discover.openingSkipButton}</span>
              </button>
            ) : (
              <span className="h-10" aria-hidden="true" />
            )}
          </>
        )}
      </div>

      {/* Center Stage (flex-1 min-h-0 so bottom action buttons stay permanently fixed above Android nav bar) */}
      <div
        className={`relative z-20 mx-auto flex w-full max-w-2xl flex-1 min-h-0 flex-col items-center justify-center overflow-y-auto px-4 py-1 ${
          shouldShake ? 'dino-opening-shake' : ''
        }`}
        style={
          shouldShake
            ? ({ '--dino-shake': `${spec.shakeAmplitudePx}px` } as React.CSSProperties)
            : undefined
        }
      >
        {/* DINOSAUR IMPACT 3D HUD OVERLAYS (shown only in full 3D fallback, never over video) */}
        {useImpact3D &&
          isVideoFallbackFull3D &&
          (impactPhase === 'sky' ||
            impactPhase === 'meteor' ||
            impactPhase === 'descent' ||
            impactPhase === 'impact') && (
            <div className="pointer-events-none mt-auto mb-8 flex flex-col items-center text-center space-y-1.5">
              <p className="font-[family-name:var(--font-display)] text-lg font-bold tracking-wide text-[#F4F1EA] drop-shadow-[0_2px_10px_rgba(0,0,0,0.95)]">
                {impactPhase === 'sky'
                  ? dictionary.discover.openingImpactSkyHint
                  : impactPhase === 'meteor'
                    ? dictionary.discover.openingImpactMeteorHint
                    : impactPhase === 'descent'
                      ? dictionary.discover.openingImpactDescentHint
                      : `${rarityLabel} · ${materialLabel}`}
              </p>
              {(impactPhase === 'meteor' || impactPhase === 'descent') && (
                <p className="text-xs font-semibold tracking-wider uppercase text-amber-200/90 drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)]">
                  {rarityLabel} · {materialLabel}
                </p>
              )}
            </div>
          )}

        {useImpact3D &&
          impactPhase === 'reveal' &&
          impactRevealStage === 'present' && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.34, ease: 'easeOut' }}
              className="pointer-events-none mt-auto mb-5 flex flex-col items-center text-center space-y-1.5"
            >
              <span className="inline-flex items-center rounded-md border border-amber-400/55 bg-[#140e06]/90 px-3 py-1 text-[11px] font-bold tracking-[0.2em] uppercase text-amber-200 shadow-lg">
                {rarityLabel}
              </span>
              <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold text-[#F4F1EA] drop-shadow-[0_2px_12px_rgba(0,0,0,0.95)]">
                {commonName}
              </h2>
              <p className="text-xs italic text-slate-200/90 drop-shadow-[0_2px_10px_rgba(0,0,0,0.95)]">
                {result.card.metadata.scientificName}
              </p>
            </motion.div>
          )}

        {/* MYTHIC APOCALYPSE POST-VIDEO REVEAL TITLE HUD */}
        {useMythic3D &&
          !isMythicApocalypseFallbackOld3D &&
          phase === 'reveal' &&
          (mythicRevealStage === 'ascend' || mythicRevealStage === 'pulse') && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.34, ease: 'easeOut' }}
              className="pointer-events-none mt-auto mb-5 flex flex-col items-center text-center space-y-1.5"
            >
              <span className="inline-flex items-center rounded-md border border-rose-400/60 bg-[#190910]/90 px-3 py-1 text-[11px] font-bold tracking-[0.2em] uppercase text-rose-200 shadow-lg">
                {rarityLabel}
              </span>
              <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold text-[#F4F1EA] drop-shadow-[0_2px_12px_rgba(0,0,0,0.95)]">
                {commonName}
              </h2>
              <p className="text-xs italic text-rose-100/90 drop-shadow-[0_2px_10px_rgba(0,0,0,0.95)]">
                {result.card.metadata.scientificName}
              </p>
            </motion.div>
          )}

        {/* MYTHIC FALLBACK 3D STAGE HUD OVERLAYS (only when video falls back to MythicOpeningStage3D) */}
        {shouldMountOldMythicFallback3D &&
          (phase === 'start' || phase === 'rarity') && (
            <div className="pointer-events-none mt-auto mb-8 flex flex-col items-center text-center space-y-1.5">
              <p className="font-[family-name:var(--font-display)] text-lg font-bold tracking-wide text-[#F4F1EA] drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)]">
                {phase === 'start'
                  ? dictionary.discover.openingPhase1Hint
                  : `${rarityLabel} · ${materialLabel}`}
              </p>
              <p className="text-xs text-rose-200/85 drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]">
                {phase === 'start'
                  ? dictionary.discover.discoveringStage1
                  : dictionary.discover.openingPhase2Hint}
              </p>
            </div>
          )}

        {shouldMountOldMythicFallback3D && phase === 'reveal' && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.72, duration: 0.36 }}
            className="pointer-events-none mt-auto mb-6 flex flex-col items-center text-center space-y-1"
          >
            <p className="text-xs font-semibold tracking-widest uppercase text-rose-200 drop-shadow-[0_2px_10px_rgba(0,0,0,0.95)]">
              {rarityLabel} · {materialLabel}
            </p>
            <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold text-[#F4F1EA] drop-shadow-[0_2px_12px_rgba(0,0,0,0.95)]">
              {commonName}
            </h2>
          </motion.div>
        )}

        {/* LEGACY / STANDARD STAGE FOR NON-3D RARITIES */}
        {!useAny3D && phase === 'start' && (
          <div className="relative flex flex-col items-center justify-center text-center">
            <OpeningBrandIntro
              theme="standard"
              effectsEnabled={effectsEnabled}
              disableMotion={disableMotion}
              lowSpec={lowSpec}
            />
            <p className="mt-1 text-xs font-medium tracking-wide text-slate-400">
              {dictionary.discover.discoveringStage1}
            </p>
          </div>
        )}

        {!useAny3D && phase === 'rarity' && (
          <div className="relative flex flex-col items-center justify-center text-center">
            <div className="relative flex h-80 w-80 items-center justify-center sm:h-96 sm:w-96">
              {spec.rayConicClass && effectsEnabled && (
                <motion.div
                  aria-hidden="true"
                  initial={{ opacity: 0, scale: 0.6 }}
                  animate={{ opacity: 1, scale: 1.15 }}
                  transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
                  className={`pointer-events-none absolute -inset-12 rounded-full dino-opening-rays ${spec.rayConicClass}`}
                />
              )}

              {result.card.rarity === 'legendary' &&
                spec.rayConicClass &&
                effectsEnabled && (
                  <motion.div
                    aria-hidden="true"
                    initial={{ opacity: 0, scale: 0.7 }}
                    animate={{ opacity: 0.75, scale: 1.25 }}
                    transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
                    className={`pointer-events-none absolute -inset-16 rounded-full dino-opening-rays-reverse ${spec.rayConicClass}`}
                  />
                )}

              {spec.hasMalachiteVeins && effectsEnabled && (
                <motion.svg
                  aria-hidden="true"
                  viewBox="0 0 240 240"
                  initial={{ opacity: 0, scale: 0.85 }}
                  animate={{ opacity: 0.8, scale: 1.05 }}
                  transition={{ duration: 0.8 }}
                  className="pointer-events-none absolute inset-0 h-full w-full"
                >
                  <path
                    d="M120 120 C88 94 62 70 28 52 M120 120 C152 96 182 64 214 48 M120 120 C84 148 54 176 26 198 M120 120 C154 146 184 178 212 196"
                    stroke="#34D399"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    fill="none"
                    opacity="0.7"
                  />
                </motion.svg>
              )}

              {effectsEnabled &&
                Array.from({ length: spec.waveCount }, (_, idx) => (
                  <span
                    key={idx}
                    aria-hidden="true"
                    style={{ animationDelay: `${idx * 0.32}s` }}
                    className={`pointer-events-none absolute h-40 w-40 rounded-full border-2 dino-opening-wave ${
                      idx % 2 === 0
                        ? spec.ringColorClass
                        : spec.secondaryRingColorClass
                    }`}
                  />
                ))}

              {spec.hasPortalRing && effectsEnabled && (
                <motion.div
                  aria-hidden="true"
                  initial={{ opacity: 0, scale: 0.4, rotate: -35 }}
                  animate={{ opacity: 0.95, scale: 1.04, rotate: 45 }}
                  transition={{ duration: 0.95, ease: [0.16, 1, 0.3, 1] }}
                  className={`pointer-events-none absolute h-52 w-52 rounded-full border-2 border-dashed ${spec.secondaryRingColorClass}`}
                />
              )}

              {spec.hasCrystallineShards &&
                effectsEnabled &&
                SHARD_ANGLES.map((deg, idx) => (
                  <motion.div
                    key={deg}
                    aria-hidden="true"
                    initial={{ opacity: 0, scale: 0.4 }}
                    animate={{ opacity: 0.9, scale: 1 }}
                    transition={{ duration: 0.55, delay: idx * 0.06 }}
                    style={{ transform: `rotate(${deg}deg) translateY(-102px)` }}
                    className="pointer-events-none absolute"
                  >
                    <span
                      className={`block h-3.5 w-1.5 rotate-45 rounded-xs ${
                        idx % 2 === 0
                          ? spec.particlePrimaryClass
                          : spec.particleSecondaryClass
                      }`}
                    />
                  </motion.div>
                ))}

              {effectsEnabled &&
                particles.map((pt, idx) => (
                  <span
                    key={idx}
                    aria-hidden="true"
                    style={
                      {
                        '--dino-px': pt.px,
                        '--dino-py': pt.py,
                        animationDelay: pt.delay,
                      } as React.CSSProperties
                    }
                    className={`pointer-events-none absolute rounded-full dino-opening-particle ${pt.sizeClass} ${
                      idx % 2 === 0
                        ? spec.particlePrimaryClass
                        : spec.particleSecondaryClass
                    }`}
                  />
                ))}

              <motion.div
                aria-hidden="true"
                initial={{ scale: 0.35, opacity: 0.45 }}
                animate={{ scale: [0.85, 1.32, 1.12], opacity: [0.85, 1, 0.95] }}
                transition={{ duration: 1.0, ease: 'easeInOut' }}
                className={`pointer-events-none absolute h-36 w-36 rounded-full blur-md ${spec.coreGlowClass}`}
              />

              <motion.div
                initial={{ scale: 0.78, opacity: 0.72 }}
                animate={{ scale: 1.06, opacity: 1 }}
                transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
                className={`relative z-10 flex h-28 w-28 items-center justify-center overflow-hidden rounded-full border-2 bg-[#0E1115] ${spec.ringColorClass} ${spec.badgeTextClass}`}
              >
                <BrandLogo
                  variant="emblem"
                  imgClassName="h-full w-full rounded-full object-cover"
                />
              </motion.div>
            </div>

            <div className="mt-4 space-y-1.5">
              <p className="font-[family-name:var(--font-display)] text-lg font-bold tracking-wide text-[#F4F1EA]">
                {`${rarityLabel} · ${materialLabel}`}
              </p>
              <p className="text-xs text-slate-400">
                {dictionary.discover.openingPhase2Hint}
              </p>
            </div>
          </div>
        )}

        {!useAny3D && phase === 'reveal' && (
          <div className="flex flex-col items-center text-center space-y-3">
            <div
              className="relative flex items-center justify-center"
              style={{ perspective: 1200 }}
            >
              {effectsEnabled && (
                <motion.div
                  aria-hidden="true"
                  initial={{ opacity: 0.4, scale: 0.65 }}
                  animate={{ opacity: 1, scale: 1.24 }}
                  transition={{ duration: spec.timings.phase3RevealMs / 1000 }}
                  className={`pointer-events-none absolute -inset-10 rounded-full blur-xl ${spec.coreGlowClass}`}
                />
              )}

              <motion.div
                initial={{
                  scale: 0.5,
                  rotateY: 180,
                  opacity: 0.3,
                }}
                animate={{
                  scale: 1,
                  rotateY: 0,
                  opacity: 1,
                }}
                transition={{
                  duration: Math.max(0.65, spec.timings.phase3RevealMs / 1000 - 0.1),
                  ease: [0.16, 1, 0.3, 1],
                }}
                style={{ transformStyle: 'preserve-3d' }}
                className="relative w-[min(64vw,calc(44dvh*3/5),272px)] sm:w-[min(46dvh*3/5,300px)] aspect-[3/5]"
              >
                <div
                  aria-hidden="true"
                  style={{
                    backfaceVisibility: 'hidden',
                    transform: 'rotateY(180deg)',
                  }}
                  className={`absolute inset-0 flex flex-col items-center justify-center rounded-xl border-2 p-6 shadow-2xl ${spec.cardBackBorderClass} ${spec.cardBackSurfaceClass}`}
                >
                  <div
                    className={`flex h-28 w-28 items-center justify-center overflow-hidden rounded-full border-2 bg-[#0E1115] ${spec.cardBackCrestClass}`}
                  >
                    <BrandLogo
                      variant="emblem"
                      imgClassName="h-full w-full rounded-full object-cover"
                    />
                  </div>
                  <p className="mt-5 font-[family-name:var(--font-display)] text-sm font-bold tracking-[0.18em] uppercase text-[#F4F1EA]">
                    Dinosaur Collection
                  </p>
                  <p className={`mt-1 text-xs tracking-widest uppercase ${spec.badgeTextClass}`}>
                    {rarityLabel}
                  </p>
                </div>

                <div
                  style={{
                    backfaceVisibility: 'hidden',
                    transform: 'rotateY(0deg)',
                  }}
                  className="absolute inset-0"
                >
                  <DinosaurCard
                    card={result.card}
                    locale={locale}
                    isLocked={false}
                    duplicateCount={result.duplicateCount}
                    size="full"
                    disableMotion={disableMotion}
                    effectIntensity="discovery"
                    effectsEnabled={effectsEnabled}
                  />
                </div>
              </motion.div>
            </div>

            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                delay: Math.max(0.22, (spec.timings.phase3RevealMs / 1000) * 0.44),
                duration: 0.34,
                ease: 'easeOut',
              }}
              className="space-y-0.5"
            >
              <h2 className="font-[family-name:var(--font-display)] text-xl sm:text-2xl font-bold leading-tight text-[#F4F1EA]">
                {commonName}
              </h2>
              <p className="text-xs sm:text-sm text-slate-300">
                <span className="italic">{result.card.metadata.scientificName}</span>
                <span aria-hidden="true"> · </span>
                <span className={`font-semibold ${spec.badgeTextClass}`}>{rarityLabel}</span>
              </p>
            </motion.div>
          </div>
        )}

        {/* PHASE 4: CONFIRMED RESULT PRESENTATION (Continuous settle into official DinosaurCard without layout jump) */}
        {phase === 'result' && (
          <div className="flex w-full max-w-lg flex-col items-center text-center">
            <DiscoveryRevealStage
              key={`${result.card.id}:${result.totalOwnedCount}:final`}
              card={result.card}
              locale={locale}
              duplicateCount={result.duplicateCount}
              isNew={result.isNew}
              disableMotion={disableMotion}
              effectsEnabled={effectsEnabled}
              transitionMode={recovered || disableMotion ? 'standalone' : 'continuous'}
              compact
              cardWrapperClassName="w-[min(64vw,calc(44dvh*3/5),272px)] sm:w-[min(46dvh*3/5,300px)]"
              onSelect={() => {
                void handleInspectSpecimen();
              }}
            />

            <motion.div
              initial={disableMotion ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: disableMotion ? 0.01 : 0.38,
                delay: disableMotion || recovered ? 0 : 0.1,
                ease: [0.16, 1, 0.3, 1],
              }}
              className="mt-2.5 flex w-full flex-col items-center space-y-0.5 shrink-0"
            >
              <h1 className="font-[family-name:var(--font-display)] text-xl sm:text-2xl font-bold leading-tight text-[#F4F1EA] text-balance">
                {commonName}
              </h1>

              <p className="text-xs sm:text-sm text-slate-300">
                <span className="italic">{result.card.metadata.scientificName}</span>
                <span aria-hidden="true"> · </span>
                <span className={`font-semibold ${spec.badgeTextClass}`}>
                  {rarityLabel}
                </span>
              </p>

              {!result.isNew && (
                <p className="pt-0.5 max-w-sm text-[11px] leading-snug text-slate-400">
                  {dictionary.discover.resultDuplicateNote}
                </p>
              )}
            </motion.div>
          </div>
        )}
      </div>

      {/* Fixed Bottom Thumb-Zone Action Bar (permanently visible without scrolling on Android) */}
      <div className="relative z-20 mx-auto w-full max-w-md shrink-0 px-4 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] min-h-[64px]">
        {phase === 'result' && (
          <motion.div
            initial={disableMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: disableMotion ? 0.01 : 0.38,
              delay: disableMotion || recovered ? 0 : 0.16,
              ease: [0.16, 1, 0.3, 1],
            }}
            className="grid grid-cols-2 gap-2.5"
          >
            <button
              type="button"
              onClick={() => void handleInspectSpecimen()}
              className="min-h-[46px] rounded-xl border border-slate-700 bg-[#12161E]/95 px-3 py-2.5 text-xs sm:text-sm font-semibold text-slate-200 transition-colors hover:border-slate-500 hover:text-white focus-visible:outline-2 focus-visible:outline-amber-400"
            >
              {dictionary.discover.inspectSpecimen}
            </button>
            <button
              type="button"
              onClick={handleContinue}
              className="min-h-[46px] rounded-xl bg-amber-600 px-4 py-2.5 text-xs sm:text-sm font-bold tracking-wide uppercase text-white shadow-lg shadow-amber-950/50 transition-colors hover:bg-amber-500 focus-visible:outline-2 focus-visible:outline-amber-400"
            >
              {dictionary.ui.continueButton}
            </button>
          </motion.div>
        )}
      </div>
    </div>
  );
}
