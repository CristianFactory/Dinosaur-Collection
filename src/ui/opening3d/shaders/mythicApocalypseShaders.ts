import * as THREE from 'three';
import type { MythicApocalypsePalette } from '../impact/mythicApocalypseConfig';

const APOCALYPSE_NOISE_GLSL = /* glsl */ `
  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float valueNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.8, -0.6, 0.6, 0.8);
    for (int i = 0; i < 4; i++) {
      v += a * valueNoise(p);
      p = rot * p * 2.04 + vec2(19.3, 11.7);
      a *= 0.5;
    }
    return v;
  }
`;

/**
 * Sky dome calibrated to the post-apocalypse horizon in mythic-apocalypse.mp4:
 * dark charcoal storm clouds above a muted dusty crimson-terracotta horizon.
 */
export function createApocalypseSkyMaterial(
  palette: MythicApocalypsePalette,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uZenithColor: { value: new THREE.Color(palette.skyZenithHex) },
      uHorizonColor: { value: new THREE.Color(palette.skyHorizonHex) },
      uStormColor: { value: new THREE.Color(palette.skyStormHex) },
      uCraterColor: { value: new THREE.Color(palette.coreCrimsonHex) },
      uPulseBoost: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vLocalDir;
      void main() {
        vLocalDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uZenithColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uStormColor;
      uniform vec3 uCraterColor;
      uniform float uPulseBoost;
      varying vec3 vLocalDir;

      ${APOCALYPSE_NOISE_GLSL}

      void main() {
        vec3 dir = normalize(vLocalDir);
        float elev = smoothstep(-0.04, 0.42, dir.y);
        vec3 baseSky = mix(uHorizonColor, uZenithColor, pow(elev, 0.68));

        // Layered brooding storm clouds drifting across the fractured sky
        vec2 cloudUv = vec2(atan(dir.z, dir.x) * 2.4 + uTime * 0.028, dir.y * 5.2);
        float n1 = fbm(cloudUv);
        float n2 = fbm(cloudUv * 2.15 - vec2(uTime * 0.02, 0.0) + n1 * 0.5);
        float cloudCover = smoothstep(0.28, 0.82, n1 * 0.62 + n2 * 0.42);
        float stormBand = smoothstep(0.03, 0.38, dir.y);

        vec3 stormShade = mix(uStormColor * 0.62, uZenithColor, n2 * 0.72);
        vec3 sky = mix(baseSky, stormShade, cloudCover * stormBand * 0.85);

        // Warm crimson-rose dusk streak hugging the distant horizon clouds
        float horizonGlow = exp(-abs(dir.y - 0.05) * 14.0);
        sky += mix(uHorizonColor, uCraterColor, 0.45) * horizonGlow * (0.28 + uPulseBoost * 0.35);

        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  });
}

/**
 * Volcanic obsidian crater terrain featuring dual concentric rose-gold & crimson
 * energy rings on the stepped crater lip plus radiating tectonic fissures.
 */
