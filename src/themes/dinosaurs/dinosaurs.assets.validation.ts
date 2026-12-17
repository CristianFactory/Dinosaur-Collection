import type { CardDefinition, RarityId } from '@/src/core';
import {
  DINOSAUR_CARD_ASSET_SPEC,
  getExpectedCardAssetPath,
  SAMPLE_RARITY_CARD_IDS,
} from './dinosaurs.assets';
import { DINOSAUR_CARDS } from './dinosaurs.data';
import type { DinosaurMetadata } from './types';

export interface WebPAssetInspection {
  dinosaurId: string;
  filePath: string;
  bytes: number;
  width: number | null;
  height: number | null;
  isValidWebP: boolean;
}

export interface DinosaurAssetValidationReport {
  isValid: boolean;
  checkedCount: number;
  inspectedAssets: WebPAssetInspection[];
  missingIds: string[];
  duplicateIds: string[];
  unknownFiles: string[];
  errors: string[];
}

export interface FileSystemProbe {
  listWebpFilenames: (directoryPath: string) => string[];
  readFileBytes: (filePath: string) => Uint8Array;
}

/**
 * Parses width and height from a RIFF WEBP binary buffer (VP8, VP8L, or VP8X chunk)
 * without requiring native image libraries.
 */
export function parseWebPDimensions(
  buffer: Uint8Array,
): { isValidWebP: boolean; width: number | null; height: number | null } {
  if (buffer.length < 30) {
    return { isValidWebP: false, width: null, height: null };
  }

  const riff = String.fromCharCode(buffer[0], buffer[1], buffer[2], buffer[3]);
  const webp = String.fromCharCode(buffer[8], buffer[9], buffer[10], buffer[11]);
  if (riff !== 'RIFF' || webp !== 'WEBP') {
    return { isValidWebP: false, width: null, height: null };
  }

  const chunk = String.fromCharCode(buffer[12], buffer[13], buffer[14], buffer[15]);

  if (chunk === 'VP8X' && buffer.length >= 30) {
    const widthMinusOne = buffer[24] | (buffer[25] << 8) | (buffer[26] << 16);
    const heightMinusOne = buffer[27] | (buffer[28] << 8) | (buffer[29] << 16);
    return {
      isValidWebP: true,
      width: widthMinusOne + 1,
      height: heightMinusOne + 1,
    };
  }

  if (chunk === 'VP8 ' && buffer.length >= 30) {
    if (buffer[23] === 0x9d && buffer[24] === 0x01 && buffer[25] === 0x2a) {
      const width = (buffer[26] | (buffer[27] << 8)) & 0x3fff;
      const height = (buffer[28] | (buffer[29] << 8)) & 0x3fff;
      return { isValidWebP: true, width, height };
    }
  }

  if (chunk === 'VP8L' && buffer.length >= 25) {
    if (buffer[20] === 0x2f) {
      const b0 = buffer[21];
      const b1 = buffer[22];
      const b2 = buffer[23];
      const b3 = buffer[24];
      const width = 1 + (((b1 & 0x3f) << 8) | b0);
      const height = 1 + (((b3 & 0x0f) << 10) | (b2 << 2) | ((b1 & 0xc0) >> 6));
      return { isValidWebP: true, width, height };
    }
  }

  return { isValidWebP: true, width: null, height: null };
}

