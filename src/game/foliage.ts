import * as THREE from 'three';
import {
  WORLD_SIZE_X,
  WORLD_SIZE_Z,
  WORLD_HALF_X,
  WORLD_HALF_Z,
  WATER_LEVEL,
  LANDMARKS,
  DIRT_ROADS,
  SUN_RAY_HIGHWAYS,
  getTerrainHeight,
  getHighwayDistance,
  getDirtRoadDistance,
  isOnRoadOrClearance,
  isInsideShop,
  isRoadOrPadFast,
  fbm2D,
} from './worldLayout';
import { ProceduralTexturePack } from './textures';
import { applyWindSwayShader, SeasonUniformRef, WindUniformRef } from './shaders';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function mergeGeometries(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let totalVerts = 0;
  let totalIdx = 0;
  for (const g of list) {
    totalVerts += g.attributes.position.count;
    totalIdx += g.index ? g.index.count : g.attributes.position.count;
  }
  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const indices = new Uint32Array(totalIdx);

  let vOff = 0;
  let iOff = 0;
  for (const g of list) {
    const p = g.attributes.position;
    const n = g.attributes.normal;
    const u = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      positions[(vOff + i) * 3] = p.getX(i);
      positions[(vOff + i) * 3 + 1] = p.getY(i);
      positions[(vOff + i) * 3 + 2] = p.getZ(i);
      normals[(vOff + i) * 3] = n.getX(i);
      normals[(vOff + i) * 3 + 1] = n.getY(i);
      normals[(vOff + i) * 3 + 2] = n.getZ(i);
      uvs[(vOff + i) * 2] = u.getX(i);
      uvs[(vOff + i) * 2 + 1] = u.getY(i);
    }
    if (g.index) {
      for (let i = 0; i < g.index.count; i++) indices[iOff + i] = g.index.getX(i) + vOff;
      iOff += g.index.count;
    } else {
      for (let i = 0; i < p.count; i++) indices[iOff + i] = vOff + i;
      iOff += p.count;
    }
    vOff += p.count;
    g.dispose();
  }

  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  out.setIndex(new THREE.BufferAttribute(indices, 1));
  return out;
}

function createCrossedFoliageGeo(
  width: number,
  height: number,
  yBase: number,
  planes: 2 | 3 = 2,
  tilt = 0.2
): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const angles = planes === 2 ? [0, Math.PI / 2] : [0, Math.PI / 3, (Math.PI * 2) / 3];
  let vOffset = 0;

  angles.forEach((ang, idx) => {
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const hw = width * 0.5;
    const tShift = (idx - (planes - 1) * 0.5) * tilt;
    positions.push(
      -ca * hw, yBase, -sa * hw,
      ca * hw, yBase, sa * hw,
      ca * hw + tShift, yBase + height, sa * hw,
      -ca * hw + tShift, yBase + height, -sa * hw
    );
    for (let k = 0; k < 4; k++) normals.push(-sa * 0.3, 0.9, ca * 0.3);
    uvs.push(0, 0, 1, 0, 1, 1, 0, 1);
    indices.push(vOffset, vOffset + 1, vOffset + 2, vOffset, vOffset + 2, vOffset + 3);
    vOffset += 4;
  });

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

