import * as THREE from 'three';
import type { CardDefinition, RarityId } from '@/src/core';
import type { AppLocale } from '@/src/platform';
import {
  getDinosaurCardImageUrl,
  getDinosaurThemeLabels,
  RARITY_CARD_DESIGNS,
  type DinosaurMetadata,
} from '@/src/themes/dinosaurs';

export interface CardDissolveUniforms {
  uDissolveProgress: { value: number };
  uSilhouetteReveal: { value: number };
  uDissolveTime: { value: number };
  uEdgeCoreColor: { value: THREE.Color };
  uEdgeHotColor: { value: THREE.Color };
}

export interface Card3DRevealHandle {
  readonly group: THREE.Group;
  readonly rimMaterial: THREE.MeshPhysicalMaterial;
  readonly dissolveUniforms: CardDissolveUniforms | null;
  dispose: () => void;
}

const CARD_WIDTH = 1.82;
const CARD_HEIGHT = 2.73; // Exact 2:3 ratio
const CARD_DEPTH = 0.052;
const CARD_CORNER_RADIUS = 0.11;

interface Card3DPalette {
  bodyHex: number;
  rimHex: number;
  rimEmissiveHex: number;
  outerFrameCss: string;
  innerBorderCss: string;
  cornerCss: string;
  plaqueTopCss: string;
  plaqueBottomCss: string;
  dividerCss: string;
  accentCss: string;
  backCenterCss: string;
  backMidCss: string;
  backOuterCss: string;
}

const RARITY_CARD_3D_PALETTES: Record<RarityId, Card3DPalette> = {
  common: {
    bodyHex: 0x151921,
    rimHex: 0x94a3b8,
    rimEmissiveHex: 0x1e293b,
    outerFrameCss: '#151921',
    innerBorderCss: 'rgba(148, 163, 184, 0.72)',
    cornerCss: '#94A3B8',
    plaqueTopCss: '#151921',
    plaqueBottomCss: '#0E1117',
    dividerCss: 'rgba(148, 163, 184, 0.35)',
    accentCss: '#CBD5E1',
    backCenterCss: '#242C38',
    backMidCss: '#11161F',
    backOuterCss: '#090B10',
  },
  uncommon: {
    bodyHex: 0x0c1614,
    rimHex: 0x34d399,
    rimEmissiveHex: 0x064e3b,
    outerFrameCss: '#0C1614',
    innerBorderCss: 'rgba(16, 185, 129, 0.8)',
    cornerCss: '#6EE7B7',
    plaqueTopCss: '#10201C',
    plaqueBottomCss: '#091311',
    dividerCss: 'rgba(52, 211, 153, 0.4)',
    accentCss: '#6EE7B7',
    backCenterCss: '#0D2A22',
    backMidCss: '#081915',
    backOuterCss: '#050C0A',
  },
  rare: {
    bodyHex: 0x0c1424,
    rimHex: 0x60a5fa,
    rimEmissiveHex: 0x1e3a8a,
    outerFrameCss: '#0C1424',
    innerBorderCss: 'rgba(59, 130, 246, 0.85)',
    cornerCss: '#93C5FD',
    plaqueTopCss: '#111D33',
    plaqueBottomCss: '#0A101E',
    dividerCss: 'rgba(96, 165, 250, 0.45)',
    accentCss: '#93C5FD',
    backCenterCss: '#102247',
    backMidCss: '#0A1429',
    backOuterCss: '#050914',
  },
  epic: {
    bodyHex: 0x130e24,
    rimHex: 0xc4b5fd,
    rimEmissiveHex: 0x4c1d95,
    outerFrameCss: '#130E24',
    innerBorderCss: 'rgba(139, 92, 246, 0.85)',
    cornerCss: '#DDD6FE',
    plaqueTopCss: '#1A1331',
    plaqueBottomCss: '#0F0B1D',
    dividerCss: 'rgba(167, 139, 250, 0.5)',
    accentCss: '#DDD6FE',
    backCenterCss: '#241646',
    backMidCss: '#140D29',
    backOuterCss: '#090512',
  },
  legendary: {
    bodyHex: 0x1b1408,
    rimHex: 0xf6c95e,
    rimEmissiveHex: 0x784507,
    outerFrameCss: '#1B1408',
    innerBorderCss: 'rgba(245, 158, 11, 0.92)',
    cornerCss: '#FDE68A',
    plaqueTopCss: '#23190B',
    plaqueBottomCss: '#130E06',
    dividerCss: 'rgba(251, 191, 36, 0.6)',
    accentCss: '#FDE68A',
    backCenterCss: '#36240B',
    backMidCss: '#1D1306',
    backOuterCss: '#0B0702',
  },
  mythic: {
    bodyHex: 0x160a10,
    rimHex: 0xf4b6c2,
    rimEmissiveHex: 0x6b1026,
    outerFrameCss: '#1D0C14',
    innerBorderCss: 'rgba(244, 63, 94, 0.85)',
    cornerCss: '#FDE68A',
    plaqueTopCss: '#28101B',
    plaqueBottomCss: '#1B120C',
    dividerCss: 'rgba(251, 113, 133, 0.65)',
    accentCss: '#FECDD3',
    backCenterCss: '#361121',
    backMidCss: '#17070F',
    backOuterCss: '#080306',
  },
};

