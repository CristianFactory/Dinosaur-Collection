import type { CSSProperties } from 'react';
import { motion } from 'motion/react';
import { OFFICIAL_LOGO_HERO_SRC } from './BrandLogo';

export type OpeningBrandIntroTheme = 'standard' | 'legendary' | 'mythic';

export const OPENING_BRAND_INTRO_DURATION_MS: Record<
  OpeningBrandIntroTheme,
  number
> = {
  standard: 760,
  legendary: 1050,
  mythic: 1180,
};

interface IntroMote {
  readonly x: number;
  readonly y: number;
  readonly delay: number;
  readonly sizeClass: string;
}

const INTRO_MOTES: readonly IntroMote[] = [
  { x: -115, y: -90, delay: 0.04, sizeClass: 'h-1.5 w-1.5' },
  { x: 118, y: -82, delay: 0.1, sizeClass: 'h-2 w-2' },
  { x: -135, y: 42, delay: 0.16, sizeClass: 'h-1.5 w-1.5' },
  { x: 132, y: 54, delay: 0.22, sizeClass: 'h-1.5 w-1.5' },
  { x: -56, y: -130, delay: 0.08, sizeClass: 'h-2 w-2' },
  { x: 64, y: 120, delay: 0.14, sizeClass: 'h-2 w-2' },
  { x: -72, y: 112, delay: 0.2, sizeClass: 'h-1.5 w-1.5' },
  { x: 78, y: -124, delay: 0.12, sizeClass: 'h-1.5 w-1.5' },
];

export interface OpeningBrandIntroProps {
  theme: OpeningBrandIntroTheme;
  effectsEnabled: boolean;
  disableMotion: boolean;
  fadingOut?: boolean;
  lowSpec?: boolean;
}

