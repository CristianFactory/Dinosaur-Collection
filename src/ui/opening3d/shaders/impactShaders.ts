import * as THREE from 'three';
import type { RarityImpactPalette } from '../impact/rarityImpactConfig';

const SHARED_NOISE_GLSL = /* glsl */ `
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
      p = rot * p * 2.04 + vec2(17.1, 9.3);
      a *= 0.5;
    }
    return v;
  }
`;

/**
 * Scene 1-6 Prehistoric twilight sky dome with subtle stars, horizon haze,
 * and dynamic atmospheric scatter toward the descending meteor.
 */
export function createPrehistoricSkyMaterial(
  palette: RarityImpactPalette,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uZenithColor: { value: new THREE.Color(palette.skyZenithHex) },
      uHorizonColor: { value: new THREE.Color(palette.skyHorizonHex) },
      uMeteorColor: { value: new THREE.Color(palette.meteorCoreHex) },
      uHotColor: { value: new THREE.Color(palette.meteorHotHex) },
      uMeteorDir: { value: new THREE.Vector3(0.0, 0.6, -0.8) },
      uMeteorGlow: { value: 0.15 },
      uFlash: { value: 0.0 },
      uStormMatch: { value: 0.0 },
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
      uniform vec3 uMeteorColor;
      uniform vec3 uHotColor;
      uniform vec3 uMeteorDir;
      uniform float uMeteorGlow;
      uniform float uFlash;
      uniform float uStormMatch;
      varying vec3 vLocalDir;

      ${SHARED_NOISE_GLSL}

      void main() {
        vec3 dir = normalize(vLocalDir);
        float elev = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);
        float horizonBand = smoothstep(-0.08, 0.42, dir.y);
        vec3 stormZenith = vec3(0.032, 0.048, 0.058);
        vec3 stormHorizon = vec3(0.085, 0.118, 0.132);
        vec3 zenithCol = mix(uZenithColor, stormZenith, clamp(uStormMatch, 0.0, 1.0));
        vec3 horizonCol = mix(uHorizonColor * 1.15, stormHorizon, clamp(uStormMatch, 0.0, 1.0));
        vec3 sky = mix(horizonCol, zenithCol, pow(horizonBand, 0.72));

        // Faint twilight / crater-uplight band near horizon
        float twilightGlow = exp(-abs(dir.y - 0.04) * 9.5);
        sky += uMeteorColor * twilightGlow * (0.09 + uMeteorGlow * 0.14);

        // Subtle high-altitude stars above clouds
        vec2 starUv = vec2(atan(dir.z, dir.x) * 28.0, dir.y * 42.0);
        float cell = hash21(floor(starUv));
        vec2 f = fract(starUv) - 0.5;
        float starMask = step(0.986, cell) * smoothstep(0.18, 0.0, length(f)) * smoothstep(0.08, 0.45, dir.y);
        float twinkle = 0.65 + 0.35 * sin(uTime * 2.2 + cell * 80.0);
        sky += vec3(0.95, 0.92, 0.84) * starMask * twinkle * (0.55 - uFlash * 0.45) * (1.0 - uStormMatch * 0.75);

        // Directional atmospheric scatter around meteor trajectory
        float align = max(dot(dir, normalize(uMeteorDir)), 0.0);
        float halo = pow(align, 6.0) * 0.55 + pow(align, 28.0) * 0.85;
        sky += mix(uMeteorColor, uHotColor, pow(align, 12.0)) * halo * uMeteorGlow;

        // Controlled warm atmospheric flash (preserves crater visibility without screen whiteout)
        sky += mix(uMeteorColor, uHotColor, 0.42) * uFlash * (0.28 + 0.34 * (1.0 - elev));

        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  });
}

/**
 * Volumetric FBM cloud bank that moves smoothly and scatters dynamic warm light
 * from the real 3D meteorite position in world space.
 */