function createRoundedRectShape(
  width: number,
  height: number,
  radius: number,
): THREE.Shape {
  const x = -width / 2;
  const y = -height / 2;
  const shape = new THREE.Shape();
  shape.moveTo(x + radius, y);
  shape.lineTo(x + width - radius, y);
  shape.quadraticCurveTo(x + width, y, x + width, y + radius);
  shape.lineTo(x + width, y + height - radius);
  shape.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  shape.lineTo(x + radius, y + height);
  shape.quadraticCurveTo(x, y + height, x, y + height - radius);
  shape.lineTo(x, y + radius);
  shape.quadraticCurveTo(x, y, x + radius, y);
  return shape;
}

function drawCardBackCanvas(
  canvas: HTMLCanvasElement,
  rarityLabel: string,
  palette: Card3DPalette,
  logoImg: HTMLImageElement | null,
): HTMLCanvasElement {
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return canvas;
  }

  ctx.clearRect(0, 0, 768, 1152);
  const bg = ctx.createRadialGradient(384, 510, 40, 384, 576, 680);
  bg.addColorStop(0, palette.backCenterCss);
  bg.addColorStop(0.55, palette.backMidCss);
  bg.addColorStop(1, palette.backOuterCss);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 768, 1152);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.lineWidth = 2;
  for (let i = -768; i < 1536; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 768, 1152);
    ctx.stroke();
  }

  ctx.strokeStyle = palette.innerBorderCss;
  ctx.lineWidth = 10;
  ctx.strokeRect(24, 24, 720, 1104);

  ctx.strokeStyle = palette.accentCss;
  ctx.lineWidth = 3;
  ctx.strokeRect(42, 42, 684, 1068);

  ctx.strokeStyle = palette.cornerCss;
  ctx.lineWidth = 5;
  const corners: [number, number, number, number][] = [
    [60, 60, 1, 1],
    [708, 60, -1, 1],
    [60, 1092, 1, -1],
    [708, 1092, -1, -1],
  ];
  for (const [cx, cy, sx, sy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + sy * 44);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + sx * 44, cy);
    ctx.stroke();
  }

  ctx.save();
  ctx.translate(384, 500);
  ctx.strokeStyle = palette.accentCss;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, 184, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = palette.innerBorderCss;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 208, 0, Math.PI * 2);
  ctx.stroke();

  if (logoImg && logoImg.naturalWidth > 0 && logoImg.naturalHeight > 0) {
    ctx.beginPath();
    ctx.arc(0, 0, 174, 0, Math.PI * 2);
    ctx.clip();
    // Crop central skull region so it fills nearly the entire medallion surface
    const cropFraction = 0.62;
    const sx = logoImg.naturalWidth * ((1 - cropFraction) / 2);
    const sy = logoImg.naturalHeight * ((1 - cropFraction) / 2);
    const sw = logoImg.naturalWidth * cropFraction;
    const sh = logoImg.naturalHeight * cropFraction;
    ctx.drawImage(logoImg, sx, sy, sw, sh, -174, -174, 348, 348);
  } else {
    // Engraved museum compass diamond medallion fallback
    ctx.strokeStyle = palette.cornerCss;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -110);
    ctx.lineTo(28, -28);
    ctx.lineTo(110, 0);
    ctx.lineTo(28, 28);
    ctx.lineTo(0, 110);
    ctx.lineTo(-28, 28);
    ctx.lineTo(-110, 0);
    ctx.lineTo(-28, -28);
    ctx.closePath();
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, 42, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#F4F1EA';
  ctx.font = 'bold 34px Georgia, serif';
  ctx.fillText('DINOSAUR COLLECTION', 384, 780);

  ctx.fillStyle = palette.accentCss;
  ctx.font = '600 22px system-ui, sans-serif';
  ctx.fillText(rarityLabel.toUpperCase(), 384, 828);

  return canvas;
}

