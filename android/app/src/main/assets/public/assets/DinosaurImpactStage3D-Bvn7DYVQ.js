import{a as e,f as t,h as n,i as r,n as i,o as a,r as o,t as s}from"./index-DZanHCF_.js";import{A as c,B as l,C as u,E as d,F as f,L as p,M as m,N as h,O as g,P as _,R as ee,S as v,T as y,_ as b,a as x,b as S,c as C,d as w,f as T,g as te,i as E,j as ne,k as D,l as O,n as k,o as re,p as ie,r as ae,s as oe,t as se,u as A,v as ce,x as j,y as M,z as N}from"./Card3DReveal-Vl6XySGO.js";var P=n(t(),1),F=`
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
`;function le(e){return new f({side:1,depthWrite:!1,uniforms:{uTime:{value:0},uZenithColor:{value:new A(e.skyZenithHex)},uHorizonColor:{value:new A(e.skyHorizonHex)},uMeteorColor:{value:new A(e.meteorCoreHex)},uHotColor:{value:new A(e.meteorHotHex)},uMeteorDir:{value:new l(0,.6,-.8)},uMeteorGlow:{value:.15},uFlash:{value:0},uStormMatch:{value:0}},vertexShader:`
      varying vec3 vLocalDir;
      void main() {
        vLocalDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,fragmentShader:`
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

      ${F}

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
    `})}function ue(e,t,n){return new f({transparent:!0,depthWrite:!1,side:2,uniforms:{uTime:{value:0},uLayerOffset:{value:t},uBaseOpacity:{value:n},uCloudShadow:{value:new A(e.cloudShadowHex)},uCloudLit:{value:new A(e.cloudLitHex)},uHotColor:{value:new A(e.meteorHotHex)},uMeteorPos:{value:new l(0,20,-30)},uMeteorIntensity:{value:.25},uFlash:{value:0},uClearProgress:{value:0},uStormMatch:{value:0}},vertexShader:`
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,fragmentShader:`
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

      ${F}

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
    `})}function de(e,t){return new f({uniforms:{uTime:{value:0},uTerrainBase:{value:new A(e.terrainBaseHex)},uFogColor:{value:new A(e.fogHex)},uCoreColor:{value:new A(e.meteorCoreHex)},uHotColor:{value:new A(e.meteorHotHex)},uMeteorPos:{value:new l(0,20,-20)},uMeteorIntensity:{value:.2},uImpactPos:{value:new l(0,-2,-.35)},uImpactProgress:{value:0},uFlash:{value:0},uMaxFissureRadius:{value:t}},vertexShader:`
      varying vec3 vWorldPos;
      varying vec3 vNormalWorld;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormalWorld = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,fragmentShader:`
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

      ${F}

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
    `})}function fe(e,t){let n={value:0},r={value:.65},i={value:new l(.4,-.8,.4).normalize()},a=new A(t.meteorCoreHex),o=new A(t.meteorHotHex);return e.onBeforeCompile=e=>{e.uniforms.uMeteorTime=n,e.uniforms.uMeteorHeat=r,e.uniforms.uTravelDir=i,e.uniforms.uCrackCore={value:a},e.uniforms.uCrackHot={value:o},e.vertexShader=e.vertexShader.replace(`#include <common>`,`
        #include <common>
        varying vec3 vMeteorLocalPos;
        varying vec3 vMeteorWorldNormal;
        `).replace(`#include <begin_vertex>`,`
        #include <begin_vertex>
        vMeteorLocalPos = position;
        vMeteorWorldNormal = normalize(mat3(modelMatrix) * normal);
        `),e.fragmentShader=e.fragmentShader.replace(`#include <common>`,`
        #include <common>
        uniform float uMeteorTime;
        uniform float uMeteorHeat;
        uniform vec3 uTravelDir;
        uniform vec3 uCrackCore;
        uniform vec3 uCrackHot;
        varying vec3 vMeteorLocalPos;
        varying vec3 vMeteorWorldNormal;
        `).replace(`#include <emissivemap_fragment>`,`
        #include <emissivemap_fragment>
        float crackPattern = abs(sin(vMeteorLocalPos.x * 6.4 + cos(vMeteorLocalPos.y * 5.8) * 1.7 + sin(vMeteorLocalPos.z * 7.2) * 1.3));
        float crackMask = 1.0 - smoothstep(0.025, 0.16, crackPattern);
        float frontHeat = pow(max(dot(normalize(vMeteorWorldNormal), normalize(uTravelDir)), 0.0), 2.1);
        float flicker = 0.86 + 0.14 * sin(uMeteorTime * 11.0 + vMeteorLocalPos.y * 5.0);
        vec3 molten = mix(uCrackCore, uCrackHot, smoothstep(0.06, 0.0, crackPattern));
        vec3 bowHeat = mix(uCrackCore, uCrackHot, frontHeat) * frontHeat * 1.5;
        totalEmissiveRadiance += (molten * crackMask * 2.8 + bowHeat) * uMeteorHeat * flicker;
        `)},e.customProgramCacheKey=()=>`dinosaur-impact-meteor-rock-v1`,{uTime:n,uHeat:r,uTravelDir:i}}function I(e){return new f({transparent:!0,depthWrite:!1,blending:2,side:2,uniforms:{uTime:{value:0},uIntensity:{value:0},uStretch:{value:1},uInnerColor:{value:new A(e.flameInnerHex)},uOuterColor:{value:new A(e.flameOuterHex)}},vertexShader:`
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
    `,fragmentShader:`
      uniform float uTime;
      uniform float uIntensity;
      uniform float uStretch;
      uniform vec3 uInnerColor;
      uniform vec3 uOuterColor;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;

      ${F}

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
    `})}function L(e,t=!1){return new f({transparent:!0,depthWrite:!1,blending:2,side:2,uniforms:{uProgress:{value:0},uOpacity:{value:0},uColor:{value:new A(t?e.shockwaveSecondaryHex:e.shockwavePrimaryHex)}},vertexShader:`
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,fragmentShader:`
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
    `})}function pe(e){return new f({transparent:!0,depthWrite:!1,blending:2,side:2,uniforms:{uTime:{value:0},uOpacity:{value:0},uCoreColor:{value:new A(e.lightBeamHex)},uOuterColor:{value:new A(e.meteorCoreHex)}},vertexShader:`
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
    `,fragmentShader:`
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
    `})}function R(e,t){return new f({transparent:!0,depthWrite:!1,side:2,uniforms:{uTime:{value:0},uOpacity:{value:0},uCraterGlow:{value:.7},uSeedOffset:{value:t},uShadowColor:{value:new A(e.cloudShadowHex)},uWarmColor:{value:new A(e.cloudLitHex)}},vertexShader:`
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,fragmentShader:`
      uniform float uTime;
      uniform float uOpacity;
      uniform float uCraterGlow;
      uniform float uSeedOffset;
      uniform vec3 uShadowColor;
      uniform vec3 uWarmColor;
      varying vec2 vUv;

      ${F}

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
    `})}function me(e){return new f({transparent:!0,depthWrite:!1,blending:2,uniforms:{uTime:{value:0},uPixelRatio:{value:1},uMeteorPos:{value:new l(0,20,-30)},uMeteorVel:{value:new l(.4,-.8,.4)},uImpactPos:{value:new l(0,-2,-.35)},uTrailActive:{value:0},uBurstProgress:{value:0},uRevealActive:{value:0},uConvergeStrength:{value:0},uShedStrength:{value:0},uCardPos:{value:new l(0,0,0)},uIntensity:{value:.5},uSparkColor:{value:new A(e.sparkHex)},uHotColor:{value:new A(e.meteorHotHex)},uDustColor:{value:new A(e.dustHex)}},vertexShader:`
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
    `,fragmentShader:`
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
    `})}function he(e){return new f({transparent:!0,depthWrite:!1,blending:2,side:2,uniforms:{uTime:{value:0},uIntensity:{value:0},uCoreColor:{value:new A(e.meteorCoreHex)},uHotColor:{value:new A(e.meteorHotHex)}},vertexShader:`
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,fragmentShader:`
      uniform float uTime;
      uniform float uIntensity;
      uniform vec3 uCoreColor;
      uniform vec3 uHotColor;
      varying vec2 vUv;

      ${F}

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
    `})}var z=new l,B=new l,V=new l,H=new l,U=new l,W=new l,ge=new l(0,1,0),G=new m,K=new d;function q(e,t,n){let r=j.clamp((n-e)/(t-e),0,1);return r*r*(3-2*r)}function J(e){return 1-(1-j.clamp(e,0,1))**3}function Y(e){let t=j.clamp(e,0,1);return t*t}var X=class{constructor(e){if(this.probe=o(),this.watchdog=new s,this.composer=null,this.bloomPass=null,this.envTexture=null,this.cloudLayers=[],this.craterSmokeLayers=[],this.debrisSpecs=[],this.trailChunkOffsets=[],this.disposableGeometries=[],this.disposableMaterials=[],this.p0=new l,this.p1=new l,this.p2=new l,this.handoffSceneReadyNotified=!1,this.rafId=0,this.syncTimerId=0,this.disposed=!1,this.paused=!1,this.handoffNotified=!1,this.settledResult=!1,this.currentPhase=`sky`,this.currentRevealStage=null,this.elapsed=0,this.lastPerfNow=0,this.width=1,this.height=1,this.onResizeBound=()=>this.handleResize(),this.onVisibilityBound=()=>this.handleVisibilityChange(),this.onContextLostBound=e=>{e.preventDefault(),this.stopLoop(),this.callbacks.onContextLost?.()},this.container=e.container,this.profile=e.profile,this.callbacks=e.callbacks??{},this.startMode=e.startMode??`full`,this.handoffHold=!!e.handoffHold,this.startMode===`crater-handoff`&&(this.elapsed=this.profile.timings.impactEndSec,this.currentPhase=`reveal`,this.currentRevealStage=`dissipate`),this.tier=r(this.probe),this.preset=i[this.tier],this.callbacks.onQualityTierChange?.(this.tier),this.p0.set(...this.profile.entryArcOffset),this.p1.set(...this.profile.midArcOffset),this.p2.set(...this.profile.impactPoint),this.width=Math.max(1,this.container.clientWidth||window.innerWidth),this.height=Math.max(1,this.container.clientHeight||window.innerHeight),this.renderer=new oe({antialias:this.preset.antialias,alpha:!1,powerPreference:`high-performance`}),this.renderer.outputColorSpace=h,this.renderer.toneMapping=4,this.renderer.toneMappingExposure=1.1,this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,this.preset.maxDpr)),this.renderer.setSize(this.width,this.height),this.renderer.domElement.style.display=`block`,this.renderer.domElement.style.width=`100%`,this.renderer.domElement.style.height=`100%`,this.renderer.domElement.dataset.webglEngine=this.probe.isWebGL2?`webgl2`:`webgl1`,this.renderer.domElement.addEventListener(`webglcontextlost`,this.onContextLostBound),this.container.appendChild(this.renderer.domElement),this.scene=new _,this.scene.background=new A(this.profile.palette.skyZenithHex),this.scene.fog=new te(this.profile.palette.fogHex,.017),this.camera=new g(54,this.width/this.height,.1,140),this.camera.position.set(0,.4,8.6),this.camera.lookAt(0,6.2,-20),this.preset.usePmremEnv){let e=new re(this.renderer),t=new x;this.envTexture=e.fromScene(t,.04).texture,this.scene.environment=this.envTexture,t.dispose(),e.dispose()}let t=new ce(3819112,1445898,.75);this.scene.add(t),this.keyLight=new ie(0xffe7b3,1.1),this.keyLight.position.set(6,10,8),this.scene.add(this.keyLight),this.rimLight=new ie(new A(this.profile.palette.meteorCoreHex),1.35),this.rimLight.position.set(-7,5,-9),this.scene.add(this.rimLight),this.meteorLight=new c(new A(this.profile.palette.meteorCoreHex),0,46,1.35),this.scene.add(this.meteorLight),this.craterLight=new c(new A(this.profile.palette.shockwavePrimaryHex),0,28,1.45),this.craterLight.position.set(this.p2.x,this.p2.y+1.1,this.p2.z),this.scene.add(this.craterLight),this.cardBackLight=new c(new A(this.profile.palette.meteorHotHex),0,14,1.6),this.cardBackLight.position.set(0,-.35,-1.25),this.scene.add(this.cardBackLight);let n=new p(76,32,20);this.disposableGeometries.push(n),this.skyMat=le(this.profile.palette),this.disposableMaterials.push(this.skyMat);let a=new v(n,this.skyMat);this.scene.add(a);let d=this.createPrehistoricTerrainGeometry();this.disposableGeometries.push(d),this.terrainMat=de(this.profile.palette,this.profile.craterFissureRadius),this.disposableMaterials.push(this.terrainMat);let f=new v(d,this.terrainMat);this.scene.add(f);let m=this.createIrregularRockGeometry(1,1);this.disposableGeometries.push(m);let C=new y({color:1446420,roughness:.92,metalness:.06});this.disposableMaterials.push(C);let E=this.buildRidgeOutcropSpecs();this.outcropsMesh=new S(m,C,E.length),E.forEach((e,t)=>{K.position.set(e.x,e.y,e.z),K.rotation.set(0,e.rotY,0),K.scale.set(e.scaleX,e.scaleY,e.scaleZ),K.updateMatrix(),this.outcropsMesh.setMatrixAt(t,K.matrix)}),this.outcropsMesh.instanceMatrix.needsUpdate=!0,this.outcropsMesh.computeBoundingSphere(),this.scene.add(this.outcropsMesh);let O=new D(54,24);this.disposableGeometries.push(O),[{x:-4,y:12.2,z:-34,rx:.28,opacity:.74,drift:.45},{x:5,y:9.8,z:-24,rx:.36,opacity:.68,drift:-.38},{x:-2,y:8.2,z:-15,rx:.44,opacity:.56,drift:.32},{x:3,y:6.9,z:-8.5,rx:.52,opacity:.42,drift:-.25}].forEach((e,t)=>{let n=ue(this.profile.palette,t*.65,e.opacity);this.disposableMaterials.push(n);let r=new v(O,n);r.position.set(e.x,e.y,e.z),r.rotation.x=e.rx,r.visible=t<this.preset.volumetricLayers,this.cloudLayers.push({mesh:r,mat:n,baseX:e.x,driftSpeed:e.drift}),this.scene.add(r)}),this.meteorGroup=new b;let k=this.createIrregularRockGeometry(.96,3);this.disposableGeometries.push(k),this.meteorRockMat=new y({color:new A(this.profile.palette.meteorCrustHex),roughness:.78,metalness:.25,envMapIntensity:.9}),this.meteorRockUniforms=fe(this.meteorRockMat,this.profile.palette),this.disposableMaterials.push(this.meteorRockMat);let ae=new v(k,this.meteorRockMat);this.meteorGroup.add(ae);let j=this.createIrregularRockGeometry(.84,2);this.disposableGeometries.push(j);let M=new u({color:new A(this.profile.palette.meteorHotHex)});this.disposableMaterials.push(M),this.meteorCoreMesh=new v(j,M),this.meteorGroup.add(this.meteorCoreMesh);let N=new p(1.18,20,16);this.disposableGeometries.push(N),this.bowHaloMat=new u({color:new A(this.profile.palette.flameInnerHex),transparent:!0,opacity:.42,blending:2,depthWrite:!1}),this.disposableMaterials.push(this.bowHaloMat),this.bowHaloMesh=new v(N,this.bowHaloMat),this.meteorGroup.add(this.bowHaloMesh),this.wakePivot=new b;let P=new w(1.45,11.5,24,1,!0);P.translate(0,5.75,0),this.disposableGeometries.push(P),this.meteorWakeOuterMat=I(this.profile.palette),this.disposableMaterials.push(this.meteorWakeOuterMat);let F=new v(P,this.meteorWakeOuterMat);this.wakePivot.add(F);let z=new w(.82,7.2,20,1,!0);z.translate(0,3.6,0),this.disposableGeometries.push(z),this.meteorWakeInnerMat=I(this.profile.palette),this.meteorWakeInnerMat.uniforms.uInnerColor.value.set(`#ffffff`),this.disposableMaterials.push(this.meteorWakeInnerMat);let B=new v(z,this.meteorWakeInnerMat);this.wakePivot.add(B),this.meteorGroup.add(this.wakePivot),this.meteorGroup.scale.setScalar(this.profile.meteorScale),this.meteorGroup.visible=!1,this.scene.add(this.meteorGroup);let V=this.createIrregularRockGeometry(.18,1);this.disposableGeometries.push(V),this.trailChunksMesh=new S(V,this.meteorRockMat,12),this.trailChunksMesh.frustumCulled=!1;for(let e=0;e<12;e+=1){let t=e/12*Math.PI*2,n=.75+e%3*.42;this.trailChunkOffsets.push(new l(Math.cos(t)*n,Math.sin(t)*n,1.4+e%5*1.15))}this.trailChunksMesh.visible=!1,this.scene.add(this.trailChunksMesh);let H=new D(1,1);H.rotateX(-Math.PI/2),this.disposableGeometries.push(H),this.shockwaveGroundMat=L(this.profile.palette,!1),this.disposableMaterials.push(this.shockwaveGroundMat),this.shockwaveGroundMesh=new v(H,this.shockwaveGroundMat),this.shockwaveGroundMesh.position.set(this.p2.x,this.p2.y+.14,this.p2.z),this.shockwaveGroundMesh.visible=!1,this.scene.add(this.shockwaveGroundMesh),this.shockwaveAirMat=L(this.profile.palette,!0),this.disposableMaterials.push(this.shockwaveAirMat),this.shockwaveAirMesh=new v(H,this.shockwaveAirMat),this.shockwaveAirMesh.position.set(this.p2.x,this.p2.y+.5,this.p2.z),this.shockwaveAirMesh.rotation.x=.32,this.shockwaveAirMesh.visible=!1,this.scene.add(this.shockwaveAirMesh);let U=new ee(1,.055,14,64);U.rotateX(Math.PI/2),this.disposableGeometries.push(U),this.shockwaveTorusMat=new u({color:new A(this.profile.palette.shockwaveSecondaryHex),transparent:!0,opacity:0,blending:2,depthWrite:!1}),this.disposableMaterials.push(this.shockwaveTorusMat),this.shockwaveTorusMesh=new v(U,this.shockwaveTorusMat),this.shockwaveTorusMesh.position.set(this.p2.x,this.p2.y+.25,this.p2.z),this.shockwaveTorusMesh.visible=!1,this.scene.add(this.shockwaveTorusMesh),this.pillarGroup=new b,this.pillarGroup.position.set(this.p2.x,this.p2.y-.1,this.p2.z-.45),this.pillarMat=pe(this.profile.palette),this.disposableMaterials.push(this.pillarMat);let W=new T(1.45,.65,11.5,22,1,!0);W.translate(0,5.75,0),this.disposableGeometries.push(W);let ge=new v(W,this.pillarMat);this.pillarGroup.add(ge);let G=new T(.75,.38,12.5,18,1,!0);G.translate(0,6.25,0),this.disposableGeometries.push(G);let q=new v(G,this.pillarMat);this.pillarGroup.add(q),this.pillarGroup.visible=!1,this.scene.add(this.pillarGroup);let J=new D(4.6,3.8);this.disposableGeometries.push(J),this.craterCoreMat=he(this.profile.palette),this.disposableMaterials.push(this.craterCoreMat),this.craterCoreMesh=new v(J,this.craterCoreMat),this.craterCoreMesh.position.set(this.p2.x,this.p2.y+.55,this.p2.z+.14),this.craterCoreMesh.rotation.x=-.22,this.craterCoreMesh.visible=!1,this.scene.add(this.craterCoreMesh);let Y=new D(7.6,8.8);this.disposableGeometries.push(Y),this.centerPlumeMat=R(this.profile.palette,2.8),this.disposableMaterials.push(this.centerPlumeMat),this.centerPlumeMesh=new v(Y,this.centerPlumeMat),this.centerPlumeMesh.position.set(this.p2.x,this.p2.y+3.05,this.p2.z-.1),this.centerPlumeMesh.visible=!1,this.scene.add(this.centerPlumeMesh);let X=new D(11.5,5.8);this.disposableGeometries.push(X),[{sideDir:-1,baseY:this.p2.y+1.35,baseZ:this.p2.z+.55,seed:.4},{sideDir:1,baseY:this.p2.y+1.1,baseZ:this.p2.z-.35,seed:1.7}].forEach(e=>{let t=R(this.profile.palette,e.seed);this.disposableMaterials.push(t);let n=new v(X,t);n.position.set(this.p2.x+e.sideDir*.9,e.baseY,e.baseZ),n.visible=!1,this.craterSmokeLayers.push({mesh:n,mat:t,sideDir:e.sideDir,baseY:e.baseY,baseZ:e.baseZ}),this.scene.add(n)});let Z=i.high.crystalCount,Q=this.createIrregularRockGeometry(.24,1);this.disposableGeometries.push(Q),this.debrisMesh=new S(Q,this.meteorRockMat,Z),this.debrisMesh.frustumCulled=!1;for(let e=0;e<Z;e+=1){let t=e/Z*Math.PI*2+e%3*.21,n=(3.4+e%5*1.35)*this.profile.debrisBurstSpeed;this.debrisSpecs.push({dirX:Math.cos(t),dirZ:Math.sin(t),speed:n,upSpeed:4.5+e%6*1.4,spinX:(e%2==0?1:-1)*(2.5+e%4*1.1),spinY:(e%3==0?-1:1)*(2.2+e%5*.9),scale:.45+e%4*.25})}this.debrisMesh.count=this.preset.crystalCount,this.debrisMesh.visible=!1,this.scene.add(this.debrisMesh);let $=i.high.particleCount;this.particlesGeo=this.createImpactParticlesGeometry($),this.disposableGeometries.push(this.particlesGeo),this.particlesMat=me(this.profile.palette),this.particlesMat.uniforms.uPixelRatio.value=this.renderer.getPixelRatio(),this.particlesMat.uniforms.uImpactPos.value.copy(this.p2),this.disposableMaterials.push(this.particlesMat),this.particlesMesh=new ne(this.particlesGeo,this.particlesMat),this.particlesMesh.frustumCulled=!1,this.particlesGeo.setDrawRange(0,this.preset.particleCount),this.scene.add(this.particlesMesh);let _e=Math.min(8,this.renderer.capabilities.getMaxAnisotropy());this.card3D=se({card:e.card,locale:e.locale,rarityLabel:e.rarityLabel,maxAnisotropy:_e,enableDissolve:!0}),this.card3D.group.visible=!1,this.scene.add(this.card3D.group),this.setupComposerIfNeeded(),this.probe.isSoftwareGl||this.renderer.compile(this.scene,this.camera),window.addEventListener(`resize`,this.onResizeBound),document.addEventListener(`visibilitychange`,this.onVisibilityBound),this.lastPerfNow=performance.now(),this.updateScene(this.elapsed),this.renderFrame(),this.startMode===`crater-handoff`?(this.handoffSceneReadyNotified||(this.handoffSceneReadyNotified=!0,this.callbacks.onHandoffSceneReady?.()),this.handoffHold||(this.callbacks.onPhaseChange?.(`reveal`),this.callbacks.onRevealStageChange?.(`dissipate`),this.scheduleNextFrame())):(this.callbacks.onPhaseChange?.(`sky`),this.handoffHold||this.scheduleNextFrame())}createIrregularRockGeometry(e,t){let n=new M(e,t),r=n.attributes.position;for(let e=0;e<r.count;e+=1){let t=r.getX(e),n=r.getY(e),i=r.getZ(e),a=Math.hypot(t,n,i)||1,o=t/a,s=n/a,c=i/a,l=(.86+(Math.sin(o*2.8+s*1.9)*.17+Math.cos(s*3.4-c*2.6)*.14+Math.sin((o+c)*6.5+s*4.1)*.08))*(1+(s>0?.06:-.05));r.setXYZ(e,t*l,n*l*.92,i*l*1.08)}return n.computeVertexNormals(),n}createPrehistoricTerrainGeometry(){let e=new D(82,82,64,64);e.rotateX(-Math.PI/2);let t=e.attributes.position,n=this.profile.impactPoint[0],r=this.profile.impactPoint[2];for(let e=0;e<t.count;e+=1){let i=t.getX(e),a=t.getZ(e),o=Math.hypot(i-n,a-r),s=-1.15*Math.exp(-(o*o)/7.5),c=.62*Math.exp(-(((o-3.6)/1.45)**2)),l=Math.sin(i*.24)*Math.cos(a*.21)*.45+Math.sin((i-a)*.52)*.22,u=q(14,32,o)*(2.8+Math.sin(i*.19)*1.3+Math.cos(a*.23)*1.4);t.setY(e,this.profile.impactPoint[1]+s+c+l*q(1.2,6,o)+u)}return e.computeVertexNormals(),e}buildRidgeOutcropSpecs(){let e=[];for(let t=0;t<22;t+=1){let n=t/22*Math.PI*2+t%3*.11,r=15.5+t%4*3.4;e.push({x:Math.cos(n)*r,y:this.profile.impactPoint[1]+.2+t%3*.4,z:Math.sin(n)*r-3.5,rotY:n*1.7,scaleX:1.6+t%4*.65,scaleY:1.4+t%5*.85,scaleZ:1.3+t%3*.55})}return e}createImpactParticlesGeometry(e){let t=new O,n=new Float32Array(e*3),r=new Float32Array(e),i=new Float32Array(e),a=new Float32Array(e*3),o=new Float32Array(e*3),s=new Float32Array(e*3);for(let t=0;t<e;t+=1){let c=(t+.5)/e,l=t*2.3999632;r[t]=t*73%1e3/1e3,i[t]=.28+t*11%9*.08;let u=2+Math.sqrt(c)*16;a[t*3]=Math.cos(l)*u,a[t*3+1]=-1.5+t%37/36*11.5,a[t*3+2]=Math.sin(l)*u-6,o[t*3]=Math.cos(l),o[t*3+1]=t%19/18*.9,o[t*3+2]=.35+t*17%100/100;let d=2.5+t*23%100/100*8.2,f=2.4+t*31%100/100*9.5;s[t*3]=Math.cos(l)*f,s[t*3+1]=d,s[t*3+2]=Math.sin(l)*f,n[t*3]=a[t*3],n[t*3+1]=a[t*3+1],n[t*3+2]=a[t*3+2]}return t.setAttribute(`position`,new C(n,3)),t.setAttribute(`aSeed`,new C(r,1)),t.setAttribute(`aSize`,new C(i,1)),t.setAttribute(`aAmbientPos`,new C(a,3)),t.setAttribute(`aTrailOffset`,new C(o,3)),t.setAttribute(`aBurstVel`,new C(s,3)),t}setupComposerIfNeeded(){if(!this.preset.bloomEnabled||this.probe.isSoftwareGl){this.composer?.dispose(),this.composer=null,this.bloomPass=null;return}let e=new E(this.renderer);e.setPixelRatio(Math.min(window.devicePixelRatio||1,this.preset.maxDpr)),e.setSize(this.width,this.height),e.addPass(new ae(this.scene,this.camera));let t=Math.max(64,Math.floor(this.width*this.preset.bloomResolutionScale)),n=Math.max(64,Math.floor(this.height*this.preset.bloomResolutionScale)),r=new k(new N(t,n),this.preset.bloomStrength*.78,this.preset.bloomRadius,.68);e.addPass(r),this.composer=e,this.bloomPass=r}applyQualityTier(e){if(e===this.tier)return;this.tier=e,this.preset=i[e],this.callbacks.onQualityTierChange?.(e);let t=Math.min(window.devicePixelRatio||1,this.preset.maxDpr);this.renderer.setPixelRatio(t),this.renderer.setSize(this.width,this.height),this.particlesMat.uniforms.uPixelRatio.value=t,this.debrisMesh.count=this.preset.crystalCount,this.particlesGeo.setDrawRange(0,this.preset.particleCount);for(let e=0;e<this.cloudLayers.length;e+=1)this.cloudLayers[e].mesh.visible=e<this.preset.volumetricLayers;this.preset.bloomEnabled?this.bloomPass&&this.composer&&(this.composer.setPixelRatio(t),this.composer.setSize(this.width,this.height),this.bloomPass.strength=this.preset.bloomStrength*.78,this.bloomPass.radius=this.preset.bloomRadius):(this.composer?.dispose(),this.composer=null,this.bloomPass=null)}evaluateMeteorBezier(e,t){let n=1-e,r=n*n,i=2*n*e,a=e*e;t.set(r*this.p0.x+i*this.p1.x+a*this.p2.x,r*this.p0.y+i*this.p1.y+a*this.p2.y,r*this.p0.z+i*this.p1.z+a*this.p2.z)}updateScene(e){let t=this.profile.timings,n=`sky`;e>=t.revealEndSec?n=`result`:e>=t.impactEndSec?n=`reveal`:e>=t.descentEndSec?n=`impact`:e>=t.meteorEndSec?n=`descent`:e>=t.skyEndSec&&(n=`meteor`),n!==this.currentPhase&&(this.currentPhase=n,this.callbacks.onPhaseChange?.(n));let r=q(.6,t.skyEndSec,e),i=j.clamp((e-t.skyEndSec)/(t.descentEndSec-t.skyEndSec),0,1),a=i<.52?i/.52*.42:.42+Y((i-.52)/.48)*.58,o=this.startMode===`full`&&e>=t.skyEndSec&&e<t.descentEndSec+.08,s=Math.max(0,e-t.descentEndSec),c=this.startMode===`crater-handoff`,l=c?0:q(t.descentEndSec-.03,t.descentEndSec+.06,e)*(1-q(t.descentEndSec+.06,t.descentEndSec+.72,e)),u=c?1:q(t.descentEndSec,t.impactEndSec+.4,e),d=Math.max(.1,t.revealEndSec-t.impactEndSec),f=j.clamp((e-t.impactEndSec)/d,0,1),p=q(t.impactEndSec,t.impactEndSec+d*.85,e),m=q(t.revealEndSec-.2,t.revealEndSec+.35,e);if(e>=t.impactEndSec&&e<t.revealEndSec){let e=`dissipate`;f>=.84?e=`present`:f>=.58?e=`ascend`:f>=.36?e=`materialize`:f>=.14&&(e=`silhouette`),e!==this.currentRevealStage&&(this.currentRevealStage=e,this.callbacks.onRevealStageChange?.(e))}this.evaluateMeteorBezier(a,z);let h=Math.min(1,a+.015);this.evaluateMeteorBezier(h,B),V.subVectors(B,z),V.lengthSq()<1e-6&&V.set(.15,-.95,.25),W.copy(V).normalize();let g=e<t.skyEndSec?r*.28:e<t.descentEndSec?.65+q(t.skyEndSec,t.descentEndSec,e)*2.1:Math.max(.28,2.4*(1-p*.65));if(this.meteorGroup.visible=o,this.trailChunksMesh.visible=o,o){this.meteorGroup.position.copy(z),this.meteorGroup.children[0].rotation.set(e*1.4,e*2.1,e*.9),this.meteorCoreMesh.rotation.set(e*1.4,e*2.1,e*.9),B.copy(W).negate(),G.setFromUnitVectors(ge,B),this.wakePivot.quaternion.copy(G);let t=.75+a*1.35;this.meteorWakeOuterMat.uniforms.uTime.value=e,this.meteorWakeOuterMat.uniforms.uIntensity.value=(.55+a*.75)*this.profile.trailIntensity,this.meteorWakeOuterMat.uniforms.uStretch.value=t,this.meteorWakeInnerMat.uniforms.uTime.value=e,this.meteorWakeInnerMat.uniforms.uIntensity.value=(.65+a*.85)*this.profile.trailIntensity,this.meteorWakeInnerMat.uniforms.uStretch.value=t,this.bowHaloMat.opacity=.22+a*.55,this.bowHaloMesh.scale.setScalar(1+a*.28),this.meteorRockUniforms.uTime.value=e,this.meteorRockUniforms.uHeat.value=.55+a*1.35,this.meteorRockUniforms.uTravelDir.value.copy(W);for(let t=0;t<this.trailChunksMesh.count;t+=1){let n=this.trailChunkOffsets[t];K.position.set(z.x+B.x*n.z+n.x*(.6+a*.5),z.y+B.y*n.z+n.y*(.6+a*.5),z.z+B.z*n.z),K.rotation.set(e*3.1+t,e*2.4-t,e*1.8),K.scale.setScalar(.7+t%3*.3),K.updateMatrix(),this.trailChunksMesh.setMatrixAt(t,K.matrix)}this.trailChunksMesh.instanceMatrix.needsUpdate=!0}if(e<t.skyEndSec){let n=q(0,t.skyEndSec,e);H.set(j.lerp(-.4,.2,n),j.lerp(.25,.55,n),j.lerp(9.2,8.4,n)),U.set(j.lerp(-3.5,-5.2,n),j.lerp(4.8,7.6,n),-22),this.camera.fov=j.lerp(54,52,n),this.camera.rotation.z=0}else if(e<t.descentEndSec){let n=q(t.skyEndSec,t.descentEndSec,e),r=q(t.meteorEndSec,t.descentEndSec,e);H.set(j.lerp(.2,-3.2,n)+r*1.4,j.lerp(.55,1.35,n)-r*.45,j.lerp(8.4,7.2,n)),U.set(j.lerp(z.x*.55,this.p2.x,r*.55),j.lerp(z.y*.7,this.p2.y+1.4,r*.52),j.lerp(z.z*.65,this.p2.z,r*.55)),this.camera.fov=52+r*7.5}else if(e<t.impactEndSec){let n=q(t.descentEndSec,t.impactEndSec,e),r=Math.exp(-s*4.4),i=this.profile.impactShakeAmplitude*r,a=Math.sin(e*58)*i,o=Math.cos(e*64)*i*.8;H.set(j.lerp(-1.8,0,J(n))+a,j.lerp(.9,.55,J(n))+o,j.lerp(7.2,6.9,n)+l*.45),U.set(this.p2.x+a*.25,j.lerp(this.p2.y+.9,.05,n)+o*.25,this.p2.z),this.camera.fov=59.5-J(n)*9.5}else if(e<t.revealEndSec){let e=J(q(0,.42,f)),t=q(.4,.86,f),n=J(q(.84,1,f)),r=c?1-J(q(0,.28,f)):0,i=j.lerp(.55,.24,e)-t*.08-n*.02+r*.19,a=j.lerp(6.9,6.08,e)-t*.82-n*.42-r*.05,o=j.lerp(.05,-.45,e)+t*.58+n*.03-r*.39,s=j.lerp(this.p2.z,.2,e)+t*1.05;H.set(0,i,a),U.set(0,o,s),this.camera.fov=50-e*2-t*1.8-n*1.4}else{let e=m;H.set(0,.14,j.lerp(4.84,4.72,e)),U.set(0,.16,1.25),this.camera.fov=44.8}this.camera.position.copy(H),this.camera.lookAt(U),this.camera.updateProjectionMatrix(),this.meteorLight.position.copy(z),this.meteorLight.intensity=o?2.2+a*14:0;let _=e>=t.impactEndSec?q(.82,1,f):0,ee=u*(5.8-p*2.4-_*1.4);this.craterLight.intensity=l*13.5+ee;let v=e>=t.impactEndSec&&e<t.revealEndSec?q(.1,.3,f)*(1-q(.76,.98,f)*.68):0;this.cardBackLight.intensity=v*6.2,this.keyLight.intensity=1.05+l*.85+q(.38,.92,f)*.75,this.rimLight.intensity=1.2+a*1.6+l*1.4+v*.65,this.bloomPass&&(this.bloomPass.strength=this.preset.bloomStrength*(.58+a*.42+l*this.profile.bloomBoost-p*.25-_*.28));let y=c?1-q(.08,.85,f)*.65:0;this.skyMat.uniforms.uTime.value=e,this.skyMat.uniforms.uMeteorDir.value.copy(z).normalize(),this.skyMat.uniforms.uMeteorGlow.value=.16+g*.42+l*.32,this.skyMat.uniforms.uFlash.value=l*.65,this.skyMat.uniforms.uStormMatch.value=y;for(let t=0;t<this.cloudLayers.length;t+=1){let n=this.cloudLayers[t];if(!n.mesh.visible)continue;let r=t%2==0?-1:1;n.mesh.position.x=n.baseX+Math.sin(e*.22)*n.driftSpeed*3+r*p*3.6,n.mat.uniforms.uTime.value=e,n.mat.uniforms.uMeteorPos.value.copy(o?z:this.p2),n.mat.uniforms.uMeteorIntensity.value=g,n.mat.uniforms.uFlash.value=l*.62,n.mat.uniforms.uClearProgress.value=p,n.mat.uniforms.uStormMatch.value=y}this.terrainMat.uniforms.uTime.value=e,this.terrainMat.uniforms.uMeteorPos.value.copy(o?z:this.p2),this.terrainMat.uniforms.uMeteorIntensity.value=g,this.terrainMat.uniforms.uImpactProgress.value=u,this.terrainMat.uniforms.uFlash.value=l*.62;let b=u*(e>=t.impactEndSec?1-q(.62,.98,f)*.72:1);this.craterCoreMesh.visible=b>.02,this.craterCoreMesh.visible&&(this.craterCoreMat.uniforms.uTime.value=e,this.craterCoreMat.uniforms.uIntensity.value=b*(c?1.12:.92));let x=c&&e<t.revealEndSec?1-q(.1,.5,f):0;this.centerPlumeMesh.visible=x>.015,this.centerPlumeMesh.visible&&(this.centerPlumeMesh.position.set(this.p2.x,this.p2.y+3.05+f*2.4,this.p2.z-.1),this.centerPlumeMat.uniforms.uTime.value=e,this.centerPlumeMat.uniforms.uOpacity.value=x*.86,this.centerPlumeMat.uniforms.uCraterGlow.value=.92);let S=c?1-q(.45,.88,f):s>.28?q(.28,.95,s)*(e>=t.impactEndSec?1-q(.45,.88,f):1):0,C=e>=t.impactEndSec?q(0,.78,f):0;for(let t of this.craterSmokeLayers)t.mesh.visible=S>.015,t.mesh.visible&&(t.mesh.position.set(this.p2.x+t.sideDir*(.95+C*5.6),t.baseY+C*.55,t.baseZ-C*1.1),t.mat.uniforms.uTime.value=e,t.mat.uniforms.uOpacity.value=S*.62,t.mat.uniforms.uCraterGlow.value=.45+(1-C)*.55);if(!c&&s>0&&s<1.9){let e=j.clamp(s/1.45,0,1),t=1.2+J(e)*this.profile.shockwaveMaxRadius;this.shockwaveGroundMesh.visible=!0,this.shockwaveGroundMesh.scale.set(t*2,t*2,1),this.shockwaveGroundMat.uniforms.uProgress.value=e,this.shockwaveGroundMat.uniforms.uOpacity.value=(1-e)*.95;let n=j.clamp((s-.06)/1.35,0,1);if(n>0&&n<1){this.shockwaveAirMesh.visible=!0;let e=1+J(n)*(this.profile.shockwaveMaxRadius*.88);this.shockwaveAirMesh.scale.set(e*2,e*2,1),this.shockwaveAirMat.uniforms.uProgress.value=n,this.shockwaveAirMat.uniforms.uOpacity.value=(1-n)*.8}else this.shockwaveAirMesh.visible=!1;this.shockwaveTorusMesh.visible=!0,this.shockwaveTorusMesh.scale.setScalar(.7+J(e)*(this.profile.shockwaveMaxRadius*.65)),this.shockwaveTorusMat.opacity=(1-e)*.88}else this.shockwaveGroundMesh.visible=!1,this.shockwaveAirMesh.visible=!1,this.shockwaveTorusMesh.visible=!1;let w=e>=t.impactEndSec?q(.06,.28,f)*(1-q(.66,.92,f)):q(t.descentEndSec+.35,t.impactEndSec,e)*.45;if(this.pillarGroup.visible=w>.01,this.pillarGroup.visible&&(this.pillarMat.uniforms.uTime.value=e,this.pillarMat.uniforms.uOpacity.value=w*.42,this.pillarGroup.rotation.y=e*.35),!c&&s>0&&s<2.2){this.debrisMesh.visible=!0;for(let e=0;e<this.debrisMesh.count;e+=1){let t=this.debrisSpecs[e],n=this.p2.y+.25+t.upSpeed*s-4.7*s*s,r=Math.max(this.p2.y-.1,n);K.position.set(this.p2.x+t.dirX*t.speed*s,r,this.p2.z+t.dirZ*t.speed*s),K.rotation.set(t.spinX*s,t.spinY*s,t.spinX*.5*s);let i=t.scale*(1-q(1.5,2.2,s));K.scale.setScalar(Math.max(.01,i)),K.updateMatrix(),this.debrisMesh.setMatrixAt(e,K.matrix)}this.debrisMesh.instanceMatrix.needsUpdate=!0}else this.debrisMesh.visible=!1;let T=e>=t.impactEndSec+d*.12&&e<t.revealEndSec;if(T){this.card3D.group.visible=!0;let t=J(q(.12,.42,f)),n=J(q(.42,.86,f)),r=q(.36,.72,f),i=q(.12,.28,f)*(1-q(.72,.92,f)),a=j.lerp(this.p2.y-1.35,-.78,t)+n*.94,o=j.lerp(this.p2.z+.25,.15,t)+n*1.3,s=j.lerp(.8,.86,t)+n*.14;this.card3D.group.position.set(0,a,o),this.card3D.group.scale.setScalar(s);let c=1-J(q(.32,.86,f)),l=Math.sin(e*1.2)*.012*(1-q(.84,1,f));this.card3D.group.rotation.set(-.065*c,.055*c+l,0),this.card3D.rimMaterial.emissiveIntensity=.26+(1-r)*.35+i*.45,this.card3D.dissolveUniforms&&(this.card3D.dissolveUniforms.uDissolveProgress.value=r,this.card3D.dissolveUniforms.uSilhouetteReveal.value=i,this.card3D.dissolveUniforms.uDissolveTime.value=e),this.cardBackLight.position.set(0,a-.15,o-1.35)}else this.card3D.group.visible=!1,this.card3D.dissolveUniforms&&(this.card3D.dissolveUniforms.uDissolveProgress.value=+(e>=t.revealEndSec),this.card3D.dissolveUniforms.uSilhouetteReveal.value=0);e>=t.revealEndSec&&!this.handoffNotified&&(this.handoffNotified=!0,this.callbacks.onCardHandoffReady?.()),e>=t.revealEndSec&&!this.settledResult&&(this.settledResult=!0);let te=c?1:e>=t.impactEndSec?q(t.impactEndSec,t.impactEndSec+.65,e):0,E=e>=t.impactEndSec&&e<t.revealEndSec?q(.24,.46,f)*(1-q(.68,.84,f)):0,ne=e>=t.impactEndSec&&e<t.revealEndSec?q(.52,.68,f)*(1-q(.84,.98,f)):0;this.particlesMat.uniforms.uTime.value=e,this.particlesMat.uniforms.uMeteorPos.value.copy(z),this.particlesMat.uniforms.uMeteorVel.value.copy(W),this.particlesMat.uniforms.uTrailActive.value=e<t.skyEndSec?0:e<t.descentEndSec?q(t.skyEndSec,t.skyEndSec+.35,e):1,this.particlesMat.uniforms.uBurstProgress.value=!c&&s>0?j.clamp(s/2.2,0,1):0,this.particlesMat.uniforms.uRevealActive.value=te,this.particlesMat.uniforms.uConvergeStrength.value=E,this.particlesMat.uniforms.uShedStrength.value=ne,this.particlesMat.uniforms.uCardPos.value.copy(T?this.card3D.group.position:this.p2),this.particlesMat.uniforms.uIntensity.value=e<t.skyEndSec?.32+r*.25:e<t.descentEndSec?.85+a*.55:e<t.impactEndSec?1.15:Math.max(.32,.82-_*.45)}renderFrame(){this.disposed||(this.composer&&this.preset.bloomEnabled&&!this.probe.isSoftwareGl?this.composer.render():this.renderer.render(this.scene,this.camera))}scheduleNextFrame(){if(!(this.disposed||this.paused||this.handoffHold)){if(this.probe.isSoftwareGl){let e=this.renderer.getContext();if(typeof e.fenceSync==`function`){let t=e.fenceSync(e.SYNC_GPU_COMMANDS_COMPLETE,0);e.flush();let n=()=>{this.disposed||this.paused||this.handoffHold?t&&e.deleteSync(t):(t?e.getSyncParameter(t,e.SYNC_STATUS):e.SIGNALED)===e.UNSIGNALED?this.syncTimerId=window.setTimeout(n,8):(t&&e.deleteSync(t),this.syncTimerId=window.setTimeout(()=>{this.rafId=requestAnimationFrame(()=>this.tick())},64))};this.syncTimerId=window.setTimeout(n,8);return}}this.rafId=requestAnimationFrame(()=>this.tick())}}tick(){if(this.disposed||this.paused||this.handoffHold)return;let t=performance.now(),n=Math.max(1,t-this.lastPerfNow);this.lastPerfNow=t;let r=Math.min(n/1e3,.05);this.elapsed+=r,!this.settledResult&&this.tier!==`low`&&this.watchdog.recordFrame(n)&&this.applyQualityTier(e(this.tier)),this.updateScene(this.elapsed),this.renderFrame(),this.settledResult&&this.tier===`low`||this.scheduleNextFrame()}setHandoffHold(e){this.disposed||this.handoffHold===e||(this.handoffHold=e,e?this.stopLoop():(this.lastPerfNow=performance.now(),this.callbacks.onPhaseChange?.(this.currentPhase),this.currentRevealStage&&this.callbacks.onRevealStageChange?.(this.currentRevealStage),this.updateScene(this.elapsed),this.renderFrame(),this.scheduleNextFrame()))}skipToResult(){this.disposed||(this.handoffHold=!1,this.elapsed=this.profile.timings.revealEndSec+.2,this.updateScene(this.elapsed),this.renderFrame())}getQualityTier(){return this.tier}isWebGL2(){return this.probe.isWebGL2}handleResize(){if(this.disposed)return;this.width=Math.max(1,this.container.clientWidth||window.innerWidth),this.height=Math.max(1,this.container.clientHeight||window.innerHeight),this.camera.aspect=this.width/this.height,this.camera.updateProjectionMatrix();let e=Math.min(window.devicePixelRatio||1,this.preset.maxDpr);this.renderer.setPixelRatio(e),this.renderer.setSize(this.width,this.height),this.particlesMat.uniforms.uPixelRatio.value=e,this.composer&&(this.composer.setPixelRatio(e),this.composer.setSize(this.width,this.height)),this.bloomPass&&this.bloomPass.resolution.set(Math.max(64,Math.floor(this.width*this.preset.bloomResolutionScale)),Math.max(64,Math.floor(this.height*this.preset.bloomResolutionScale)))}handleVisibilityChange(){document.hidden?(this.paused=!0,this.stopLoop()):this.disposed||(this.paused=!1,this.lastPerfNow=performance.now(),this.scheduleNextFrame())}stopLoop(){this.rafId&&=(cancelAnimationFrame(this.rafId),0),this.syncTimerId&&=(clearTimeout(this.syncTimerId),0)}dispose(){if(!this.disposed){this.disposed=!0,this.stopLoop(),window.removeEventListener(`resize`,this.onResizeBound),document.removeEventListener(`visibilitychange`,this.onVisibilityBound),this.renderer.domElement.removeEventListener(`webglcontextlost`,this.onContextLostBound),this.card3D.dispose(),this.outcropsMesh.dispose(),this.trailChunksMesh.dispose(),this.debrisMesh.dispose();for(let e of this.disposableGeometries)e.dispose();for(let e of this.disposableMaterials)e.dispose();this.envTexture?.dispose(),this.composer?.dispose(),this.renderer.dispose(),this.renderer.domElement.parentNode===this.container&&this.container.removeChild(this.renderer.domElement)}}},Z=a(),Q=`/app/applet/src/ui/opening3d/DinosaurImpactStage3D.tsx`;function $({card:e,locale:t,rarityLabel:n,profile:r,startMode:i=`full`,handoffHold:a=!1,onPhaseChange:o,onRevealStageChange:s,onHandoffSceneReady:c,onCardHandoffReady:l,onFallbackToResult:u,onQualityTierChange:d,stageRef:f}){let p=(0,P.useRef)(null),m=(0,P.useRef)(null),h=(0,P.useRef)(a);h.current=a;let g=(0,P.useRef)({onPhaseChange:o,onRevealStageChange:s,onHandoffSceneReady:c,onCardHandoffReady:l,onFallbackToResult:u,onQualityTierChange:d});return(0,P.useEffect)(()=>{g.current={onPhaseChange:o,onRevealStageChange:s,onHandoffSceneReady:c,onCardHandoffReady:l,onFallbackToResult:u,onQualityTierChange:d}}),(0,P.useEffect)(()=>{let a=p.current;if(!a)return;let o=null;try{o=new X({container:a,card:e,locale:t,rarityLabel:n,profile:r,startMode:i,handoffHold:h.current,callbacks:{onPhaseChange:e=>g.current.onPhaseChange(e),onRevealStageChange:e=>g.current.onRevealStageChange?.(e),onHandoffSceneReady:()=>g.current.onHandoffSceneReady?.(),onCardHandoffReady:()=>g.current.onCardHandoffReady(),onQualityTierChange:e=>g.current.onQualityTierChange?.(e),onContextLost:()=>g.current.onFallbackToResult()}}),m.current=o,f&&(f.current=o)}catch{g.current.onFallbackToResult()}return()=>{m.current=null,f&&(f.current=null),o?.dispose()}},[e,t,r,n,i,f]),(0,P.useEffect)(()=>{m.current?.setHandoffHold(a)},[a]),(0,Z.jsxDEV)(`div`,{ref:p,"data-webgl-stage":`dinosaur-impact-${r.rarity}`,"data-impact-start-mode":i,"aria-hidden":`true`,className:`pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#04060d]`},void 0,!1,{fileName:Q,lineNumber:124,columnNumber:5},this)}export{$ as DinosaurImpactStage3D,$ as default};