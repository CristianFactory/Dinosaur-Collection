import { useEffect, useRef } from 'react';
import type { CardDefinition } from '@/src/core';
import type { AppLocale } from '@/src/platform';
import type { DinosaurMetadata } from '@/src/themes/dinosaurs';
import {
  MythicApocalypseStage,
  type MythicApocalypseStageOptions,
} from './MythicApocalypseStage';
import type {
  MythicApocalypseRevealStage,
  MythicApocalypseStartMode,
} from './impact/mythicApocalypseConfig';
import type { OpeningQualityTier } from './performanceProfile';

export interface MythicApocalypseStage3DProps {
  card: CardDefinition<DinosaurMetadata>;
  locale: AppLocale;
  rarityLabel: string;
  startMode?: MythicApocalypseStartMode;
  handoffHold?: boolean;
  onRevealStageChange?: (stage: MythicApocalypseRevealStage) => void;
  onHandoffSceneReady?: () => void;
  onCardHandoffReady: () => void;
  onFallbackToResult: () => void;
  onQualityTierChange?: (tier: OpeningQualityTier) => void;
  stageRef?: React.MutableRefObject<MythicApocalypseStage | null>;
}

export function MythicApocalypseStage3D({
  card,
  locale,
  rarityLabel,
  startMode = 'mythic-crater-handoff',
  handoffHold = false,
  onRevealStageChange,
  onHandoffSceneReady,
  onCardHandoffReady,
  onFallbackToResult,
  onQualityTierChange,
  stageRef,
}: MythicApocalypseStage3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const internalStageRef = useRef<MythicApocalypseStage | null>(null);
  const handoffHoldRef = useRef(handoffHold);
  handoffHoldRef.current = handoffHold;

  const callbacksRef = useRef({
    onRevealStageChange,
    onHandoffSceneReady,
    onCardHandoffReady,
    onFallbackToResult,
    onQualityTierChange,
  });

  useEffect(() => {
    callbacksRef.current = {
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

    let stage: MythicApocalypseStage | null = null;
    try {
      const options: MythicApocalypseStageOptions = {
        container,
        card,
        locale,
        rarityLabel,
        startMode,
        handoffHold: handoffHoldRef.current,
        callbacks: {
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
      stage = new MythicApocalypseStage(options);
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
  }, [card, locale, rarityLabel, startMode, stageRef]);

  useEffect(() => {
    internalStageRef.current?.setHandoffHold(handoffHold);
  }, [handoffHold]);

  return (
    <div
      ref={mountRef}
      data-webgl-stage="mythic-apocalypse"
      data-mythic-start-mode={startMode}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#07080b]"
    />
  );
}

export default MythicApocalypseStage3D;