export function createApocalypseCraterTerrainMaterial(
  palette: MythicApocalypsePalette,
  innerRingRadius: number,
  outerRingRadius: number,
  fissureReach: number,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uObsidianColor: { value: new THREE.Color(palette.terrainObsidianHex) },
      uFogColor: { value: new THREE.Color(palette.fogHex) },
      uCrimsonColor: { value: new THREE.Color(palette.crackCrimsonHex) },
      uRoseGoldColor: { value: new THREE.Color(palette.crackRoseGoldHex) },
      uHotCoreColor: { value: new THREE.Color(palette.coreRoseHotHex) },
      uCraterCenter: { value: new THREE.Vector3(0, -1.65, -1.2) },
      uInnerRingRadius: { value: innerRingRadius },
      uOuterRingRadius: { value: outerRingRadius },
      uFissureReach: { value: fissureReach },
      uPulse: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying vec3 vNormalWorld;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormalWorld = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uObsidianColor;
      uniform vec3 uFogColor;
      uniform vec3 uCrimsonColor;
      uniform vec3 uRoseGoldColor;
      uniform vec3 uHotCoreColor;
      uniform vec3 uCraterCenter;
      uniform float uInnerRingRadius;
      uniform float uOuterRingRadius;
      uniform float uFissureReach;
      uniform float uPulse;
      varying vec3 vWorldPos;
      varying vec3 vNormalWorld;

      ${APOCALYPSE_NOISE_GLSL}

      float jaggedCrack(vec2 p) {
        float n1 = valueNoise(p * 1.85 + vec2(3.4, 2.1));
        float n2 = valueNoise(p * 4.5 - vec2(1.9, 4.8));
        return min(abs(n1 - 0.5) * 2.0, abs(n2 - 0.5) * 2.2);
      }

      void main() {
        vec2 rel = vWorldPos.xz - uCraterCenter.xz;
        float dist = length(rel);
        float angle = atan(rel.y, rel.x);

        // Obsidian stone grain & glossy basalt specular highlights from crater core
        float grain = fbm(vWorldPos.xz * 0.9);
        vec3 baseAlbedo = uObsidianColor * (0.65 + grain * 0.7);
        vec3 coreLightPos = uCraterCenter + vec3(0.0, 1.4, 0.0);
        vec3 toLight = normalize(coreLightPos - vWorldPos);
        vec3 toView = normalize(cameraPosition - vWorldPos);
        vec3 halfVec = normalize(toLight + toView);
        float diff = max(dot(vNormalWorld, toLight), 0.0);
        float spec = pow(max(dot(vNormalWorld, halfVec), 0.0), 36.0);
        float atten = 1.0 / (1.0 + dist * dist * 0.08);

        vec3 lit = baseAlbedo * (0.35 + clamp(vNormalWorld.y * 0.5 + 0.5, 0.0, 1.0) * 0.35);
        lit += mix(uCrimsonColor, uRoseGoldColor, 0.35) * (diff * 0.25 + spec * 0.48) * atten * uPulse;

        // Dual concentric jagged glowing rose-gold / crimson crater rings (matching video)
        float ringJitter = (fbm(vec2(cos(angle) * 2.8, sin(angle) * 2.8) * 1.9 + dist * 0.6) - 0.5) * 0.42;
        float rDist = dist + ringJitter;
        float innerRing = exp(-pow((rDist - uInnerRingRadius) / 0.26, 2.0));
        float outerRing = exp(-pow((rDist - uOuterRingRadius) / 0.34, 2.0));
        float terraceWeb = 1.0 - smoothstep(0.03, 0.16, jaggedCrack(rel * 1.15));
        float terraceBand = smoothstep(uInnerRingRadius - 0.15, uInnerRingRadius + 0.35, dist) *
                            (1.0 - smoothstep(uOuterRingRadius - 0.1, uOuterRingRadius + 0.45, dist));

        // Central molten pit veins
        float pitGlow = exp(-dist * dist * 0.48) * (0.72 + fbm(rel * 1.7 + uTime * 0.15) * 0.55);

        // Radiating tectonic fissures extending across foreground & flanks
        float spoke = abs(sin(angle * 4.5 + fbm(rel * 0.45) * 2.9));
        float ridge = jaggedCrack(rel * 0.46 + grain * 0.42);
        float fissure = min(ridge, spoke * 0.4 + ridge * 0.36);
        float reachMask = 1.0 - smoothstep(uFissureReach - 2.0, uFissureReach + 0.6, dist);
        float crackMask = (1.0 - smoothstep(0.015, 0.09, fissure)) * reachMask * smoothstep(uInnerRingRadius * 0.6, uOuterRingRadius * 0.95, dist);

        float beat = 0.85 + 0.15 * sin(uTime * 3.4 - dist * 0.75);
        vec3 ringCol = mix(uCrimsonColor, uRoseGoldColor, 0.65);
        vec3 hotCol = mix(uRoseGoldColor, uHotCoreColor, 0.55);

        vec3 emission =
          ringCol * (innerRing * 1.95 + outerRing * 1.45 + terraceBand * terraceWeb * 0.85) +
          hotCol * pow(max(innerRing, outerRing * 0.75), 2.5) * 1.15 +
          mix(uCrimsonColor, uHotCoreColor, 0.38) * pitGlow * 1.7 +
          mix(uCrimsonColor, uRoseGoldColor, smoothstep(0.04, 0.0, fissure)) * crackMask * 2.1;

        emission *= beat * uPulse;

        float camDist = length(vWorldPos - cameraPosition);
        float fogFactor = 1.0 - exp(-pow(camDist * 0.025, 2.0));
        vec3 finalCol = mix(lit + emission, uFogColor, clamp(fogFactor, 0.0, 1.0));

        gl_FragColor = vec4(finalCol, 1.0);
      }
    `,
  });
}

/**
 * Rotating concentric rose-gold & crimson cosmic energy rings hovering above the
 * crater lip or pulsing around the materialized Mythic card.
 */
export function createApocalypseEnergyRingMaterial(
  primaryHex: string,
  accentHex: string,
  segments = 10.0,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uSpinSpeed: { value: 0.45 },
      uSegments: { value: segments },
      uPrimaryColor: { value: new THREE.Color(primaryHex) },
      uAccentColor: { value: new THREE.Color(accentHex) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uOpacity;
      uniform float uSpinSpeed;
      uniform float uSegments;
      uniform vec3 uPrimaryColor;
      uniform vec3 uAccentColor;
      varying vec2 vUv;

      ${APOCALYPSE_NOISE_GLSL}

      void main() {
        vec2 c = (vUv - 0.5) * 2.0;
        float r = length(c);
        float a = atan(c.y, c.x) + uTime * uSpinSpeed;

        float bandMain = exp(-pow((r - 0.84) / 0.065, 2.0));
        float bandFine = exp(-pow((r - 0.72) / 0.025, 2.0)) * 0.55;
        float arcNoise = fbm(vec2(cos(a) * 3.0, sin(a) * 3.0) + uTime * 0.2);
        float arcPulse = 0.58 + 0.42 * sin(a * uSegments + arcNoise * 3.2);
        float shimmer = smoothstep(0.28, 0.86, arcNoise);

        float alpha = (bandMain * arcPulse + bandFine) * (0.65 + shimmer * 0.55) * uOpacity;
        vec3 col = mix(uPrimaryColor, uAccentColor, bandMain * 0.65 + shimmer * 0.35);
        gl_FragColor = vec4(col * 1.6, clamp(alpha, 0.0, 0.95));
      }
    `,
  });
}