export function createVolumetricCloudMaterial(
  palette: RarityImpactPalette,
  layerOffset: number,
  baseOpacity: number,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uLayerOffset: { value: layerOffset },
      uBaseOpacity: { value: baseOpacity },
      uCloudShadow: { value: new THREE.Color(palette.cloudShadowHex) },
      uCloudLit: { value: new THREE.Color(palette.cloudLitHex) },
      uHotColor: { value: new THREE.Color(palette.meteorHotHex) },
      uMeteorPos: { value: new THREE.Vector3(0, 20, -30) },
      uMeteorIntensity: { value: 0.25 },
      uFlash: { value: 0.0 },
      uClearProgress: { value: 0.0 },
      uStormMatch: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uLayerOffset;
      uniform float uBaseOpacity;
      uniform vec3 uCloudShadow;
      uniform vec3 uCloudLit;
      uniform vec3 uHotColor;
      uniform vec3 uMeteorPos;
      uniform float uMeteorIntensity;
      uniform float uFlash;
      uniform float uClearProgress;
      uniform float uStormMatch;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      ${SHARED_NOISE_GLSL}

      void main() {
        vec2 p = vUv * vec2(3.4, 2.2) + vec2(uTime * (0.045 + uLayerOffset * 0.015) + uLayerOffset * 3.1, uLayerOffset * 1.7);
        float n1 = fbm(p);
        float n2 = fbm(p * 2.15 - vec2(uTime * 0.03, uTime * 0.02) + n1 * 0.65);
        float density = smoothstep(0.34, 0.84, n1 * 0.6 + n2 * 0.45);

        vec2 centered = (vUv - 0.5) * 2.0;
        float edgeFade = smoothstep(1.02, 0.28, length(centered * vec2(0.88, 1.08)));

        // Dynamic light scattering from passing meteorite or glowing crater beneath
        float distToMeteor = length(vWorldPos - uMeteorPos);
        float meteorScatter = exp(-distToMeteor * 0.075) * uMeteorIntensity;
        float silverLining = (1.0 - smoothstep(0.32, 0.72, density)) * 0.65 + 0.35;

        vec3 stormBase = vec3(0.088, 0.118, 0.132);
        vec3 shadowCol = mix(uCloudShadow, stormBase, clamp(uStormMatch, 0.0, 1.0));
        vec3 baseCol = mix(shadowCol * 0.8, shadowCol * 1.45, n2);
        vec3 litCol = mix(uCloudLit, uHotColor, clamp(meteorScatter * 0.6 + uFlash * 0.5, 0.0, 1.0));
        vec3 col = mix(baseCol, litCol, clamp((meteorScatter * 1.35 + uFlash * 0.85) * silverLining, 0.0, 1.0));

        float alpha = density * edgeFade * uBaseOpacity * (1.0 - uClearProgress * 0.35);
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.88));
      }
    `,
  });
}

/**
 * Prehistoric basalt valley & impact crater with dynamic lighting from the
 * descending meteorite and expanding glowing cracks on impact.
 */
export function createPrehistoricTerrainMaterial(
  palette: RarityImpactPalette,
  maxFissureRadius: number,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uTerrainBase: { value: new THREE.Color(palette.terrainBaseHex) },
      uFogColor: { value: new THREE.Color(palette.fogHex) },
      uCoreColor: { value: new THREE.Color(palette.meteorCoreHex) },
      uHotColor: { value: new THREE.Color(palette.meteorHotHex) },
      uMeteorPos: { value: new THREE.Vector3(0, 20, -20) },
      uMeteorIntensity: { value: 0.2 },
      uImpactPos: { value: new THREE.Vector3(0, -2, -0.35) },
      uImpactProgress: { value: 0.0 },
      uFlash: { value: 0.0 },
      uMaxFissureRadius: { value: maxFissureRadius },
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
      uniform vec3 uTerrainBase;
      uniform vec3 uFogColor;
      uniform vec3 uCoreColor;
      uniform vec3 uHotColor;
      uniform vec3 uMeteorPos;
      uniform float uMeteorIntensity;
      uniform vec3 uImpactPos;
      uniform float uImpactProgress;
      uniform float uFlash;
      uniform float uMaxFissureRadius;
      varying vec3 vWorldPos;
      varying vec3 vNormalWorld;

      ${SHARED_NOISE_GLSL}

      float crackNoise(vec2 p) {
        float n1 = valueNoise(p * 1.9 + vec2(4.2, 1.3));
        float n2 = valueNoise(p * 4.6 - vec2(1.7, 5.1));
        return min(abs(n1 - 0.5) * 2.0, abs(n2 - 0.5) * 2.35);
      }

      void main() {
        vec2 xz = vWorldPos.xz;
        vec2 rel = xz - uImpactPos.xz;
        float distImpact = length(rel);

        // Micro-rock detail
        float grain = fbm(xz * 0.85);
        vec3 albedo = uTerrainBase * (0.68 + grain * 0.72);

        // Sky ambient + dynamic meteor point illumination
        float skyHemi = clamp(vNormalWorld.y * 0.5 + 0.5, 0.0, 1.0);
        vec3 lit = albedo * (0.35 + skyHemi * 0.45);

        vec3 toMeteor = uMeteorPos - vWorldPos;
        float mDist = length(toMeteor);
        vec3 mDir = toMeteor / max(mDist, 0.001);
        float mDiff = max(dot(vNormalWorld, mDir), 0.0);
        float mAtten = 1.0 / (1.0 + mDist * mDist * 0.018);
        lit += albedo * uCoreColor * mDiff * mAtten * uMeteorIntensity * 5.2;

        // Impact crater molten fissures radiating outward
        float reach = mix(0.2, uMaxFissureRadius, clamp(uImpactProgress, 0.0, 1.0));
        float reachMask = 1.0 - smoothstep(reach - 1.6, reach + 0.5, distImpact);
        float angle = atan(rel.y, rel.x);
        float radialSpoke = abs(sin(angle * 5.0 + fbm(rel * 0.55) * 2.8));
        float ridge = crackNoise(rel * 0.48 + grain * 0.45);
        float fissure = min(ridge, radialSpoke * 0.42 + ridge * 0.35);

        float crackLine = (1.0 - smoothstep(0.015, 0.095, fissure)) * reachMask * step(0.001, uImpactProgress);
        float coreCenter = (1.0 - smoothstep(0.3, 2.3, distImpact)) * step(0.001, uImpactProgress);
        float heatPulse = 0.82 + 0.18 * sin(uTime * 4.2 - distImpact * 0.8);

        vec3 crackCol = mix(uCoreColor, uHotColor, clamp((1.0 - smoothstep(0.0, 0.03, fissure)) * 0.8 + coreCenter * 0.65, 0.0, 1.0));
        vec3 craterGlow = crackCol * (crackLine * 2.4 + coreCenter * 1.4) * heatPulse * (0.4 + uImpactProgress * 0.9 + uFlash * 1.8);

        // Horizon fog fade
        float camDist = length(vWorldPos - cameraPosition);
        float fogFactor = 1.0 - exp(-pow(camDist * 0.022, 2.0));
        vec3 finalCol = mix(lit + craterGlow, uFogColor, clamp(fogFactor, 0.0, 1.0));

        gl_FragColor = vec4(finalCol, 1.0);
      }
    `,
  });
}

