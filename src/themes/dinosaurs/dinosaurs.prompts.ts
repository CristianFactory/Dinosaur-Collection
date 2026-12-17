import type { CardDefinition, RarityId } from '@/src/core';
import { DINOSAUR_CARDS } from './dinosaurs.data';
import { RARITY_CARD_DESIGNS } from './design/cardDesign.config';
import { getExpectedCardAssetFilename, getExpectedCardAssetPath } from './dinosaurs.assets';
import type { DinosaurMetadata } from './types';

export interface DinosaurIllustrationPromptSpec {
  readonly dinosaurId: string;
  readonly cardNumber: number;
  readonly rarity: RarityId;
  readonly scientificName: string;
  readonly filename: string;
  readonly assetPath: string;
  readonly aspectRatio: '2:3';
  readonly targetResolution: '768x1152';
  readonly prompt: string;
}

const DIET_VISUAL_CONTEXT: Record<DinosaurMetadata['diet'], string> = {
  carnivore: 'predatory stance with alert forward focus',
  herbivore: 'natural herbivorous browsing or alert walking stance',
  omnivore: 'agile foraging posture amidst natural ground cover',
  piscivore: 'waterfront hunting posture beside clear shallow river water',
  insectivore: 'attentive nimble posture inspecting forest floor or undergrowth',
};

const RARITY_CAMERA_DIRECTION: Record<RarityId, string> = {
  common:
    'Crisp natural midday field lighting, clean eye-level three-quarter profile, understated documentary museum balance',
  uncommon:
    'Warm directional golden afternoon sunbeams through light atmospheric mist, dynamic three-quarter walking pose',
  rare:
    'Dramatic storm-cleared sky backlighting with crisp rim highlights, monumental low-angle three-quarter framing',
  epic:
    'Cinematic chiaroscuro volumetric light filtering through ancient foliage, majestic upward-angled museum composition',
  legendary:
    'Spectacular golden-hour backlighting with luminous environmental reflections, commanding heroic low-angle perspective',
  mythic:
    'Extraordinary monumental dusk rim lighting with deep atmospheric depth, museum centerpiece masterpiece composition',
};

export function buildDinosaurIllustrationPrompt(
  card: CardDefinition<DinosaurMetadata>,
): DinosaurIllustrationPromptSpec {
  const { metadata, rarity, id, cardNumber } = card;
  const rarityMood = RARITY_CAMERA_DIRECTION[rarity] ?? RARITY_CARD_DESIGNS[rarity].lightingMood.en;
  const stanceHint = DIET_VISUAL_CONTEXT[metadata.diet];

  const prompt = [
    `Photorealistic natural history museum paleoart illustration of ${metadata.scientificName}`,
    `in its natural ${metadata.epochDetail.en} environment (${metadata.habitat.en}, ${metadata.geographicRegion.en}).`,
    `Scientifically accurate anatomy: ${metadata.physicalCharacteristics.en}.`,
    `Pose: ${stanceHint}, full body clearly framed with breathing room for a vertical collectible card window.`,
    `Visual atmosphere: ${rarityMood}, detailed organic skin/scales or plumage textures strictly consistent with fossil evidence.`,
    `Strictly no text, no labels, no numbers, no borders, no cartoon stylization, vertical 2:3 portrait composition.`,
  ].join(' ');

  return {
    dinosaurId: id,
    cardNumber,
    rarity,
    scientificName: metadata.scientificName,
    filename: getExpectedCardAssetFilename(id),
    assetPath: getExpectedCardAssetPath(id),
    aspectRatio: '2:3',
    targetResolution: '768x1152',
    prompt,
  };
}

export const ALL_DINOSAUR_ILLUSTRATION_PROMPTS: readonly DinosaurIllustrationPromptSpec[] =
  DINOSAUR_CARDS.map(buildDinosaurIllustrationPrompt);

const PROMPTS_BY_ID = new Map<string, DinosaurIllustrationPromptSpec>(
  ALL_DINOSAUR_ILLUSTRATION_PROMPTS.map((item) => [item.dinosaurId, item]),
);

export function getDinosaurIllustrationPrompt(
  dinosaurId: string,
): DinosaurIllustrationPromptSpec | undefined {
  return PROMPTS_BY_ID.get(dinosaurId);
}

export function getDinosaurPromptBatches(
  batchSize = 10,
  excludeIds: ReadonlySet<string> = new Set(),
): DinosaurIllustrationPromptSpec[][] {
  const pending = ALL_DINOSAUR_ILLUSTRATION_PROMPTS.filter(
    (spec) => !excludeIds.has(spec.dinosaurId),
  );
  const batches: DinosaurIllustrationPromptSpec[][] = [];
  for (let i = 0; i < pending.length; i += batchSize) {
    batches.push(pending.slice(i, i + batchSize));
  }
  return batches;
}