function createBranchWhorlGeo(radius: number, y: number, droop = 0.65): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const blades = 4;
  let vOff = 0;

  for (let i = 0; i < blades; i++) {
    const a = (i / blades) * Math.PI * 2 + y * 0.7;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const px = -sa * radius * 0.56;
    const pz = ca * radius * 0.56;
    const ox = ca * radius;
    const oz = sa * radius;
    positions.push(
      px, y + 0.14, pz,
      -px, y + 0.14, -pz,
      ox - px * 0.72, y - droop, oz - pz * 0.72,
      ox + px * 0.72, y - droop, oz + pz * 0.72
    );
    for (let k = 0; k < 4; k++) normals.push(ca * 0.25, 0.94, sa * 0.25);
    uvs.push(0.14, 0.05, 0.86, 0.05, 0.92, 0.98, 0.08, 0.98);
    indices.push(vOff, vOff + 1, vOff + 2, vOff, vOff + 2, vOff + 3);
    vOff += 4;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

export interface FoliageSystem {
  group: THREE.Group;
  updateDynamicGrass: (px: number, pz: number, force?: boolean) => void;
  updateChunkLOD: (camX: number, camZ: number, qualityScale?: number) => void;
  setGrassVisible: (visible: boolean) => void;
  setSeasonWinter: (winter: boolean) => void;
  dispose: () => void;
}

interface Placement {
  x: number;
  y: number;
  z: number;
  s: number;
  r: number;
  tint: number;
}

interface RockPlacement {
  x: number;
  y: number;
  z: number;
  sx: number;
  sy: number;
  sz: number;
  r: number;
}

export function buildFoliage(
  texPack: ProceduralTexturePack,
  windRef: WindUniformRef,
  seasonRef?: SeasonUniformRef
): FoliageSystem {
  const group = new THREE.Group();
  const rng = mulberry32(197409);
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();

  // Finer 10×8 chunk grid (~760×700m per chunk) for crisp distance LOD culling!
  const CHUNKS_X = 10;
  const CHUNKS_Z = 8;
  const numChunks = CHUNKS_X * CHUNKS_Z;
  const chunkIndex = (x: number, z: number) => {
    const cx = Math.max(0, Math.min(CHUNKS_X - 1, Math.floor(((x + WORLD_HALF_X) / WORLD_SIZE_X) * CHUNKS_X)));
    const cz = Math.max(0, Math.min(CHUNKS_Z - 1, Math.floor(((z + WORLD_HALF_Z) / WORLD_SIZE_Z) * CHUNKS_Z)));
    return cz * CHUNKS_X + cx;
  };
  const chunkCenters: Array<{ x: number; z: number }> = [];
  for (let cz = 0; cz < CHUNKS_Z; cz++) {
    for (let cx = 0; cx < CHUNKS_X; cx++) {
      chunkCenters.push({
        x: -WORLD_HALF_X + ((cx + 0.5) / CHUNKS_X) * WORLD_SIZE_X,
        z: -WORLD_HALF_Z + ((cz + 0.5) / CHUNKS_Z) * WORLD_SIZE_Z,
      });
    }
  }

  const pineChunks: Placement[][] = Array.from({ length: numChunks }, () => []);
  const birchChunks: Placement[][] = Array.from({ length: numChunks }, () => []);
  const grassChunks: Placement[][] = Array.from({ length: numChunks }, () => []);
  const rockChunks: RockPlacement[][] = Array.from({ length: numChunks }, () => []);

  let pineTotal = 0;
  let birchTotal = 0;

  for (let i = 0; i < 26000; i++) {
    const x = (rng() - 0.5) * (WORLD_SIZE_X - 200);
    const z = (rng() - 0.5) * (WORLD_SIZE_Z - 200);
    const h = getTerrainHeight(x, z);
    if (h < WATER_LEVEL + 1.1) continue;
    if (isOnRoadOrClearance(x, z, 6.2)) continue;

    const forestDensity = fbm2D(x * 0.0024 + 4.1, z * 0.0024 - 2.3, 2);
    if (forestDensity < 0.34 && rng() > 0.35) continue;

    const scale = 0.86 + rng() * 0.86;
    const rot = rng() * Math.PI * 2;
    const nearRoad = getDirtRoadDistance(x, z).dist < 48 || getHighwayDistance(x, z).dist < 42;
    const nearWater = h < WATER_LEVEL + 6.0;
    const ci = chunkIndex(x, z);

    if ((nearRoad || nearWater || rng() < 0.27) && birchTotal < 1650) {
      birchChunks[ci].push({ x, y: h - 0.14, z, s: 0.9 + rng() * 0.62, r: rot, tint: rng() });
      birchTotal++;
    } else if (pineTotal < 4600) {
      pineChunks[ci].push({ x, y: h - 0.18, z, s: scale, r: rot, tint: rng() });
      pineTotal++;
    }
  }

  for (let i = 0; i < 420; i++) {
    const x = (rng() - 0.5) * (WORLD_SIZE_X - 360);
    const z = (rng() - 0.5) * (WORLD_SIZE_Z - 360);
    const h = getTerrainHeight(x, z);
    if (h < WATER_LEVEL - 0.6) continue;
    if (isOnRoadOrClearance(x, z, 5.0)) continue;
    const base = 1.1 + rng() * 3.1;
    rockChunks[chunkIndex(x, z)].push({
      x,
      y: h + base * 0.08,
      z,
      sx: base * (0.85 + rng() * 0.65),
      sy: base * (0.55 + rng() * 0.55),
      sz: base * (0.85 + rng() * 0.65),
      r: rng() * Math.PI * 2,
    });
  }

  // ---- 100% STATIC WORLD-ANCHORED GRASS (NEVER updates or swims while driving!) ----
  const tryAddGrass = (x: number, z: number) => {
    if (x < -WORLD_HALF_X + 60 || x > WORLD_HALF_X - 60 || z < -WORLD_HALF_Z + 60 || z > WORLD_HALF_Z - 60) return;
    if (isInsideShop(x, z)) return;
    if (isRoadOrPadFast(x, z)) return;
    const h = getTerrainHeight(x, z);
    if (h < WATER_LEVEL + 0.5) return;
    grassChunks[chunkIndex(x, z)].push({
      x,
      y: h - 0.06,
      z,
      s: 0.78 + rng() * 0.9,
      r: rng() * Math.PI * 2,
      tint: rng(),
    });
  };

  // Rich fixed grass meadows around every landmark
  LANDMARKS.forEach((lm) => {
    const count = lm.kind === 'shop' || lm.kind === 'homestead' || lm.kind === 'apartments' ? 210 : 95;
    for (let i = 0; i < count; i++) {
      const ang = rng() * Math.PI * 2;
      const dist = lm.flatRadius * 0.55 + rng() * 90;
      tryAddGrass(lm.x + Math.cos(ang) * dist, lm.z + Math.sin(ang) * dist);
    }
  });

  // Fixed grass verges along all dirt roads
  DIRT_ROADS.forEach((road) => {
    for (let i = 0; i < road.points.length; i += 2) {
      const p = road.points[i];
      for (let k = 0; k < 2; k++) {
        const ang = rng() * Math.PI * 2;
        const r = 9 + rng() * 26;
        tryAddGrass(p.x + Math.cos(ang) * r, p.z + Math.sin(ang) * r);
      }
    }
  });

  // Fixed grass tufts lining the 8 radial sun-ray highways
  SUN_RAY_HIGHWAYS.forEach((ray) => {
    const dx = ray.end.x - ray.start.x;
    const dz = ray.end.z - ray.start.z;
    const len = Math.hypot(dx, dz) || 1;
    const nx = -dz / len;
    const nz = dx / len;
    for (let k = 0; k < 56; k++) {
      const f = k / 55;
      const side = k % 2 === 0 ? 1 : -1;
      const off = ray.halfWidth + 5.5 + rng() * 20;
      tryAddGrass(ray.start.x + dx * f + nx * side * off, ray.start.z + dz * f + nz * side * off);
    }
  });

  // ---- ORGANIC NORDIC SCOTS PINE (broad asymmetric feathery crowns — NOT stiff New Year cone trees!) ----
  const pineTrunkGeo = new THREE.CylinderGeometry(0.14, 0.44, 10.6, 7);
  pineTrunkGeo.translate(0, 5.3, 0);
  const pineTrunkMat = new THREE.MeshLambertMaterial({ map: texPack.barkPine });
  const makeCluster = (ox: number, oy: number, oz: number, r: number, sy = 0.62) => {
    const g = new THREE.DodecahedronGeometry(r, 1);
    g.scale(1.18, sy, 1.06);
    g.translate(ox, oy, oz);
    return g;
  };
  const pineCrownGeo = mergeGeometries([
    makeCluster(0.0, 9.8, 0.0, 3.1, 0.56),
    makeCluster(1.8, 8.7, 0.9, 2.35, 0.54),
    makeCluster(-1.6, 8.4, -0.8, 2.45, 0.52),
    makeCluster(-0.4, 7.6, 1.75, 2.1, 0.5),
    makeCluster(1.1, 7.2, -1.65, 2.0, 0.5),
    createCrossedFoliageGeo(4.8, 3.2, 7.4, 3, 0.25),
  ]);
  const pineFoliageMat = new THREE.MeshLambertMaterial({
    color: 0x3f6440,
    map: texPack.pineBoughAlpha,
    alphaTest: 0.22,
    side: THREE.DoubleSide,
  });
  applyWindSwayShader(pineFoliageMat, windRef, 0.24, 3.0, 9.0, 0.3, seasonRef);
  geometries.push(pineTrunkGeo, pineCrownGeo);
  materials.push(pineTrunkMat, pineFoliageMat);

  interface ChunkLODEntry {
    cx: number;
    cz: number;
    pTrunks?: THREE.InstancedMesh;
    pCrown?: THREE.InstancedMesh;
    pineFull: number;
    bTrunks?: THREE.InstancedMesh;
    bCrown?: THREE.InstancedMesh;
    birchFull: number;
    grass?: THREE.InstancedMesh;
    rocks?: THREE.InstancedMesh;
    state: -1 | 0 | 1 | 2; // 0 = hidden, 1 = sparse far pines only, 2 = full chunk
  }
  const lodChunks: ChunkLODEntry[] = chunkCenters.map((pt) => ({
    cx: pt.x,
    cz: pt.z,
    pineFull: 0,
    birchFull: 0,
    state: -1,
  }));

  for (let c = 0; c < numChunks; c++) {
    const list = pineChunks[c];
    if (list.length === 0) continue;
    const pTrunks = new THREE.InstancedMesh(pineTrunkGeo, pineTrunkMat, list.length);
    const pCrown = new THREE.InstancedMesh(pineCrownGeo, pineFoliageMat, list.length);
    pTrunks.castShadow = false;
    pCrown.castShadow = false;
    list.forEach((p, i) => {
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(0, p.r, 0);
      dummy.scale.set(p.s, p.s * (0.88 + p.tint * 0.28), p.s);
      dummy.updateMatrix();
      pTrunks.setMatrixAt(i, dummy.matrix);
      pCrown.setMatrixAt(i, dummy.matrix);
      col.setHSL(0.27 + (p.tint - 0.5) * 0.055, 0.25 + p.tint * 0.14, 0.76 + p.tint * 0.26);
      pCrown.setColorAt(i, col);
    });
    pTrunks.instanceMatrix.needsUpdate = true;
    pCrown.instanceMatrix.needsUpdate = true;
    if (pCrown.instanceColor) pCrown.instanceColor.needsUpdate = true;
    pTrunks.matrixAutoUpdate = false;
    pCrown.matrixAutoUpdate = false;
    pTrunks.updateMatrix();
    pCrown.updateMatrix();
    pTrunks.computeBoundingSphere();
    pCrown.computeBoundingSphere();
    group.add(pTrunks, pCrown);
    lodChunks[c].pTrunks = pTrunks;
    lodChunks[c].pCrown = pCrown;
    lodChunks[c].pineFull = list.length;
  }

  // ---- MERGED LUSH 3-CLUSTER BOTANICAL SILVER BIRCH ----
  const bTrunkGeo = new THREE.CylinderGeometry(0.09, 0.26, 7.8, 6);
  bTrunkGeo.translate(0, 3.9, 0);
  const bTrunkMat = new THREE.MeshLambertMaterial({ map: texPack.barkBirch });
  const bCrownGeo = mergeGeometries([
    createCrossedFoliageGeo(5.6, 5.0, 3.2, 3, 0.34),
    createCrossedFoliageGeo(4.8, 4.6, 5.1, 3, 0.28),
    createCrossedFoliageGeo(3.4, 3.4, 6.8, 2, 0.22),
  ]);
  const birchLeafMat = new THREE.MeshLambertMaterial({
    map: texPack.birchLeafAlpha,
    alphaTest: 0.38,
    side: THREE.DoubleSide,
  });
  applyWindSwayShader(birchLeafMat, windRef, 0.32, 3.0, 7.0, 0.48, seasonRef);
  geometries.push(bTrunkGeo, bCrownGeo);
  materials.push(bTrunkMat, birchLeafMat);

  for (let c = 0; c < numChunks; c++) {
    const list = birchChunks[c];
    if (list.length === 0) continue;
    const bTrunks = new THREE.InstancedMesh(bTrunkGeo, bTrunkMat, list.length);
    const bCrown = new THREE.InstancedMesh(bCrownGeo, birchLeafMat, list.length);
    bTrunks.castShadow = false;
    bCrown.castShadow = false;
    list.forEach((p, i) => {
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set((p.tint - 0.5) * 0.05, p.r, (p.tint - 0.5) * 0.05);
      dummy.scale.set(p.s, p.s * (0.9 + p.tint * 0.24), p.s);
      dummy.updateMatrix();
      bTrunks.setMatrixAt(i, dummy.matrix);
      bCrown.setMatrixAt(i, dummy.matrix);
      col.setHSL(0.2 + (p.tint - 0.5) * 0.07, 0.28, 0.8 + p.tint * 0.22);
      bCrown.setColorAt(i, col);
    });
    bTrunks.instanceMatrix.needsUpdate = true;
    bCrown.instanceMatrix.needsUpdate = true;
    if (bCrown.instanceColor) bCrown.instanceColor.needsUpdate = true;
    bTrunks.matrixAutoUpdate = false;
    bCrown.matrixAutoUpdate = false;
    bTrunks.updateMatrix();
    bCrown.updateMatrix();
    bTrunks.computeBoundingSphere();
    bCrown.computeBoundingSphere();
    group.add(bTrunks, bCrown);
    lodChunks[c].bTrunks = bTrunks;
    lodChunks[c].bCrown = bCrown;
    lodChunks[c].birchFull = list.length;
  }

  // ---- STATIC FRUSTUM-CULLED GRASS MESHES (ZERO runtime regeneration!) ----
  const grassClusterGeo = createCrossedFoliageGeo(1.42, 0.92, 0.0, 2, 0.06);
  const grassMat = new THREE.MeshLambertMaterial({
    map: texPack.grassBladeAlpha,
    alphaTest: 0.36,
    side: THREE.DoubleSide,
  });
  applyWindSwayShader(grassMat, windRef, 0.16, 0.0, 0.92, 0.65, seasonRef);
  geometries.push(grassClusterGeo);
  materials.push(grassMat);

  let grassEnabled = true;
  let isWinter = false;
  const grassMeshes: THREE.InstancedMesh[] = [];
  for (let c = 0; c < numChunks; c++) {
    const list = grassChunks[c];
    if (list.length === 0) continue;
    const gm = new THREE.InstancedMesh(grassClusterGeo, grassMat, list.length);
    gm.castShadow = false;
    gm.receiveShadow = false;
    list.forEach((p, i) => {
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(0, p.r, 0);
      dummy.scale.set(p.s * (0.95 + p.tint * 0.3), p.s * (0.72 + p.tint * 0.6), p.s);
      dummy.updateMatrix();
      gm.setMatrixAt(i, dummy.matrix);
      col.setHSL(0.2 + (p.tint - 0.5) * 0.06, 0.25 + p.tint * 0.14, 0.74 + p.tint * 0.24);
      gm.setColorAt(i, col);
    });
    gm.instanceMatrix.needsUpdate = true;
    if (gm.instanceColor) gm.instanceColor.needsUpdate = true;
    gm.matrixAutoUpdate = false;
    gm.updateMatrix();
    gm.computeBoundingSphere();
    group.add(gm);
    grassMeshes.push(gm);
    lodChunks[c].grass = gm;
  }

  // ---- Frustum-culled Granite Boulder Chunks ----
  const rockGeo = new THREE.DodecahedronGeometry(1, 0);
  const rockMat = new THREE.MeshLambertMaterial({ map: texPack.rock, flatShading: true });
  geometries.push(rockGeo);
  materials.push(rockMat);

  for (let c = 0; c < numChunks; c++) {
    const list = rockChunks[c];
    if (list.length === 0) continue;
    const rockMesh = new THREE.InstancedMesh(rockGeo, rockMat, list.length);
    rockMesh.castShadow = false;
    rockMesh.receiveShadow = true;
    list.forEach((p, i) => {
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(rng() * 0.4, p.r, rng() * 0.4);
      dummy.scale.set(p.sx, p.sy, p.sz);
      dummy.updateMatrix();
      rockMesh.setMatrixAt(i, dummy.matrix);
      const tone = 0.72 + rng() * 0.3;
      col.setRGB(tone, tone * 1.01, tone * 0.97);
      rockMesh.setColorAt(i, col);
    });
    rockMesh.instanceMatrix.needsUpdate = true;
    if (rockMesh.instanceColor) rockMesh.instanceColor.needsUpdate = true;
    rockMesh.matrixAutoUpdate = false;
    rockMesh.updateMatrix();
    rockMesh.computeBoundingSphere();
    group.add(rockMesh);
    lodChunks[c].rocks = rockMesh;
  }

  let lastCamX = 1e9;
  let lastCamZ = 1e9;
  let lastScale = -1;

  const updateChunkLOD = (camX: number, camZ: number, qualityScale = 1) => {
    // Only re-evaluate when camera moves >24m or quality preset changes!
    if (Math.hypot(camX - lastCamX, camZ - lastCamZ) < 24 && qualityScale === lastScale) return;
    lastCamX = camX;
    lastCamZ = camZ;
    lastScale = qualityScale;

    const fullSq = (820 * qualityScale) ** 2;
    const farSq = (1480 * qualityScale) ** 2;

    for (let i = 0; i < lodChunks.length; i++) {
      const ch = lodChunks[i];
      const dx = ch.cx - camX;
      const dz = ch.cz - camZ;
      const dSq = dx * dx + dz * dz;
      const targetState: 0 | 1 | 2 = dSq <= fullSq ? 2 : dSq <= farSq ? 1 : 0;
      if (targetState === ch.state) continue;
      ch.state = targetState;

      if (targetState === 0) {
        if (ch.pTrunks) ch.pTrunks.visible = false;
        if (ch.pCrown) ch.pCrown.visible = false;
        if (ch.bTrunks) ch.bTrunks.visible = false;
        if (ch.bCrown) ch.bCrown.visible = false;
        if (ch.grass) ch.grass.visible = false;
        if (ch.rocks) ch.rocks.visible = false;
      } else if (targetState === 1) {
        // Distant chunk: light sparse silhouette load (only ~28% of pines, no birches/grass/rocks)!
        const sparse = Math.max(1, Math.floor(ch.pineFull * 0.28));
        if (ch.pTrunks) {
          ch.pTrunks.visible = true;
          ch.pTrunks.count = sparse;
        }
        if (ch.pCrown) {
          ch.pCrown.visible = true;
          ch.pCrown.count = sparse;
        }
        if (ch.bTrunks) ch.bTrunks.visible = false;
        if (ch.bCrown) ch.bCrown.visible = false;
        if (ch.grass) ch.grass.visible = false;
        if (ch.rocks) ch.rocks.visible = false;
      } else {
        // Nearby chunk: full lush Finnish forest detail!
        if (ch.pTrunks) {
          ch.pTrunks.visible = true;
          ch.pTrunks.count = ch.pineFull;
        }
        if (ch.pCrown) {
          ch.pCrown.visible = true;
          ch.pCrown.count = ch.pineFull;
        }
        if (ch.bTrunks) {
          ch.bTrunks.visible = true;
          ch.bTrunks.count = ch.birchFull;
        }
        if (ch.bCrown) {
          ch.bCrown.visible = true;
          ch.bCrown.count = ch.birchFull;
        }
        if (ch.grass) ch.grass.visible = grassEnabled && !isWinter;
        if (ch.rocks) ch.rocks.visible = true;
      }
    }
  };

  return {
    group,
    updateDynamicGrass: () => {
      // Intentionally static: grass stays world-anchored and NEVER updates/swims while driving!
    },
    updateChunkLOD,
    setGrassVisible: (visible: boolean) => {
      grassEnabled = visible;
      if (!visible || isWinter) {
        grassMeshes.forEach((gm) => {
          gm.visible = false;
        });
      }
      lastScale = -1; // refresh chunk grass states
    },
    setSeasonWinter: (winter: boolean) => {
      isWinter = winter;
      if (winter) {
        grassMeshes.forEach((gm) => {
          gm.visible = false;
        });
      }
      lastScale = -1; // refresh chunk grass states on summer return
    },
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