function validateCardAssetSet(
  expectedCards: readonly CardDefinition<DinosaurMetadata>[],
  probe: FileSystemProbe,
  strictFullCatalog: boolean,
): DinosaurAssetValidationReport {
  const errors: string[] = [];
  const missingIds: string[] = [];
  const duplicateIds: string[] = [];
  const unknownFiles: string[] = [];
  const inspectedAssets: WebPAssetInspection[] = [];

  const allCatalogIds = new Set(DINOSAUR_CARDS.map((card) => card.id));
  const filesOnDisk = probe.listWebpFilenames(DINOSAUR_CARD_ASSET_SPEC.directory);
  const seenFileIds = new Set<string>();

  for (const filename of filesOnDisk) {
    if (!filename.endsWith('.webp')) {
      unknownFiles.push(filename);
      errors.push(`Non-WebP file inside card assets directory: "${filename}"`);
      continue;
    }
    const id = filename.slice(0, -'.webp'.length);
    if (seenFileIds.has(id)) {
      duplicateIds.push(id);
      errors.push(`Duplicate asset file for dinosaur id: "${id}"`);
    }
    seenFileIds.add(id);

    if (!allCatalogIds.has(id)) {
      unknownFiles.push(filename);
      errors.push(`Asset file "${filename}" does not match any catalog dinosaur ID`);
    }
  }

  for (const card of expectedCards) {
    const expectedPath = getExpectedCardAssetPath(card.id);
    if (card.imageAsset !== expectedPath) {
      errors.push(
        `Card "${card.id}" imageAsset mismatch: expected "${expectedPath}", got "${card.imageAsset}"`,
      );
    }

    if (!seenFileIds.has(card.id)) {
      missingIds.push(card.id);
      errors.push(`Missing card illustration WebP for "${card.id}" (${expectedPath})`);
      continue;
    }

    const bytes = probe.readFileBytes(expectedPath);
    const parsed = parseWebPDimensions(bytes);
    const inspection: WebPAssetInspection = {
      dinosaurId: card.id,
      filePath: expectedPath,
      bytes: bytes.length,
      width: parsed.width,
      height: parsed.height,
      isValidWebP: parsed.isValidWebP,
    };
    inspectedAssets.push(inspection);

    if (!parsed.isValidWebP) {
      errors.push(`File "${expectedPath}" is not a valid WebP image`);
    }
    if (
      parsed.width !== DINOSAUR_CARD_ASSET_SPEC.width ||
      parsed.height !== DINOSAUR_CARD_ASSET_SPEC.height
    ) {
      errors.push(
        `File "${expectedPath}" has dimensions ${parsed.width}x${parsed.height}; expected ${DINOSAUR_CARD_ASSET_SPEC.width}x${DINOSAUR_CARD_ASSET_SPEC.height}`,
      );
    }
    if (bytes.length === 0 || bytes.length > DINOSAUR_CARD_ASSET_SPEC.maxRecommendedBytes) {
      errors.push(
        `File "${expectedPath}" size (${bytes.length} B) outside optimized bounds (1..${DINOSAUR_CARD_ASSET_SPEC.maxRecommendedBytes} B)`,
      );
    }
  }

  if (strictFullCatalog && expectedCards.length !== 100) {
    errors.push(`Full asset validation expected 100 cards, got ${expectedCards.length}`);
  }

  return {
    isValid: errors.length === 0,
    checkedCount: expectedCards.length,
    inspectedAssets,
    missingIds,
    duplicateIds,
    unknownFiles,
    errors,
  };
}

export function validateSampleRarityAssets(
  probe: FileSystemProbe,
): DinosaurAssetValidationReport {
  const cardsById = new Map(DINOSAUR_CARDS.map((card) => [card.id, card]));
  const sampleIds = Object.values(SAMPLE_RARITY_CARD_IDS);
  const sampleCards: CardDefinition<DinosaurMetadata>[] = [];
  const coveredRarities = new Set<RarityId>();

  for (const id of sampleIds) {
    const card = cardsById.get(id);
    if (card) {
      sampleCards.push(card);
      coveredRarities.add(card.rarity);
    }
  }

  const report = validateCardAssetSet(sampleCards, probe, false);
  if (coveredRarities.size !== 6) {
    report.errors.push(`Sample batch must cover all 6 rarities; covered ${coveredRarities.size}`);
    report.isValid = false;
  }
  return report;
}

export function validateAllDinosaurAssets(
  probe: FileSystemProbe,
): DinosaurAssetValidationReport {
  return validateCardAssetSet(DINOSAUR_CARDS, probe, true);
}

export function validatePresentDinosaurAssets(
  probe: FileSystemProbe,
): DinosaurAssetValidationReport {
  const filenames = probe.listWebpFilenames(DINOSAUR_CARD_ASSET_SPEC.directory);
  const presentIds = new Set(
    filenames
      .filter((name) => name.endsWith('.webp'))
      .map((name) => name.slice(0, -'.webp'.length)),
  );
  const presentCards = DINOSAUR_CARDS.filter((card) => presentIds.has(card.id));
  return validateCardAssetSet(presentCards, probe, false);
}

