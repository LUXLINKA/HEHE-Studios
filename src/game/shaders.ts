import * as THREE from 'three';
import { WORLD_SIZE_X, WORLD_SIZE_Z, WORLD_HALF_X, WORLD_HALF_Z, WATER_LEVEL } from './worldLayout';
import { ProceduralTexturePack } from './textures';

export interface SeasonUniformRef {
  uSeason: { value: number };
}

export interface WetnessUniformRef {
  uWetness: { value: number };
}

export interface SunUniformRef {
  uSunDir: { value: THREE.Vector3 };
  uSunColor: { value: THREE.Color };
}

export interface SkyUniforms {
  uTopColor: { value: THREE.Color };
  uMidColor: { value: THREE.Color };
  uHorizonColor: { value: THREE.Color };
  uSunColor: { value: THREE.Color };
  uSunDir: { value: THREE.Vector3 };
  uTime: { value: number };
  uCloudDensity: { value: number };
  uStars: { value: number };
}

export function createSkyDome(): { mesh: THREE.Mesh; uniforms: SkyUniforms } {
  const uniforms: SkyUniforms = {
    uTopColor: { value: new THREE.Color('#245594') },
    uMidColor: { value: new THREE.Color('#6aa0d4') },
    uHorizonColor: { value: new THREE.Color('#ecd0aa') },
    uSunColor: { value: new THREE.Color('#fff2cf') },
    uSunDir: { value: new THREE.Vector3(0.6, 0.25, -0.75).normalize() },
    uTime: { value: 0 },
    uCloudDensity: { value: 0.45 },
    uStars: { value: 0 },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms: uniforms as unknown as Record<string, THREE.IUniform>,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      uniform float uTime;
      uniform float uCloudDensity;
      uniform float uStars;
      varying vec3 vWorldDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      // Lean 3-octave rotated FBM for crisp realistic clouds at high FPS
      float fbm3(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
        for (int i = 0; i < 3; i++) {
          v += a * noise(p);
          p = rot * p * 2.06;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        vec3 sunDir = normalize(uSunDir);
        float h = clamp(dir.y, 0.0, 1.0);

        // Realistic Rayleigh zenith-to-horizon scattering curve
        float horizBand = pow(1.0 - h, 4.2);
        vec3 sky = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.30, h));
        sky = mix(sky, uTopColor, smoothstep(0.20, 0.88, h));

        // Mie forward scattering glow around sun & low horizon band
        float sunDot = max(0.0, dot(dir, sunDir));
        float sunVis = smoothstep(-0.14, 0.08, sunDir.y);
        float mie = pow(sunDot, 5.5) * 0.34 + pow(sunDot, 24.0) * 0.32 + pow(sunDot, 110.0) * 0.55;
        float disc = smoothstep(0.9988, 0.9996, sunDot);
        sky += uSunColor * (mie * (0.35 + 0.65 * horizBand) + disc * 2.4) * sunVis;

        // Soft aerial perspective band hugging horizon
        sky = mix(sky, uHorizonColor * (1.0 + sunDot * 0.14 * sunVis), horizBand * 0.42);

        // Volumetric-feel layered cumulus clouds with silver-lining backlighting
        if (dir.y > 0.025) {
          vec2 cloudUv = dir.xz / (dir.y + 0.21) * 1.48 + vec2(uTime * 0.0075, uTime * 0.0038);
          float c = fbm3(cloudUv);
          float c2 = noise(cloudUv * 2.55 - vec2(uTime * 0.0055, uTime * 0.002));
          float density = c * 0.74 + c2 * 0.26;
          float thresh = 1.0 - uCloudDensity;
          float cloudMask = smoothstep(thresh - 0.15, thresh + 0.20, density);
          float horizonFade = smoothstep(0.025, 0.17, dir.y);

          // Approximate light thickness along cloud edges for warm silver lining
          float edgeLit = smoothstep(0.15, 0.78, density) * 0.65 + pow(sunDot, 3.5) * (1.0 - smoothstep(0.35, 0.85, density)) * 0.75 * sunVis;
          vec3 cloudShadow = mix(uMidColor * 0.70, uHorizonColor * 0.74, 0.32);
          vec3 cloudLit = mix(vec3(0.97, 0.96, 0.94), uSunColor, 0.32 + pow(sunDot, 2.5) * 0.45 * sunVis);
          vec3 cloudCol = mix(cloudShadow, cloudLit, clamp(edgeLit + sunDot * 0.22 * sunVis, 0.0, 1.0));
          sky = mix(sky, cloudCol, cloudMask * horizonFade * 0.78);
        }

        // Crisp twilight/night twinkling starfield
        if (uStars > 0.01 && dir.y > 0.05) {
          vec2 sUv = floor(dir.xz / (dir.y + 0.25) * 205.0);
          float st = hash(sUv);
          if (st > 0.9962) {
            float twinkle = 0.68 + 0.32 * sin(uTime * 2.4 + st * 900.0);
            sky += vec3(0.90, 0.94, 1.0) * uStars * smoothstep(0.05, 0.34, dir.y) * twinkle;
          }
        }

        sky = mix(uHorizonColor * 0.90, sky, smoothstep(-0.08, 0.02, dir.y));
        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  });

  const geo = new THREE.SphereGeometry(4800, 24, 16);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  return { mesh, uniforms };
}