function paintCardFrontCanvas(
  canvas: HTMLCanvasElement,
  card: CardDefinition<DinosaurMetadata>,
  locale: AppLocale,
  rarityLabel: string,
  palette: Card3DPalette,
  artworkImg: HTMLImageElement | null,
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return;
  }

  const w = canvas.width;
  const h = canvas.height;
  const artHeight = Math.round(h * 0.75);
  const labels = getDinosaurThemeLabels(locale);
  const commonName =
    card.metadata.commonName[locale] ?? card.metadata.commonName.es;
  const periodLabel = labels.periods[card.metadata.geologicalPeriod];
  const dietLabel = labels.diets[card.metadata.diet];
  const formattedNo = String(card.cardNumber).padStart(3, '0');
  const pips = '◆'.repeat(RARITY_CARD_DESIGNS[card.rarity].rankPips);

  // Outer frame base matching DinosaurCard
  ctx.fillStyle = palette.outerFrameCss;
  ctx.fillRect(0, 0, w, h);

  // Top 75% artwork window
  ctx.fillStyle = '#090A0F';
  ctx.fillRect(14, 14, w - 28, artHeight - 14);

  if (artworkImg && artworkImg.naturalWidth > 0 && artworkImg.naturalHeight > 0) {
    const targetW = w - 28;
    const targetH = artHeight - 14;
    const sy = 0;
    const sh = Math.round(artworkImg.naturalHeight * 0.91);

    ctx.save();
    ctx.beginPath();
    ctx.rect(14, 14, targetW, targetH);
    ctx.clip();
    ctx.drawImage(
      artworkImg,
      0,
      sy,
      artworkImg.naturalWidth,
      sh,
      14,
      14,
      targetW,
      targetH,
    );
    ctx.restore();
  }

  // Bottom scrim blending illustration into nameplate without obscuring feet
  const scrim = ctx.createLinearGradient(0, artHeight - 72, 0, artHeight);
  scrim.addColorStop(0, 'rgba(11, 13, 17, 0)');
  scrim.addColorStop(1, 'rgba(11, 13, 17, 0.88)');
  ctx.fillStyle = scrim;
  ctx.fillRect(14, artHeight - 72, w - 28, 72);

  // Lower 25% Museum Nameplate
  const plaqueGrad = ctx.createLinearGradient(0, artHeight, 0, h);
  plaqueGrad.addColorStop(0, palette.plaqueTopCss);
  plaqueGrad.addColorStop(1, palette.plaqueBottomCss);
  ctx.fillStyle = plaqueGrad;
  ctx.fillRect(14, artHeight, w - 28, h - artHeight - 14);

  // Top divider line
  ctx.strokeStyle = palette.dividerCss;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(14, artHeight);
  ctx.lineTo(w - 14, artHeight);
  ctx.stroke();

  // Accession & rarity header
  ctx.textAlign = 'left';
  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 26px ui-monospace, monospace';
  ctx.fillText(`${formattedNo}/100`, 38, artHeight + 48);

  ctx.textAlign = 'right';
  ctx.fillStyle = palette.accentCss;
  ctx.font = '600 26px system-ui, sans-serif';
  ctx.fillText(`${pips} ${rarityLabel}`, w - 38, artHeight + 48);

  // Common Name & Scientific Name
  ctx.textAlign = 'left';
  ctx.fillStyle = '#F8FAFC';
  ctx.font = 'bold 48px Georgia, serif';
  ctx.fillText(commonName, 38, artHeight + 116, w - 76);

  ctx.fillStyle = '#CBD5E1';
  ctx.font = 'italic 28px Georgia, serif';
  ctx.fillText(card.metadata.scientificName, 38, artHeight + 160, w - 76);

  // Quiet metadata footer
  ctx.fillStyle = '#94A3B8';
  ctx.font = '500 24px system-ui, sans-serif';
  ctx.fillText(
    `${periodLabel} · ${dietLabel} · ${card.metadata.ageMillionYears}`,
    38,
    h - 46,
    w - 76,
  );

  // Frame border & corner brackets matching DinosaurCard
  ctx.strokeStyle = palette.innerBorderCss;
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, w - 20, h - 20);

  ctx.strokeStyle = palette.cornerCss;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(28, 66);
  ctx.lineTo(28, 28);
  ctx.lineTo(66, 28);
  ctx.moveTo(w - 66, 28);
  ctx.lineTo(w - 28, 28);
  ctx.lineTo(w - 28, 66);
  ctx.stroke();
}

