import type { CSSProperties } from 'react';

export const OFFICIAL_LOGO_UI_SRC = '/pwa-192x192.png';
export const OFFICIAL_LOGO_HERO_SRC = '/pwa-512x512.png';

export type BrandLogoVariant = 'header' | 'collection' | 'emblem' | 'hero';

export interface BrandLogoProps {
  variant?: BrandLogoVariant;
  subtitle?: string;
  className?: string;
  imgClassName?: string;
  style?: CSSProperties;
}

export function BrandLogo({
  variant = 'header',
  subtitle,
  className = '',
  imgClassName = '',
  style,
}: BrandLogoProps) {
  if (variant === 'emblem') {
    return (
      <img
        src={OFFICIAL_LOGO_UI_SRC}
        alt="Dinosaur Collection"
        width={192}
        height={192}
        decoding="async"
        className={`block object-cover select-none scale-[1.64] ${imgClassName} ${className}`.trim()}
        style={style}
      />
    );
  }

  if (variant === 'hero') {
    return (
      <div
        className={`flex flex-col items-center text-center select-none ${className}`.trim()}
        style={style}
      >
        <div className="relative flex h-32 w-32 sm:h-36 sm:w-36 items-center justify-center overflow-hidden rounded-3xl border border-amber-400/50 bg-[#0E1115] shadow-2xl shadow-amber-950/60">
          <img
            src={OFFICIAL_LOGO_HERO_SRC}
            alt="Dinosaur Collection"
            width={512}
            height={512}
            decoding="async"
            className={`h-full w-full object-cover scale-[1.76] ${imgClassName}`.trim()}
          />
        </div>
        <span className="mt-4 font-[family-name:var(--font-display)] text-lg sm:text-2xl font-bold tracking-[0.16em] uppercase text-[#F4F1EA]">
          DINOSAUR COLLECTION
        </span>
        {subtitle && (
          <span className="mt-1 text-[11px] font-semibold tracking-[0.22em] uppercase text-amber-200/85">
            {subtitle}
          </span>
        )}
      </div>
    );
  }

  if (variant === 'collection') {
    return (
      <div
        data-testid="collection-brand-logo"
        className={`inline-flex items-center gap-3 select-none ${className}`.trim()}
        style={style}
      >
        <span className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-amber-500/45 bg-[#0E1115] shadow-md shadow-amber-950/40">
          <img
            src={OFFICIAL_LOGO_UI_SRC}
            alt="Dinosaur Collection"
            width={192}
            height={192}
            decoding="async"
            className={`h-full w-full object-cover scale-[1.76] ${imgClassName}`.trim()}
          />
        </span>
        <div className="min-w-0">
          <p className="font-[family-name:var(--font-display)] text-xs sm:text-sm font-bold tracking-[0.12em] uppercase text-[#F4F1EA] truncate">
            DINOSAUR COLLECTION
          </p>
          {subtitle && (
            <p className="text-[11px] font-medium tracking-wide text-amber-300/80 truncate">
              {subtitle}
            </p>
          )}
        </div>
      </div>
    );
  }

  // Default: 'header' compact lockup for MuseumShell
  return (
    <span
      className={`inline-flex items-center gap-2.5 select-none ${className}`.trim()}
      style={style}
    >
      <span
        aria-hidden="true"
        className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-amber-500/45 bg-[#0E1115] shadow-sm shadow-amber-950/40"
      >
        <img
          src={OFFICIAL_LOGO_UI_SRC}
          alt=""
          width={192}
          height={192}
          decoding="async"
          className={`h-full w-full object-cover scale-[1.76] ${imgClassName}`.trim()}
        />
      </span>
      <span className="font-[family-name:var(--font-display)] text-sm sm:text-base font-bold tracking-[0.06em] text-[#F4F1EA]">
        DINOSAUR COLLECTION
      </span>
    </span>
  );
}