/**
 * Extends PBR rocky meteorite material with glowing molten fissures and
 * incandescent leading-edge atmospheric entry heating.
 */
export function enhanceMeteoriteRockMaterial(
  material: THREE.MeshStandardMaterial,
  palette: RarityImpactPalette,
): {
  uTime: THREE.IUniform<number>;
  uHeat: THREE.IUniform<number>;
  uTravelDir: THREE.IUniform<THREE.Vector3>;
} {
  const uTime: THREE.IUniform<number> = { value: 0 };
  const uHeat: THREE.IUniform<number> = { value: 0.65 };
  const uTravelDir: THREE.IUniform<THREE.Vector3> = {
    value: new THREE.Vector3(0.4, -0.8, 0.4).normalize(),
  };
  const coreCol = new THREE.Color(palette.meteorCoreHex);
  const hotCol = new THREE.Color(palette.meteorHotHex);

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uMeteorTime = uTime;
    shader.uniforms.uMeteorHeat = uHeat;
    shader.uniforms.uTravelDir = uTravelDir;
    shader.uniforms.uCrackCore = { value: coreCol };
    shader.uniforms.uCrackHot = { value: hotCol };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        /* glsl */ `
        #include <common>
        varying vec3 vMeteorLocalPos;
        varying vec3 vMeteorWorldNormal;
        `,
      )
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `
        #include <begin_vertex>
        vMeteorLocalPos = position;
        vMeteorWorldNormal = normalize(mat3(modelMatrix) * normal);
        `,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `
        #include <common>
        uniform float uMeteorTime;
        uniform float uMeteorHeat;
        uniform vec3 uTravelDir;
        uniform vec3 uCrackCore;
        uniform vec3 uCrackHot;
        varying vec3 vMeteorLocalPos;
        varying vec3 vMeteorWorldNormal;
        `,
      )
      .replace(
        '#include <emissivemap_fragment>',
        /* glsl */ `
        #include <emissivemap_fragment>
        float crackPattern = abs(sin(vMeteorLocalPos.x * 6.4 + cos(vMeteorLocalPos.y * 5.8) * 1.7 + sin(vMeteorLocalPos.z * 7.2) * 1.3));
        float crackMask = 1.0 - smoothstep(0.025, 0.16, crackPattern);
        float frontHeat = pow(max(dot(normalize(vMeteorWorldNormal), normalize(uTravelDir)), 0.0), 2.1);
        float flicker = 0.86 + 0.14 * sin(uMeteorTime * 11.0 + vMeteorLocalPos.y * 5.0);
        vec3 molten = mix(uCrackCore, uCrackHot, smoothstep(0.06, 0.0, crackPattern));
        vec3 bowHeat = mix(uCrackCore, uCrackHot, frontHeat) * frontHeat * 1.5;
        totalEmissiveRadiance += (molten * crackMask * 2.8 + bowHeat) * uMeteorHeat * flicker;
        `,
      );
  };

  material.customProgramCacheKey = () => 'dinosaur-impact-meteor-rock-v1';
  return { uTime, uHeat, uTravelDir };
}

