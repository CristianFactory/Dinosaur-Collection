import * as THREE from 'three';

const NOISE_GLSL = /* glsl */ `
  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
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
      p = rot * p * 2.02 + vec2(13.7, 7.3);
      a *= 0.5;
    }
    return v;
  }
`;

export interface VolumetricSmokeUniforms {
  [uniform: string]: THREE.IUniform<unknown>;
  uTime: THREE.IUniform<number>;
  uEnergy: THREE.IUniform<number>;
  uFlash: THREE.IUniform<number>;
  uLayerOffset: THREE.IUniform<number>;
  uOpacity: THREE.IUniform<number>;
  uColorPrimary: THREE.IUniform<THREE.Color>;
  uColorSecondary: THREE.IUniform<THREE.Color>;
}

/**
 * Multi-layered depth-staggered volumetric mist/smoke shader in crimson & rose gold.
 */
export function createVolumetricSmokeMaterial(
  layerOffset: number,
  opacity = 0.55,
): THREE.ShaderMaterial {
  const uniforms: VolumetricSmokeUniforms = {
    uTime: { value: 0 },
    uEnergy: { value: 0.2 },
    uFlash: { value: 0 },
    uLayerOffset: { value: layerOffset },
    uOpacity: { value: opacity },
    uColorPrimary: { value: new THREE.Color('#c81e4a') },
    uColorSecondary: { value: new THREE.Color('#f7b2be') },
  };

  return new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uEnergy;
      uniform float uFlash;
      uniform float uLayerOffset;
      uniform float uOpacity;
      uniform vec3 uColorPrimary;
      uniform vec3 uColorSecondary;
      varying vec2 vUv;

      ${NOISE_GLSL}

      void main() {
        vec2 centered = (vUv - 0.5) * 2.0;
        float dist = length(centered);
        float angle = atan(centered.y, centered.x);

        float swirl = uTime * (0.28 + uLayerOffset * 0.08) + uLayerOffset * 2.3;
        vec2 warped = vec2(
          centered.x * cos(swirl * 0.15) - centered.y * sin(swirl * 0.15),
          centered.x * sin(swirl * 0.15) + centered.y * cos(swirl * 0.15)
        );

        float n1 = fbm(warped * 2.2 + vec2(uTime * 0.18 + uLayerOffset, -uTime * 0.14));
        float n2 = fbm(warped * 4.4 - vec2(uTime * 0.24, uTime * 0.19) + n1 * 0.8);
        float mist = smoothstep(0.28, 0.88, n1 * 0.55 + n2 * 0.55);

        float radialMask = smoothstep(1.05, 0.15, dist);
        float coreAccent = smoothstep(0.65, 0.0, dist) * (0.45 + 0.55 * sin(angle * 3.0 + uTime * 1.4) * 0.5 + 0.5);

        vec3 col = mix(uColorPrimary, uColorSecondary, clamp(n2 * 0.85 + coreAccent * 0.45 + uFlash * 0.6, 0.0, 1.0));
        float alpha = mist * radialMask * uOpacity * (0.35 + uEnergy * 0.95 + uFlash * 0.7);
        gl_FragColor = vec4(col * (1.0 + uEnergy * 0.8 + uFlash * 1.6), clamp(alpha, 0.0, 0.85));
      }
    `,
  });
}

/**
 * Obsidian volcanic crater floor with propagating glowing crimson/rose-gold tectonic fissures.
 */
export function createObsidianFissureFloorMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uCrackProgress: { value: 0 },
      uCrackGlow: { value: 0.2 },
      uFlash: { value: 0 },
      uLightColor: { value: new THREE.Color('#f43f5e') },
      uRoseGoldColor: { value: new THREE.Color('#fecdd3') },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vNormalDir;
      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vNormalDir = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uCrackProgress;
      uniform float uCrackGlow;
      uniform float uFlash;
      uniform vec3 uLightColor;
      uniform vec3 uRoseGoldColor;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vNormalDir;

      ${NOISE_GLSL}

      // Procedural jagged tectonic fracture field (Voronoi-like ridge distance)
      float fractureRidge(vec2 p) {
        vec2 n = p * 1.45;
        float f1 = valueNoise(n * 2.1 + vec2(3.1, 1.7));
        float f2 = valueNoise(n * 4.7 - vec2(2.4, 5.2));
        float ridged = abs(f1 - 0.5) * 2.0;
        float branch = abs(f2 - 0.5) * 2.0;
        return min(ridged, branch * 1.25);
      }

      void main() {
        vec2 worldXZ = vWorldPos.xz;
        float distFromCenter = length(worldXZ);

        // Radial volcanic fracture paths + domain warp
        float angle = atan(worldXZ.y, worldXZ.x);
        float warp = fbm(worldXZ * 0.45 + vec2(0.0, uTime * 0.04)) * 0.85;
        float radialSpokes = abs(sin(angle * 4.0 + warp * 3.1));
        float ridge = fractureRidge(worldXZ * 0.42 + warp * 0.55);
        float fissureField = min(ridge, radialSpokes * 0.45 + ridge * 0.35);

        float propagationRadius = mix(0.6, 15.5, clamp(uCrackProgress, 0.0, 1.0));
        float reachMask = 1.0 - smoothstep(propagationRadius - 1.5, propagationRadius + 0.6, distFromCenter);

        float crackMask = (1.0 - smoothstep(0.018, 0.095, fissureField)) * reachMask;
        float innerHotCore = (1.0 - smoothstep(0.0, 0.028, fissureField)) * reachMask;

        // Specular obsidian basalt shading from central dynamic light source
        vec3 centerLightPos = vec3(0.0, 1.8, 0.0);
        vec3 toLight = normalize(centerLightPos - vWorldPos);
        vec3 toView = normalize(cameraPosition - vWorldPos);
        vec3 halfVec = normalize(toLight + toView);
        float spec = pow(max(dot(vNormalDir, halfVec), 0.0), 42.0);
        float diff = max(dot(vNormalDir, toLight), 0.0);
        float microGrain = valueNoise(worldXZ * 6.5);

        vec3 obsidianBase = vec3(0.015, 0.01, 0.018) * (0.7 + microGrain * 0.6);
        vec3 obsidianLit = obsidianBase + uLightColor * (diff * 0.16 + spec * 0.55) / (1.0 + distFromCenter * 0.18);

        float pulse = 0.85 + 0.15 * sin(uTime * 4.5 - distFromCenter * 0.9);
        vec3 lavaColor = mix(uLightColor, uRoseGoldColor, innerHotCore * 0.85 + uFlash * 0.5);
        vec3 crackEmission = lavaColor * crackMask * (uCrackGlow * 2.8 * pulse + uFlash * 2.5);

        float horizonFade = 1.0 - smoothstep(7.5, 19.0, distFromCenter);
        vec3 finalColor = (obsidianLit + crackEmission) * horizonFade;
        gl_FragColor = vec4(finalColor, 1.0);
      }
    `,
  });
}

