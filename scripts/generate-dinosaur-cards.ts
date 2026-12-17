import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { GoogleGenAI } from '@google/genai';
import {
  ALL_DINOSAUR_ILLUSTRATION_PROMPTS,
  DINOSAUR_CARDS,
  DINOSAUR_CARD_ASSET_SPEC,
  getDinosaurPromptBatches,
  parseWebPDimensions,
  type DinosaurIllustrationPromptSpec,
} from '../src/themes/dinosaurs/index';

const execFileAsync = promisify(execFile);

const BATCH_SIZE = 10;
const MAX_RETRIES_PER_IMAGE = 3;
const MODEL_NAME = 'gemini-3.1-flash-lite-image';

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getExistingValidIds(assetDir: string): Set<string> {
  const validIds = new Set<string>();
  if (!fs.existsSync(assetDir)) {
    return validIds;
  }

  for (const card of DINOSAUR_CARDS) {
    const filePath = path.join(assetDir, `${card.id}.webp`);
    if (!fs.existsSync(filePath)) {
      continue;
    }
    const bytes = fs.readFileSync(filePath);
    const parsed = parseWebPDimensions(bytes);
    if (
      parsed.isValidWebP &&
      parsed.width === DINOSAUR_CARD_ASSET_SPEC.width &&
      parsed.height === DINOSAUR_CARD_ASSET_SPEC.height &&
      bytes.length > 0 &&
      bytes.length <= DINOSAUR_CARD_ASSET_SPEC.maxRecommendedBytes
    ) {
      validIds.add(card.id);
    }
  }

  return validIds;
}

function extensionForMime(mimeType: string): string {
  if (mimeType.includes('png')) return 'png';
  if (mimeType.includes('webp')) return 'webp';
  return 'jpg';
}

async function generateSingleCardImage(
  ai: GoogleGenAI,
  spec: DinosaurIllustrationPromptSpec,
  assetDir: string,
): Promise<{ bytes: number; width: number; height: number }> {
  const targetPath = path.join(assetDir, spec.filename);
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dino-gen-'));

  try {
    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: {
        parts: [{ text: spec.prompt }],
      },
      config: {
        imageConfig: {
          aspectRatio: '2:3',
        },
      },
    });

    let encodedImage: string | null = null;
    let mimeType = 'image/png';

    for (const part of response.candidates?.[0]?.content?.parts ?? []) {
      if (part.thought) {
        continue;
      }
      if (part.inlineData?.data) {
        encodedImage = part.inlineData.data;
        mimeType = part.inlineData.mimeType ?? 'image/png';
        break;
      }
    }

    if (!encodedImage) {
      throw new Error(`No image payload returned by ${MODEL_NAME} for ${spec.dinosaurId}`);
    }

    const rawPath = path.join(tmpDir, `${spec.dinosaurId}.${extensionForMime(mimeType)}`);
    const tmpWebpPath = path.join(tmpDir, `${spec.dinosaurId}.webp`);
    fs.writeFileSync(rawPath, Buffer.from(encodedImage, 'base64'));

    await execFileAsync('convert', [
      rawPath,
      '-strip',
      '-resize',
      `${DINOSAUR_CARD_ASSET_SPEC.width}x${DINOSAUR_CARD_ASSET_SPEC.height}^`,
      '-gravity',
      'center',
      '-extent',
      `${DINOSAUR_CARD_ASSET_SPEC.width}x${DINOSAUR_CARD_ASSET_SPEC.height}`,
      '-quality',
      '86',
      '-define',
      'webp:method=6',
      tmpWebpPath,
    ]);

    const webpBytes = fs.readFileSync(tmpWebpPath);
    const parsed = parseWebPDimensions(webpBytes);

    if (
      !parsed.isValidWebP ||
      parsed.width !== DINOSAUR_CARD_ASSET_SPEC.width ||
      parsed.height !== DINOSAUR_CARD_ASSET_SPEC.height
    ) {
      throw new Error(
        `Invalid WebP dimensions for ${spec.dinosaurId}: ${parsed.width}x${parsed.height}`,
      );
    }

    if (webpBytes.length === 0 || webpBytes.length > DINOSAUR_CARD_ASSET_SPEC.maxRecommendedBytes) {
      throw new Error(
        `WebP file size out of bounds for ${spec.dinosaurId}: ${webpBytes.length} bytes`,
      );
    }

    fs.copyFileSync(tmpWebpPath, targetPath);

    return {
      bytes: webpBytes.length,
      width: parsed.width,
      height: parsed.height,
    };
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