/**
 * Dynamic turbulent plasma & fire wake behind the descending meteorite.
 */
export function createMeteorWakeMaterial(
  palette: RarityImpactPalette,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0 },
      uStretch: { value: 1.0 },
      uInnerColor: { value: new THREE.Color(palette.flameInnerHex) },
      uOuterColor: { value: new THREE.Color(palette.flameOuterHex) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vViewPos = mv.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uIntensity;
      uniform float uStretch;
      uniform vec3 uInnerColor;
      uniform vec3 uOuterColor;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;

      ${SHARED_NOISE_GLSL}

      void main() {
        // vUv.y = 0 at boulder collar, 1 at tail tip
        float flowT = vUv.y;
        float edgeSoft = pow(abs(dot(normalize(-vViewPos), vNormalView)), 1.35);
        float turb = fbm(vec2(vUv.x * 6.5, flowT * (3.5 * uStretch) - uTime * 9.5));
        float streaks = smoothstep(0.24, 0.85, turb);
        float tailFade = smoothstep(0.0, 0.14, flowT) * pow(1.0 - flowT, 1.35);

        vec3 col = mix(uInnerColor, uOuterColor, smoothstep(0.08, 0.65, flowT + (1.0 - streaks) * 0.2));
        float alpha = edgeSoft * tailFade * (0.45 + streaks * 0.75) * uIntensity;
        gl_FragColor = vec4(col * (1.55 + (1.0 - flowT) * 1.1), clamp(alpha, 0.0, 0.95));
      }
    `,
  });
}

/**
 * Supersonic expanding shockwave hemisphere / ground blast ring.
 */
export function createShockwaveRingMaterial(
  palette: RarityImpactPalette,
  useSecondary = false,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uProgress: { value: 0 },
      uOpacity: { value: 0 },
      uColor: {
        value: new THREE.Color(
          useSecondary
            ? palette.shockwaveSecondaryHex
            : palette.shockwavePrimaryHex,
        ),
      },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uProgress;
      uniform float uOpacity;
      uniform vec3 uColor;
      varying vec2 vUv;

      void main() {
        vec2 c = (vUv - 0.5) * 2.0;
        float r = length(c);
        float ring = smoothstep(0.55, 0.88, r) * (1.0 - smoothstep(0.9, 1.0, r));
        float innerWash = smoothstep(0.0, 0.85, r) * (1.0 - r) * 0.25;
        float alpha = (ring + innerWash) * uOpacity * (1.0 - smoothstep(0.65, 1.0, uProgress));
        gl_FragColor = vec4(uColor * 1.9, clamp(alpha, 0.0, 1.0));
      }
    `,
  });
}

