import { useEffect, useState } from 'react';
import type { CardDefinition, RarityId } from '@/src/core';
import type { AppLocale } from '@/src/platform';
import { getDinosaurThemeLabels } from '../locales';
import { getDinosaurCardImageUrl } from '../dinosaurs.assets';
import { RARITY_CARD_DESIGNS } from '../design/cardDesign.config';
import {
  getRarityEffectSpec,
  type CardEffectIntensity,
} from '../design/rarityEffects.config';
import type { DinosaurMetadata } from '../types';

export interface DinosaurCardProps {
  card: CardDefinition<DinosaurMetadata>;
  locale?: AppLocale;
  isLocked?: boolean;
  duplicateCount?: number;
  size?: 'sm' | 'md' | 'lg' | 'full';
  disableMotion?: boolean;
  effectIntensity?: CardEffectIntensity;
  effectsEnabled?: boolean;
  onSelect?: (card: CardDefinition<DinosaurMetadata>) => void;
}

interface RarityTailwindTheme {
  frameBorder: string;
  outerSurface: string;
  innerFrame: string;
  cornerTone: string;
  plaqueSurface: string;
  plaqueDivider: string;
  accentText: string;
  titleHover: string;
  pipColor: string;
  shadowClass: string;
}

const RARITY_TAILWIND_THEMES: Record<RarityId, RarityTailwindTheme> = {
  common: {
    frameBorder: 'border-slate-600/80',
    outerSurface: 'bg-slate-900',
    innerFrame: 'ring-1 ring-slate-400/20',
    cornerTone: 'border-slate-500/70',
    plaqueSurface: 'bg-gradient-to-b from-[#151921] to-[#0E1117]',
    plaqueDivider: 'border-t border-slate-500/30',
    accentText: 'text-slate-300',
    titleHover: 'group-hover:text-white',
    pipColor: 'text-slate-400',
    shadowClass: 'shadow-lg shadow-black/50',
  },
  uncommon: {
    frameBorder: 'border-emerald-500/75',
    outerSurface: 'bg-[#0C1614]',
    innerFrame: 'ring-1 ring-emerald-400/35',
    cornerTone: 'border-emerald-400/80',
    plaqueSurface: 'bg-gradient-to-b from-[#10201C] to-[#091311]',
    plaqueDivider: 'border-t border-emerald-400/35',
    accentText: 'text-emerald-300',
    titleHover: 'group-hover:text-emerald-100',
    pipColor: 'text-emerald-400',
    shadowClass: 'shadow-lg shadow-emerald-950/60',
  },
  rare: {
    frameBorder: 'border-blue-500/80',
    outerSurface: 'bg-[#0C1424]',
    innerFrame: 'ring-1 ring-blue-400/45',
    cornerTone: 'border-blue-300/85',
    plaqueSurface: 'bg-gradient-to-b from-[#111D33] to-[#0A101E]',
    plaqueDivider: 'border-t border-blue-400/45',
    accentText: 'text-blue-300',
    titleHover: 'group-hover:text-blue-100',
    pipColor: 'text-blue-400',
    shadowClass: 'shadow-xl shadow-blue-950/65',
  },
  epic: {
    frameBorder: 'border-violet-500/85',
    outerSurface: 'bg-[#130E24]',
    innerFrame: 'ring-1 ring-violet-400/55',
    cornerTone: 'border-violet-300/90',
    plaqueSurface: 'bg-gradient-to-b from-[#1A1331] to-[#0F0B1D]',
    plaqueDivider: 'border-t border-violet-400/50',
    accentText: 'text-violet-200',
    titleHover: 'group-hover:text-violet-100',
    pipColor: 'text-violet-300',
    shadowClass: 'shadow-xl shadow-violet-950/75',
  },
  legendary: {
    frameBorder: 'border-amber-500/90',
    outerSurface: 'bg-[#1B1408]',
    innerFrame: 'ring-1 ring-amber-300/60',
    cornerTone: 'border-amber-300',
    plaqueSurface: 'bg-gradient-to-b from-[#23190B] to-[#130E06]',
    plaqueDivider: 'border-t border-amber-400/55',
    accentText: 'text-amber-200',
    titleHover: 'group-hover:text-amber-50',
    pipColor: 'text-amber-400',
    shadowClass: 'shadow-2xl shadow-amber-950/75',
  },
  mythic: {
    frameBorder: 'border-rose-500/90',
    outerSurface: 'bg-[#1D0C14]',
    innerFrame: 'ring-1 ring-rose-300/70',
    cornerTone: 'border-amber-200',
    plaqueSurface: 'bg-gradient-to-b from-[#28101B] via-[#170A10] to-[#1B120C]',
    plaqueDivider: 'border-t border-rose-400/60',
    accentText: 'text-rose-200',
    titleHover: 'group-hover:text-white',
    pipColor: 'text-rose-400',
    shadowClass: 'shadow-2xl shadow-rose-950/80',
  },
};

