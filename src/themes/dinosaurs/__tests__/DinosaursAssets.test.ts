import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  ALL_DINOSAUR_ILLUSTRATION_PROMPTS,
  DINOSAUR_CARDS,
  DINOSAUR_CARD_ASSET_SPEC,
  getDinosaurIllustrationPrompt,
  getDinosaurPromptBatches,
  getExpectedCardAssetFilename,
  getExpectedCardAssetPath,
  MASTER_CARD_SPEC,
  parseWebPDimensions,
  RARITY_CARD_DESIGNS,
  SAMPLE_RARITY_CARD_IDS,
  validatePresentDinosaurAssets,
  validateSampleRarityAssets,
  type FileSystemProbe,
} from '../index';

function createNodeFsProbe(): FileSystemProbe {
  const rootDir = process.cwd();
  return {
    listWebpFilenames(directoryPath: string): string[] {
      const fullDir = path.resolve(rootDir, directoryPath);
      if (!fs.existsSync(fullDir)) {
        return [];
      }
      return fs.readdirSync(fullDir).sort();
    },
    readFileBytes(filePath: string): Uint8Array {
      const fullPath = path.resolve(rootDir, filePath);
      return fs.readFileSync(fullPath);
    },
  };
}

test('1. Master card specification and all 6 rarity visual treatments are complete', () => {
  assert.equal(MASTER_CARD_SPEC.aspectRatio, '2:3');
  assert.equal(MASTER_CARD_SPEC.targetWidthPx, 768);
  assert.equal(MASTER_CARD_SPEC.targetHeightPx, 1152);
  assert.equal(MASTER_CARD_SPEC.artworkHeightPercent, 75);
  assert.equal(MASTER_CARD_SPEC.plaqueHeightPercent, 25);
  assert.equal(MASTER_CARD_SPEC.textEmbeddedInImage, false);

  const rarities = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic'] as const;
  const treatments = new Set(rarities.map((r) => RARITY_CARD_DESIGNS[r].treatment));
  assert.equal(treatments.size, 6);

  rarities.forEach((rarity, idx) => {
    const spec = RARITY_CARD_DESIGNS[rarity];
    assert.equal(spec.rankPips, idx + 1);
    assert.ok(spec.lightingMood.es.length > 0);
    assert.ok(spec.lightingMood.fr.length > 0);
    assert.ok(spec.lightingMood.en.length > 0);
    assert.ok(spec.frameDescription.es.length > 0);
  });
});

test('2. Every dinosaur card references its stable WebP path by exact ID', () => {
  assert.equal(DINOSAUR_CARDS.length, 100);
  const seenPaths = new Set<string>();

  for (const card of DINOSAUR_CARDS) {
    const expectedPath = getExpectedCardAssetPath(card.id);
    assert.equal(card.imageAsset, expectedPath);
    assert.equal(
      path.basename(card.imageAsset),
      getExpectedCardAssetFilename(card.id),
    );
    assert.equal(seenPaths.has(card.imageAsset), false);
    seenPaths.add(card.imageAsset);
  }
});

test('3. Sample batch covers all 6 rarities with real optimized 768x1152 WebP assets', () => {
  const probe = createNodeFsProbe();
  const report = validateSampleRarityAssets(probe);

  assert.equal(
    report.isValid,
    true,
    `Sample asset validation errors:\n${report.errors.join('\n')}`,
  );
  assert.equal(report.checkedCount, 6);
  assert.equal(report.inspectedAssets.length, 6);
  assert.deepEqual(report.missingIds, []);
  assert.deepEqual(report.duplicateIds, []);
  assert.deepEqual(report.unknownFiles, []);

  for (const asset of report.inspectedAssets) {
    assert.equal(asset.isValidWebP, true);
    assert.equal(asset.width, DINOSAUR_CARD_ASSET_SPEC.width);
    assert.equal(asset.height, DINOSAUR_CARD_ASSET_SPEC.height);
    assert.ok(asset.bytes > 10_000 && asset.bytes <= DINOSAUR_CARD_ASSET_SPEC.maxRecommendedBytes);
  }
});