/**
 * Volumetric black/charcoal volcanic smoke plumes underlit crimson-red by the
 * crater cauldron, shifting laterally as the card materializes.
 */
export function createApocalypseBlackSmokeMaterial(
  palette: MythicApocalypsePalette,
  seedOffset: number,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uCraterUplight: { value: 0.75 },
      uSeedOffset: { value: seedOffset },
      uSmokeDarkColor: { value: new THREE.Color(palette.smokeBlackHex) },
      uSmokeRimColor: { value: new THREE.Color(palette.smokeCrimsonTintHex) },
      uHotEmberColor: { value: new THREE.Color(palette.crackRoseGoldHex) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uOpacity;
      uniform float uCraterUplight;
      uniform float uSeedOffset;
      uniform vec3 uSmokeDarkColor;
      uniform vec3 uSmokeRimColor;
      uniform vec3 uHotEmberColor;
      varying vec2 vUv;

      ${APOCALYPSE_NOISE_GLSL}

      void main() {
        vec2 p = vUv * vec2(2.8, 3.2) + vec2(uTime * 0.08 + uSeedOffset * 3.7, -uTime * 0.16 + uSeedOffset);
        float n1 = fbm(p);
        float n2 = fbm(p * 2.25 - vec2(uTime * 0.06, uTime * 0.11) + n1 * 0.65);
        float billow = smoothstep(0.26, 0.82, n1 * 0.6 + n2 * 0.42);

        vec2 c = (vUv - 0.5) * 2.0;
        float radialMask = smoothstep(1.0, 0.18, length(c * vec2(1.05, 0.85)));

        // Base lit warmly crimson-rose by molten crater pit; top billowing black ash
        float underGlow = smoothstep(0.62, 0.04, vUv.y) * uCraterUplight;
        vec3 darkBillow = mix(uSmokeDarkColor, vec3(0.11, 0.10, 0.12), n2 * 0.65);
        vec3 litSmoke = mix(uSmokeRimColor, uHotEmberColor, (1.0 - vUv.y) * 0.45) * (0.45 + n1 * 0.55);
        vec3 col = mix(darkBillow, litSmoke, clamp(underGlow * (0.65 + (1.0 - billow) * 0.45), 0.0, 0.88));

        float alpha = billow * radialMask * uOpacity;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.86));
      }
    `,
  });
}

/**
 * Pulsing crimson & rose-gold crater core cauldron glow.
 */
export function createApocalypseCraterCoreMaterial(
  palette: MythicApocalypsePalette,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 1.0 },
      uCoreColor: { value: new THREE.Color(palette.coreCrimsonHex) },
      uHotColor: { value: new THREE.Color(palette.coreRoseHotHex) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uIntensity;
      uniform vec3 uCoreColor;
      uniform vec3 uHotColor;
      varying vec2 vUv;

      ${APOCALYPSE_NOISE_GLSL}

      void main() {
        vec2 c = (vUv - 0.5) * 2.0;
        float r = length(c * vec2(0.85, 1.25));
        float swirl = fbm(vUv * 4.8 + vec2(sin(uTime * 0.4) * 0.25, -uTime * 0.52));
        float outerGlow = exp(-r * r * 3.0) * (0.76 + swirl * 0.48);
        float innerHeart = exp(-r * r * 9.8);
        float edgeMask = 1.0 - smoothstep(0.65, 1.02, r);
        vec3 col = mix(uCoreColor, uHotColor, clamp(innerHeart * 0.88 + swirl * 0.24, 0.0, 1.0));
        float alpha = (outerGlow * 0.82 + innerHeart * 0.8) * edgeMask * uIntensity;
        gl_FragColor = vec4(col * 1.5, clamp(alpha, 0.0, 0.96));
      }
    `,
  });
}