export interface WaterUniforms {
  uTime: { value: number };
  uSunDir: { value: THREE.Vector3 };
  uSunColor: { value: THREE.Color };
  uSkyColor: { value: THREE.Color };
  uHorizonColor: { value: THREE.Color };
  uFogColor: { value: THREE.Color };
  uFogDensity: { value: number };
  uSeason: { value: number };
}

export function createLakeWater(seasonRef?: SeasonUniformRef): { group: THREE.Group; uniforms: WaterUniforms } {
  const uniforms: WaterUniforms = {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0.6, 0.25, -0.75).normalize() },
    uSunColor: { value: new THREE.Color('#fff1c7') },
    uSkyColor: { value: new THREE.Color('#5a8dc2') },
    uHorizonColor: { value: new THREE.Color('#edd0a6') },
    uFogColor: { value: new THREE.Color('#d8cdb8') },
    uFogDensity: { value: 0.00032 },
    uSeason: seasonRef ? seasonRef.uSeason : { value: 0 },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms: uniforms as unknown as Record<string, THREE.IUniform>,
    transparent: true,
    depthWrite: true,
    vertexShader: `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying float vWave;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        float w = sin(wp.x * 0.075 + uTime * 1.15) * 0.09 + cos(wp.z * 0.068 - uTime * 0.92) * 0.075;
        wp.y += w;
        vWave = w;
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uSkyColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform float uSeason;
      varying vec3 vWorldPos;
      varying float vWave;

      void main() {
        vec2 p = vWorldPos.xz;
        float t = uTime * 0.9;
        // Dual-octave analytic wave normals — crisp ripples at tiny GPU cost!
        float gx = cos(p.x * 0.23 + t * 1.25 + p.y * 0.11) * 0.088
                 - sin(p.y * 0.34 - t * 1.05 + p.x * 0.19) * 0.056
                 + cos(p.x * 0.62 - p.y * 0.38 + t * 2.1) * 0.032;
        float gz = cos(p.x * 0.23 + t * 1.25 + p.y * 0.11) * 0.044
                 - sin(p.y * 0.34 - t * 1.05 + p.x * 0.19) * 0.092
                 + cos((p.x + p.y) * 0.54 + t * 1.75) * 0.058;
        float roughScale = 1.95 * (1.0 - uSeason * 0.78);
        vec3 n = normalize(vec3(-gx * roughScale, 1.0, -gz * roughScale));

        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float ndotv = max(0.0, dot(n, viewDir));
        float fresnel = 0.02 + 0.98 * pow(1.0 - ndotv, 4.2);

        // Beer-Lambert-inspired Nordic lake depth hue (deep teal-slate to sunlit emerald crest)
        vec3 deepCol = vec3(0.032, 0.105, 0.155);
        vec3 shallowCol = vec3(0.095, 0.275, 0.265);
        vec3 waterBase = mix(deepCol, shallowCol, clamp(vWave * 2.2 + 0.45, 0.0, 1.0));

        vec3 reflDir = reflect(-viewDir, n);
        vec3 skyRefl = mix(uHorizonColor, uSkyColor, smoothstep(0.0, 0.52, max(0.0, reflDir.y)));
        vec3 col = mix(waterBase, skyRefl, clamp(0.18 + fresnel * 0.80, 0.0, 0.94));

        // Dual-lobe solar GGX-like specular glitter
        vec3 sunDir = normalize(uSunDir);
        vec3 halfV = normalize(sunDir + viewDir);
        float nh = max(0.0, dot(n, halfV));
        float spec = pow(nh, 220.0) * 2.1 + pow(nh, 32.0) * 0.16;
        col += uSunColor * spec * smoothstep(-0.08, 0.1, sunDir.y) * (1.0 - uSeason * 0.42);

        // Subtle wind-whipped white crest highlight
        float crest = smoothstep(0.11, 0.165, vWave) * (1.0 - uSeason);
        col = mix(col, vec3(0.84, 0.91, 0.94), crest * 0.26);

        // Frosted crystalline Nordic lake ice + drifted snow patches in winter!
        float icePatch = sin(p.x * 0.022 + cos(p.y * 0.015)) * cos(p.y * 0.026) * 0.5 + 0.5;
        vec3 iceCol = mix(vec3(0.68, 0.80, 0.88), vec3(0.90, 0.94, 0.98), icePatch);
        iceCol += uSunColor * pow(nh, 64.0) * 0.28 * (1.0 - icePatch * 0.5);
        col = mix(col, iceCol, uSeason * 0.92);

        float dist = length(cameraPosition - vWorldPos);
        float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
        col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));
        gl_FragColor = vec4(col, mix(0.91, 0.98, uSeason));
      }
    `,
  });

  const group = new THREE.Group();
  const mainGeo = new THREE.PlaneGeometry(1320, 1020, 28, 22);
  mainGeo.rotateX(-Math.PI / 2);
  const mainLake = new THREE.Mesh(mainGeo, mat);
  mainLake.position.set(-720, WATER_LEVEL, 120);
  mainLake.matrixAutoUpdate = false;
  mainLake.updateMatrix();
  group.add(mainLake);

  const eastGeo = new THREE.PlaneGeometry(620, 480, 14, 12);
  eastGeo.rotateX(-Math.PI / 2);
  const eastPond = new THREE.Mesh(eastGeo, mat);
  eastPond.position.set(3140, WATER_LEVEL, 320);
  eastPond.matrixAutoUpdate = false;
  eastPond.updateMatrix();
  group.add(eastPond);

  const northGeo = new THREE.PlaneGeometry(540, 400, 12, 10);
  northGeo.rotateX(-Math.PI / 2);
  const northTarn = new THREE.Mesh(northGeo, mat);
  northTarn.position.set(-620, WATER_LEVEL, -1950);
  northTarn.matrixAutoUpdate = false;
  northTarn.updateMatrix();
  group.add(northTarn);

  return { group, uniforms };
}

