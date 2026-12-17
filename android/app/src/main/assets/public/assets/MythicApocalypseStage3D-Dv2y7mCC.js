import{a as e,f as t,h as n,i as r,n as i,o as a,r as o,t as s}from"./index-DZanHCF_.js";import{A as c,B as l,E as u,F as d,L as f,N as p,O as m,P as h,S as g,T as _,a as v,b as y,c as b,d as x,g as S,i as C,j as ee,k as w,l as T,n as E,o as D,p as O,r as k,s as A,t as j,u as M,v as N,w as P,x as F,y as I,z as L}from"./Card3DReveal-Vl6XySGO.js";var R=n(t(),1),z={id:`mythic-apocalypse`,title:`MYTHIC OPENING — THE APOCALYPSE`,timings:{craterFocusEndSec:.9,silhouetteEndSec:1.85,materializeEndSec:3.1,ascendEndSec:4.05,pulseEndSec:4.75,totalSec:4.75},palette:{skyZenithHex:`#07080b`,skyHorizonHex:`#4b2321`,skyStormHex:`#15171c`,fogHex:`#140b0e`,terrainObsidianHex:`#0c090d`,crackCrimsonHex:`#e11d48`,crackRoseGoldHex:`#fda4af`,ringRoseGoldHex:`#fecdd3`,ringCrimsonHex:`#f43f5e`,coreCrimsonHex:`#e11d48`,coreRoseHotHex:`#ffe4e6`,smokeBlackHex:`#0a090c`,smokeCrimsonTintHex:`#881337`,emberCrimsonHex:`#fb7185`,emberRoseGoldHex:`#fed7aa`,beamCrimsonHex:`#e11d48`,beamRoseGoldHex:`#fecdd3`},craterCenter:[0,-1.65,-1.2],innerRingRadius:2.35,outerRingRadius:4.15,fissureReachRadius:15},B=`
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
`;function V(e){return new d({side:1,depthWrite:!1,uniforms:{uTime:{value:0},uZenithColor:{value:new M(e.skyZenithHex)},uHorizonColor:{value:new M(e.skyHorizonHex)},uStormColor:{value:new M(e.skyStormHex)},uCraterColor:{value:new M(e.coreCrimsonHex)},uPulseBoost:{value:0}},vertexShader:`
      varying vec3 vLocalDir;
      void main() {
        vLocalDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,fragmentShader:`
      uniform float uTime;
      uniform vec3 uZenithColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uStormColor;
      uniform vec3 uCraterColor;
      uniform float uPulseBoost;
      varying vec3 vLocalDir;

      ${B}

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
    `})}function H(e,t,n,r){return new d({uniforms:{uTime:{value:0},uObsidianColor:{value:new M(e.terrainObsidianHex)},uFogColor:{value:new M(e.fogHex)},uCrimsonColor:{value:new M(e.crackCrimsonHex)},uRoseGoldColor:{value:new M(e.crackRoseGoldHex)},uHotCoreColor:{value:new M(e.coreRoseHotHex)},uCraterCenter:{value:new l(0,-1.65,-1.2)},uInnerRingRadius:{value:t},uOuterRingRadius:{value:n},uFissureReach:{value:r},uPulse:{value:1}},vertexShader:`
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

      ${B}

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
    `})}function U(e,t,n=10){return new d({transparent:!0,depthWrite:!1,blending:2,side:2,uniforms:{uTime:{value:0},uOpacity:{value:0},uSpinSpeed:{value:.45},uSegments:{value:n},uPrimaryColor:{value:new M(e)},uAccentColor:{value:new M(t)}},vertexShader:`
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,fragmentShader:`
      uniform float uTime;
      uniform float uOpacity;
      uniform float uSpinSpeed;
      uniform float uSegments;
      uniform vec3 uPrimaryColor;
      uniform vec3 uAccentColor;
      varying vec2 vUv;

      ${B}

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
    `})}function W(e,t){return new d({transparent:!0,depthWrite:!1,side:2,uniforms:{uTime:{value:0},uOpacity:{value:0},uCraterUplight:{value:.75},uSeedOffset:{value:t},uSmokeDarkColor:{value:new M(e.smokeBlackHex)},uSmokeRimColor:{value:new M(e.smokeCrimsonTintHex)},uHotEmberColor:{value:new M(e.crackRoseGoldHex)}},vertexShader:`
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,fragmentShader:`
      uniform float uTime;
      uniform float uOpacity;
      uniform float uCraterUplight;
      uniform float uSeedOffset;
      uniform vec3 uSmokeDarkColor;
      uniform vec3 uSmokeRimColor;
      uniform vec3 uHotEmberColor;
      varying vec2 vUv;

      ${B}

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
    `})}function G(e){return new d({transparent:!0,depthWrite:!1,blending:2,side:2,uniforms:{uTime:{value:0},uIntensity:{value:1},uCoreColor:{value:new M(e.coreCrimsonHex)},uHotColor:{value:new M(e.coreRoseHotHex)}},vertexShader:`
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

      ${B}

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
    `})}function K(e){return new d({transparent:!0,depthWrite:!1,blending:2,side:2,uniforms:{uTime:{value:0},uTraceProgress:{value:0},uOpacity:{value:0},uCrimsonColor:{value:new M(e.ringCrimsonHex)},uRoseGoldColor:{value:new M(e.ringRoseGoldHex)}},vertexShader:`
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,fragmentShader:`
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
    `})}function q(e){return new d({transparent:!0,depthWrite:!1,blending:2,uniforms:{uTime:{value:0},uPixelRatio:{value:1},uCraterPos:{value:new l(0,-1.65,-1.2)},uCardPos:{value:new l(0,0,0)},uConvergeStrength:{value:0},uPulseBurst:{value:0},uIntensity:{value:.9},uCrimsonColor:{value:new M(e.emberCrimsonHex)},uRoseGoldColor:{value:new M(e.emberRoseGoldHex)},uHotColor:{value:new M(e.coreRoseHotHex)}},vertexShader:`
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
    `,fragmentShader:`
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
    `})}var J=new l,Y=new l,X=new u;function Z(e,t,n){let r=F.clamp((n-e)/(t-e),0,1);return r*r*(3-2*r)}function Q(e){return 1-(1-F.clamp(e,0,1))**3}var te=class{constructor(e){if(this.probe=o(),this.watchdog=new s,this.composer=null,this.bloomPass=null,this.envTexture=null,this.lateralSmokeLayers=[],this.disposableGeometries=[],this.disposableMaterials=[],this.craterCenter=new l,this.handoffSceneReadyNotified=!1,this.handoffNotified=!1,this.settledResult=!1,this.rafId=0,this.syncTimerId=0,this.disposed=!1,this.paused=!1,this.currentStage=`crater-focus`,this.elapsed=0,this.lastPerfNow=0,this.width=1,this.height=1,this.onResizeBound=()=>this.handleResize(),this.onVisibilityBound=()=>this.handleVisibilityChange(),this.onContextLostBound=e=>{e.preventDefault(),this.stopLoop(),this.callbacks.onContextLost?.()},this.container=e.container,this.config=e.config??z,this.callbacks=e.callbacks??{},this.startMode=e.startMode??`mythic-crater-handoff`,this.handoffHold=!!e.handoffHold,this.craterCenter.set(...this.config.craterCenter),this.tier=r(this.probe),this.preset=i[this.tier],this.callbacks.onQualityTierChange?.(this.tier),this.width=Math.max(1,this.container.clientWidth||window.innerWidth),this.height=Math.max(1,this.container.clientHeight||window.innerHeight),this.renderer=new A({antialias:this.preset.antialias,alpha:!1,powerPreference:`high-performance`}),this.renderer.outputColorSpace=p,this.renderer.toneMapping=4,this.renderer.toneMappingExposure=1.08,this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,this.preset.maxDpr)),this.renderer.setSize(this.width,this.height),this.renderer.domElement.style.display=`block`,this.renderer.domElement.style.width=`100%`,this.renderer.domElement.style.height=`100%`,this.renderer.domElement.dataset.webglEngine=this.probe.isWebGL2?`webgl2`:`webgl1`,this.renderer.domElement.dataset.mythicStage=`mythic-apocalypse`,this.renderer.domElement.addEventListener(`webglcontextlost`,this.onContextLostBound),this.container.appendChild(this.renderer.domElement),this.scene=new h,this.scene.background=new M(this.config.palette.skyZenithHex),this.scene.fog=new S(this.config.palette.fogHex,.016),this.camera=new m(54,this.width/this.height,.1,140),this.camera.position.set(0,1.08,10.8),this.camera.lookAt(0,.03,this.craterCenter.z),this.preset.usePmremEnv){let e=new D(this.renderer),t=new v;this.envTexture=e.fromScene(t,.04).texture,this.scene.environment=this.envTexture,t.dispose(),e.dispose()}let t=new N(3808294,591369,.68);this.scene.add(t),this.keyLight=new O(0xffd9de,1.05),this.keyLight.position.set(4.5,9.5,8.5),this.scene.add(this.keyLight),this.rimLight=new O(new M(this.config.palette.crackCrimsonHex),1.65),this.rimLight.position.set(-6.5,4.5,-8.5),this.scene.add(this.rimLight),this.craterLight=new c(new M(this.config.palette.coreCrimsonHex),8.5,32,1.4),this.craterLight.position.set(this.craterCenter.x,this.craterCenter.y+1.25,this.craterCenter.z),this.scene.add(this.craterLight),this.cardBackLight=new c(new M(this.config.palette.ringRoseGoldHex),0,15,1.55),this.cardBackLight.position.set(0,-.25,-1.5),this.scene.add(this.cardBackLight);let n=new f(76,32,20);this.disposableGeometries.push(n),this.skyMat=V(this.config.palette),this.disposableMaterials.push(this.skyMat),this.scene.add(new g(n,this.skyMat));let a=this.createApocalypseTerrainGeometry();this.disposableGeometries.push(a),this.terrainMat=H(this.config.palette,this.config.innerRingRadius,this.config.outerRingRadius,this.config.fissureReachRadius),this.terrainMat.uniforms.uCraterCenter.value.copy(this.craterCenter),this.disposableMaterials.push(this.terrainMat),this.scene.add(new g(a,this.terrainMat));let u=this.createJaggedObsidianGeometry(1,1);this.disposableGeometries.push(u);let d=new _({color:1051409,roughness:.78,metalness:.28,envMapIntensity:.75});this.disposableMaterials.push(d);let b=this.buildHorizonOutcropSpecs();this.outcropsMesh=new y(u,d,b.length),b.forEach((e,t)=>{X.position.set(e.x,e.y,e.z),X.rotation.set(0,e.rotY,0),X.scale.set(e.scaleX,e.scaleY,e.scaleZ),X.updateMatrix(),this.outcropsMesh.setMatrixAt(t,X.matrix)}),this.outcropsMesh.instanceMatrix.needsUpdate=!0,this.outcropsMesh.computeBoundingSphere(),this.scene.add(this.outcropsMesh);let C=i.high.crystalCount,T=new x(.18,.92,5);this.disposableGeometries.push(T);let E=new P({color:1181970,emissive:new M(this.config.palette.crackCrimsonHex),emissiveIntensity:.34,roughness:.22,metalness:.45,clearcoat:.85});this.disposableMaterials.push(E),this.craterCrystalsMesh=new y(T,E,C);for(let e=0;e<C;e+=1){let t=e/C*Math.PI*2+e%3*.14,n=this.config.innerRingRadius+.55+e*7%10*.16;X.position.set(this.craterCenter.x+Math.cos(t)*n,this.craterCenter.y+.2+e%4*.08,this.craterCenter.z+Math.sin(t)*n),X.rotation.set((e%2==0?1:-1)*.22,t,-Math.cos(t)*.28),X.scale.setScalar(.55+e%4*.24),X.updateMatrix(),this.craterCrystalsMesh.setMatrixAt(e,X.matrix)}this.craterCrystalsMesh.instanceMatrix.needsUpdate=!0,this.craterCrystalsMesh.count=this.preset.crystalCount,this.scene.add(this.craterCrystalsMesh);let k=new w(4.8,3.6);this.disposableGeometries.push(k),this.craterCoreMat=G(this.config.palette),this.disposableMaterials.push(this.craterCoreMat),this.craterCoreMesh=new g(k,this.craterCoreMat),this.craterCoreMesh.position.set(this.craterCenter.x,this.craterCenter.y+.35,this.craterCenter.z+.1),this.craterCoreMesh.rotation.x=-Math.PI/2+.24,this.scene.add(this.craterCoreMesh);let F=new w(1,1);this.disposableGeometries.push(F),this.innerEnergyRingMat=U(this.config.palette.ringRoseGoldHex,this.config.palette.coreRoseHotHex,12),this.innerEnergyRingMat.uniforms.uSpinSpeed.value=.48,this.disposableMaterials.push(this.innerEnergyRingMat),this.innerEnergyRingMesh=new g(F,this.innerEnergyRingMat),this.innerEnergyRingMesh.position.set(this.craterCenter.x,this.craterCenter.y+.28,this.craterCenter.z),this.innerEnergyRingMesh.rotation.x=-Math.PI/2,this.innerEnergyRingMesh.scale.setScalar(this.config.innerRingRadius*2.25),this.scene.add(this.innerEnergyRingMesh),this.outerEnergyRingMat=U(this.config.palette.ringCrimsonHex,this.config.palette.ringRoseGoldHex,16),this.outerEnergyRingMat.uniforms.uSpinSpeed.value=-.34,this.disposableMaterials.push(this.outerEnergyRingMat),this.outerEnergyRingMesh=new g(F,this.outerEnergyRingMat),this.outerEnergyRingMesh.position.set(this.craterCenter.x,this.craterCenter.y+.24,this.craterCenter.z),this.outerEnergyRingMesh.rotation.x=-Math.PI/2,this.outerEnergyRingMesh.scale.setScalar(this.config.outerRingRadius*2.15),this.scene.add(this.outerEnergyRingMesh);let I=new w(7.2,9.6);this.disposableGeometries.push(I),this.centerPlumeMat=W(this.config.palette,1.3),this.disposableMaterials.push(this.centerPlumeMat),this.centerPlumeMesh=new g(I,this.centerPlumeMat),this.centerPlumeMesh.position.set(this.craterCenter.x,this.craterCenter.y+3.6,this.craterCenter.z-.15),this.scene.add(this.centerPlumeMesh);let L=new w(10.8,6.2);this.disposableGeometries.push(L),[{sideDir:-1,baseY:this.craterCenter.y+2.05,baseZ:this.craterCenter.z+.45,seed:.7},{sideDir:1,baseY:this.craterCenter.y+1.85,baseZ:this.craterCenter.z-.45,seed:2.3}].forEach(e=>{let t=W(this.config.palette,e.seed);this.disposableMaterials.push(t);let n=new g(L,t);n.position.set(this.craterCenter.x+e.sideDir*.75,e.baseY,e.baseZ),this.lateralSmokeLayers.push({mesh:n,mat:t,sideDir:e.sideDir,baseY:e.baseY,baseZ:e.baseZ}),this.scene.add(n)});let R=i.high.particleCount;this.particlesGeo=this.createApocalypseParticlesGeometry(R),this.disposableGeometries.push(this.particlesGeo),this.particlesMat=q(this.config.palette),this.particlesMat.uniforms.uPixelRatio.value=this.renderer.getPixelRatio(),this.particlesMat.uniforms.uCraterPos.value.copy(this.craterCenter),this.disposableMaterials.push(this.particlesMat),this.particlesMesh=new ee(this.particlesGeo,this.particlesMat),this.particlesMesh.frustumCulled=!1,this.particlesGeo.setDrawRange(0,this.preset.particleCount),this.scene.add(this.particlesMesh);let B=Math.min(8,this.renderer.capabilities.getMaxAnisotropy());this.card3D=j({card:e.card,locale:e.locale,rarityLabel:e.rarityLabel,maxAnisotropy:B,enableDissolve:!0}),this.card3D.dissolveUniforms&&(this.card3D.dissolveUniforms.uEdgeCoreColor.value.set(this.config.palette.ringCrimsonHex),this.card3D.dissolveUniforms.uEdgeHotColor.value.set(this.config.palette.ringRoseGoldHex)),this.card3D.group.visible=!1,this.scene.add(this.card3D.group);let J=new w(1.82/.72,2.73/.72);this.disposableGeometries.push(J),this.silhouetteFrameMat=K(this.config.palette),this.disposableMaterials.push(this.silhouetteFrameMat),this.silhouetteFrameMesh=new g(J,this.silhouetteFrameMat),this.silhouetteFrameMesh.visible=!1,this.scene.add(this.silhouetteFrameMesh),this.finalPulseRingMat=U(this.config.palette.ringRoseGoldHex,this.config.palette.coreRoseHotHex,14),this.finalPulseRingMat.uniforms.uSpinSpeed.value=.85,this.disposableMaterials.push(this.finalPulseRingMat),this.finalPulseRingMesh=new g(F,this.finalPulseRingMat),this.finalPulseRingMesh.visible=!1,this.scene.add(this.finalPulseRingMesh),this.setupComposerIfNeeded(),this.probe.isSoftwareGl||this.renderer.compile(this.scene,this.camera),window.addEventListener(`resize`,this.onResizeBound),document.addEventListener(`visibilitychange`,this.onVisibilityBound),this.lastPerfNow=performance.now(),this.updateScene(this.elapsed),this.renderFrame(),this.handoffSceneReadyNotified||(this.handoffSceneReadyNotified=!0,this.callbacks.onHandoffSceneReady?.()),this.handoffHold||(this.callbacks.onRevealStageChange?.(`crater-focus`),this.scheduleNextFrame())}createJaggedObsidianGeometry(e,t){let n=new I(e,t),r=n.attributes.position;for(let e=0;e<r.count;e+=1){let t=r.getX(e),n=r.getY(e),i=r.getZ(e),a=Math.hypot(t,n,i)||1,o=t/a,s=n/a,c=i/a,l=(.85+(Math.sin(o*3.4+s*2.1)*.2+Math.cos(s*4.2-c*2.8)*.16+Math.sin((o+c)*7)*.09))*(s>0?1.15:.88);r.setXYZ(e,t*l,n*l*1.12,i*l)}return n.computeVertexNormals(),n}createApocalypseTerrainGeometry(){let e=new w(84,84,68,68);e.rotateX(-Math.PI/2);let t=e.attributes.position,n=this.config.craterCenter[0],r=this.config.craterCenter[2];for(let e=0;e<t.count;e+=1){let i=t.getX(e),a=t.getZ(e),o=Math.hypot(i-n,a-r),s=-1.35*Math.exp(-(o*o)/5.2),c=.38*Math.exp(-(((o-2.35)/.85)**2)),l=.65*Math.exp(-(((o-4.35)/1.15)**2)),u=(Math.sin(i*.34)*Math.cos(a*.29)*.32+Math.sin((i+a)*.68)*.14)*Z(1.8,7.5,o),d=Z(16,34,o)*(2.4+Math.sin(i*.21)*1.25+Math.cos(a*.26)*1.15);t.setY(e,this.config.craterCenter[1]+s+c+l+u+d)}return e.computeVertexNormals(),e}buildHorizonOutcropSpecs(){let e=[],t=this.config.craterCenter[1];return[[-16.5,-24,2.8,3.8],[-12.2,-23,2.6,4.9],[-8.5,-24.5,2.2,3.1],[-4.2,-25.5,2.5,2.4],[1.8,-26,2.4,2.1],[6.8,-23.5,2.7,4.2],[11.4,-22,3.1,6.2],[15.8,-21.5,3.4,7.1],[-14.5,-10.5,2.2,2.4],[14.2,-9.8,2.4,2.8],[-11.8,1.5,1.9,1.6],[12,2,2.1,1.7]].forEach(([n,r,i,a],o)=>{e.push({x:n,y:t+a*.36,z:r,rotY:o*.85,scaleX:i,scaleY:a,scaleZ:i*.85})}),e}createApocalypseParticlesGeometry(e){let t=new T,n=new Float32Array(e*3),r=new Float32Array(e),i=new Float32Array(e),a=new Float32Array(e*3);for(let t=0;t<e;t+=1){let o=(t+.5)/e,s=t*2.3999632;r[t]=t*79%1e3/1e3,i[t]=.26+t*13%9*.085;let c=1.4+Math.sqrt(o)*11.5;a[t*3]=s,a[t*3+1]=c,a[t*3+2]=t*29%100/100,n[t*3]=this.craterCenter.x+Math.cos(s)*c,n[t*3+1]=this.craterCenter.y+.5+o*5,n[t*3+2]=this.craterCenter.z+Math.sin(s)*c*.72}return t.setAttribute(`position`,new b(n,3)),t.setAttribute(`aSeed`,new b(r,1)),t.setAttribute(`aSize`,new b(i,1)),t.setAttribute(`aOrbitSpec`,new b(a,3)),t}setupComposerIfNeeded(){if(!this.preset.bloomEnabled||this.probe.isSoftwareGl){this.composer?.dispose(),this.composer=null,this.bloomPass=null;return}let e=new C(this.renderer);e.setPixelRatio(Math.min(window.devicePixelRatio||1,this.preset.maxDpr)),e.setSize(this.width,this.height),e.addPass(new k(this.scene,this.camera));let t=Math.max(64,Math.floor(this.width*this.preset.bloomResolutionScale)),n=Math.max(64,Math.floor(this.height*this.preset.bloomResolutionScale)),r=new E(new L(t,n),this.preset.bloomStrength*.72,this.preset.bloomRadius,.66);e.addPass(r),this.composer=e,this.bloomPass=r}applyQualityTier(e){if(e===this.tier)return;this.tier=e,this.preset=i[e],this.callbacks.onQualityTierChange?.(e);let t=Math.min(window.devicePixelRatio||1,this.preset.maxDpr);this.renderer.setPixelRatio(t),this.renderer.setSize(this.width,this.height),this.particlesMat.uniforms.uPixelRatio.value=t,this.craterCrystalsMesh.count=this.preset.crystalCount,this.particlesGeo.setDrawRange(0,this.preset.particleCount),this.preset.bloomEnabled?this.bloomPass&&this.composer&&(this.composer.setPixelRatio(t),this.composer.setSize(this.width,this.height),this.bloomPass.strength=this.preset.bloomStrength*.72,this.bloomPass.radius=this.preset.bloomRadius):(this.composer?.dispose(),this.composer=null,this.bloomPass=null)}updateScene(e){let t=this.config.timings,n=`crater-focus`;e>=t.pulseEndSec?n=`result`:e>=t.ascendEndSec?n=`pulse`:e>=t.materializeEndSec?n=`ascend`:e>=t.silhouetteEndSec?n=`materialize`:e>=t.craterFocusEndSec&&(n=`silhouette`),n!==this.currentStage&&(this.currentStage=n,this.callbacks.onRevealStageChange?.(n));let r=Z(0,t.craterFocusEndSec,e),i=Z(t.craterFocusEndSec*.7,t.silhouetteEndSec,e),a=Z(t.silhouetteEndSec,t.materializeEndSec,e),o=Z(t.materializeEndSec,t.ascendEndSec,e),s=Z(t.ascendEndSec,t.pulseEndSec,e),c=Z(.15,t.ascendEndSec,e),l=Q(Z(0,t.materializeEndSec,e)),u=Q(o),d=Q(s),f=F.lerp(1.08,.28,l)-u*.1-d*.04,p=F.lerp(10.8,6.25,l)-u*1.15-d*.35,m=F.lerp(.03,-.35,l)+u*.5+d*.02,h=F.lerp(this.craterCenter.z,.15,l)+u*1.25;J.set(0,f,p),Y.set(0,m,h),this.camera.position.copy(J),this.camera.lookAt(Y),this.camera.fov=54-l*4.5-u*2.5-d*1.5,this.camera.updateProjectionMatrix();let g=Math.sin(s*Math.PI);this.craterLight.intensity=8.5-c*3.8+g*3.4,this.cardBackLight.intensity=i*4.8*(1-s*.35)+g*3.2,this.keyLight.intensity=1+a*.65+u*.35,this.rimLight.intensity=1.55+i*.75+g*.9,this.bloomPass&&(this.bloomPass.strength=this.preset.bloomStrength*(.68-c*.2+g*.36)),this.skyMat.uniforms.uTime.value=e,this.skyMat.uniforms.uPulseBoost.value=g,this.terrainMat.uniforms.uTime.value=e,this.terrainMat.uniforms.uPulse.value=1-c*.22+g*.35;let _=1-Z(t.ascendEndSec*.85,t.pulseEndSec,e)*.55;this.craterCoreMat.uniforms.uTime.value=e,this.craterCoreMat.uniforms.uIntensity.value=_*(1.05+g*.25);let v=1-Z(t.ascendEndSec,t.pulseEndSec,e)*.65;this.innerEnergyRingMat.uniforms.uTime.value=e,this.innerEnergyRingMat.uniforms.uOpacity.value=.78*v,this.outerEnergyRingMat.uniforms.uTime.value=e,this.outerEnergyRingMat.uniforms.uOpacity.value=.66*v;let y=1-Z(.18,t.silhouetteEndSec*.9,e);this.centerPlumeMesh.visible=y>.015,this.centerPlumeMesh.visible&&(this.centerPlumeMesh.position.set(this.craterCenter.x,this.craterCenter.y+3.6+r*2.2,this.craterCenter.z-.15),this.centerPlumeMat.uniforms.uTime.value=e,this.centerPlumeMat.uniforms.uOpacity.value=y*.84,this.centerPlumeMat.uniforms.uCraterUplight.value=.82);let b=1-Z(t.materializeEndSec*.75,t.ascendEndSec+.35,e),x=Z(.05,t.ascendEndSec,e);for(let t of this.lateralSmokeLayers)t.mesh.visible=b>.015,t.mesh.visible&&(t.mesh.position.set(this.craterCenter.x+t.sideDir*(.75+x*5.8),t.baseY+x*.65,t.baseZ-x*1.1),t.mat.uniforms.uTime.value=e,t.mat.uniforms.uOpacity.value=b*.64,t.mat.uniforms.uCraterUplight.value=.6+(1-x)*.35);let S=e>=t.craterFocusEndSec*.45&&e<t.pulseEndSec;if(S){this.card3D.group.visible=!0;let n=Q(Z(t.craterFocusEndSec*.45,t.silhouetteEndSec,e)),r=Q(o),i=F.lerp(this.craterCenter.y-.9,-.58,n)+r*.74,c=F.lerp(this.craterCenter.z+.1,.25,n)+r*1.22,l=F.lerp(.8,.88,n)+r*.14+g*.025;this.card3D.group.position.set(0,i,c),this.card3D.group.scale.setScalar(l);let u=1-Q(Z(t.silhouetteEndSec*.8,t.ascendEndSec,e)),d=Math.sin(e*1.25)*.01*(1-s);this.card3D.group.rotation.set(-.055*u,.045*u+d,0);let f=Z(t.craterFocusEndSec*.5,t.silhouetteEndSec*.85,e)*(1-Z(t.ascendEndSec*.8,t.pulseEndSec,e));this.card3D.rimMaterial.emissiveIntensity=.34+(1-a)*.42+g*.55,this.card3D.dissolveUniforms&&(this.card3D.dissolveUniforms.uDissolveProgress.value=a,this.card3D.dissolveUniforms.uSilhouetteReveal.value=f,this.card3D.dissolveUniforms.uDissolveTime.value=e);let p=Z(t.craterFocusEndSec*.45,t.craterFocusEndSec*.9,e)*(1-Z(t.ascendEndSec*.75,t.pulseEndSec,e));this.silhouetteFrameMesh.visible=p>.01,this.silhouetteFrameMesh.visible&&(this.silhouetteFrameMesh.position.set(0,i,c-.06),this.silhouetteFrameMesh.scale.setScalar(l),this.silhouetteFrameMesh.rotation.copy(this.card3D.group.rotation),this.silhouetteFrameMat.uniforms.uTime.value=e,this.silhouetteFrameMat.uniforms.uTraceProgress.value=Z(t.craterFocusEndSec*.45,t.silhouetteEndSec,e),this.silhouetteFrameMat.uniforms.uOpacity.value=p*.92),this.cardBackLight.position.set(0,i-.1,c-1.4);let m=g;this.finalPulseRingMesh.visible=m>.015,this.finalPulseRingMesh.visible&&(this.finalPulseRingMesh.position.set(0,i,c-.18),this.finalPulseRingMesh.scale.setScalar(1.8+s*4.6),this.finalPulseRingMat.uniforms.uTime.value=e,this.finalPulseRingMat.uniforms.uOpacity.value=m*.88)}else this.card3D.group.visible=!1,this.silhouetteFrameMesh.visible=!1,this.finalPulseRingMesh.visible=!1,this.card3D.dissolveUniforms&&(this.card3D.dissolveUniforms.uDissolveProgress.value=+(e>=t.pulseEndSec),this.card3D.dissolveUniforms.uSilhouetteReveal.value=0);e>=t.pulseEndSec&&!this.handoffNotified&&(this.handoffNotified=!0,this.callbacks.onCardHandoffReady?.()),e>=t.pulseEndSec&&!this.settledResult&&(this.settledResult=!0);let C=Z(t.craterFocusEndSec*.75,t.materializeEndSec*.85,e)*(1-Z(t.ascendEndSec*.85,t.pulseEndSec,e));this.particlesMat.uniforms.uTime.value=e,this.particlesMat.uniforms.uConvergeStrength.value=C,this.particlesMat.uniforms.uPulseBurst.value=s,this.particlesMat.uniforms.uIntensity.value=.95-Z(t.ascendEndSec,t.pulseEndSec,e)*.45,this.particlesMat.uniforms.uCardPos.value.copy(S?this.card3D.group.position:this.craterCenter)}renderFrame(){this.disposed||(this.composer&&this.preset.bloomEnabled&&!this.probe.isSoftwareGl?this.composer.render():this.renderer.render(this.scene,this.camera))}scheduleNextFrame(){if(!(this.disposed||this.paused||this.handoffHold)){if(this.probe.isSoftwareGl){let e=this.renderer.getContext();if(typeof e.fenceSync==`function`){let t=e.fenceSync(e.SYNC_GPU_COMMANDS_COMPLETE,0);e.flush();let n=()=>{this.disposed||this.paused||this.handoffHold?t&&e.deleteSync(t):(t?e.getSyncParameter(t,e.SYNC_STATUS):e.SIGNALED)===e.UNSIGNALED?this.syncTimerId=window.setTimeout(n,8):(t&&e.deleteSync(t),this.syncTimerId=window.setTimeout(()=>{this.rafId=requestAnimationFrame(()=>this.tick())},64))};this.syncTimerId=window.setTimeout(n,8);return}}this.rafId=requestAnimationFrame(()=>this.tick())}}tick(){if(this.disposed||this.paused||this.handoffHold)return;let t=performance.now(),n=Math.max(1,t-this.lastPerfNow);this.lastPerfNow=t;let r=Math.min(n/1e3,.05);this.elapsed+=r,!this.settledResult&&this.tier!==`low`&&this.watchdog.recordFrame(n)&&this.applyQualityTier(e(this.tier)),this.updateScene(this.elapsed),this.renderFrame(),this.settledResult&&this.tier===`low`||this.scheduleNextFrame()}setHandoffHold(e){this.disposed||this.handoffHold===e||(this.handoffHold=e,e?this.stopLoop():(this.lastPerfNow=performance.now(),this.callbacks.onRevealStageChange?.(this.currentStage),this.updateScene(this.elapsed),this.renderFrame(),this.scheduleNextFrame()))}skipToResult(){this.disposed||(this.handoffHold=!1,this.elapsed=this.config.timings.pulseEndSec+.15,this.updateScene(this.elapsed),this.renderFrame())}getQualityTier(){return this.tier}isWebGL2(){return this.probe.isWebGL2}handleResize(){if(this.disposed)return;this.width=Math.max(1,this.container.clientWidth||window.innerWidth),this.height=Math.max(1,this.container.clientHeight||window.innerHeight),this.camera.aspect=this.width/this.height,this.camera.updateProjectionMatrix();let e=Math.min(window.devicePixelRatio||1,this.preset.maxDpr);this.renderer.setPixelRatio(e),this.renderer.setSize(this.width,this.height),this.particlesMat.uniforms.uPixelRatio.value=e,this.composer&&(this.composer.setPixelRatio(e),this.composer.setSize(this.width,this.height)),this.bloomPass&&this.bloomPass.resolution.set(Math.max(64,Math.floor(this.width*this.preset.bloomResolutionScale)),Math.max(64,Math.floor(this.height*this.preset.bloomResolutionScale)))}handleVisibilityChange(){document.hidden?(this.paused=!0,this.stopLoop()):this.disposed||(this.paused=!1,this.lastPerfNow=performance.now(),this.scheduleNextFrame())}stopLoop(){this.rafId&&=(cancelAnimationFrame(this.rafId),0),this.syncTimerId&&=(clearTimeout(this.syncTimerId),0)}dispose(){if(!this.disposed){this.disposed=!0,this.stopLoop(),window.removeEventListener(`resize`,this.onResizeBound),document.removeEventListener(`visibilitychange`,this.onVisibilityBound),this.renderer.domElement.removeEventListener(`webglcontextlost`,this.onContextLostBound),this.card3D.dispose(),this.outcropsMesh.dispose(),this.craterCrystalsMesh.dispose();for(let e of this.disposableGeometries)e.dispose();for(let e of this.disposableMaterials)e.dispose();this.envTexture?.dispose(),this.composer?.dispose(),this.renderer.dispose(),this.renderer.domElement.parentNode===this.container&&this.container.removeChild(this.renderer.domElement)}}},ne=a(),re=`/app/applet/src/ui/opening3d/MythicApocalypseStage3D.tsx`;function $({card:e,locale:t,rarityLabel:n,startMode:r=`mythic-crater-handoff`,handoffHold:i=!1,onRevealStageChange:a,onHandoffSceneReady:o,onCardHandoffReady:s,onFallbackToResult:c,onQualityTierChange:l,stageRef:u}){let d=(0,R.useRef)(null),f=(0,R.useRef)(null),p=(0,R.useRef)(i);p.current=i;let m=(0,R.useRef)({onRevealStageChange:a,onHandoffSceneReady:o,onCardHandoffReady:s,onFallbackToResult:c,onQualityTierChange:l});return(0,R.useEffect)(()=>{m.current={onRevealStageChange:a,onHandoffSceneReady:o,onCardHandoffReady:s,onFallbackToResult:c,onQualityTierChange:l}}),(0,R.useEffect)(()=>{let i=d.current;if(!i)return;let a=null;try{a=new te({container:i,card:e,locale:t,rarityLabel:n,startMode:r,handoffHold:p.current,callbacks:{onRevealStageChange:e=>m.current.onRevealStageChange?.(e),onHandoffSceneReady:()=>m.current.onHandoffSceneReady?.(),onCardHandoffReady:()=>m.current.onCardHandoffReady(),onQualityTierChange:e=>m.current.onQualityTierChange?.(e),onContextLost:()=>m.current.onFallbackToResult()}}),f.current=a,u&&(u.current=a)}catch{m.current.onFallbackToResult()}return()=>{f.current=null,u&&(u.current=null),a?.dispose()}},[e,t,n,r,u]),(0,R.useEffect)(()=>{f.current?.setHandoffHold(i)},[i]),(0,ne.jsxDEV)(`div`,{ref:d,"data-webgl-stage":`mythic-apocalypse`,"data-mythic-start-mode":r,"aria-hidden":`true`,className:`pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#07080b]`},void 0,!1,{fileName:re,lineNumber:114,columnNumber:5},this)}export{$ as MythicApocalypseStage3D,$ as default};