const RARITY_LABELS: Record<AppLocale, Record<RarityId, string>> = {
  es: {
    common: 'Común',
    uncommon: 'Poco común',
    rare: 'Rara',
    epic: 'Épica',
    legendary: 'Legendaria',
    mythic: 'Mítica',
  },
  fr: {
    common: 'Commune',
    uncommon: 'Peu commune',
    rare: 'Rare',
    epic: 'Épique',
    legendary: 'Légendaire',
    mythic: 'Mythique',
  },
  en: {
    common: 'Common',
    uncommon: 'Uncommon',
    rare: 'Rare',
    epic: 'Epic',
    legendary: 'Legendary',
    mythic: 'Mythic',
  },
};

const LOCKED_COPY: Record<
  AppLocale,
  { title: string; subtitle: string; lineage: string }
> = {
  es: {
    title: 'Especie sin descubrir',
    subtitle: 'Registro fósil archivado',
    lineage: 'Dinosauria · Mesozoico',
  },
  fr: {
    title: 'Espèce non découverte',
    subtitle: 'Spécimen archivé',
    lineage: 'Dinosauria · Mésozoïque',
  },
  en: {
    title: 'Undiscovered species',
    subtitle: 'Archived specimen',
    lineage: 'Dinosauria · Mesozoic',
  },
};

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg' | 'full', string> = {
  sm: 'w-48',
  md: 'w-64',
  lg: 'w-80',
  full: 'w-full',
};

function formatCardNumber(cardNumber: number): string {
  return String(cardNumber).padStart(3, '0');
}

function CornerDiamondGlint({
  positionClass,
  delayClass,
  toneClass,
}: {
  positionClass: string;
  delayClass: string;
  toneClass: string;
}) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="currentColor"
      aria-hidden="true"
      className={`pointer-events-none absolute z-30 h-3.5 w-3.5 dino-sparkle-glint ${delayClass} ${positionClass} ${toneClass}`}
    >
      <path d="M8 0L9.7 6.3L16 8L9.7 9.7L8 16L6.3 9.7L0 8L6.3 6.3L8 0Z" />
    </svg>
  );
}