export function createTerrainMaterial(
  splatTexture: THREE.DataTexture,
  texPack: ProceduralTexturePack,
  seasonRef?: SeasonUniformRef,
  wetnessRef?: WetnessUniformRef
): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.90,
    metalness: 0.0,
    envMapIntensity: 0.28,
  });

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uSplat = { value: splatTexture };
    shader.uniforms.uGrassTex = { value: texPack.grass };
    shader.uniforms.uGravelTex = { value: texPack.gravel };
    shader.uniforms.uRockTex = { value: texPack.rock };
    shader.uniforms.uSandTex = { value: texPack.sand };
    shader.uniforms.uWorldSize = { value: new THREE.Vector2(WORLD_SIZE_X, WORLD_SIZE_Z) };
    shader.uniforms.uWorldHalf = { value: new THREE.Vector2(WORLD_HALF_X, WORLD_HALF_Z) };
    shader.uniforms.uWaterLevel = { value: WATER_LEVEL };
    shader.uniforms.uSeason = seasonRef ? seasonRef.uSeason : { value: 0 };
    shader.uniforms.uWetness = wetnessRef ? wetnessRef.uWetness : { value: 0 };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `
        #include <common>
        varying vec3 vTerrainWorldPos;
        varying vec3 vTerrainWorldNormal;
        `
      )
      .replace(
        '#include <worldpos_vertex>',
        `
        #include <worldpos_vertex>
        vTerrainWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vTerrainWorldNormal = normalize(mat3(modelMatrix) * objectNormal);
        `
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `
        #include <common>
        uniform sampler2D uSplat;
        uniform sampler2D uGrassTex;
        uniform sampler2D uGravelTex;
        uniform sampler2D uRockTex;
        uniform sampler2D uSandTex;
        uniform vec2 uWorldSize;
        uniform vec2 uWorldHalf;
        uniform float uWaterLevel;
        uniform float uSeason;
        uniform float uWetness;
        varying vec3 vTerrainWorldPos;
        varying vec3 vTerrainWorldNormal;

        float tHash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }
        `
      )
      .replace(
        '#include <map_fragment>',
        `
        vec2 splatUv = (vTerrainWorldPos.xz + uWorldHalf) / uWorldSize;
        vec4 splat = texture2D(uSplat, clamp(splatUv, 0.0, 1.0));
        float asphaltMask = splat.r;
        float gravelMask = splat.g;
        float sandMask = splat.b;
        float forestNoise = splat.a;

        // Dual-scale anti-tiling grass sampling + organic Nordic meadow color break-up
        vec3 gNear = texture2D(uGrassTex, vTerrainWorldPos.xz * 0.075).rgb;
        float macro = sin(vTerrainWorldPos.x * 0.0085 + sin(vTerrainWorldPos.z * 0.004) * 1.3) * cos(vTerrainWorldPos.z * 0.008) * 0.5 + 0.5;
        float midBreak = sin(vTerrainWorldPos.x * 0.031 - vTerrainWorldPos.z * 0.027) * 0.5 + 0.5;
        vec3 meadowTint = mix(vec3(0.74, 0.90, 0.60), vec3(1.01, 0.94, 0.66), macro * 0.72 + midBreak * 0.28);
        vec3 pineFloor = vec3(0.18, 0.24, 0.13) * (0.86 + 0.22 * macro);
        vec3 outCol = mix(gNear * meadowTint, pineFloor, smoothstep(0.52, 0.78, forestNoise) * 0.62);

        float slope = 1.0 - clamp(vTerrainWorldNormal.y, 0.0, 1.0);
        float rockMask = clamp(smoothstep(0.14, 0.35, slope) + smoothstep(32.0, 70.0, vTerrainWorldPos.y) * 0.56, 0.0, 1.0);
        if (rockMask > 0.02) {
          vec3 rockCol = texture2D(uRockTex, vTerrainWorldPos.xz * 0.044).rgb * mix(vec3(0.76, 0.78, 0.76), vec3(0.92, 0.91, 0.87), midBreak);
          outCol = mix(outCol, rockCol, rockMask * 0.88);
        }

        if (sandMask > 0.02) {
          vec3 sandCol = texture2D(uSandTex, vTerrainWorldPos.xz * 0.082).rgb;
          float wetShore = 1.0 - smoothstep(uWaterLevel - 0.3, uWaterLevel + 1.2, vTerrainWorldPos.y);
          sandCol *= mix(1.0, 0.52, wetShore);
          outCol = mix(outCol, sandCol, sandMask);
        }

        if (gravelMask > 0.02) {
          vec3 gravelCol = texture2D(uGravelTex, vTerrainWorldPos.xz * 0.078).rgb * (0.85 + 0.24 * macro);
          outCol = mix(outCol, gravelCol, clamp(gravelMask * (1.0 - asphaltMask * 0.75), 0.0, 1.0));
        }

        if (asphaltMask > 0.02) {
          vec3 aspCol = mix(vec3(0.16, 0.17, 0.19), vec3(0.27, 0.30, 0.35), uSeason * 0.65);
          outCol = mix(outCol, aspCol, asphaltMask);
        }

        // High peak permanent alpine snow cap (Mt. Vuori!) + full winter snow cover with sparkle
        float alpineSnow = smoothstep(52.0, 72.0, vTerrainWorldPos.y) * smoothstep(0.46, 0.10, slope);
        float snowNoise = tHash(floor(vTerrainWorldPos.xz * 1.6)) * 0.045;
        vec3 snowCol = mix(vec3(0.84, 0.89, 0.95), vec3(0.96, 0.98, 1.0), macro) + snowNoise;
        float winterCover = uSeason * (1.0 - asphaltMask * 0.85) * (1.0 - smoothstep(0.32, 0.55, slope) * 0.68);
        float snowAmt = clamp(max(winterCover, alpineSnow * 0.70), 0.0, 1.0);
        if (snowAmt > 0.01) {
          outCol = mix(outCol, snowCol, snowAmt);
        }

        // Realistic rain wetness darkening on soil, grass & gravel
        float rainDark = mix(1.0, 0.70, uWetness * (1.0 - uSeason * 0.85));
        outCol *= rainDark;

        float underwater = 1.0 - smoothstep(uWaterLevel - 3.5, uWaterLevel, vTerrainWorldPos.y);
        outCol = mix(outCol, vec3(0.08, 0.14, 0.11), underwater * 0.68 * (1.0 - uSeason * 0.7));

        diffuseColor.rgb *= outCol;
        `
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `
        #include <roughnessmap_fragment>
        // Damp glistening ground during rain & slightly crisper snow sheen in winter
        roughnessFactor = mix(roughnessFactor, 0.36, uWetness * 0.72 * (1.0 - uSeason));
        roughnessFactor = mix(roughnessFactor, 0.78, uSeason * 0.5);
        `
      );
  };

  return mat;
}