export function OpeningBrandIntro({
  theme,
  effectsEnabled,
  disableMotion,
  fadingOut = false,
  lowSpec = false,
}: OpeningBrandIntroProps) {
  const durationSec = OPENING_BRAND_INTRO_DURATION_MS[theme] / 1000;
  const isMythic = theme === 'mythic';
  const isLegendary = theme === 'legendary';

  const bgGradientClass = isMythic
    ? 'bg-[radial-gradient(circle_at_50%_46%,rgba(225,29,72,0.22)_0%,rgba(24,7,14,0.92)_38%,#07080b_78%)]'
    : isLegendary
      ? 'bg-[radial-gradient(circle_at_50%_46%,rgba(245,158,11,0.24)_0%,rgba(28,17,5,0.9)_40%,#04060d_78%)]'
      : 'bg-[radial-gradient(circle_at_50%_46%,rgba(245,158,11,0.14)_0%,rgba(12,15,22,0.92)_42%,#04060d_80%)]';

  const emblemBorderClass = isMythic
    ? 'border-rose-400/75 shadow-[0_0_42px_rgba(225,29,72,0.45),0_0_18px_rgba(254,205,211,0.28)]'
    : isLegendary
      ? 'border-amber-300/80 shadow-[0_0_44px_rgba(245,158,11,0.48),0_0_16px_rgba(254,240,138,0.3)]'
      : 'border-amber-400/55 shadow-[0_0_28px_rgba(245,158,11,0.3)]';

  const ringClass = isMythic
    ? 'border-rose-400/50'
    : isLegendary
      ? 'border-amber-300/55'
      : 'border-amber-400/35';

  const secondaryRingClass = isMythic
    ? 'border-rose-200/35'
    : isLegendary
      ? 'border-amber-200/40'
      : 'border-amber-200/25';

  const wordmarkGlowClass = isMythic
    ? 'text-[#F4F1EA] drop-shadow-[0_0_18px_rgba(244,63,94,0.55)]'
    : isLegendary
      ? 'text-[#FEF3C7] drop-shadow-[0_0_18px_rgba(245,158,11,0.55)]'
      : 'text-[#F4F1EA] drop-shadow-[0_0_12px_rgba(245,158,11,0.32)]';

  const accentDividerClass = isMythic
    ? 'from-transparent via-rose-400/85 to-transparent'
    : isLegendary
      ? 'from-transparent via-amber-300/90 to-transparent'
      : 'from-transparent via-amber-400/70 to-transparent';

  const moteColorClass = isMythic
    ? 'bg-rose-300 shadow-[0_0_8px_rgba(244,63,94,0.85)]'
    : isLegendary
      ? 'bg-amber-200 shadow-[0_0_8px_rgba(251,191,36,0.9)]'
      : 'bg-amber-200/85 shadow-[0_0_6px_rgba(245,158,11,0.7)]';

  const visibleMotes = lowSpec ? INTRO_MOTES.slice(0, 4) : INTRO_MOTES;

  return (
    <motion.div
      aria-hidden="true"
      data-opening-logo-intro={theme}
      initial={disableMotion ? false : { opacity: 0 }}
      animate={{ opacity: fadingOut ? 0 : 1 }}
      transition={{ duration: disableMotion ? 0.01 : 0.28, ease: 'easeOut' }}
      className={`pointer-events-none relative flex w-full max-w-md flex-col items-center justify-center px-6 py-10 text-center ${
        fadingOut ? 'opacity-0' : ''
      }`}
    >
      {/* Atmosphere halo behind logo */}
      <div
        className={`pointer-events-none absolute -inset-16 rounded-full blur-2xl ${bgGradientClass}`}
      />

      <div className="relative flex h-48 w-48 items-center justify-center sm:h-52 sm:w-52">
        {/* Expanding halo rings tailored to theme */}
        {effectsEnabled && !disableMotion && (
          <>
            <motion.div
              initial={{ opacity: 0, scale: 0.62 }}
              animate={{ opacity: [0, 0.78, 0.15], scale: [0.62, 1.18, 1.38] }}
              transition={{ duration: durationSec, ease: [0.16, 1, 0.3, 1] }}
              className={`pointer-events-none absolute h-44 w-44 rounded-full border ${ringClass}`}
            />
            {(isLegendary || isMythic) && (
              <motion.div
                initial={{ opacity: 0, scale: 0.75, rotate: isMythic ? -24 : 18 }}
                animate={{
                  opacity: [0, 0.7, 0.2],
                  scale: [0.75, 1.34, 1.5],
                  rotate: isMythic ? 28 : -16,
                }}
                transition={{ duration: durationSec, ease: [0.16, 1, 0.3, 1] }}
                className={`pointer-events-none absolute h-48 w-48 rounded-full border border-dashed ${secondaryRingClass}`}
              />
            )}
          </>
        )}

        {/* Converging / floating particles */}
        {effectsEnabled &&
          !disableMotion &&
          visibleMotes.map((mote, idx) => (
            <motion.span
              key={idx}
              initial={{
                opacity: 0,
                x: mote.x,
                y: mote.y,
                scale: 0.4,
              }}
              animate={{
                opacity: [0, 0.95, 0],
                x: isMythic ? mote.x * 0.22 : mote.x * 0.15,
                y: isMythic ? mote.y * 0.22 - 14 : mote.y * 0.15 - 10,
                scale: [0.4, 1.15, 0.6],
              }}
              transition={{
                duration: Math.max(0.55, durationSec * 0.85),
                delay: mote.delay,
                ease: [0.16, 1, 0.3, 1],
              }}
              style={
                {
                  '--intro-mote': `${idx}`,
                } as CSSProperties
              }
              className={`pointer-events-none absolute rounded-full ${mote.sizeClass} ${moteColorClass}`}
            />
          ))}

        {/* Official DINOSAUR COLLECTION emblem */}
        <motion.div
          initial={
            disableMotion
              ? false
              : {
                  opacity: 0,
                  scale: isMythic ? 0.78 : 0.84,
                }
          }
          animate={{
            opacity: fadingOut ? 0 : 1,
            scale: fadingOut ? 1.04 : 1,
          }}
          transition={{
            duration: disableMotion ? 0.01 : isMythic ? 0.44 : 0.36,
            ease: [0.16, 1, 0.3, 1],
          }}
          className={`relative z-10 h-32 w-32 sm:h-36 sm:w-36 overflow-hidden rounded-3xl border-2 bg-[#0E1115] ${emblemBorderClass}`}
        >
          <img
            src={OFFICIAL_LOGO_HERO_SRC}
            alt="Dinosaur Collection"
            width={512}
            height={512}
            decoding="async"
            className="h-full w-full object-cover scale-[1.76]"
          />
          {effectsEnabled && !disableMotion && (
            <motion.div
              initial={{ x: '-140%', opacity: 0 }}
              animate={{ x: '180%', opacity: [0, 0.45, 0] }}
              transition={{
                duration: 0.75,
                delay: 0.15,
                ease: 'easeInOut',
              }}
              className={`pointer-events-none absolute inset-y-0 left-0 w-1/2 -skew-x-12 bg-gradient-to-r ${
                isMythic
                  ? 'from-transparent via-rose-200/45 to-transparent'
                  : 'from-transparent via-amber-100/55 to-transparent'
              }`}
            />
          )}
        </motion.div>
      </div>

      {/* Engraved Brand Wordmark */}
      <motion.div
        initial={disableMotion ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: fadingOut ? 0 : 1, y: 0 }}
        transition={{
          duration: disableMotion ? 0.01 : 0.38,
          delay: disableMotion ? 0 : 0.08,
          ease: [0.16, 1, 0.3, 1],
        }}
        className="relative z-10 mt-2 flex flex-col items-center"
      >
        <p
          className={`font-[family-name:var(--font-display)] text-lg sm:text-2xl font-bold tracking-[0.2em] uppercase ${wordmarkGlowClass}`}
        >
          DINOSAUR COLLECTION
        </p>
        <div
          className={`mt-2 h-px w-36 bg-gradient-to-r ${accentDividerClass}`}
        />
      </motion.div>
    </motion.div>
  );
}
