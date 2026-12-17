/**
 * Copyright 2018 Google Inc. All Rights Reserved.
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *     http://www.apache.org/licenses/LICENSE-2.0
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

// If the loader is already loaded, just stop.
if (!self.define) {
  let registry = {};

  // Used for `eval` and `importScripts` where we can't get script URL by other means.
  // In both cases, it's safe to use a global var because those functions are synchronous.
  let nextDefineUri;

  const singleRequire = (uri, parentUri) => {
    uri = new URL(uri + ".js", parentUri).href;
    return registry[uri] || (
      
        new Promise(resolve => {
          if ("document" in self) {
            const script = document.createElement("script");
            script.src = uri;
            script.onload = resolve;
            document.head.appendChild(script);
          } else {
            nextDefineUri = uri;
            importScripts(uri);
            resolve();
          }
        })
      
      .then(() => {
        let promise = registry[uri];
        if (!promise) {
          throw new Error(`Module ${uri} didn’t register its module`);
        }
        return promise;
      })
    );
  };

  self.define = (depsNames, factory) => {
    const uri = nextDefineUri || ("document" in self ? document.currentScript.src : "") || location.href;
    if (registry[uri]) {
      // Module is already loading or loaded.
      return;
    }
    let exports = {};
    const require = depUri => singleRequire(depUri, uri);
    const specialDeps = {
      module: { uri },
      exports,
      require
    };
    registry[uri] = Promise.all(depsNames.map(
      depName => specialDeps[depName] || require(depName)
    )).then(deps => {
      factory(...deps);
      return exports;
    });
  };
}
define(['./workbox-cca9a3a2'], (function (workbox) { 'use strict';

  self.skipWaiting();
  workbox.clientsClaim();
  /**
   * The precacheAndRoute() method efficiently caches and responds to
   * requests for URLs in the manifest.
   * See https://goo.gl/S9QRab
   */
  workbox.precacheAndRoute([{
    "url": "pwa-maskable-512x512.png",
    "revision": "acf052a2661af1d51ff2a5c9c0872751"
  }, {
    "url": "pwa-512x512.png",
    "revision": "3eed8648eaf7279abe7f176023a27e68"
  }, {
    "url": "pwa-192x192.png",
    "revision": "ef02f382aecafa83636a4adad6c6adca"
  }, {
    "url": "index.html",
    "revision": "8710fc400ba24e6f713f357aa2168d4a"
  }, {
    "url": "icon.svg",
    "revision": "91c331b31e16aa97cd0f985f3f0d77f8"
  }, {
    "url": "favicon.ico",
    "revision": "e20974cf9eabd1b4f2e04d67aa05ece3"
  }, {
    "url": "apple-touch-icon.png",
    "revision": "bf3d53f1dd311349b23e32e6084db064"
  }, {
    "url": "assets/workbox-window.prod.es5-Bd17z0YL.js",
    "revision": null
  }, {
    "url": "assets/web-puMcUGNX.js",
    "revision": null
  }, {
    "url": "assets/web-nVm2y4nK.js",
    "revision": null
  }, {
    "url": "assets/web-D6JHeTya.js",
    "revision": null
  }, {
    "url": "assets/index-Z__iJXkq.css",
    "revision": null
  }, {
    "url": "assets/index-DZanHCF_.js",
    "revision": null
  }, {
    "url": "assets/esm-C7xekVkX.js",
    "revision": null
  }, {
    "url": "assets/dino_100_archaeopteryx-DrxLbI0v.webp",
    "revision": null
  }, {
    "url": "assets/dino_099_patagotitan-Bj7PDSk-.webp",
    "revision": null
  }, {
    "url": "assets/dino_098_tyrannosaurus-jDiNR6aO.webp",
    "revision": null
  }, {
    "url": "assets/dino_097_borealopelta-CEW_6aVg.webp",
    "revision": null
  }, {
    "url": "assets/dino_096_torvosaurus-2UkABwD-.webp",
    "revision": null
  }, {
    "url": "assets/dino_095_dreadnoughtus-BlG8JcMz.webp",
    "revision": null
  }, {
    "url": "assets/dino_094_yutyrannus-BGTPWJqe.webp",
    "revision": null
  }, {
    "url": "assets/dino_093_argentinosaurus-CaZmKwTB.webp",
    "revision": null
  }, {
    "url": "assets/dino_092_spinosaurus-B4qxhGWY.webp",
    "revision": null
  }, {
    "url": "assets/dino_091_giganotosaurus-BE210lM1.webp",
    "revision": null
  }, {
    "url": "assets/dino_090_saltasaurus-Cjk3mOfU.webp",
    "revision": null
  }, {
    "url": "assets/dino_089_giraffatitan-BA3RwrQ0.webp",
    "revision": null
  }, {
    "url": "assets/dino_088_sinosauropteryx-xJ638A-Q.webp",
    "revision": null
  }, {
    "url": "assets/dino_087_microraptor-GFJLiLYY.webp",
    "revision": null
  }, {
    "url": "assets/dino_086_sauroposeidon-DYDb2Amg.webp",
    "revision": null
  }, {
    "url": "assets/dino_085_mapusaurus-Dz0c3x_J.webp",
    "revision": null
  }, {
    "url": "assets/dino_084_carcharodontosaurus-C3HOV3GA.webp",
    "revision": null
  }, {
    "url": "assets/dino_083_acrocanthosaurus-DjChqwuu.webp",
    "revision": null
  }, {
    "url": "assets/dino_082_deinocheirus-rV25mIOP.webp",
    "revision": null
  }, {
    "url": "assets/dino_081_therizinosaurus-DrGSdPXm.webp",
    "revision": null
  }, {
    "url": "assets/dino_080_brachiosaurus-DmYvAu0Y.webp",
    "revision": null
  }, {
    "url": "assets/dino_079_triceratops-CYHBtder.webp",
    "revision": null
  }, {
    "url": "assets/dino_078_minmi-6Fy3bJdd.webp",
    "revision": null
  }, {
    "url": "assets/dino_077_concavenator-D_2NsEwI.webp",
    "revision": null
  }, {
    "url": "assets/dino_076_utahraptor-D0FU14td.webp",
    "revision": null
  }, {
    "url": "assets/dino_075_tarbosaurus-Cag4Wen5.webp",
    "revision": null
  }, {
    "url": "assets/dino_074_gorgosaurus-87JXem01.webp",
    "revision": null
  }, {
    "url": "assets/dino_073_shantungosaurus-wA7EhHZc.webp",
    "revision": null
  }, {
    "url": "assets/dino_072_mamenchisaurus-C0FKMD3I.webp",
    "revision": null
  }, {
    "url": "assets/dino_071_yangchuanosaurus-CU7UiBO0.webp",
    "revision": null
  }, {
    "url": "assets/dino_070_majungasaurus-DY41GkDp.webp",
    "revision": null
  }, {
    "url": "assets/dino_069_megalosaurus-BWcENxns.webp",
    "revision": null
  }, {
    "url": "assets/dino_068_cryolophosaurus-BLkUoF6u.webp",
    "revision": null
  }, {
    "url": "assets/dino_067_torosaurus-BR516aPG.webp",
    "revision": null
  }, {
    "url": "assets/dino_066_apatosaurus-DxVVfeI0.webp",
    "revision": null
  }, {
    "url": "assets/dino_065_carnotaurus-DHMkoHGO.webp",
    "revision": null
  }, {
    "url": "assets/dino_064_ankylosaurus-BqdTDgqO.webp",
    "revision": null
  }, {
    "url": "assets/dino_063_diplodocus-B6GfKcSe.webp",
    "revision": null
  }, {
    "url": "assets/dino_062_stegosaurus-BL9XFPDX.webp",
    "revision": null
  }, {
    "url": "assets/dino_061_allosaurus-Cepma9eU.webp",
    "revision": null
  }, {
    "url": "assets/dino_060_daspletosaurus-39YnKcd7.webp",
    "revision": null
  }, {
    "url": "assets/dino_059_albertosaurus-CXHZAbrD.webp",
    "revision": null
  }, {
    "url": "assets/dino_058_huayangosaurus-C9xLQ3uu.webp",
    "revision": null
  }, {
    "url": "assets/dino_057_tuojiangosaurus-BMshzLwZ.webp",
    "revision": null
  }, {
    "url": "assets/dino_056_nigersaurus-P08lNhiq.webp",
    "revision": null
  }, {
    "url": "assets/dino_055_amargasaurus-DVLvbnN5.webp",
    "revision": null
  }, {
    "url": "assets/dino_054_edmontonia-0V1KwH5Z.webp",
    "revision": null
  }, {
    "url": "assets/dino_053_euoplocephalus-DjdnYjJF.webp",
    "revision": null
  }, {
    "url": "assets/dino_052_pachyrhinosaurus-BKNySZR0.webp",
    "revision": null
  }, {
    "url": "assets/dino_051_chasmosaurus-DtjnlDee.webp",
    "revision": null
  }, {
    "url": "assets/dino_050_suchomimus-DsfIJ4DJ.webp",
    "revision": null
  }, {
    "url": "assets/dino_049_baryonyx-DUPWPvXp.webp",
    "revision": null
  }, {
    "url": "assets/dino_048_monolophosaurus-DylJueog.webp",
    "revision": null
  }, {
    "url": "assets/dino_047_ceratosaurus-DgmUmfmw.webp",
    "revision": null
  }, {
    "url": "assets/dino_046_ouranosaurus-BfGxMgvV.webp",
    "revision": null
  }, {
    "url": "assets/dino_045_kentrosaurus-DW5T7BUE.webp",
    "revision": null
  }, {
    "url": "assets/dino_044_eoraptor-By4el3HM.webp",
    "revision": null
  }, {
    "url": "assets/dino_043_herrerasaurus-CTSOXD3G.webp",
    "revision": null
  }, {
    "url": "assets/dino_042_oviraptor-CO-xLlAa.webp",
    "revision": null
  }, {
    "url": "assets/dino_041_velociraptor-CCXj397Y.webp",
    "revision": null
  }, {
    "url": "assets/dino_040_deinonychus-Cye-Zimc.webp",
    "revision": null
  }, {
    "url": "assets/dino_039_dilophosaurus-C5RAki2Y.webp",
    "revision": null
  }, {
    "url": "assets/dino_038_styracosaurus-BhONw30A.webp",
    "revision": null
  }, {
    "url": "assets/dino_037_pachycephalosaurus-CM0tDONM.webp",
    "revision": null
  }, {
    "url": "assets/dino_036_parasaurolophus-c5f9gPrd.webp",
    "revision": null
  }, {
    "url": "assets/dino_035_homalocephale-CvQfGKoT.webp",
    "revision": null
  }, {
    "url": "assets/dino_034_archaeoceratops-DVblUyg2.webp",
    "revision": null
  }, {
    "url": "assets/dino_033_hypacrosaurus-dR6El8Y_.webp",
    "revision": null
  }, {
    "url": "assets/dino_032_gasparinisaura-sppbh6l1.webp",
    "revision": null
  }, {
    "url": "assets/dino_031_leaellynasaura-B-eStjxE.webp",
    "revision": null
  }, {
    "url": "assets/dino_030_muttaburrasaurus-BC6ETz4x.webp",
    "revision": null
  }, {
    "url": "assets/dino_029_camarasaurus--5hqI5_9.webp",
    "revision": null
  }, {
    "url": "assets/dino_028_cetiosaurus-CEPo2jnj.webp",
    "revision": null
  }, {
    "url": "assets/dino_027_scelidosaurus-CQT7BRwb.webp",
    "revision": null
  }, {
    "url": "assets/dino_026_procompsognathus-AR5_rH75.webp",
    "revision": null
  }, {
    "url": "assets/dino_025_ornitholestes-DMdXny_F.webp",
    "revision": null
  }, {
    "url": "assets/dino_024_centrosaurus-BtcrPkcY.webp",
    "revision": null
  }, {
    "url": "assets/dino_023_lambeosaurus-DBlxcYVb.webp",
    "revision": null
  }, {
    "url": "assets/dino_022_hadrosaurus-CXRR4noB.webp",
    "revision": null
  }, {
    "url": "assets/dino_021_massospondylus-BpsB1-OK.webp",
    "revision": null
  }, {
    "url": "assets/dino_020_heterodontosaurus-9SlWdHcG.webp",
    "revision": null
  }, {
    "url": "assets/dino_019_lesothosaurus-D2enSdJl.webp",
    "revision": null
  }, {
    "url": "assets/dino_018_microceratus-BSfu1R-I.webp",
    "revision": null
  }, {
    "url": "assets/dino_017_tenontosaurus-Cc64847l.webp",
    "revision": null
  }, {
    "url": "assets/dino_016_thescelosaurus-CKFPDl6j.webp",
    "revision": null
  }, {
    "url": "assets/dino_015_dryosaurus-CqNv-tJb.webp",
    "revision": null
  }, {
    "url": "assets/dino_014_camptosaurus-DeLwkdVN.webp",
    "revision": null
  }, {
    "url": "assets/dino_013_corythosaurus-Cd63RUdF.webp",
    "revision": null
  }, {
    "url": "assets/dino_012_maiasaura-CEtT9EDX.webp",
    "revision": null
  }, {
    "url": "assets/dino_011_edmontosaurus-CVqjb5F3.webp",
    "revision": null
  }, {
    "url": "assets/dino_010_struthiomimus-yxnS07da.webp",
    "revision": null
  }, {
    "url": "assets/dino_009_ornithomimus-CufONbHd.webp",
    "revision": null
  }, {
    "url": "assets/dino_008_plateosaurus-CGzoqSQZ.webp",
    "revision": null
  }, {
    "url": "assets/dino_007_iguanodon-B4Xzc3X6.webp",
    "revision": null
  }, {
    "url": "assets/dino_006_psittacosaurus--SXH9Puq.webp",
    "revision": null
  }, {
    "url": "assets/dino_005_coelophysis-C2N86aOr.webp",
    "revision": null
  }, {
    "url": "assets/dino_004_hypsilophodon-FWIVo5sX.webp",
    "revision": null
  }, {
    "url": "assets/dino_003_protoceratops-DJpkfaCO.webp",
    "revision": null
  }, {
    "url": "assets/dino_002_gallimimus-DzKA2mBN.webp",
    "revision": null
  }, {
    "url": "assets/dino_001_compsognathus-CAUQ9UzZ.webp",
    "revision": null
  }, {
    "url": "assets/MythicOpeningStage3D-D-QyPd_T.js",
    "revision": null
  }, {
    "url": "assets/MythicApocalypseStage3D-Dv2y7mCC.js",
    "revision": null
  }, {
    "url": "assets/DinosaurImpactStage3D-Bvn7DYVQ.js",
    "revision": null
  }, {
    "url": "assets/Card3DReveal-Vl6XySGO.js",
    "revision": null
  }, {
    "url": "assets/opening/mythic-apocalypse/mythic-apocalypse.mp4",
    "revision": null
  }, {
    "url": "assets/opening/legendary-impact/legendary-impact.mp4",
    "revision": null
  }, {
    "url": "assets/aistudio/Captura_de_pantalla_2026-12-15_111706_d41c0038.png",
    "revision": null
  }, {
    "url": "apple-touch-icon.png",
    "revision": "bf3d53f1dd311349b23e32e6084db064"
  }, {
    "url": "favicon.ico",
    "revision": "e20974cf9eabd1b4f2e04d67aa05ece3"
  }, {
    "url": "icon.svg",
    "revision": "91c331b31e16aa97cd0f985f3f0d77f8"
  }, {
    "url": "pwa-192x192.png",
    "revision": "ef02f382aecafa83636a4adad6c6adca"
  }, {
    "url": "pwa-512x512.png",
    "revision": "3eed8648eaf7279abe7f176023a27e68"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "acf052a2661af1d51ff2a5c9c0872751"
  }, {
    "url": "manifest.webmanifest",
    "revision": "1bb1e35820a6c9acbb0f4c4b37fae9fd"
  }], {});
  workbox.cleanupOutdatedCaches();
  workbox.registerRoute(new workbox.NavigationRoute(workbox.createHandlerBoundToURL("index.html")));
  workbox.registerRoute(/\/assets\/opening\/.*\.mp4$/i, new workbox.CacheFirst({
    "cacheName": "opening-cinematic-media-cache",
    plugins: [new workbox.RangeRequestsPlugin(), new workbox.ExpirationPlugin({
      maxEntries: 6,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200, 206]
    })]
  }), 'GET');
  workbox.registerRoute(/^https:\/\/fonts\.googleapis\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "google-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');
  workbox.registerRoute(/^https:\/\/fonts\.gstatic\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "gstatic-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');

}));
