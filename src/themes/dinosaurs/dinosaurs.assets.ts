import type { RarityId } from '@/src/core';

export const DINOSAUR_CARD_ASSET_DIR = 'src/themes/dinosaurs/assets/cards';

export const DINOSAUR_CARD_ASSET_SPEC = {
  directory: DINOSAUR_CARD_ASSET_DIR,
  width: 768,
  height: 1152,
  aspectRatio: '2:3',
  format: 'webp',
  maxRecommendedBytes: 512 * 1024,
} as const;

export const SAMPLE_RARITY_CARD_IDS: Readonly<Record<RarityId, string>> = {
  common: 'dino_003_protoceratops',
  uncommon: 'dino_036_parasaurolophus',
  rare: 'dino_062_stegosaurus',
  epic: 'dino_081_therizinosaurus',
  legendary: 'dino_092_spinosaurus',
  mythic: 'dino_098_tyrannosaurus',
};

type GlobAssetMap = Record<string, string>;

function loadBundledCardAssets(): Map<string, string> {
  const assetMap = new Map<string, string>();
  let modules: GlobAssetMap = {};

  try {
    // Literal import.meta.glob required for Vite static AST asset bundling
    modules = import.meta.glob<string>('./assets/cards/*.webp', {
      eager: true,
      import: 'default',
    });
  } catch {
    // Non-Vite runtimes (e.g. Node tsx test runner) do not transform import.meta.glob
    modules = {};
  }

  for (const [modulePath, resolvedUrl] of Object.entries(modules)) {
    const filename = modulePath.split('/').pop() ?? '';
    if (filename.endsWith('.webp') && typeof resolvedUrl === 'string') {
      const id = filename.slice(0, -'.webp'.length);
      assetMap.set(id, resolvedUrl);
    }
  }

  return assetMap;
}

const BUNDLED_CARD_ASSETS = loadBundledCardAssets();

export function getExpectedCardAssetFilename(dinosaurId: string): string {
  return `${dinosaurId}.webp`;
}

export function getExpectedCardAssetPath(dinosaurId: string): string {
  return `${DINOSAUR_CARD_ASSET_DIR}/${getExpectedCardAssetFilename(dinosaurId)}`;
}

export function getDinosaurCardImageUrl(dinosaurId: string): string | null {
  return BUNDLED_CARD_ASSETS.get(dinosaurId) ?? null;
}

export function hasDinosaurCardImage(dinosaurId: string): boolean {
  return BUNDLED_CARD_ASSETS.has(dinosaurId);
}

export function getAvailableDinosaurAssetIds(): string[] {
  return Array.from(BUNDLED_CARD_ASSETS.keys()).sort();
}