function attachArchaeologicalDissolveShader(
  material: THREE.MeshPhysicalMaterial,
  sharedUniforms: CardDissolveUniforms,
  cacheTag: string,
): void {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uDissolveProgress = sharedUniforms.uDissolveProgress;
    shader.uniforms.uSilhouetteReveal = sharedUniforms.uSilhouetteReveal;
    shader.uniforms.uDissolveTime = sharedUniforms.uDissolveTime;
    shader.uniforms.uEdgeCoreColor = sharedUniforms.uEdgeCoreColor;
    shader.uniforms.uEdgeHotColor = sharedUniforms.uEdgeHotColor;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        /* glsl */ `
        #include <common>
        varying vec3 vCardLocalPos;
        `,
      )
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `
        #include <begin_vertex>
        vCardLocalPos = position;
        `,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `
        #include <common>
        uniform float uDissolveProgress;
        uniform float uSilhouetteReveal;
        uniform float uDissolveTime;
        uniform vec3 uEdgeCoreColor;
        uniform vec3 uEdgeHotColor;
        varying vec3 vCardLocalPos;

        float cardHash21(vec2 p) {
          p = fract(p * vec2(127.1, 311.7));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        float cardValueNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = cardHash21(i);
          float b = cardHash21(i + vec2(1.0, 0.0));
          float c = cardHash21(i + vec2(0.0, 1.0));
          float d = cardHash21(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }

        float cardRevealField(vec2 cardUv) {
          float n1 = cardValueNoise(cardUv * vec2(6.5, 9.5) + vec2(0.0, uDissolveTime * 0.14));
          float n2 = cardValueNoise(cardUv * vec2(14.0, 20.0) - vec2(uDissolveTime * 0.18, 0.0));
          float dustNoise = n1 * 0.65 + n2 * 0.35;
          float archWave = cardUv.y * 0.50 + (1.0 - abs(cardUv.x - 0.5) * 2.0) * 0.14;
          return clamp(archWave + dustNoise * 0.36, 0.0, 1.0);
        }
        `,
      )
      .replace(
        '#include <map_fragment>',
        /* glsl */ `
        #include <map_fragment>
        vec2 cardUv = clamp(
          vec2(vCardLocalPos.x / 1.82 + 0.5, vCardLocalPos.y / 2.73 + 0.5),
          0.0,
          1.0
        );
        float revealField = cardRevealField(cardUv);
        float revealThreshold = mix(-0.18, 1.18, clamp(uDissolveProgress, 0.0, 1.0));
        float cardMaterialized = 1.0 - smoothstep(revealThreshold - 0.11, revealThreshold + 0.04, revealField);
        vec3 silhouetteBase = vec3(0.022, 0.017, 0.012);
        diffuseColor.rgb = mix(silhouetteBase, diffuseColor.rgb, cardMaterialized);
        `,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        /* glsl */ `
        #include <roughnessmap_fragment>
        roughnessFactor = mix(0.88, roughnessFactor, cardMaterialized);
        `,
      )
      .replace(
        '#include <metalnessmap_fragment>',
        /* glsl */ `
        #include <metalnessmap_fragment>
        metalnessFactor = mix(0.04, metalnessFactor, cardMaterialized);
        `,
      )
      .replace(
        '#include <emissivemap_fragment>',
        /* glsl */ `
        #include <emissivemap_fragment>
        float frontier =
          smoothstep(revealThreshold - 0.16, revealThreshold - 0.02, revealField) *
          (1.0 - smoothstep(revealThreshold - 0.02, revealThreshold + 0.12, revealField));
        float edgeDist = min(min(cardUv.x, 1.0 - cardUv.x), min(cardUv.y, 1.0 - cardUv.y));
        float rimMask = 1.0 - smoothstep(0.008, 0.095, edgeDist);
        float silhouetteRim = rimMask * (1.0 - cardMaterialized * 0.86) * clamp(uSilhouetteReveal, 0.0, 1.0);
        float dustSparkle = 0.72 + 0.28 * sin(uDissolveTime * 9.0 + cardUv.y * 24.0 + cardUv.x * 18.0);
        totalEmissiveRadiance += mix(uEdgeCoreColor, uEdgeHotColor, frontier) * frontier * 2.4 * dustSparkle;
        totalEmissiveRadiance += uEdgeCoreColor * silhouetteRim * 1.45;
        `,
      );
  };
  material.customProgramCacheKey = () => `card-3d-archaeological-dissolve-${cacheTag}-v1`;
}