// Realistic paved highway shader: rain darkening + wet sky/sun sheen + subtle winter shoulder frost!
export function applyAsphaltWeatherShader(
  material: THREE.MeshStandardMaterial,
  seasonRef?: SeasonUniformRef,
  wetnessRef?: WetnessUniformRef
): void {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uSeason = seasonRef ? seasonRef.uSeason : { value: 0 };
    shader.uniforms.uWetness = wetnessRef ? wetnessRef.uWetness : { value: 0 };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `
        #include <common>
        varying vec2 vRoadUv;
        varying vec3 vRoadWorldPos;
        `
      )
      .replace(
        '#include <uv_vertex>',
        `
        #include <uv_vertex>
        vRoadUv = uv;
        `
      )
      .replace(
        '#include <worldpos_vertex>',
        `
        #include <worldpos_vertex>
        vRoadWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        `
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `
        #include <common>
        uniform float uSeason;
        uniform float uWetness;
        varying vec2 vRoadUv;
        varying vec3 vRoadWorldPos;
        `
      )
      .replace(
        '#include <color_fragment>',
        `
        #include <color_fragment>
        // Subtle worn wheel-track patina + macro asphalt breakup
        float trackDist = min(abs(vRoadUv.x - 0.30), abs(vRoadUv.x - 0.70));
        float tireTrack = 1.0 - smoothstep(0.0, 0.14, trackDist);
        float roadPatch = sin(vRoadWorldPos.x * 0.04) * cos(vRoadWorldPos.z * 0.035) * 0.5 + 0.5;
        diffuseColor.rgb *= mix(1.04, 0.88, tireTrack * 0.45 + roadPatch * 0.18);

        // Darken asphalt realistically when wet from rain!
        float rainAmt = uWetness * (1.0 - uSeason * 0.75);
        diffuseColor.rgb *= mix(1.0, 0.58, rainAmt);

        // Subtle winter frost/snow accumulation near road edges & shoulders!
        float edge = smoothstep(0.28, 0.48, abs(vRoadUv.x - 0.5));
        float frostNoise = sin(vRoadWorldPos.x * 0.18 + vRoadWorldPos.z * 0.15) * 0.5 + 0.5;
        float frost = uSeason * clamp(edge * 0.82 + frostNoise * 0.18, 0.0, 0.88);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.82, 0.87, 0.92), frost * 0.65);
        `
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `
        #include <roughnessmap_fragment>
        float trackR = 1.0 - smoothstep(0.0, 0.14, min(abs(vRoadUv.x - 0.30), abs(vRoadUv.x - 0.70)));
        roughnessFactor = mix(roughnessFactor, 0.20, uWetness * (0.65 + trackR * 0.32) * (1.0 - uSeason * 0.7));
        `
      );
  };
}