async function generateWithRetry(
  ai: GoogleGenAI,
  spec: DinosaurIllustrationPromptSpec,
  assetDir: string,
): Promise<{ bytes: number; width: number; height: number }> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= MAX_RETRIES_PER_IMAGE; attempt++) {
    try {
      return await generateSingleCardImage(ai, spec, assetDir);
    } catch (error) {
      lastError = error;
      if (attempt < MAX_RETRIES_PER_IMAGE) {
        await sleep(1500 * attempt);
      }
    }
  }
  throw lastError;
}

function verifyBatchOnDisk(
  batch: readonly DinosaurIllustrationPromptSpec[],
  assetDir: string,
): void {
  const seen = new Set<string>();
  for (const spec of batch) {
    if (seen.has(spec.dinosaurId)) {
      throw new Error(`Duplicate ID in batch: ${spec.dinosaurId}`);
    }
    seen.add(spec.dinosaurId);

    const filePath = path.join(assetDir, spec.filename);
    if (!fs.existsSync(filePath)) {
      throw new Error(`Missing output file after batch: ${filePath}`);
    }
    const bytes = fs.readFileSync(filePath);
    const parsed = parseWebPDimensions(bytes);
    if (
      !parsed.isValidWebP ||
      parsed.width !== DINOSAUR_CARD_ASSET_SPEC.width ||
      parsed.height !== DINOSAUR_CARD_ASSET_SPEC.height
    ) {
      throw new Error(`Post-batch WebP verification failed for ${spec.dinosaurId}`);
    }
  }
}

async function main(): Promise<void> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY environment variable is required');
  }

  const rootDir = process.cwd();
  const assetDir = path.resolve(rootDir, DINOSAUR_CARD_ASSET_SPEC.directory);
  fs.mkdirSync(assetDir, { recursive: true });

  const existingIds = getExistingValidIds(assetDir);
  const batches = getDinosaurPromptBatches(BATCH_SIZE, existingIds);

  console.log(
    `Catalog total: ${ALL_DINOSAUR_ILLUSTRATION_PROMPTS.length} | Already valid: ${existingIds.size} | Pending: ${ALL_DINOSAUR_ILLUSTRATION_PROMPTS.length - existingIds.size} (${batches.length} batches)`,
  );

  if (batches.length === 0) {
    console.log('All 100 dinosaur illustrations already exist and pass WebP checks.');
    return;
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  for (let batchIndex = 0; batchIndex < batches.length; batchIndex++) {
    const batch = batches[batchIndex];
    console.log(
      `\n--- Batch ${batchIndex + 1}/${batches.length} (${batch.length} cards) ---`,
    );

    for (const spec of batch) {
      const targetPath = path.join(assetDir, spec.filename);
      if (fs.existsSync(targetPath)) {
        const bytes = fs.readFileSync(targetPath);
        const parsed = parseWebPDimensions(bytes);
        if (
          parsed.isValidWebP &&
          parsed.width === DINOSAUR_CARD_ASSET_SPEC.width &&
          parsed.height === DINOSAUR_CARD_ASSET_SPEC.height
        ) {
          console.log(`  [SKIP] ${spec.dinosaurId} already valid (${bytes.length} B)`);
          continue;
        }
      }

      const result = await generateWithRetry(ai, spec, assetDir);
      console.log(
        `  [OK] ${spec.dinosaurId} -> ${result.width}x${result.height} WebP (${(result.bytes / 1024).toFixed(1)} KB)`,
      );
    }

    verifyBatchOnDisk(batch, assetDir);
    const totalDone = getExistingValidIds(assetDir).size;
    console.log(
      `Batch ${batchIndex + 1}/${batches.length} verified on disk. Total ready: ${totalDone}/100`,
    );
  }
}

main().catch((error) => {
  console.error('Batch generation failed:', error);
  process.exit(1);
});
