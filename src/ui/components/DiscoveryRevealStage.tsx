import { motion } from 'motion/react';
import type { CardDefinition } from '@/src/core';
import type { AppLocale } from '@/src/platform';
import {
  DinosaurCard,
  getRarityEffectSpec,
  type DinosaurMetadata,
} from '@/src/themes/dinosaurs';

export interface DiscoveryRevealStageProps {
  card: CardDefinition<DinosaurMetadata>;
  locale: AppLocale;
  duplicateCount: number;
  isNew: boolean;
  disableMotion: boolean;
  effectsEnabled: boolean;
  cardSize?: 'sm' | 'md' | 'lg' | 'full';
  transitionMode?: 'standalone' | 'continuous';
  compact?: boolean;
  cardWrapperClassName?: string;
  onSelect: (card: CardDefinition<DinosaurMetadata>) => void;
}

export function DiscoveryRevealStage({
  card,
  locale,
  duplicateCount,
  isNew,
  disableMotion,
  effectsEnabled,
  cardSize = 'md',
  transitionMode = 'standalone',
  compact = false,
  cardWrapperClassName,
  onSelect,
}: DiscoveryRevealStageProps) {
  const effectSpec = getRarityEffectSpec(card.rarity);
  const choreography = effectSpec.discovery;
  const allowCinema = effectsEnabled && !disableMotion;
  const isContinuous = transitionMode === 'continuous';

  const cardInitial = disableMotion
    ? false
    : isContinuous
      ? {
          opacity: 0.92,
          scale: 1.03,
          y: 0,
          rotateY: 0,
        }
      : {
          opacity: 0,
          scale: choreography.initialScale,
          y: choreography.initialY,
          rotateY: choreography.initialRotateY,
        };

  const cardTransition = disableMotion
    ? { duration: 0.01 }
    : isContinuous
      ? {
          duration: 0.54,
          ease: [0.16, 1, 0.3, 1] as const,
        }
      : {
          duration: choreography.revealDurationSec,
          ease: choreography.ease,
        };

  return (
    <div
      data-discovery-rarity={card.rarity}
      data-transition-mode={transitionMode}
      className={`relative flex w-full max-w-sm items-center justify-center ${
        compact ? 'py-1' : 'py-4'
      }`}
    >
      {/* Layer 0: Rarity-specific cinematic backdrop aura & crown rays */}
      {effectsEnabled && (
        <motion.div
          aria-hidden="true"
          initial={
            allowCinema
              ? isContinuous
                ? { opacity: 0.55, scale: 0.96 }
                : { opacity: 0, scale: 0.72 }
              : false
          }
          animate={{ opacity: isNew ? 1 : 0.72, scale: 1 }}
          transition={
            allowCinema
              ? {
                  duration: isContinuous ? 0.65 : choreography.revealDurationSec,
                  ease: choreography.ease,
                }
              : { duration: 0.01 }
          }
          className={`pointer-events-none absolute -inset-6 rounded-full blur-xl ${choreography.backdropRadialClass}`}
        />
      )}

      {allowCinema && choreography.hasCrownRayBurst && (
        <motion.div
          aria-hidden="true"
          initial={isContinuous ? { opacity: 0.35, scale: 0.95 } : { opacity: 0, scale: 0.65 }}
          animate={{ opacity: card.rarity === 'mythic' ? 0.85 : 0.68, scale: 1.05 }}
          transition={{
            duration: isContinuous ? 0.75 : choreography.revealDurationSec + 0.15,
            ease: choreography.ease,
          }}
          className="pointer-events-none absolute -inset-10 flex items-center justify-center overflow-hidden rounded-full"
        >
          <div
            className={`h-full w-full rounded-full dino-crown-rays ${choreography.crownRayColorClass}`}
          />
        </motion.div>
      )}

      {/* Expanding Burst Rings (smoothly decaying residual glow in continuous mode) */}
      {allowCinema && (
        <motion.div
          aria-hidden="true"
          initial={
            isContinuous
              ? { opacity: 0.52, scale: 0.96 }
              : { opacity: 0.85, scale: 0.72 }
          }
          animate={{ opacity: 0, scale: card.rarity === 'mythic' ? 1.48 : 1.32 }}
          transition={{
            duration: isContinuous ? 1.12 : choreography.revealDurationSec + 0.18,
            ease: [0.16, 1, 0.3, 1],
          }}
          className={`pointer-events-none absolute h-72 w-48 sm:h-80 sm:w-56 rounded-2xl border-2 ${choreography.burstRingClass}`}
        />
      )}

      {allowCinema && card.rarity === 'mythic' && (
        <motion.div
          aria-hidden="true"
          initial={
            isContinuous
              ? { opacity: 0.58, scale: 0.92 }
              : { opacity: 0.95, scale: 0.62 }
          }
          animate={{ opacity: 0, scale: 1.58 }}
          transition={{
            duration: isContinuous ? 1.2 : 1.35,
            delay: isContinuous ? 0.04 : 0.12,
            ease: [0.16, 1, 0.3, 1],
          }}
          className="pointer-events-none absolute h-76 w-52 sm:h-84 sm:w-60 rounded-3xl border border-amber-200/80"
        />
      )}

      {allowCinema && !isContinuous && choreography.hasFlashPulse && (
        <motion.div
          aria-hidden="true"
          initial={{ opacity: 0.85, scale: 0.85 }}
          animate={{ opacity: 0, scale: 1.25 }}
          transition={{ duration: 0.55, ease: 'easeOut' }}
          className={`pointer-events-none absolute inset-4 rounded-2xl blur-md ${choreography.flashColorClass}`}
        />
      )}

      {/* Layer 1: Revealed DinosaurCard with smooth frontal settle */}
      <motion.div
        style={{ perspective: 900 }}
        initial={cardInitial}
        animate={{ opacity: 1, scale: 1, y: 0, rotateY: 0 }}
        transition={cardTransition}
        className={`relative z-10 ${cardWrapperClassName ?? ''}`.trim()}
      >
        <DinosaurCard
          card={card}
          locale={locale}
          isLocked={false}
          duplicateCount={duplicateCount}
          size={cardWrapperClassName ? 'full' : cardSize}
          disableMotion={disableMotion}
          effectIntensity="discovery"
          effectsEnabled={effectsEnabled}
          onSelect={onSelect}
        />
      </motion.div>
    </div>
  );
}