/**
 * Volumetric dust plume & god-ray light pillar shader for impact & reveal.
 */
export function createVolumetricPillarMaterial(
  palette: RarityImpactPalette,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uCoreColor: { value: new THREE.Color(palette.lightBeamHex) },
      uOuterColor: { value: new THREE.Color(palette.meteorCoreHex) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vViewPos = mv.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uOpacity;
      uniform vec3 uCoreColor;
      uniform vec3 uOuterColor;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;

      void main() {
        vec3 viewDir = normalize(-vViewPos);
        float rim = pow(abs(dot(viewDir, vNormalView)), 1.65);
        float vFade = smoothstep(0.0, 0.15, vUv.y) * smoothstep(1.0, 0.15, vUv.y);
        float curtain = 0.72 + 0.28 * sin(vUv.x * 16.0 - uTime * 2.4);
        vec3 col = mix(uOuterColor, uCoreColor, 1.0 - vUv.y * 0.8);
        float alpha = rim * vFade * curtain * uOpacity;
        gl_FragColor = vec4(col * 1.45, clamp(alpha, 0.0, 0.9));
      }
    `,
  });
}

/**
 * Volumetric FBM crater smoke plumes that billow after impact and drift
 * laterally away from the crater center so the silhouette can emerge cleanly.
 */
export function createCraterSmokeMaterial(
  palette: RarityImpactPalette,
  seedOffset: number,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uCraterGlow: { value: 0.7 },
      uSeedOffset: { value: seedOffset },
      uShadowColor: { value: new THREE.Color(palette.cloudShadowHex) },
      uWarmColor: { value: new THREE.Color(palette.cloudLitHex) },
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
      uniform float uCraterGlow;
      uniform float uSeedOffset;
      uniform vec3 uShadowColor;
      uniform vec3 uWarmColor;
      varying vec2 vUv;

      ${SHARED_NOISE_GLSL}

      void main() {
        vec2 p = vUv * vec2(3.1, 2.3) + vec2(uTime * 0.11 + uSeedOffset * 4.3, -uTime * 0.08 + uSeedOffset);
        float n1 = fbm(p);
        float n2 = fbm(p * 2.1 - vec2(uTime * 0.07, uTime * 0.05) + n1 * 0.6);
        float wisp = smoothstep(0.28, 0.84, n1 * 0.58 + n2 * 0.42);

        vec2 c = (vUv - 0.5) * 2.0;
        float radialMask = smoothstep(1.0, 0.24, length(c * vec2(0.86, 1.05)));

        float bottomLight = smoothstep(0.75, 0.05, vUv.y);
        vec3 col = mix(uShadowColor * 0.95, uWarmColor * 0.85, bottomLight * uCraterGlow * (0.45 + n2 * 0.55));
        float alpha = wisp * radialMask * uOpacity;

        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.78));
      }
    `,
  });
}

/**
 * Unified GPU-driven particle shader transitioning smoothly across:
 * ambient sky dust -> meteor fire trail -> impact ejecta ->
 * suspended golden crater motes + card convergence + ascent shedding.
 */