/**
 * Extends PBR obsidian slab material via onBeforeCompile so floating basalt monoliths
 * carry glowing internal crimson/rose-gold cracks while retaining full PMREM & PBR highlights.
 */
export function enhanceObsidianSlabMaterial(
  material: THREE.MeshPhysicalMaterial,
): { uTime: THREE.IUniform<number>; uGlow: THREE.IUniform<number> } {
  const timeUniform: THREE.IUniform<number> = { value: 0 };
  const glowUniform: THREE.IUniform<number> = { value: 0.15 };

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uCrackTime = timeUniform;
    shader.uniforms.uCrackGlow = glowUniform;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        /* glsl */ `
        #include <common>
        varying vec3 vObsidianLocalPos;
        `,
      )
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `
        #include <begin_vertex>
        vObsidianLocalPos = position;
        `,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `
        #include <common>
        uniform float uCrackTime;
        uniform float uCrackGlow;
        varying vec3 vObsidianLocalPos;
        `,
      )
      .replace(
        '#include <emissivemap_fragment>',
        /* glsl */ `
        #include <emissivemap_fragment>
        float veinWave = abs(sin(vObsidianLocalPos.y * 8.5 + vObsidianLocalPos.x * 5.2 + sin(vObsidianLocalPos.z * 6.0) * 1.4));
        float veinLine = 1.0 - smoothstep(0.02, 0.12, veinWave);
        float veinPulse = 0.78 + 0.22 * sin(uCrackTime * 3.8 + vObsidianLocalPos.y * 4.0);
        vec3 fissureCol = mix(vec3(0.95, 0.18, 0.36), vec3(1.0, 0.78, 0.84), smoothstep(0.05, 0.0, veinWave));
        totalEmissiveRadiance += fissureCol * veinLine * uCrackGlow * veinPulse * 2.2;
        `,
      );
  };

  material.customProgramCacheKey = () => 'obsidian-fissure-slab-v1';
  return { uTime: timeUniform, uGlow: glowUniform };
}

/**
 * 3D Volumetric Energy Core (Fresnel + animated displacement plasma sphere).
 */