/**
 * Luminous 2:3 crimson & rose-gold cosmic energy outline frame that traces the
 * silhouette of the emerging Mythic card before full physical materialization.
 */
export function createApocalypseSilhouetteFrameMaterial(
  palette: MythicApocalypsePalette,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uTraceProgress: { value: 0 },
      uOpacity: { value: 0 },
      uCrimsonColor: { value: new THREE.Color(palette.ringCrimsonHex) },
      uRoseGoldColor: { value: new THREE.Color(palette.ringRoseGoldHex) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uTraceProgress;
      uniform float uOpacity;
      uniform vec3 uCrimsonColor;
      uniform vec3 uRoseGoldColor;
      varying vec2 vUv;

      void main() {
        // Card occupies middle ~72% of oversized aura quad so outer halo breathes smoothly
        vec2 cardBox = abs(vUv - 0.5) / vec2(0.36, 0.36);
        float boxDist = max(cardBox.x, cardBox.y);

        // Sharp energy perimeter right along boxDist ~= 1.0 plus soft outer aura
        float edgeCore = exp(-pow((boxDist - 1.0) / 0.032, 2.0));
        float outerHalo = exp(-pow(max(boxDist - 1.0, 0.0) / 0.16, 2.0)) * 0.42;

        // Progressive bottom-to-top edge drawing trace
        float ang = atan(vUv.y - 0.5, vUv.x - 0.5);
        float traceSweep = smoothstep(uTraceProgress - 0.12, uTraceProgress + 0.04, vUv.y);
        float traceMask = 1.0 - traceSweep;
        float energyPulse = 0.78 + 0.22 * sin(ang * 6.0 - uTime * 5.2);

        vec3 col = mix(uCrimsonColor, uRoseGoldColor, edgeCore * 0.7 + energyPulse * 0.25);
        float alpha = (edgeCore * 1.15 + outerHalo) * traceMask * energyPulse * uOpacity;
        gl_FragColor = vec4(col * 1.75, clamp(alpha, 0.0, 0.96));
      }
    `,
  });
}

/**
 * GPU-driven incandescent crimson & rose-gold ember particles:
 * ambient crater ash/embers -> inward spiral convergence onto 2:3 card perimeter
 * -> cosmic aura orbit & final pulse burst.
 */
export function createApocalypseParticlesMaterial(
  palette: MythicApocalypsePalette,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: 1 },
      uCraterPos: { value: new THREE.Vector3(0, -1.65, -1.2) },
      uCardPos: { value: new THREE.Vector3(0, 0, 0) },
      uConvergeStrength: { value: 0 },
      uPulseBurst: { value: 0 },
      uIntensity: { value: 0.9 },
      uCrimsonColor: { value: new THREE.Color(palette.emberCrimsonHex) },
      uRoseGoldColor: { value: new THREE.Color(palette.emberRoseGoldHex) },
      uHotColor: { value: new THREE.Color(palette.coreRoseHotHex) },
    },
    vertexShader: /* glsl */ `
      attribute float aSeed;
      attribute float aSize;
      attribute vec3 aOrbitSpec;

      uniform float uTime;
      uniform float uPixelRatio;
      uniform vec3 uCraterPos;
      uniform vec3 uCardPos;
      uniform float uConvergeStrength;
      uniform float uPulseBurst;
      uniform float uIntensity;

      varying float vMix;
      varying float vAlpha;

      void main() {
        float angle = aOrbitSpec.x + uTime * (0.28 + aOrbitSpec.z * 0.45);
        float radius = aOrbitSpec.y;
        float rise = fract(aSeed * 3.17 + uTime * (0.045 + aOrbitSpec.z * 0.035));

        // 1. Suspended glowing embers hovering & drifting upward from mythic crater
        vec3 craterPos = vec3(
          uCraterPos.x + cos(angle) * radius,
          uCraterPos.y + 0.15 + rise * 6.8,
          uCraterPos.z + sin(angle) * radius * 0.72
        );

        // 2. Converging particles spiraling tightly around 2:3 card silhouette
        float spiralAng = aSeed * 12.566 + uTime * 1.9 + (1.0 - uConvergeStrength) * 4.2;
        float spiralR = mix(3.4, 1.08, clamp(uConvergeStrength, 0.0, 1.0));
        float edgeY = (fract(aSeed * 7.13) - 0.5) * 2.8;
        vec3 cardOrbit = uCardPos + vec3(
          cos(spiralAng) * spiralR,
          edgeY + sin(spiralAng * 0.5) * 0.22,
          -0.08 - abs(sin(spiralAng)) * 0.35
        );

        float isConverger = step(0.32, fract(aSeed * 5.79));
        vec3 pos = mix(craterPos, cardOrbit, isConverger * clamp(uConvergeStrength, 0.0, 1.0));

        // 3. Final cosmic pulse outward burst
        vec3 burstDir = normalize(vec3(cos(spiralAng), edgeY * 0.45, sin(spiralAng) * 0.4));
        pos += burstDir * uPulseBurst * (1.2 + aSeed * 2.8);

        vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mvPos;

        float distAtten = 200.0 / max(-mvPos.z, 0.9);
        gl_PointSize = clamp(aSize * uPixelRatio * distAtten * (0.75 + uConvergeStrength * 0.35), 1.5, 42.0);

        vMix = fract(aSeed * 11.3);
        float edgeFade = sin(rise * 3.14159);
        float baseAlpha = mix(edgeFade, 0.92, isConverger * uConvergeStrength);
        vAlpha = clamp(uIntensity * baseAlpha * (1.0 - uPulseBurst * 0.45), 0.0, 0.95);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uCrimsonColor;
      uniform vec3 uRoseGoldColor;
      uniform vec3 uHotColor;

      varying float vMix;
      varying float vAlpha;

      void main() {
        vec2 uv = gl_PointCoord - 0.5;
        float d = length(uv);
        if (d > 0.5) discard;

        float halo = pow(1.0 - d * 2.0, 2.0);
        float core = smoothstep(0.2, 0.0, d);
        vec3 col = mix(uCrimsonColor, uRoseGoldColor, vMix);
        col = mix(col, uHotColor, core * 0.72);
        gl_FragColor = vec4(col * 1.45, halo * vAlpha);
      }
    `,
  });
}