test('4. Individualized scientific illustration prompts exist for all 100 species and batch cleanly for remaining 94', () => {
  assert.equal(ALL_DINOSAUR_ILLUSTRATION_PROMPTS.length, 100);

  const uniquePrompts = new Set(ALL_DINOSAUR_ILLUSTRATION_PROMPTS.map((p) => p.prompt));
  assert.equal(uniquePrompts.size, 100);

  for (const spec of ALL_DINOSAUR_ILLUSTRATION_PROMPTS) {
    assert.ok(spec.prompt.includes(spec.scientificName));
    assert.ok(spec.prompt.includes('Strictly no text'));
    assert.equal(spec.aspectRatio, '2:3');
    assert.equal(spec.targetResolution, '768x1152');
    assert.equal(getDinosaurIllustrationPrompt(spec.dinosaurId)?.prompt, spec.prompt);
  }

  const sampleSet = new Set(Object.values(SAMPLE_RARITY_CARD_IDS));
  const remainingBatches = getDinosaurPromptBatches(10, sampleSet);
  const remainingCount = remainingBatches.reduce((sum, batch) => sum + batch.length, 0);
  assert.equal(remainingCount, 94);
});

test('5. WebP header parser rejects malformed binary buffers cleanly', () => {
  const invalid = parseWebPDimensions(new Uint8Array([1, 2, 3, 4]));
  assert.equal(invalid.isValidWebP, false);
  assert.equal(invalid.width, null);
  assert.equal(invalid.height, null);
});

test('6. All 100 generated WebP assets on disk pass strict 768x1152 full-catalog quality control', () => {
  const probe = createNodeFsProbe();
  const report = validatePresentDinosaurAssets(probe);

  assert.equal(
    report.isValid,
    true,
    `Present asset validation errors:\n${report.errors.join('\n')}`,
  );
  assert.equal(report.checkedCount, 100);
  assert.equal(report.inspectedAssets.length, 100);
  assert.deepEqual(report.missingIds, []);
  assert.deepEqual(report.duplicateIds, []);
  assert.deepEqual(report.unknownFiles, []);
});

test('7. Catalog 100 IDs match disk WebP filenames 100% cleanly and dinosaurs.assets.ts uses literal import.meta.glob', () => {
  const cardsDir = path.resolve(process.cwd(), DINOSAUR_CARD_ASSET_SPEC.directory);
  const diskWebps = fs
    .readdirSync(cardsDir)
    .filter((f) => f.endsWith('.webp'))
    .sort();
  const catalogIdSet = new Set(DINOSAUR_CARDS.map((card) => card.id));

  let matchedCount = 0;
  let pendingCount = 0;

  for (const webp of diskWebps) {
    const idFromFile = webp.slice(0, -'.webp'.length);
    assert.equal(
      catalogIdSet.has(idFromFile),
      true,
      `WebP file "${webp}" does not match any of the 100 catalog IDs`,
    );
  }

  for (const card of DINOSAUR_CARDS) {
    const expectedFile = `${card.id}.webp`;
    if (diskWebps.includes(expectedFile)) {
      matchedCount += 1;
    } else {
      pendingCount += 1;
    }
  }

  assert.equal(matchedCount, 100);
  assert.equal(pendingCount, 0);
  assert.equal(matchedCount + pendingCount, 100);

  const assetsSource = fs.readFileSync(
    path.resolve(process.cwd(), 'src/themes/dinosaurs/dinosaurs.assets.ts'),
    'utf8',
  );
  assert.match(
    assetsSource,
    /import\.meta\.glob(?:<[^>]+>)?\('\.\/assets\/cards\/\*\.webp'/,
  );
});