export function createEnergyCoreMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0.4 },
      uImplosion: { value: 0 },
      uCoreColor: { value: new THREE.Color('#f43f5e') },
      uHotColor: { value: new THREE.Color('#ffe4e6') },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uImplosion;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      varying float vNoise;

      void main() {
        float ripple = sin(position.x * 6.0 + uTime * 5.0) *
                       cos(position.y * 6.0 - uTime * 4.2) *
                       sin(position.z * 6.0 + uTime * 3.7);
        vNoise = ripple * 0.5 + 0.5;
        vec3 displaced = position + normal * ripple * (0.08 * (1.0 - uImplosion * 0.65));
        vec4 mvPos = modelViewMatrix * vec4(displaced, 1.0);
        vViewPos = mvPos.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uIntensity;
      uniform vec3 uCoreColor;
      uniform vec3 uHotColor;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      varying float vNoise;

      void main() {
        vec3 viewDir = normalize(-vViewPos);
        float ndotv = max(dot(viewDir, vNormalView), 0.0);
        float fresnel = pow(1.0 - ndotv, 2.2);
        float centerGlow = pow(ndotv, 1.4);

        vec3 col = mix(uCoreColor, uHotColor, clamp(centerGlow * 0.8 + vNoise * 0.35, 0.0, 1.0));
        float alpha = clamp((fresnel * 0.85 + centerGlow * 0.75) * uIntensity, 0.0, 1.0);
        gl_FragColor = vec4(col * (1.2 + uIntensity * 1.4), alpha);
      }
    `,
  });
}

/**
 * 3D Volumetric Energy Beam Cone shader with soft Fresnel edges along the cone silhouette.
 */
export function createVolumetricBeamMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uColorA: { value: new THREE.Color('#f43f5e') },
      uColorB: { value: new THREE.Color('#fecdd3') },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = mvPos.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uOpacity;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;

      void main() {
        vec3 viewDir = normalize(-vViewPos);
        float edgeSoft = pow(abs(dot(viewDir, vNormalView)), 1.5);
        float lengthFade = smoothstep(0.0, 0.16, vUv.y) * smoothstep(1.0, 0.18, vUv.y);
        float streak = 0.72 + 0.28 * sin(vUv.x * 18.0 + uTime * 3.0);
        vec3 col = mix(uColorA, uColorB, smoothstep(0.1, 0.85, 1.0 - vUv.y));
        float alpha = edgeSoft * lengthFade * streak * uOpacity;
        gl_FragColor = vec4(col * 1.45, alpha);
      }
    `,
  });
}

/**
 * GPU-driven 3D vortex & explosion particle shader (zero per-frame JS loops).
 */
export function createMythicParticlesMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: 1 },
      uVortexPull: { value: 0 },
      uBurstProgress: { value: 0 },
      uIntensity: { value: 1 },
      uCrimson: { value: new THREE.Color('#f43f5e') },
      uRoseGold: { value: new THREE.Color('#fecdd3') },
      uEmberGold: { value: new THREE.Color('#fbbf24') },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute float aAngle;
      attribute float aRadius;
      attribute float aHeight;
      attribute float aSpeed;
      attribute float aSize;
      attribute float aColorMix;
      attribute vec3 aBurstDir;

      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uVortexPull;
      uniform float uBurstProgress;
      uniform float uIntensity;

      varying float vColorMix;
      varying float vAlpha;

      void main() {
        float spin = aAngle + uTime * aSpeed * (1.0 + uVortexPull * 2.2);
        float radialScale = mix(aRadius, aRadius * 0.22, uVortexPull);

        vec3 vortexPos = vec3(
          cos(spin) * radialScale,
          aHeight * (1.0 - uVortexPull * 0.55) + sin(uTime * 1.6 + aAngle) * 0.35,
          sin(spin) * radialScale
        );

        vec3 burstOffset = aBurstDir * (uBurstProgress * (3.5 + aRadius * 1.2));
        vec3 finalPos = mix(vortexPos, burstOffset, clamp(uBurstProgress * 1.4, 0.0, 1.0));

        vec4 mvPosition = modelViewMatrix * vec4(finalPos, 1.0);
        gl_Position = projectionMatrix * mvPosition;

        float distAtten = 175.0 / max(-mvPosition.z, 0.8);
        gl_PointSize = clamp(aSize * uPixelRatio * distAtten * (0.75 + uIntensity * 0.45), 1.5, 42.0);

        vColorMix = aColorMix;
        float burstFade = 1.0 - smoothstep(0.55, 1.0, uBurstProgress);
        vAlpha = clamp(uIntensity * burstFade, 0.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uCrimson;
      uniform vec3 uRoseGold;
      uniform vec3 uEmberGold;

      varying float vColorMix;
      varying float vAlpha;

      void main() {
        vec2 uv = gl_PointCoord - 0.5;
        float d = length(uv);
        if (d > 0.5) discard;

        float halo = pow(1.0 - d * 2.0, 2.1);
        float hotCore = smoothstep(0.18, 0.0, d);

        vec3 baseCol = mix(uCrimson, uRoseGold, smoothstep(0.0, 0.75, vColorMix));
        baseCol = mix(baseCol, uEmberGold, smoothstep(0.75, 1.0, vColorMix));
        vec3 finalCol = mix(baseCol, vec3(1.0, 0.96, 0.97), hotCore * 0.7);

        gl_FragColor = vec4(finalCol * 1.4, halo * vAlpha);
      }
    `,
  });
}