export function createPhysical3DCard(options: {
  card: CardDefinition<DinosaurMetadata>;
  locale: AppLocale;
  rarityLabel: string;
  maxAnisotropy: number;
  enableDissolve?: boolean;
}): Card3DRevealHandle {
  const { card, locale, rarityLabel, maxAnisotropy, enableDissolve = false } =
    options;
  const palette = RARITY_CARD_3D_PALETTES[card.rarity];
  const group = new THREE.Group();
  let disposed = false;

  const dissolveUniforms: CardDissolveUniforms | null = enableDissolve
    ? {
        uDissolveProgress: { value: 0 },
        uSilhouetteReveal: { value: 0 },
        uDissolveTime: { value: 0 },
        uEdgeCoreColor: { value: new THREE.Color(palette.rimHex) },
        uEdgeHotColor: { value: new THREE.Color(0xfff3c4) },
      }
    : null;

  // 1. Beveled Body
  const bodyShape = createRoundedRectShape(
    CARD_WIDTH,
    CARD_HEIGHT,
    CARD_CORNER_RADIUS,
  );
  const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
    depth: CARD_DEPTH,
    steps: 1,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.014,
    bevelSegments: 3,
  });
  bodyGeo.center();

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: palette.bodyHex,
    metalness: 0.84,
    roughness: 0.22,
    clearcoat: 1.0,
    clearcoatRoughness: 0.14,
    envMapIntensity: 1.35,
  });
  if (dissolveUniforms) {
    attachArchaeologicalDissolveShader(bodyMat, dissolveUniforms, 'body');
  }
  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
  group.add(bodyMesh);

  // 2. Metallic outer beveled frame matching rarity material
  const rimOuter = createRoundedRectShape(
    CARD_WIDTH + 0.036,
    CARD_HEIGHT + 0.036,
    CARD_CORNER_RADIUS + 0.015,
  );
  const rimHole = createRoundedRectShape(
    CARD_WIDTH - 0.02,
    CARD_HEIGHT - 0.02,
    CARD_CORNER_RADIUS - 0.005,
  );
  rimOuter.holes.push(rimHole);

  const rimGeo = new THREE.ExtrudeGeometry(rimOuter, {
    depth: CARD_DEPTH + 0.012,
    steps: 1,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
  });
  rimGeo.center();

  const rimMat = new THREE.MeshPhysicalMaterial({
    color: palette.rimHex,
    emissive: palette.rimEmissiveHex,
    emissiveIntensity: 0.42,
    metalness: 0.94,
    roughness: 0.16,
    anisotropy: 0.75,
    clearcoat: 0.9,
    envMapIntensity: 1.5,
  });
  if (dissolveUniforms) {
    attachArchaeologicalDissolveShader(rimMat, dissolveUniforms, 'rim');
  }
  const rimMesh = new THREE.Mesh(rimGeo, rimMat);
  group.add(rimMesh);

  // 3. Card Back Texture
  const backCanvas = document.createElement('canvas');
  backCanvas.width = 768;
  backCanvas.height = 1152;
  drawCardBackCanvas(backCanvas, rarityLabel, palette, null);
  const backTexture = new THREE.CanvasTexture(backCanvas);
  backTexture.colorSpace = THREE.SRGBColorSpace;
  backTexture.anisotropy = maxAnisotropy;

  if (typeof Image !== 'undefined') {
    const logoImg = new Image();
    logoImg.crossOrigin = 'anonymous';
    logoImg.onload = () => {
      if (disposed) {
        return;
      }
      drawCardBackCanvas(backCanvas, rarityLabel, palette, logoImg);
      backTexture.needsUpdate = true;
    };
    logoImg.src = '/pwa-192x192.png';
  }

  const faceGeo = new THREE.PlaneGeometry(CARD_WIDTH - 0.03, CARD_HEIGHT - 0.03);
  const backMat = new THREE.MeshPhysicalMaterial({
    map: backTexture,
    metalness: 0.35,
    roughness: 0.25,
    clearcoat: 0.85,
    clearcoatRoughness: 0.16,
    envMapIntensity: 1.15,
  });
  const backMesh = new THREE.Mesh(faceGeo, backMat);
  backMesh.position.z = -(CARD_DEPTH / 2 + 0.017);
  backMesh.rotation.y = Math.PI;
  group.add(backMesh);

  // 4. Card Front Texture (real WebP artwork + museum nameplate)
  const frontCanvas = document.createElement('canvas');
  frontCanvas.width = 768;
  frontCanvas.height = 1152;
  paintCardFrontCanvas(frontCanvas, card, locale, rarityLabel, palette, null);

  const frontTexture = new THREE.CanvasTexture(frontCanvas);
  frontTexture.colorSpace = THREE.SRGBColorSpace;
  frontTexture.anisotropy = maxAnisotropy;

  const frontMat = new THREE.MeshPhysicalMaterial({
    map: frontTexture,
    metalness: 0.12,
    roughness: 0.26,
    clearcoat: 0.9,
    clearcoatRoughness: 0.14,
    envMapIntensity: 1.1,
  });
  if (dissolveUniforms) {
    attachArchaeologicalDissolveShader(frontMat, dissolveUniforms, 'front');
  }
  const frontMesh = new THREE.Mesh(faceGeo, frontMat);
  frontMesh.position.z = CARD_DEPTH / 2 + 0.017;
  group.add(frontMesh);

  // Load real WebP illustration and paint immediately when ready
  const imageUrl = getDinosaurCardImageUrl(card.id);
  if (imageUrl && typeof Image !== 'undefined') {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (disposed) {
        return;
      }
      paintCardFrontCanvas(frontCanvas, card, locale, rarityLabel, palette, img);
      frontTexture.needsUpdate = true;
    };
    img.src = imageUrl;
  }

  return {
    group,
    rimMaterial: rimMat,
    dissolveUniforms,
    dispose: () => {
      disposed = true;
      bodyGeo.dispose();
      bodyMat.dispose();
      rimGeo.dispose();
      rimMat.dispose();
      faceGeo.dispose();
      backTexture.dispose();
      backMat.dispose();
      frontTexture.dispose();
      frontMat.dispose();
    },
  };
}