export function createImpactParticlesMaterial(
  palette: RarityImpactPalette,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: 1 },
      uMeteorPos: { value: new THREE.Vector3(0, 20, -30) },
      uMeteorVel: { value: new THREE.Vector3(0.4, -0.8, 0.4) },
      uImpactPos: { value: new THREE.Vector3(0, -2, -0.35) },
      uTrailActive: { value: 0 },
      uBurstProgress: { value: 0 },
      uRevealActive: { value: 0 },
      uConvergeStrength: { value: 0 },
      uShedStrength: { value: 0 },
      uCardPos: { value: new THREE.Vector3(0, 0, 0) },
      uIntensity: { value: 0.5 },
      uSparkColor: { value: new THREE.Color(palette.sparkHex) },
      uHotColor: { value: new THREE.Color(palette.meteorHotHex) },
      uDustColor: { value: new THREE.Color(palette.dustHex) },
    },
    vertexShader: /* glsl */ `
      attribute float aSeed;
      attribute float aSize;
      attribute vec3 aAmbientPos;
      attribute vec3 aTrailOffset;
      attribute vec3 aBurstVel;

      uniform float uTime;
      uniform float uPixelRatio;
      uniform vec3 uMeteorPos;
      uniform vec3 uMeteorVel;
      uniform vec3 uImpactPos;
      uniform float uTrailActive;
      uniform float uBurstProgress;
      uniform float uRevealActive;
      uniform float uConvergeStrength;
      uniform float uShedStrength;
      uniform vec3 uCardPos;
      uniform float uIntensity;

      varying float vHeat;
      varying float vAlpha;

      void main() {
        // 1. Atmospheric drifting motes
        vec3 ambient = aAmbientPos + vec3(
          sin(uTime * 0.45 + aSeed * 12.0) * 0.65,
          cos(uTime * 0.35 + aSeed * 9.0) * 0.4,
          sin(uTime * 0.3 + aSeed * 15.0) * 0.55
        );

        // 2. Dynamic meteor wake sparks streaming opposite uMeteorVel
        vec3 backDir = -normalize(uMeteorVel + vec3(0.0001));
        vec3 sideA = normalize(cross(backDir, vec3(0.0, 1.0, 0.1)) + vec3(0.001));
        vec3 sideB = cross(backDir, sideA);
        float cycle = fract(aSeed + uTime * (1.35 + aTrailOffset.z * 0.7));
        float spread = cycle * (0.45 + aTrailOffset.y * 1.4);
        float swirlAng = aSeed * 6.2831 + uTime * 5.0;
        vec3 trailPos = uMeteorPos
          + backDir * (cycle * (5.0 + aTrailOffset.z * 9.5))
          + (sideA * cos(swirlAng) + sideB * sin(swirlAng)) * spread;

        // 3. Ballistic impact ejecta & dust
        float bt = uBurstProgress * 1.65;
        vec3 burstPos = uImpactPos + aBurstVel * bt + vec3(0.0, -3.2 * bt * bt, 0.0);
        burstPos.y = max(burstPos.y, uImpactPos.y - 0.15);

        vec3 activePos = mix(ambient, trailPos, clamp(uTrailActive, 0.0, 1.0));
        float burstMask = smoothstep(0.0, 0.08, uBurstProgress);
        activePos = mix(activePos, burstPos, burstMask);

        // 4. Reveal phase: suspended golden crater dust + perimeter convergence + gentle ascent shedding
        float revealRole = fract(aSeed * 7.31);
        float perimeterAng = aSeed * 6.2831 + uTime * 0.55;

        // Suspended golden dust hovering around the crater periphery (clear of central artwork)
        float hoverR = 2.15 + aSeed * 4.4;
        float hoverY = uImpactPos.y + 0.35 + fract(aSeed * 3.7 + uTime * 0.055) * 4.1;
        vec3 hoverPos = vec3(
          cos(perimeterAng) * hoverR,
          hoverY,
          uImpactPos.z - 0.35 + sin(perimeterAng) * hoverR * 0.72
        );

        // Converging motes spiraling cleanly into the card silhouette perimeter (never blocking dinosaur face)
        float spiralR = mix(2.85, 0.96, clamp(uConvergeStrength, 0.0, 1.0));
        float spiralAng = aSeed * 12.566 + (1.0 - uConvergeStrength) * 3.6 + uTime * 1.4;
        float edgeY = (fract(aSeed * 5.13) - 0.5) * 2.7;
        vec3 convergePos = uCardPos + vec3(
          cos(spiralAng) * spiralR * 1.04,
          edgeY + sin(spiralAng) * 0.28,
          -0.12 - abs(sin(spiralAng)) * 0.35
        );

        // Shedding motes detaching gently from card base/sides during vertical ascent
        float shedCycle = fract(aSeed * 9.7 + uTime * 0.42);
        vec3 shedPos = uCardPos + vec3(
          (fract(aSeed * 11.1) - 0.5) * (2.0 + shedCycle * 0.9),
          -1.25 - shedCycle * 1.85,
          -0.25 - shedCycle * 0.55
        );

        float isConvergeParticle = step(0.55, revealRole);
        vec3 revealPos = mix(hoverPos, convergePos, isConvergeParticle * uConvergeStrength);
        revealPos = mix(revealPos, shedPos, isConvergeParticle * uShedStrength);

        activePos = mix(activePos, revealPos, clamp(uRevealActive, 0.0, 1.0));

        vec4 mvPos = modelViewMatrix * vec4(activePos, 1.0);
        gl_Position = projectionMatrix * mvPos;

        float trailSizeScale = mix(1.0, 1.35 - cycle * 0.6, clamp(uTrailActive, 0.0, 1.0));
        float revealSizeScale = mix(1.0, 0.68, clamp(uRevealActive, 0.0, 1.0));
        float distAtten = 195.0 / max(-mvPos.z, 0.9);
        gl_PointSize = clamp(aSize * uPixelRatio * distAtten * trailSizeScale * revealSizeScale, 1.5, 40.0);

        float baseHeat = clamp(mix(0.25, 1.0 - cycle * 0.75, uTrailActive) + burstMask * (1.0 - uBurstProgress) * 0.65, 0.0, 1.0);
        float revealHeat = mix(0.48, 0.85, isConvergeParticle * uConvergeStrength);
        vHeat = mix(baseHeat, revealHeat, clamp(uRevealActive, 0.0, 1.0));

        float trailFade = mix(1.0, 1.0 - smoothstep(0.55, 1.0, cycle), uTrailActive);
        float burstFade = mix(1.0 - smoothstep(0.62, 1.0, uBurstProgress), 1.0, clamp(uRevealActive, 0.0, 1.0));
        float revealDim = mix(1.0, 0.88 - isConvergeParticle * uShedStrength * 0.25, clamp(uRevealActive, 0.0, 1.0));
        vAlpha = clamp(uIntensity * trailFade * burstFade * revealDim, 0.0, 0.92);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSparkColor;
      uniform vec3 uHotColor;
      uniform vec3 uDustColor;

      varying float vHeat;
      varying float vAlpha;

      void main() {
        vec2 uv = gl_PointCoord - 0.5;
        float d = length(uv);
        if (d > 0.5) discard;

        float glow = pow(1.0 - d * 2.0, 1.9);
        float core = smoothstep(0.2, 0.0, d);
        vec3 col = mix(uDustColor, uSparkColor, smoothstep(0.15, 0.65, vHeat));
        col = mix(col, uHotColor, smoothstep(0.6, 1.0, vHeat) * 0.8 + core * 0.55);

        gl_FragColor = vec4(col * (1.05 + vHeat * 0.75), glow * vAlpha);
      }
    `,
  });
}

