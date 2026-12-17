import{a as e,f as t,h as n,i as r,n as i,o as a,r as o,t as s}from"./index-DZanHCF_.js";import{A as c,B as l,C as u,D as d,E as f,F as p,I as m,N as h,O as ee,P as g,R as _,S as v,_ as te,a as ne,b as y,c as b,d as re,g as x,h as S,i as C,j as w,k as T,l as E,m as D,n as O,o as ie,p as k,r as A,s as j,t as M,u as N,v as P,w as F,x as I,y as L,z as R}from"./Card3DReveal-Vl6XySGO.js";var z=n(t(),1),B=`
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
`;function V(e,t=.55){let n={uTime:{value:0},uEnergy:{value:.2},uFlash:{value:0},uLayerOffset:{value:e},uOpacity:{value:t},uColorPrimary:{value:new N(`#c81e4a`)},uColorSecondary:{value:new N(`#f7b2be`)}};return new p({uniforms:n,transparent:!0,depthWrite:!1,blending:2,side:2,vertexShader:`
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,fragmentShader:`
      uniform float uTime;
      uniform float uEnergy;
      uniform float uFlash;
      uniform float uLayerOffset;
      uniform float uOpacity;
      uniform vec3 uColorPrimary;
      uniform vec3 uColorSecondary;
      varying vec2 vUv;

      ${B}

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
    `})}function H(){return new p({uniforms:{uTime:{value:0},uCrackProgress:{value:0},uCrackGlow:{value:.2},uFlash:{value:0},uLightColor:{value:new N(`#f43f5e`)},uRoseGoldColor:{value:new N(`#fecdd3`)}},vertexShader:`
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
    `,fragmentShader:`
      uniform float uTime;
      uniform float uCrackProgress;
      uniform float uCrackGlow;
      uniform float uFlash;
      uniform vec3 uLightColor;
      uniform vec3 uRoseGoldColor;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vNormalDir;

      ${B}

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
    `})}function U(e){let t={value:0},n={value:.15};return e.onBeforeCompile=e=>{e.uniforms.uCrackTime=t,e.uniforms.uCrackGlow=n,e.vertexShader=e.vertexShader.replace(`#include <common>`,`
        #include <common>
        varying vec3 vObsidianLocalPos;
        `).replace(`#include <begin_vertex>`,`
        #include <begin_vertex>
        vObsidianLocalPos = position;
        `),e.fragmentShader=e.fragmentShader.replace(`#include <common>`,`
        #include <common>
        uniform float uCrackTime;
        uniform float uCrackGlow;
        varying vec3 vObsidianLocalPos;
        `).replace(`#include <emissivemap_fragment>`,`
        #include <emissivemap_fragment>
        float veinWave = abs(sin(vObsidianLocalPos.y * 8.5 + vObsidianLocalPos.x * 5.2 + sin(vObsidianLocalPos.z * 6.0) * 1.4));
        float veinLine = 1.0 - smoothstep(0.02, 0.12, veinWave);
        float veinPulse = 0.78 + 0.22 * sin(uCrackTime * 3.8 + vObsidianLocalPos.y * 4.0);
        vec3 fissureCol = mix(vec3(0.95, 0.18, 0.36), vec3(1.0, 0.78, 0.84), smoothstep(0.05, 0.0, veinWave));
        totalEmissiveRadiance += fissureCol * veinLine * uCrackGlow * veinPulse * 2.2;
        `)},e.customProgramCacheKey=()=>`obsidian-fissure-slab-v1`,{uTime:t,uGlow:n}}function W(){return new p({uniforms:{uTime:{value:0},uIntensity:{value:.4},uImplosion:{value:0},uCoreColor:{value:new N(`#f43f5e`)},uHotColor:{value:new N(`#ffe4e6`)}},transparent:!0,depthWrite:!1,blending:2,vertexShader:`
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
    `,fragmentShader:`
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
    `})}function ae(){return new p({uniforms:{uTime:{value:0},uOpacity:{value:0},uColorA:{value:new N(`#f43f5e`)},uColorB:{value:new N(`#fecdd3`)}},transparent:!0,depthWrite:!1,blending:2,side:2,vertexShader:`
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
    `,fragmentShader:`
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
    `})}function oe(){return new p({uniforms:{uTime:{value:0},uPixelRatio:{value:1},uVortexPull:{value:0},uBurstProgress:{value:0},uIntensity:{value:1},uCrimson:{value:new N(`#f43f5e`)},uRoseGold:{value:new N(`#fecdd3`)},uEmberGold:{value:new N(`#fbbf24`)}},transparent:!0,depthWrite:!1,blending:2,vertexShader:`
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
    `,fragmentShader:`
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
    `})}var G=1.05,se=2.95,K=3.32,q=4.95,J=new f,Y=new l,X=new l;function Z(e,t,n){let r=I.clamp((n-e)/(t-e),0,1);return r*r*(3-2*r)}function Q(e){return 1-(1-I.clamp(e,0,1))**3}function ce(e){let t=I.clamp(e,0,1);return 1+2.70158*(t-1)**3+1.70158*(t-1)**2}var le=class{constructor(e){if(this.probe=o(),this.watchdog=new s,this.composer=null,this.bloomPass=null,this.envTexture=null,this.slabSpecs=[],this.crystalSpecs=[],this.smokePlanes=[],this.shockwaves=[],this.disposableGeometries=[],this.disposableMaterials=[],this.rafId=0,this.syncTimerId=0,this.disposed=!1,this.paused=!1,this.settledResult=!1,this.handoffNotified=!1,this.currentPhase=`start`,this.elapsed=0,this.lastPerfNow=0,this.width=1,this.height=1,this.onResizeBound=()=>this.handleResize(),this.onVisibilityBound=()=>this.handleVisibilityChange(),this.onContextLostBound=e=>{e.preventDefault(),this.stopLoop(),this.callbacks.onContextLost?.()},this.container=e.container,this.callbacks=e.callbacks??{},this.tier=r(this.probe),this.preset=i[this.tier],this.callbacks.onQualityTierChange?.(this.tier),this.width=Math.max(1,this.container.clientWidth||window.innerWidth),this.height=Math.max(1,this.container.clientHeight||window.innerHeight),this.renderer=new j({antialias:this.preset.antialias,alpha:!1,powerPreference:`high-performance`}),this.renderer.outputColorSpace=h,this.renderer.toneMapping=4,this.renderer.toneMappingExposure=1.12,this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,this.preset.maxDpr)),this.renderer.setSize(this.width,this.height),this.renderer.domElement.style.display=`block`,this.renderer.domElement.style.width=`100%`,this.renderer.domElement.style.height=`100%`,this.renderer.domElement.dataset.webglEngine=this.probe.isWebGL2?`webgl2`:`webgl1`,this.renderer.domElement.addEventListener(`webglcontextlost`,this.onContextLostBound),this.container.appendChild(this.renderer.domElement),this.scene=new g,this.scene.background=new N(`#040205`),this.scene.fog=new x(`#070206`,.048),this.camera=new ee(52,this.width/this.height,.1,90),this.camera.position.set(0,1,10.6),this.camera.lookAt(0,.1,0),this.preset.usePmremEnv){let e=new ie(this.renderer),t=new ne;this.envTexture=e.fromScene(t,.04).texture,this.scene.environment=this.envTexture,t.dispose(),e.dispose()}let t=new P(3872812,590855,.55);this.scene.add(t),this.keyLight=new k(0xffd7df,1.2),this.keyLight.position.set(3.5,6.5,5.5),this.scene.add(this.keyLight),this.rimLight=new k(0xf43f5e,1.8),this.rimLight.position.set(-4.5,3,-5),this.scene.add(this.rimLight),this.coreLight=new c(0xf43f5e,3,26,1.6),this.coreLight.position.set(0,.25,.5),this.scene.add(this.coreLight),this.roseLight=new c(0xfecdd3,1.2,18,1.8),this.roseLight.position.set(0,1.4,2.8),this.scene.add(this.roseLight);let n=new T(42,42,48,48);n.rotateX(-Math.PI/2);let a=n.attributes.position;for(let e=0;e<a.count;e+=1){let t=a.getX(e),n=a.getZ(e),r=Math.hypot(t,n),i=Math.sin(t*.55)*Math.cos(n*.52)*.22+Math.sin((t+n)*.9)*.1,o=Z(1.2,7.5,r)*.65;a.setY(e,i*Z(1,4,r)+o-.5)}n.computeVertexNormals(),this.disposableGeometries.push(n),this.floorMat=H(),this.disposableMaterials.push(this.floorMat),this.floorMesh=new v(n,this.floorMat),this.floorMesh.position.y=-2.25,this.scene.add(this.floorMesh);let d=i.high.slabCount,f=this.createObsidianSlabGeometry();this.disposableGeometries.push(f),this.slabMat=new F({color:1116430,metalness:.42,roughness:.2,clearcoat:.95,clearcoatRoughness:.14,envMapIntensity:1.5}),this.slabUniforms=U(this.slabMat),this.disposableMaterials.push(this.slabMat),this.slabsMesh=new y(f,this.slabMat,d),this.slabsMesh.frustumCulled=!1;for(let e=0;e<d;e+=1){let t=e/d*Math.PI*2+e%2*.18,n=2.6+e%3*1.15,r=-1.2+e*.67%2.6,i=Math.cos(t)*n,a=Math.sin(t)*n-1,o=new l(i,r*.25,a).normalize();this.slabSpecs.push({basePos:new l(i,r,a),baseRot:new D((e%5-2)*.14,t+Math.PI*.5,(e%3-1)*.18),scale:new l(.65+e%3*.22,.9+e%4*.28,.55+e%2*.2),floatAmp:.18+e%3*.08,floatSpeed:.9+e%4*.25,phase:e*.85,outwardDir:o})}this.slabsMesh.count=this.preset.slabCount,this.scene.add(this.slabsMesh);let p=i.high.crystalCount,m=this.createCrystalShardGeometry();this.disposableGeometries.push(m),this.crystalsMat=new F({color:0xf43f5e,emissive:0x9f1239,emissiveIntensity:.95,metalness:.3,roughness:.12,clearcoat:1,envMapIntensity:1.6}),this.disposableMaterials.push(this.crystalsMat),this.crystalsMesh=new y(m,this.crystalsMat,p),this.crystalsMesh.frustumCulled=!1;let b=new N(`#fecdd3`),S=new N(`#f43f5e`);for(let e=0;e<p;e+=1)this.crystalSpecs.push({orbitRadius:1.65+e%5*.62,orbitSpeed:(e%2==0?1:-1)*(.65+e%4*.24),height:-1.4+e/p*3.1,angle:e/p*Math.PI*2,tiltX:(e%7-3)*.25,tiltZ:(e%5-2)*.28,scale:.22+e%4*.11}),this.crystalsMesh.setColorAt(e,e%3==0?b:S);this.crystalsMesh.instanceColor&&(this.crystalsMesh.instanceColor.needsUpdate=!0),this.crystalsMesh.count=this.preset.crystalCount,this.scene.add(this.crystalsMesh);let C=new T(18,13);this.disposableGeometries.push(C);let E=[-9.5,-5.8,-2.6,.8];for(let e=0;e<E.length;e+=1){let t=V(e*.45,.44-e*.06);this.disposableMaterials.push(t);let n=new v(C,t);n.position.set(0,.2,E[e]),n.visible=e<this.preset.volumetricLayers,this.smokePlanes.push({mesh:n,mat:t}),this.scene.add(n)}let O=new L(.68,4);this.disposableGeometries.push(O),this.coreMat=W(),this.disposableMaterials.push(this.coreMat),this.coreMesh=new v(O,this.coreMat),this.coreMesh.position.set(0,.1,0),this.scene.add(this.coreMesh);let A=new _(1,.04,16,72);this.disposableGeometries.push(A);let I=[{color:0xf43f5e,rx:Math.PI*.38,ry:.25,delay:0},{color:0xfecdd3,rx:Math.PI*.56,ry:-.35,delay:.08},{color:0xfbbf24,rx:Math.PI*.48,ry:.65,delay:.16}];for(let e of I){let t=new u({color:e.color,transparent:!0,opacity:0,blending:2,depthWrite:!1});this.disposableMaterials.push(t);let n=new v(A,t);n.rotation.set(e.rx,e.ry,0),n.visible=!1,this.shockwaves.push({mesh:n,mat:t,delay:e.delay}),this.scene.add(n)}this.beamGroup=new te,this.beamMat=ae(),this.disposableMaterials.push(this.beamMat);let R=new re(.55,9.5,20,1,!0);R.translate(0,4.75,0),this.disposableGeometries.push(R);for(let e=0;e<i.high.lightBeams;e+=1){let t=new v(R,this.beamMat),n=e/i.high.lightBeams*Math.PI*2,r=.48+e%3*.34;t.rotation.set(Math.cos(n)*r,n,Math.sin(n)*r),t.visible=e<this.preset.lightBeams,this.beamGroup.add(t)}this.scene.add(this.beamGroup);let z=i.high.particleCount;this.particlesGeo=this.createParticlesGeometry(z),this.disposableGeometries.push(this.particlesGeo),this.particlesMat=oe(),this.particlesMat.uniforms.uPixelRatio.value=this.renderer.getPixelRatio(),this.disposableMaterials.push(this.particlesMat),this.particlesMesh=new w(this.particlesGeo,this.particlesMat),this.particlesMesh.frustumCulled=!1,this.particlesGeo.setDrawRange(0,this.preset.particleCount),this.scene.add(this.particlesMesh);let B=Math.min(8,this.renderer.capabilities.getMaxAnisotropy());this.card3D=M({card:e.card,locale:e.locale,rarityLabel:e.rarityLabel,maxAnisotropy:B}),this.card3D.group.visible=!1,this.scene.add(this.card3D.group),this.setupComposerIfNeeded(),this.probe.isSoftwareGl||this.renderer.compile(this.scene,this.camera),window.addEventListener(`resize`,this.onResizeBound),document.addEventListener(`visibilitychange`,this.onVisibilityBound),this.callbacks.onPhaseChange?.(`start`),this.lastPerfNow=performance.now(),this.scheduleNextFrame()}createObsidianSlabGeometry(){let e=new m;e.moveTo(-.32,-.78),e.lineTo(.28,-.84),e.lineTo(.46,-.18),e.lineTo(.32,.72),e.lineTo(-.18,.86),e.lineTo(-.44,.22),e.closePath();let t=new S(e,{depth:.28,steps:1,bevelEnabled:!0,bevelThickness:.08,bevelSize:.07,bevelSegments:2});return t.center(),t}createCrystalShardGeometry(){let e=new d(.45,0);return e.scale(.62,1.75,.58),e}createParticlesGeometry(e){let t=new E,n=new Float32Array(e*3),r=new Float32Array(e),i=new Float32Array(e),a=new Float32Array(e),o=new Float32Array(e),s=new Float32Array(e),c=new Float32Array(e),l=new Float32Array(e*3);for(let t=0;t<e;t+=1){let u=(t+.5)/e,d=t*2.3999632,f=.8+Math.sqrt(u)*5.2,p=(t%29/28-.5)*5.6;r[t]=d,i[t]=f,a[t]=p,o[t]=(t%2==0?1:.75)*(.55+(1-u)*1.4),s[t]=.28+t*7%10*.065,c[t]=t*13%100/100;let m=d,h=Math.acos(1-2*u);l[t*3]=Math.sin(h)*Math.cos(m),l[t*3+1]=Math.cos(h)*.75,l[t*3+2]=Math.sin(h)*Math.sin(m),n[t*3]=Math.cos(d)*f,n[t*3+1]=p,n[t*3+2]=Math.sin(d)*f}return t.setAttribute(`position`,new b(n,3)),t.setAttribute(`aAngle`,new b(r,1)),t.setAttribute(`aRadius`,new b(i,1)),t.setAttribute(`aHeight`,new b(a,1)),t.setAttribute(`aSpeed`,new b(o,1)),t.setAttribute(`aSize`,new b(s,1)),t.setAttribute(`aColorMix`,new b(c,1)),t.setAttribute(`aBurstDir`,new b(l,3)),t}setupComposerIfNeeded(){if(!this.preset.bloomEnabled||this.probe.isSoftwareGl){this.composer?.dispose(),this.composer=null,this.bloomPass=null;return}let e=new C(this.renderer);e.setPixelRatio(Math.min(window.devicePixelRatio||1,this.preset.maxDpr)),e.setSize(this.width,this.height),e.addPass(new A(this.scene,this.camera));let t=Math.max(64,Math.floor(this.width*this.preset.bloomResolutionScale)),n=Math.max(64,Math.floor(this.height*this.preset.bloomResolutionScale)),r=new O(new R(t,n),this.preset.bloomStrength,this.preset.bloomRadius,this.preset.bloomThreshold);e.addPass(r),this.composer=e,this.bloomPass=r}applyQualityTier(e){if(e===this.tier)return;this.tier=e,this.preset=i[e],this.callbacks.onQualityTierChange?.(e);let t=Math.min(window.devicePixelRatio||1,this.preset.maxDpr);this.renderer.setPixelRatio(t),this.renderer.setSize(this.width,this.height),this.particlesMat.uniforms.uPixelRatio.value=t,this.slabsMesh.count=this.preset.slabCount,this.crystalsMesh.count=this.preset.crystalCount,this.particlesGeo.setDrawRange(0,this.preset.particleCount);for(let e=0;e<this.smokePlanes.length;e+=1)this.smokePlanes[e].mesh.visible=e<this.preset.volumetricLayers;this.beamGroup.children.forEach((e,t)=>{e.visible=t<this.preset.lightBeams}),this.preset.bloomEnabled?this.bloomPass&&this.composer&&(this.composer.setPixelRatio(t),this.composer.setSize(this.width,this.height),this.bloomPass.strength=this.preset.bloomStrength,this.bloomPass.radius=this.preset.bloomRadius,this.bloomPass.threshold=this.preset.bloomThreshold):(this.composer?.dispose(),this.composer=null,this.bloomPass=null)}skipToResult(){this.disposed||(this.elapsed=5,this.updateScene(this.elapsed),this.renderFrame())}getQualityTier(){return this.tier}isWebGL2(){return this.probe.isWebGL2}handleResize(){if(this.disposed)return;this.width=Math.max(1,this.container.clientWidth||window.innerWidth),this.height=Math.max(1,this.container.clientHeight||window.innerHeight),this.camera.aspect=this.width/this.height,this.camera.updateProjectionMatrix();let e=Math.min(window.devicePixelRatio||1,this.preset.maxDpr);this.renderer.setPixelRatio(e),this.renderer.setSize(this.width,this.height),this.particlesMat.uniforms.uPixelRatio.value=e,this.composer&&(this.composer.setPixelRatio(e),this.composer.setSize(this.width,this.height)),this.bloomPass&&this.bloomPass.resolution.set(Math.max(64,Math.floor(this.width*this.preset.bloomResolutionScale)),Math.max(64,Math.floor(this.height*this.preset.bloomResolutionScale)))}handleVisibilityChange(){document.hidden?(this.paused=!0,this.stopLoop()):this.disposed||(this.paused=!1,this.lastPerfNow=performance.now(),this.scheduleNextFrame())}updateScene(e){let t=`start`;e>=q?t=`result`:e>=K?t=`reveal`:e>=G&&(t=`rarity`),t!==this.currentPhase&&(this.currentPhase=t,this.callbacks.onPhaseChange?.(t));let n=Z(0,G,e),r=Z(G,K,e),i=Z(se,3.28,e)*(1-Z(3.28,3.46,e)),a=Z(K,4.27,e),o=Z(3.28,3.3899999999999997,e)*(1-Z(3.3899999999999997,4.04,e)),s=Z(4.7,5.2,e);if(e<G)Y.set(0,I.lerp(1.1,.55,n),I.lerp(10.8,8.2,n)),this.camera.fov=I.lerp(54,50,n),this.camera.rotation.z=0;else if(e<K){let t=r*Math.PI*.55,n=I.lerp(8.2,5.5,r)-i*.55,a=Z(1.9,K,e)*.055,o=Math.sin(e*47)*a,s=Math.cos(e*53)*a;Y.set(Math.sin(t)*2.1+o,I.lerp(.55,.15,r)+s,n),this.camera.fov=50-i*4.5,this.camera.rotation.z=Math.sin(r*Math.PI)*.045}else{let t=Z(K,q,e),n=o*9.5,r=(1-Z(K,3.77,e))*.09;Y.set(Math.sin(e*59)*r,I.lerp(.15,0,t)+Math.cos(e*63)*r,I.lerp(5.5,4.75,Q(t))),this.camera.fov=I.lerp(46,44,t)+n,this.camera.rotation.z=0}this.camera.position.copy(Y),X.set(0,I.lerp(.1,0,s),0),this.camera.lookAt(X),this.camera.updateProjectionMatrix(),this.coreLight.intensity=1.6+n*2.2+r*6.5+o*18-s*5,this.roseLight.intensity=.8+r*2.4+o*8,this.keyLight.intensity=.9+r*.7+s*1.1,this.rimLight.intensity=1.4+r*2.2+o*3.5,this.bloomPass&&(this.bloomPass.strength=this.preset.bloomStrength*(.72+r*.45+o*1.35-s*.35)),this.floorMat.uniforms.uTime.value=e,this.floorMat.uniforms.uCrackProgress.value=Z(.35,3.1,e),this.floorMat.uniforms.uCrackGlow.value=.25+r*1.25-s*.65,this.floorMat.uniforms.uFlash.value=o,this.slabUniforms.uTime.value=e,this.slabUniforms.uGlow.value=.15+r*1.55+o*2-s*.95;for(let t=0;t<this.slabsMesh.count;t+=1){let n=this.slabSpecs[t],i=r*.9+Math.sin(e*n.floatSpeed+n.phase)*n.floatAmp,o=a*3.4;J.position.set(n.basePos.x+n.outwardDir.x*o,n.basePos.y+i+n.outwardDir.y*o*.4,n.basePos.z+n.outwardDir.z*o),J.rotation.set(n.baseRot.x+Math.sin(e*.6+n.phase)*.12,n.baseRot.y+e*.14*(t%2==0?1:-1),n.baseRot.z+a*.35),J.scale.copy(n.scale),J.updateMatrix(),this.slabsMesh.setMatrixAt(t,J.matrix)}this.slabsMesh.instanceMatrix.needsUpdate=!0;for(let t=0;t<this.crystalsMesh.count;t+=1){let o=this.crystalSpecs[t],c=o.angle+e*o.orbitSpeed*(1+r*1.4),l=o.orbitRadius*(1-i*.55)+a*4.2;J.position.set(Math.cos(c)*l,o.height+Math.sin(e*2.1+o.angle)*.25,Math.sin(c)*l),J.rotation.set(o.tiltX+e*1.2,c,o.tiltZ+e*.9);let u=o.scale*(.45+n*.65)*(1-s*.35);J.scale.setScalar(u),J.updateMatrix(),this.crystalsMesh.setMatrixAt(t,J.matrix)}this.crystalsMesh.instanceMatrix.needsUpdate=!0;for(let t of this.smokePlanes)t.mesh.visible&&(t.mat.uniforms.uTime.value=e,t.mat.uniforms.uEnergy.value=.25+r*.9-s*.45,t.mat.uniforms.uFlash.value=o);let c=e<3.87;if(this.coreMesh.visible=c,c){let t=.38+n*.45+r*.55-i*.72+o*1.6;this.coreMesh.scale.setScalar(Math.max(.15,t)),this.coreMesh.rotation.y=e*1.5,this.coreMesh.rotation.x=e*.9,this.coreMat.uniforms.uTime.value=e,this.coreMat.uniforms.uImplosion.value=i,this.coreMat.uniforms.uIntensity.value=(.35+r*1.15+o*1.4)*(1-Z(3.44,3.87,e))}for(let t of this.shockwaves){let n=Z(K+t.delay,K+t.delay+.85,e);n>0&&n<1?(t.mesh.visible=!0,t.mesh.scale.setScalar(.5+n*8.5),t.mat.opacity=(1-n)*.92):(t.mesh.visible=!1,t.mat.opacity=0)}let l=Z(3.1999999999999997,3.4,e)*(1-Z(3.54,4.47,e));if(this.beamGroup.visible=l>.01,this.beamGroup.visible&&(this.beamMat.uniforms.uTime.value=e,this.beamMat.uniforms.uOpacity.value=l*.68,this.beamGroup.rotation.y=e*.75),this.particlesMat.uniforms.uTime.value=e,this.particlesMat.uniforms.uVortexPull.value=r*.65+i*.35,this.particlesMat.uniforms.uBurstProgress.value=a*(1-s*.2),this.particlesMat.uniforms.uIntensity.value=.55+r*.65+o*.8-s*.45,e>=K){this.card3D.group.visible=!0;let t=Z(K,4.83,e),n=ce(Math.min(1,t*1.18)),r=Q(Z(.12,.86,t));this.card3D.group.scale.setScalar(I.lerp(.24,1,n)),this.card3D.group.position.set(0,I.lerp(-.25,.04,Q(t)),I.lerp(-.9,1.45,Q(t))),this.card3D.group.rotation.set(Math.sin(r*Math.PI)*.14,I.lerp(Math.PI,0,r),Math.sin(r*Math.PI)*-.05),e>=4.83&&!this.handoffNotified&&(this.handoffNotified=!0,this.callbacks.onCardHandoffReady?.()),e>=q&&!this.settledResult&&(this.settledResult=!0)}else this.card3D.group.visible=!1}renderFrame(){this.disposed||(this.composer&&this.preset.bloomEnabled&&!this.probe.isSoftwareGl?this.composer.render():this.renderer.render(this.scene,this.camera))}scheduleNextFrame(){if(!(this.disposed||this.paused)){if(this.probe.isSoftwareGl){let e=this.renderer.getContext();if(typeof e.fenceSync==`function`){let t=e.fenceSync(e.SYNC_GPU_COMMANDS_COMPLETE,0);e.flush();let n=()=>{this.disposed||this.paused?t&&e.deleteSync(t):(t?e.getSyncParameter(t,e.SYNC_STATUS):e.SIGNALED)===e.UNSIGNALED?this.syncTimerId=window.setTimeout(n,8):(t&&e.deleteSync(t),this.syncTimerId=window.setTimeout(()=>{this.rafId=requestAnimationFrame(()=>this.tick())},64))};this.syncTimerId=window.setTimeout(n,8);return}}this.rafId=requestAnimationFrame(()=>this.tick())}}tick(){if(this.disposed||this.paused)return;let t=performance.now(),n=Math.max(1,t-this.lastPerfNow);this.lastPerfNow=t;let r=Math.min(n/1e3,.05);this.elapsed+=r,!this.settledResult&&this.tier!==`low`&&this.watchdog.recordFrame(n)&&this.applyQualityTier(e(this.tier)),this.updateScene(this.elapsed),this.renderFrame(),this.settledResult&&this.tier===`low`||this.scheduleNextFrame()}stopLoop(){this.rafId&&=(cancelAnimationFrame(this.rafId),0),this.syncTimerId&&=(clearTimeout(this.syncTimerId),0)}dispose(){if(!this.disposed){this.disposed=!0,this.stopLoop(),window.removeEventListener(`resize`,this.onResizeBound),document.removeEventListener(`visibilitychange`,this.onVisibilityBound),this.renderer.domElement.removeEventListener(`webglcontextlost`,this.onContextLostBound),this.card3D.dispose(),this.slabsMesh.dispose(),this.crystalsMesh.dispose();for(let e of this.disposableGeometries)e.dispose();for(let e of this.disposableMaterials)e.dispose();this.envTexture?.dispose(),this.composer?.dispose(),this.renderer.dispose(),this.renderer.domElement.parentNode===this.container&&this.container.removeChild(this.renderer.domElement)}}},ue=a(),de=`/app/applet/src/ui/opening3d/MythicOpeningStage3D.tsx`;function $({card:e,locale:t,rarityLabel:n,onPhaseChange:r,onCardHandoffReady:i,onFallbackToResult:a,onQualityTierChange:o,stageRef:s}){let c=(0,z.useRef)(null),l=(0,z.useRef)({onPhaseChange:r,onCardHandoffReady:i,onFallbackToResult:a,onQualityTierChange:o});return(0,z.useEffect)(()=>{l.current={onPhaseChange:r,onCardHandoffReady:i,onFallbackToResult:a,onQualityTierChange:o}}),(0,z.useEffect)(()=>{let r=c.current;if(!r)return;let i=null;try{i=new le({container:r,card:e,locale:t,rarityLabel:n,callbacks:{onPhaseChange:e=>l.current.onPhaseChange(e),onCardHandoffReady:()=>l.current.onCardHandoffReady(),onQualityTierChange:e=>l.current.onQualityTierChange?.(e),onContextLost:()=>l.current.onFallbackToResult()}}),s&&(s.current=i)}catch{l.current.onFallbackToResult()}return()=>{s&&(s.current=null),i?.dispose()}},[e,t,n,s]),(0,ue.jsxDEV)(`div`,{ref:c,"data-webgl-stage":`mythic-obsidian`,"aria-hidden":`true`,className:`pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#040205]`},void 0,!1,{fileName:de,lineNumber:86,columnNumber:5},this)}export{$ as MythicOpeningStage3D,$ as default};