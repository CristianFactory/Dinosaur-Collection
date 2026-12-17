import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { RarityId } from '@/src/core';
import {
  DinosaurCard,
  DINOSAUR_CARDS,
  getRarityEffectSpec,
  MASTER_CARD_SPEC,
  RARITY_CARD_DESIGNS,
  RARITY_EFFECTS_CONFIG,
  type CardEffectIntensity,
} from '@/src/themes/dinosaurs';
import { DiscoveryRevealStage } from '../components/DiscoveryRevealStage';

const ALL_RARITIES: readonly RarityId[] = [
  'common',
  'uncommon',
  'rare',
  'epic',
  'legendary',
  'mythic',
];

function getSampleCardForRarity(rarity: RarityId) {
  const card = DINOSAUR_CARDS.find((c) => c.rarity === rarity);
  assert.ok(card, `Expected catalog card for rarity ${rarity}`);
  return card;
}

test('1. Centralized RARITY_EFFECTS_CONFIG links to RARITY_CARD_DESIGNS & MASTER_CARD_SPEC for all 6 rarities', () => {
  const materialIds = new Set<string>();

  for (const rarity of ALL_RARITIES) {
    const spec = getRarityEffectSpec(rarity);
    assert.equal(spec, RARITY_EFFECTS_CONFIG[rarity]);
    assert.equal(spec.masterSpec, MASTER_CARD_SPEC);
    assert.equal(spec.baseDesign, RARITY_CARD_DESIGNS[rarity]);
    materialIds.add(spec.materialId);
  }

  assert.equal(materialIds.size, 6);
  // Common must never have particles or sparkles
  assert.equal(RARITY_EFFECTS_CONFIG.common.particleCount.gallery, 0);
  assert.equal(RARITY_EFFECTS_CONFIG.common.particleCount.detail, 0);
  assert.equal(RARITY_EFFECTS_CONFIG.common.particleCount.discovery, 0);
  assert.equal(RARITY_EFFECTS_CONFIG.common.hasCornerSparkles.discovery, false);

  // Gallery keeps zero particles across all rarities for smooth Android scroll
  for (const rarity of ALL_RARITIES) {
    assert.equal(RARITY_EFFECTS_CONFIG[rarity].particleCount.gallery, 0);
  }

  // Mythic discovery must exceed all others in particle richness and reveal cadence
  assert.ok(
    RARITY_EFFECTS_CONFIG.mythic.particleCount.discovery >
      RARITY_EFFECTS_CONFIG.epic.particleCount.discovery,
  );
  assert.ok(
    RARITY_EFFECTS_CONFIG.mythic.discovery.revealDurationSec >
      RARITY_EFFECTS_CONFIG.legendary.discovery.revealDurationSec,
  );
});

test('2. All CSS classes referenced by RARITY_EFFECTS_CONFIG exist in src/index.css with prefers-reduced-motion', () => {
  const css = fs.readFileSync(
    path.resolve(process.cwd(), 'src/index.css'),
    'utf8',
  );
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(css, /html\.reduced-motion \*/);

  const intensities: readonly CardEffectIntensity[] = ['gallery', 'detail', 'discovery'];
  for (const rarity of ALL_RARITIES) {
    const spec = getRarityEffectSpec(rarity);
    assert.ok(
      css.includes(`.${spec.frameMaterialClass}`),
      `Missing CSS class .${spec.frameMaterialClass} for ${rarity}`,
    );

    for (const intensity of intensities) {
      const rim = spec.rimAnimatedClass[intensity];
      if (rim) {
        for (const cls of rim.split(/\s+/)) {
          assert.ok(
            css.includes(`.${cls}`),
            `Missing CSS class .${cls} for ${rarity} (${intensity})`,
          );
        }
      }

      const aura = spec.outerAuraAnimatedClass[intensity];
      if (aura) {
        assert.ok(
          css.includes(`.${aura}`),
          `Missing aura CSS class .${aura} for ${rarity} (${intensity})`,
        );
      }

      const sweep = spec.glassSweepClass[intensity];
      if (sweep) {
        assert.ok(
          css.includes(`.${sweep}`),
          `Missing sweep CSS class .${sweep} for ${rarity} (${intensity})`,
        );
      }
    }
  }
});

