import { useEffect, useRef } from 'react';
import type { CardDefinition } from '@/src/core';
import type { AppLocale } from '@/src/platform';
import type { DinosaurMetadata } from '@/src/themes/dinosaurs';
import {
  DinosaurImpactStage,
  type DinosaurImpactStageOptions,
  type DinosaurImpactStartMode,
} from './DinosaurImpactStage';
import type {
  DinosaurImpactPhase,
  DinosaurImpactRevealStage,
  RarityImpactProfile,
} from './impact/rarityImpactConfig';
import type { OpeningQualityTier } from './performanceProfile';

export interface DinosaurImpactStage3DProps {
  card: CardDefinition<DinosaurMetadata>;
  locale: AppLocale;
  rarityLabel: string;
  profile: RarityImpactProfile;
  startMode?: DinosaurImpactStartMode;
  handoffHold?: boolean;
  onPhaseChange: (phase: DinosaurImpactPhase) => void;
  onRevealStageChange?: (stage: DinosaurImpactRevealStage) => void;
  onHandoffSceneReady?: () => void;
  onCardHandoffReady: () => void;
  onFallbackToResult: () => void;
  onQualityTierChange?: (tier: OpeningQualityTier) => void;
  stageRef?: React.MutableRefObject<DinosaurImpactStage | null>;
}

export function DinosaurImpactStage3D({
  card,
  locale,
  rarityLabel,
  profile,
  startMode = 'full',
  handoffHold = false,
  onPhaseChange,
  onRevealStageChange,
  onHandoffSceneReady,
  onCardHandoffReady,
  onFallbackToResult,
  onQualityTierChange,
  stageRef,
}: DinosaurImpactStage3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const internalStageRef = useRef<DinosaurImpactStage | null>(null);
  const handoffHoldRef = useRef(handoffHold);
  handoffHoldRef.current = handoffHold;

  const callbacksRef = useRef({
    onPhaseChange,
    onRevealStageChange,
    onHandoffSceneReady,
    onCardHandoffReady,
    onFallbackToResult,
    onQualityTierChange,
  });

  useEffect(() => {
    callbacksRef.current = {
      onPhaseChange,
      onRevealStageChange,
      onHandoffSceneReady,
      onCardHandoffReady,
      onFallbackToResult,
      onQualityTierChange,
    };
  });

  useEffect(() => {
    const container = mountRef.current;
    if (!container) {
      return;
    }

    let stage: DinosaurImpactStage | null = null;
    try {
      const options: DinosaurImpactStageOptions = {
        container,
        card,
        locale,
        rarityLabel,
        profile,
        startMode,
        handoffHold: handoffHoldRef.current,
        callbacks: {
          onPhaseChange: (phase) => callbacksRef.current.onPhaseChange(phase),
          onRevealStageChange: (revealStage) =>
            callbacksRef.current.onRevealStageChange?.(revealStage),
          onHandoffSceneReady: () =>
            callbacksRef.current.onHandoffSceneReady?.(),
          onCardHandoffReady: () => callbacksRef.current.onCardHandoffReady(),
          onQualityTierChange: (tier) =>
            callbacksRef.current.onQualityTierChange?.(tier),
          onContextLost: () => callbacksRef.current.onFallbackToResult(),
        },
      };
      stage = new DinosaurImpactStage(options);
      internalStageRef.current = stage;
      if (stageRef) {
        stageRef.current = stage;
      }
    } catch {
      callbacksRef.current.onFallbackToResult();
    }

    return () => {
      internalStageRef.current = null;
      if (stageRef) {
        stageRef.current = null;
      }
      stage?.dispose();
    };
  }, [card, locale, profile, rarityLabel, startMode, stageRef]);

  useEffect(() => {
    internalStageRef.current?.setHandoffHold(handoffHold);
  }, [handoffHold]);

  return (
    <div
      ref={mountRef}
      data-webgl-stage={`dinosaur-impact-${profile.rarity}`}
      data-impact-start-mode={startMode}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#04060d]"
    />
  );
}

export default DinosaurImpactStage3D;
