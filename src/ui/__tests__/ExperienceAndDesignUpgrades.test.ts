import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { IDBFactory } from 'fake-indexeddb';
import { MockAdProvider, WebIndexedDBStorage } from '@/src/platform';
import { DINOSAUR_CARDS, DinosaurCard } from '@/src/themes/dinosaurs';
import {
  BrandLogo,
  OFFICIAL_LOGO_HERO_SRC,
  OFFICIAL_LOGO_UI_SRC,
} from '../components/BrandLogo';
import { CinematicCardOpeningOverlay } from '../components/CinematicCardOpeningOverlay';
import { DiscoveryRevealStage } from '../components/DiscoveryRevealStage';
import { MuseumShell } from '../components/MuseumShell';
import {
  OPENING_BRAND_INTRO_DURATION_MS,
  OpeningBrandIntro,
} from '../components/OpeningBrandIntro';
import { LEGENDARY_VIDEO_DURATION_SEC } from '../opening3d/impact/legendaryVideoAsset';
import { MYTHIC_VIDEO_DURATION_SEC } from '../opening3d/impact/mythicVideoAsset';
import { AppProvider } from '../state/AppContext';
import { AppController } from '../state/AppController';
import { CollectionView } from '../views/CollectionView';

test('1. Worm-like dinosaur head SVG is eliminated across UI components and 3D card back', () => {
  const filesToCheck = [
    'src/ui/components/MuseumShell.tsx',
    'src/ui/components/CinematicCardOpeningOverlay.tsx',
    'src/themes/dinosaurs/components/DinosaurCard.tsx',
    'src/ui/opening3d/Card3DReveal.ts',
  ];

  for (const relPath of filesToCheck) {
    const src = fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf8');
    assert.equal(
      src.includes('M14 44c4-12'),
      false,
      `Legacy worm path M14 44 still present in ${relPath}`,
    );
    assert.equal(
      src.includes('M5 17c1.8-5.5'),
      false,
      `Legacy worm path M5 17 still present in ${relPath}`,
    );
    assert.equal(
      src.includes('bezierCurveTo(18, 32, 24, 24'),
      false,
      `Legacy worm bezier still present in ${relPath}`,
    );
  }

  // Official PNG brand logo assets exist on disk
  assert.ok(
    fs.existsSync(
      path.resolve(process.cwd(), 'public', OFFICIAL_LOGO_UI_SRC.replace(/^\//, '')),
    ),
  );
  assert.ok(
    fs.existsSync(
      path.resolve(process.cwd(), 'public', OFFICIAL_LOGO_HERO_SRC.replace(/^\//, '')),
    ),
  );
});

test('2. Official BrandLogo renders enlarged across MuseumShell, locked DinosaurCard, OpeningBrandIntro & 3D card back, and CollectionView avoids duplicate top logo', async () => {
  const storage = new WebIndexedDBStorage({
    databaseName: `experience_upgrades_db_${Date.now()}`,
    indexedDBFactory: new IDBFactory(),
  });
  const controller = new AppController({
    storage,
    adProvider: new MockAdProvider({ rewardAmount: 10 }),
  });
  await controller.initialize();

  // MuseumShell uses official enlarged logo
  const shellHtml = renderToStaticMarkup(
    React.createElement(AppProvider, {
      controller,
      children: React.createElement(MuseumShell, {
        children: React.createElement('div', null, 'content'),
      }),
    }),
  );
  assert.ok(shellHtml.includes(OFFICIAL_LOGO_UI_SRC));
  assert.ok(shellHtml.includes('DINOSAUR COLLECTION'));
  assert.ok(shellHtml.includes('scale-[1.76]'));

  // Locked DinosaurCard uses enlarged official skull emblem instead of worm SVG
  const lockedCardHtml = renderToStaticMarkup(
    React.createElement(DinosaurCard, {
      card: DINOSAUR_CARDS[0],
      locale: 'es',
      isLocked: true,
    }),
  );
  assert.ok(lockedCardHtml.includes(OFFICIAL_LOGO_UI_SRC));
  assert.ok(lockedCardHtml.includes('scale-[1.76]'));
  assert.equal(lockedCardHtml.includes('<path d="M14 44'), false);

  // CollectionView does not duplicate the top MuseumShell brand logo header
  const collectionDefaultHtml = renderToStaticMarkup(
    React.createElement(AppProvider, {
      controller,
      children: React.createElement(CollectionView),
    }),
  );
  assert.equal(collectionDefaultHtml.includes('data-testid="collection-brand-logo"'), false);
  assert.ok(collectionDefaultHtml.includes('data-testid="collection-header"'));

  controller.setCollectionFilters({
    search: 'zzzz-nonexistent-species-xyz',
    rarityFilter: 'mythic',
    statusFilter: 'unlocked',
    sortBy: 'name',
  });
  const collectionEmptyHtml = renderToStaticMarkup(
    React.createElement(AppProvider, {
      controller,
      children: React.createElement(CollectionView),
    }),
  );
  assert.equal(collectionEmptyHtml.includes('data-testid="collection-brand-logo"'), false);
  assert.ok(collectionEmptyHtml.includes('data-testid="collection-header"'));

  const logoMarkup = renderToStaticMarkup(
    React.createElement(BrandLogo, { variant: 'hero', subtitle: 'Museo' }),
  );
  assert.ok(logoMarkup.includes(OFFICIAL_LOGO_HERO_SRC));
  assert.ok(logoMarkup.includes('DINOSAUR COLLECTION'));
  assert.ok(logoMarkup.includes('scale-[1.76]'));

  const card3DSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/ui/opening3d/Card3DReveal.ts'),
    'utf8',
  );
  assert.ok(card3DSrc.includes('const cropFraction = 0.62'));

  controller.dispose();
  await storage.close();
});

test('3. OpeningBrandIntro provides distinct Standard, Legendary gold, and Mythic crimson/rose-gold intros before video start', () => {
  assert.ok(OPENING_BRAND_INTRO_DURATION_MS.standard >= 600);
  assert.ok(OPENING_BRAND_INTRO_DURATION_MS.legendary >= 900);
  assert.ok(OPENING_BRAND_INTRO_DURATION_MS.mythic > OPENING_BRAND_INTRO_DURATION_MS.legendary);

  const stdHtml = renderToStaticMarkup(
    React.createElement(OpeningBrandIntro, {
      theme: 'standard',
      effectsEnabled: true,
      disableMotion: false,
    }),
  );
  const legHtml = renderToStaticMarkup(
    React.createElement(OpeningBrandIntro, {
      theme: 'legendary',
      effectsEnabled: true,
      disableMotion: false,
    }),
  );
  const mythHtml = renderToStaticMarkup(
    React.createElement(OpeningBrandIntro, {
      theme: 'mythic',
      effectsEnabled: true,
      disableMotion: false,
    }),
  );

  assert.ok(stdHtml.includes('data-opening-logo-intro="standard"'));
  assert.ok(legHtml.includes('data-opening-logo-intro="legendary"'));
  assert.ok(mythHtml.includes('data-opening-logo-intro="mythic"'));
  assert.ok(legHtml.includes(OFFICIAL_LOGO_HERO_SRC));
  assert.ok(mythHtml.includes('rose-'));
  assert.ok(legHtml.includes('amber-'));

  // Video durations and pre-video gating remain intact
  assert.ok(LEGENDARY_VIDEO_DURATION_SEC > 5);
  assert.ok(MYTHIC_VIDEO_DURATION_SEC > 9);
  const overlaySrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/ui/components/CinematicCardOpeningOverlay.tsx'),
    'utf8',
  );
  assert.ok(overlaySrc.includes("brandIntroStageRef.current !== 'done'"));
  assert.ok(overlaySrc.includes('isBrandIntroOverlayVisible'));
  assert.ok(overlaySrc.includes('<OpeningBrandIntro'));
});

test('4. Continuous reveal-to-result transition & Android zero-scroll fixed bottom CTA layout', async () => {
  const mythicCard = DINOSAUR_CARDS.find((c) => c.rarity === 'mythic');
  assert.ok(mythicCard);

  // DiscoveryRevealStage preserves standalone default & supports continuous settle mode
  const continuousStageHtml = renderToStaticMarkup(
    React.createElement(DiscoveryRevealStage, {
      card: mythicCard,
      locale: 'es',
      duplicateCount: 0,
      isNew: true,
      disableMotion: false,
      effectsEnabled: true,
      transitionMode: 'continuous',
      compact: true,
      cardWrapperClassName: 'w-[min(64vw,calc(44dvh*2/3),272px)]',
      onSelect: () => undefined,
    }),
  );
  assert.ok(continuousStageHtml.includes('data-transition-mode="continuous"'));
  assert.ok(continuousStageHtml.includes('dino-crown-rays'));

  // Overlay result screen locks to 100dvh flex column with fixed bottom bar outside scroll container
  const storage = new WebIndexedDBStorage({
    databaseName: `experience_result_layout_db_${Date.now()}`,
    indexedDBFactory: new IDBFactory(),
  });
  const controller = new AppController({
    storage,
    adProvider: new MockAdProvider({ rewardAmount: 10 }),
  });
  await controller.initialize();
  await controller.updateSettings({ reducedMotion: true });

  const resultHtml = renderToStaticMarkup(
    React.createElement(AppProvider, {
      controller,
      children: React.createElement(CinematicCardOpeningOverlay, {
        opening: {
          recovered: false,
          result: {
            card: mythicCard,
            isNew: true,
            totalOwnedCount: 1,
            duplicateCount: 0,
            remainingBalance: 0,
            transactionId: 'tx_layout_check',
          },
        },
      }),
    }),
  );

  assert.ok(resultHtml.includes('h-[100dvh]'));
  assert.ok(resultHtml.includes('aspect-[3/5]'));
  assert.ok(resultHtml.includes('grid-cols-2 gap-2.5'));
  assert.ok(resultHtml.includes('Ver ficha completa'));
  assert.ok(resultHtml.includes('Continuar'));

  const overlaySrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/ui/components/CinematicCardOpeningOverlay.tsx'),
    'utf8',
  );
  assert.ok(
    overlaySrc.includes(
      "transitionMode={recovered || disableMotion ? 'standalone' : 'continuous'}",
    ),
  );
  assert.ok(overlaySrc.includes('pb-[max(0.75rem,env(safe-area-inset-bottom))]'));

  controller.dispose();
  await storage.close();
});

test('5. DinosaurCard and 3D reveal fill the full artwork frame edge-to-edge without head-cropping or clipped descriptions', () => {
  const cardSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/themes/dinosaurs/components/DinosaurCard.tsx'),
    'utf8',
  );
  // Zero hover zoom, taller sleek 3/5 frame, full-bleed top-aligned photo fill, and flexible non-clipping nameplate
  assert.equal(cardSrc.includes('group-hover:scale'), false);
  assert.equal(cardSrc.includes('h-[25%]'), false);
  assert.equal(cardSrc.includes('h-[75%]'), false);
  assert.ok(cardSrc.includes('aspect-[3/5]'));
  assert.ok(cardSrc.includes('flex-1 min-h-0'));
  assert.ok(cardSrc.includes('shrink-0 flex-col'));
  assert.ok(cardSrc.includes('top-0 h-[106%] w-full object-fill'));

  // 3D card canvas fills full artwork frame edge-to-edge starting at sy = 0 (zero head crop)
  const card3DSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/ui/opening3d/Card3DReveal.ts'),
    'utf8',
  );
  assert.ok(card3DSrc.includes('const sy = 0;'));
  assert.ok(card3DSrc.includes('Math.round(artworkImg.naturalHeight * 0.91)'));

  // Verify tall sauropods/ornithomimids (009, 066, 072, 086, 089, 093, 099) + compact collection cards (003, 004)
  const tallAndCompactNumbers = [3, 4, 9, 66, 72, 86, 89, 93, 99];
  for (const cardNumber of tallAndCompactNumbers) {
    const card = DINOSAUR_CARDS.find((c) => c.cardNumber === cardNumber);
    assert.ok(card, `Expected dinosaur card #${cardNumber}`);
    const html = renderToStaticMarkup(
      React.createElement(DinosaurCard, {
        card,
        locale: 'es',
        size: 'full',
        isLocked: false,
      }),
    );
    assert.ok(html.includes('flex-1 min-h-0'));
    assert.ok(html.includes('shrink-0 flex-col'));
    assert.ok(html.includes(card.metadata.scientificName));
    assert.ok(html.includes(card.metadata.ageMillionYears));
  }
});