/**
 * Molten glowing cauldron glow centered inside the impact crater pit, matching
 * the bright amber-gold magma pit after the meteor strike and backlighting
 * the emerging card silhouette.
 */
export function createCraterCoreGlowMaterial(
  palette: RarityImpactPalette,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0 },
      uCoreColor: { value: new THREE.Color(palette.meteorCoreHex) },
      uHotColor: { value: new THREE.Color(palette.meteorHotHex) },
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

      ${SHARED_NOISE_GLSL}

      void main() {
        vec2 c = (vUv - 0.5) * 2.0;
        float r = length(c * vec2(0.88, 1.25));
        float turb = fbm(vUv * 4.5 + vec2(0.0, -uTime * 0.45));
        float cauldron = exp(-r * r * 3.1) * (0.78 + turb * 0.44);
        float innerCore = exp(-r * r * 9.5);
        float edgeMask = 1.0 - smoothstep(0.62, 1.02, r);
        vec3 col = mix(uCoreColor, uHotColor, clamp(innerCore * 0.85 + turb * 0.25, 0.0, 1.0));
        float alpha = (cauldron * 0.85 + innerCore * 0.75) * edgeMask * uIntensity;
        gl_FragColor = vec4(col * 1.45, clamp(alpha, 0.0, 0.96));
      }
    `,
  });
}