export interface WindUniformRef {
  uTime: { value: number };
  uStrength: { value: number };
}

// High-FPS botanical foliage shader (works on BOTH MeshLambertMaterial & MeshStandardMaterial!)
// Adds wind sway, vertical AO, realistic sunlit subsurface translucency, and winter frost dusting.
export function applyWindSwayShader(
  material: THREE.MeshLambertMaterial | THREE.MeshStandardMaterial,
  windRef: WindUniformRef,
  swayStrength = 0.28,
  heightStart = 0.0,
  heightScale = 2.0,
  tipWarmth = 0.0,
  seasonRef?: SeasonUniformRef
): void {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = windRef.uTime;
    shader.uniforms.uWindStrength = windRef.uStrength;
    shader.uniforms.uSway = { value: swayStrength };
    shader.uniforms.uHStart = { value: heightStart };
    shader.uniforms.uHScale = { value: heightScale };
    shader.uniforms.uTipWarmth = { value: tipWarmth };
    shader.uniforms.uSeason = seasonRef ? seasonRef.uSeason : { value: 0 };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `
        #include <common>
        uniform float uWindTime;
        uniform float uWindStrength;
        uniform float uSway;
        uniform float uHStart;
        uniform float uHScale;
        varying float vTipMask;
        `
      )
      .replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        float hMask = clamp((transformed.y - uHStart) / uHScale, 0.0, 1.0);
        vTipMask = hMask;
        vec3 instOrigin = vec3(0.0);
        #ifdef USE_INSTANCING
          instOrigin = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
        #endif
        float gustSpeed = mix(1.55, 4.2, clamp((uWindStrength - 1.0) * 0.35, 0.0, 1.0));
        float gust = sin(uWindTime * gustSpeed + instOrigin.x * 0.045 + instOrigin.z * 0.032) + 0.35 * cos(uWindTime * gustSpeed * 1.7 + instOrigin.z * 0.06);
        float bend = hMask * hMask * uSway * uWindStrength;
        transformed.x += gust * bend;
        transformed.z += gust * bend * 0.56;
        `
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `
        #include <common>
        uniform float uTipWarmth;
        uniform float uSeason;
        varying float vTipMask;
        `
      )
      .replace(
        '#include <color_fragment>',
        `
        #include <color_fragment>
        // Natural crown-to-base ambient occlusion + warm sunlit chlorophyll translucency
        float ao = mix(0.52, 1.14, vTipMask);
        diffuseColor.rgb *= ao;
        if (uTipWarmth > 0.001) {
          diffuseColor.rgb += vec3(0.13, 0.16, 0.025) * vTipMask * vTipMask * uTipWarmth * (1.0 - uSeason * 0.85);
        }
        // Crisp Nordic frost & snow dusting on pine boughs and birch leaves in winter
        float frostAmt = uSeason * smoothstep(0.16, 0.90, vTipMask) * 0.74;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.87, 0.91, 0.96), frostAmt);
        `
      );
  };
}
