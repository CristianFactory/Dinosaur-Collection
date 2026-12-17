import { useEffect, useRef } from 'react';
import type { CardDefinition } from '@/src/core';
import type { AppLocale } from '@/src/platform';
import type { DinosaurMetadata } from '@/src/themes/dinosaurs';
import {
  MythicObsidianStage,
  type MythicStagePhase,
} from './MythicObsidianStage';
import type { OpeningQualityTier } from './performanceProfile';

export interface MythicOpeningStage3DProps {
  card: CardDefinition<DinosaurMetadata>;
  locale: AppLocale;
  rarityLabel: string;
  onPhaseChange: (phase: MythicStagePhase) => void;
  onCardHandoffReady: () => void;
  onFallbackToResult: () => void;
  onQualityTierChange?: (tier: OpeningQualityTier) => void;
  stageRef?: React.MutableRefObject<MythicObsidianStage | null>;
}

export function MythicOpeningStage3D({
  card,
  locale,
  rarityLabel,
  onPhaseChange,
  onCardHandoffReady,
  onFallbackToResult,
  onQualityTierChange,
  stageRef,
}: MythicOpeningStage3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const callbacksRef = useRef({
    onPhaseChange,
    onCardHandoffReady,
    onFallbackToResult,
    onQualityTierChange,
  });

  useEffect(() => {
    callbacksRef.current = {
      onPhaseChange,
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

    let stage: MythicObsidianStage | null = null;
    try {
      stage = new MythicObsidianStage({
        container,
        card,
        locale,
        rarityLabel,
        callbacks: {
          onPhaseChange: (phase) => callbacksRef.current.onPhaseChange(phase),
          onCardHandoffReady: () => callbacksRef.current.onCardHandoffReady(),
          onQualityTierChange: (tier) =>
            callbacksRef.current.onQualityTierChange?.(tier),
          onContextLost: () => callbacksRef.current.onFallbackToResult(),
        },
      });
      if (stageRef) {
        stageRef.current = stage;
      }
    } catch {
      callbacksRef.current.onFallbackToResult();
    }

    return () => {
      if (stageRef) {
        stageRef.current = null;
      }
      stage?.dispose();
    };
  }, [card, locale, rarityLabel, stageRef]);

  return (
    <div
      ref={mountRef}
      data-webgl-stage="mythic-obsidian"
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#040205]"
    />
  );
}

export default MythicOpeningStage3D;