export function DinosaurCard({
  card,
  locale = 'es',
  isLocked = false,
  duplicateCount = 0,
  size = 'md',
  disableMotion = false,
  effectIntensity = 'gallery',
  effectsEnabled = true,
  onSelect,
}: DinosaurCardProps) {
  const [imageError, setImageError] = useState(false);
  const theme = RARITY_TAILWIND_THEMES[card.rarity];
  const designSpec = RARITY_CARD_DESIGNS[card.rarity];
  const effectSpec = getRarityEffectSpec(card.rarity);
  const labels = getDinosaurThemeLabels(locale);
  const rarityLabel = RARITY_LABELS[locale][card.rarity];
  const imageUrl = getDinosaurCardImageUrl(card.id);

  useEffect(() => {
    setImageError(false);
  }, [card.id, imageUrl]);

  const commonName = card.metadata.commonName[locale] ?? card.metadata.commonName.es;
  const periodLabel = labels.periods[card.metadata.geologicalPeriod];
  const dietLabel = labels.diets[card.metadata.diet];
  const rankGlyphs = '◆'.repeat(designSpec.rankPips);
  const formattedNo = formatCardNumber(card.cardNumber);

  const isInteractive = typeof onSelect === 'function';
  const showVisualEffects = effectsEnabled && !isLocked;
  const allowAnimations = showVisualEffects && !disableMotion;

  const rimLayerClass = showVisualEffects
    ? allowAnimations
      ? effectSpec.rimAnimatedClass[effectIntensity] ??
        effectSpec.rimStaticClass[effectIntensity]
      : effectSpec.rimStaticClass[effectIntensity]
    : null;

  const outerAuraClass = showVisualEffects
    ? allowAnimations
      ? effectSpec.outerAuraAnimatedClass[effectIntensity]
      : effectSpec.outerAuraStaticClass[effectIntensity]
    : null;

  const showSparkles =
    allowAnimations && effectSpec.hasCornerSparkles[effectIntensity];
  const glassSweepClass = allowAnimations
    ? effectSpec.glassSweepClass[effectIntensity]
    : null;
  const particleCount = allowAnimations
    ? effectSpec.particleCount[effectIntensity]
    : 0;

  const cardBody = (
    <article
      data-rarity={card.rarity}
      data-effect-intensity={effectIntensity}
      className={`group relative z-10 aspect-[3/5] w-full overflow-hidden rounded-xl border-2 ${
        disableMotion ? '' : 'transition-transform duration-200'
      } ${theme.frameBorder} ${theme.outerSurface} ${theme.shadowClass} ${
        isInteractive && !disableMotion ? 'cursor-pointer hover:-translate-y-1' : ''
      } ${isInteractive && disableMotion ? 'cursor-pointer' : ''}`}
    >
      {/* Layer 0: Material Texture & Rim Highlight (visible strictly in 6px perimeter bezel) */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 z-0 ${
          isLocked ? '' : effectSpec.frameMaterialClass
        }`}
      />
      {rimLayerClass && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0"
        >
          <div
            className={
              rimLayerClass.includes('dino-rim-orbit-base')
                ? rimLayerClass
                : `absolute inset-0 ${rimLayerClass}`
            }
          />
        </div>
      )}

      {/* Layer 1: Inner Museum Plaque & Artwork (sits at z-10 above perimeter bezel) */}
      <div
        className={`absolute inset-1.5 z-10 flex flex-col overflow-hidden rounded-[9px] bg-[#0B0D11] ${theme.innerFrame}`}
      >
        {/* Ornamental museum corner brackets scaled to rarity tier */}
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute top-1.5 left-1.5 z-20 h-3 w-3 border-t-2 border-l-2 ${theme.cornerTone}`}
        />
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute top-1.5 right-1.5 z-20 h-3 w-3 border-t-2 border-r-2 ${theme.cornerTone}`}
        />

        {/* Artwork Window (full-bleed edge-to-edge photo anchored at top so heads never crop) */}
        <div className="relative flex-1 min-h-0 w-full overflow-hidden bg-slate-950">
          {!isLocked && imageUrl && !imageError ? (
            <img
              src={imageUrl}
              alt={`${commonName} (${card.metadata.scientificName})`}
              referrerPolicy="no-referrer"
              loading={size === 'full' ? 'lazy' : 'eager'}
              decoding="async"
              onError={() => setImageError(true)}
              className="absolute inset-x-0 top-0 h-[106%] w-full object-fill"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center bg-[radial-gradient(circle_at_50%_35%,rgba(30,41,59,0.55),rgba(11,13,17,0.98))] px-4 text-center">
              <div className="mb-2 sm:mb-3 flex h-14 w-14 sm:h-20 sm:w-20 items-center justify-center overflow-hidden rounded-2xl border border-amber-500/35 bg-[#0E1115] shadow-inner shadow-black/70">
                <img
                  src="/pwa-192x192.png"
                  alt=""
                  aria-hidden="true"
                  width={192}
                  height={192}
                  decoding="async"
                  className="h-full w-full object-cover scale-[1.76] opacity-65 grayscale-[20%]"
                />
              </div>
              <p className="font-mono text-xs tabular-nums tracking-[0.2em] text-slate-400">
                #{formattedNo}
              </p>
              <p className="mt-1 text-[11px] sm:text-xs text-slate-500">
                {isLocked ? LOCKED_COPY[locale].subtitle : card.metadata.scientificName}
              </p>
            </div>
          )}

          {/* Subtle bottom scrim blending artwork cleanly into the museum nameplate */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-8 bg-gradient-to-t from-[#0B0D11]/90 via-[#0B0D11]/35 to-transparent"
          />

          {!isLocked && duplicateCount > 0 && (
            <div className="absolute top-2.5 right-3 z-20 rounded bg-black/75 px-1.5 py-0.5 font-mono text-[11px] font-medium tabular-nums text-slate-200 backdrop-blur-xs">
              ×{duplicateCount + 1}
            </div>
          )}
        </div>

        {/* Lower Museum Nameplate (auto-sized so descriptions never clip vertically) */}
        <div
          className={`relative flex shrink-0 flex-col ${
            size === 'full' || size === 'sm'
              ? 'gap-0.5 px-2.5 py-2 sm:gap-1 sm:px-3 sm:py-2'
              : 'gap-1 px-3 py-2.5'
          } ${theme.plaqueSurface} ${theme.plaqueDivider}`}
        >
          {/* Top accession & rarity hairline strip */}
          <div
            className={`flex items-center justify-between gap-1.5 leading-tight ${
              size === 'full' || size === 'sm' ? 'text-[10px] sm:text-[11px]' : 'text-[11px]'
            }`}
          >
            <span className="font-mono font-semibold tabular-nums tracking-wider text-slate-400">
              {formattedNo}/100
            </span>
            <span
              className={`flex items-center gap-1 font-medium tracking-wide ${theme.accentText}`}
            >
              <span
                aria-hidden="true"
                className={`${
                  size === 'full' || size === 'sm' ? 'text-[8px] sm:text-[9px]' : 'text-[9px]'
                } tracking-tight ${theme.pipColor}`}
              >
                {rankGlyphs}
              </span>
              <span>{rarityLabel}</span>
            </span>
          </div>

          {/* Primary Common & Scientific Name */}
          <div className="min-w-0">
            <h3
              className={`truncate font-[family-name:var(--font-display)] font-bold leading-tight tracking-tight text-slate-100 transition-colors ${
                size === 'full' || size === 'sm'
                  ? 'text-[13px] sm:text-[15px]'
                  : 'text-base'
              } ${theme.titleHover}`}
            >
              {isLocked ? LOCKED_COPY[locale].title : commonName}
            </h3>
            <p
              className={`truncate italic leading-tight text-slate-400 ${
                size === 'full' || size === 'sm' ? 'text-[10px] sm:text-[11px]' : 'text-[11px]'
              }`}
            >
              {isLocked ? LOCKED_COPY[locale].lineage : card.metadata.scientificName}
            </p>
          </div>

          {/* Quiet unboxed metadata footer */}
          <div
            className={`flex items-center gap-1 truncate leading-tight text-slate-400 ${
              size === 'full' || size === 'sm' ? 'text-[9.5px] sm:text-[10.5px]' : 'text-[11px]'
            }`}
          >
            <span>{periodLabel}</span>
            <span aria-hidden="true">·</span>
            <span>{dietLabel}</span>
            <span aria-hidden="true">·</span>
            <span
              className={`font-mono tabular-nums text-slate-400 ${
                size === 'full' || size === 'sm' ? 'text-[9px] sm:text-[10px]' : 'text-[10px]'
              }`}
            >
              {card.metadata.ageMillionYears}
            </span>
          </div>
        </div>
      </div>

      {/* Occasional Specular Museum Glass Sweep (Legendary & Mythic in detail/discovery) */}
      {glassSweepClass && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20 overflow-hidden rounded-xl"
        >
          <div
            className={`absolute -top-1/4 left-0 h-[150%] w-1/3 ${glassSweepClass}`}
          />
        </div>
      )}

      {/* Corner Diamond Sparkles (pinned strictly on frame corners) */}
      {showSparkles && (
        <>
          <CornerDiamondGlint
            positionClass="top-0.5 left-0.5"
            delayClass="dino-sparkle-delay-1"
            toneClass={effectSpec.cornerSparkleColorClass}
          />
          <CornerDiamondGlint
            positionClass="top-0.5 right-0.5"
            delayClass="dino-sparkle-delay-2"
            toneClass={effectSpec.cornerSparkleColorClass}
          />
          <CornerDiamondGlint
            positionClass="bottom-0.5 right-0.5"
            delayClass="dino-sparkle-delay-3"
            toneClass={effectSpec.cornerSparkleColorClass}
          />
        </>
      )}
    </article>
  );

  const outerEffects = (
    <>
      {outerAuraClass && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute -inset-4 z-0 rounded-3xl ${outerAuraClass}`}
        />
      )}
      {particleCount > 0 && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20"
        >
          {Array.from({ length: particleCount }, (_, idx) => (
            <span
              key={idx}
              className={`dino-particle-mote dino-mote-${idx} ${
                idx % 2 === 0
                  ? effectSpec.particlePrimaryClass
                  : effectSpec.particleSecondaryClass
              }`}
            />
          ))}
        </div>
      )}
    </>
  );

  if (isInteractive) {
    return (
      <button
        type="button"
        onClick={() => onSelect(card)}
        className={`relative ${SIZE_CLASSES[size]} max-w-full text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-amber-400 rounded-xl`}
      >
        {outerEffects}
        {cardBody}
      </button>
    );
  }

  return (
    <div className={`relative ${SIZE_CLASSES[size]} max-w-full`}>
      {outerEffects}
      {cardBody}
    </div>
  );
}
