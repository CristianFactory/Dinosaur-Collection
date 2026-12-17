import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { enDictionary } from '@/src/platform/i18n/en';
import { esDictionary } from '@/src/platform/i18n/es';
import { frDictionary } from '@/src/platform/i18n/fr';
import { AppProvider } from '../state/AppContext';
import { AppController } from '../state/AppController';
import { WebIndexedDBStorage, MockAdProvider } from '@/src/platform';
import { IDBFactory } from 'fake-indexeddb';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { OfflineIndicator } from '../components/OfflineIndicator';

function readPngDimensions(filePath: string): { width: number; height: number } {
  const buf = fs.readFileSync(filePath);
  assert.equal(
    buf.subarray(0, 8).toString('hex'),
    '89504e470d0a1a0a',
    `${path.basename(filePath)} must be a valid PNG`,
  );
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
  };
}

test('1. All required PWA icon assets exist with exact target dimensions', () => {
  const publicDir = path.resolve(process.cwd(), 'public');
  assert.ok(fs.existsSync(path.join(publicDir, 'icon.svg')));
  assert.ok(fs.existsSync(path.join(publicDir, 'favicon.ico')));

  assert.deepEqual(
    readPngDimensions(path.join(publicDir, 'pwa-192x192.png')),
    { width: 192, height: 192 },
  );
  assert.deepEqual(
    readPngDimensions(path.join(publicDir, 'pwa-512x512.png')),
    { width: 512, height: 512 },
  );
  assert.deepEqual(
    readPngDimensions(path.join(publicDir, 'pwa-maskable-512x512.png')),
    { width: 512, height: 512 },
  );
  assert.deepEqual(
    readPngDimensions(path.join(publicDir, 'apple-touch-icon.png')),
    { width: 180, height: 180 },
  );
});

test('2. index.html includes iOS Safari, theme-color, and icon links', () => {
  const html = fs.readFileSync(
    path.resolve(process.cwd(), 'index.html'),
    'utf8',
  );
  assert.match(html, /<meta name="theme-color" content="#0B0D11"/);
  assert.match(html, /<meta name="apple-mobile-web-app-capable" content="yes"/);
  assert.match(html, /<link rel="apple-touch-icon" href="\/apple-touch-icon\.png"/);
  assert.match(html, /<link rel="icon" type="image\/svg\+xml" href="\/icon\.svg"/);
});

test('3. Trilingual PWA dictionary keys exist across ES, FR, EN and install card renders', async () => {
  for (const dict of [esDictionary, frDictionary, enDictionary]) {
    assert.ok(dict.pwa.installButton.length > 0);
    assert.ok(dict.pwa.installOnIOSButton.length > 0);
    assert.ok(dict.pwa.sectionTitle.length > 0);
    assert.ok(dict.pwa.offlineBanner.length > 0);
  }

  const storage = new WebIndexedDBStorage({
    databaseName: 'pwa_ui_test_db',
    indexedDBFactory: new IDBFactory(),
  });
  const controller = new AppController({
    storage,
    adProvider: new MockAdProvider({ rewardAmount: 1 }),
  });
  await controller.initialize();

  const cardMarkup = renderToStaticMarkup(
    React.createElement(
      AppProvider,
      {
        controller,
        children: [
          React.createElement(PWAInstallButton, { key: 'btn', variant: 'card' }),
          React.createElement(OfflineIndicator, { key: 'off' }),
        ],
      },
    ),
  );
  assert.match(cardMarkup, /Instalación en el dispositivo/);

  controller.dispose();
  storage.close();
});