test('3. DinosaurCard renders distinct material, intensity, reduced-motion, locked, and visualEffectsEnabled states', () => {
  const mythicCard = getSampleCardForRarity('mythic');
  const rareCard = getSampleCardForRarity('rare');
  const commonCard = getSampleCardForRarity('common');

  // Gallery mythic: material present, zero particle motes, static aura
  const mythicGalleryHtml = renderToStaticMarkup(
    createElement(DinosaurCard, {
      card: mythicCard,
      effectIntensity: 'gallery',
      effectsEnabled: true,
      disableMotion: false,
      isLocked: false,
    }),
  );
  assert.ok(mythicGalleryHtml.includes('dino-material-obsidian'));
  assert.ok(mythicGalleryHtml.includes('data-effect-intensity="gallery"'));
  assert.equal(mythicGalleryHtml.includes('dino-particle-mote'), false);

  // Detail mythic: full obsidian + rose-gold/crimson rim orbit + aura + glass sweep + corner sparkles + particles
  const mythicDetailHtml = renderToStaticMarkup(
    createElement(DinosaurCard, {
      card: mythicCard,
      effectIntensity: 'detail',
      effectsEnabled: true,
      disableMotion: false,
      isLocked: false,
    }),
  );
  assert.ok(mythicDetailHtml.includes('dino-rim-mythic-orbit'));
  assert.ok(mythicDetailHtml.includes('dino-aura-mythic'));
  assert.ok(mythicDetailHtml.includes('dino-glass-sweep-mythic'));
  assert.ok(mythicDetailHtml.includes('dino-sparkle-glint'));
  assert.ok(mythicDetailHtml.includes('dino-particle-mote'));

  // Detail rare with disableMotion=true: static sapphire material & rim preserved, animated orbit/sparkles suppressed
  const rareStaticHtml = renderToStaticMarkup(
    createElement(DinosaurCard, {
      card: rareCard,
      effectIntensity: 'detail',
      effectsEnabled: true,
      disableMotion: true,
      isLocked: false,
    }),
  );
  assert.ok(rareStaticHtml.includes('dino-material-sapphire'));
  assert.equal(rareStaticHtml.includes('dino-rim-sapphire-orbit'), false);
  assert.equal(rareStaticHtml.includes('dino-sparkle-glint'), false);

  // effectsEnabled=false suppresses glows, particles, and sweeps cleanly
  const mythicNoEffectsHtml = renderToStaticMarkup(
    createElement(DinosaurCard, {
      card: mythicCard,
      effectIntensity: 'detail',
      effectsEnabled: false,
      disableMotion: false,
      isLocked: false,
    }),
  );
  assert.equal(mythicNoEffectsHtml.includes('dino-aura-mythic'), false);
  assert.equal(mythicNoEffectsHtml.includes('dino-particle-mote'), false);
  assert.equal(mythicNoEffectsHtml.includes('dino-glass-sweep-mythic'), false);

  // Locked card omits particles, sparkles, and rim sweeps
  const mythicLockedHtml = renderToStaticMarkup(
    createElement(DinosaurCard, {
      card: mythicCard,
      effectIntensity: 'gallery',
      effectsEnabled: true,
      disableMotion: false,
      isLocked: true,
    }),
  );
  assert.equal(mythicLockedHtml.includes('dino-aura-mythic'), false);
  assert.equal(mythicLockedHtml.includes('dino-material-obsidian'), false);

  // Common card keeps slate texture without particles or sparkles even in discovery
  const commonDiscoveryHtml = renderToStaticMarkup(
    createElement(DinosaurCard, {
      card: commonCard,
      effectIntensity: 'discovery',
      effectsEnabled: true,
      disableMotion: false,
      isLocked: false,
    }),
  );
  assert.ok(commonDiscoveryHtml.includes('dino-material-slate'));
  assert.equal(commonDiscoveryHtml.includes('dino-particle-mote'), false);
  assert.equal(commonDiscoveryHtml.includes('dino-sparkle-glint'), false);
});

test('4. DiscoveryRevealStage renders distinct reveal choreography for all 6 rarities', () => {
  for (const rarity of ALL_RARITIES) {
    const card = getSampleCardForRarity(rarity);
    const html = renderToStaticMarkup(
      createElement(DiscoveryRevealStage, {
        card,
        locale: 'es',
        duplicateCount: 0,
        isNew: true,
        disableMotion: false,
        effectsEnabled: true,
        onSelect: () => undefined,
      }),
    );

    assert.ok(html.includes(`data-discovery-rarity="${rarity}"`));
    assert.ok(html.includes('data-effect-intensity="discovery"'));

    if (rarity === 'legendary' || rarity === 'mythic') {
      assert.ok(
        html.includes('dino-crown-rays'),
        `Expected crown ray burst in discovery for ${rarity}`,
      );
    } else {
      assert.equal(
        html.includes('dino-crown-rays'),
        false,
        `Did not expect crown ray burst in discovery for ${rarity}`,
      );
    }
  }
});
