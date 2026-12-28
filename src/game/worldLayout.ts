import { SurfaceType, VehicleKind } from './types';

// HUGE expanded Finnish countryside, mountain wilderness & twin-airport sky (12.0 km × 9.0 km = 108 km²!)
export const WORLD_SIZE_X = 12000;
export const WORLD_SIZE_Z = 9000;
export const WORLD_HALF_X = WORLD_SIZE_X / 2;
export const WORLD_HALF_Z = WORLD_SIZE_Z / 2;
export const WATER_LEVEL = -1.8;

// Massive stretched oval Ring Highway (~10.9 km circumference!)
export const HIGHWAY_RX = 2050;
export const HIGHWAY_RZ = 1360;
export const HIGHWAY_HALF_WIDTH = 8.4;
export const HIGHWAY_SHOULDER_WIDTH = 13.6;
export const DIRT_HALF_WIDTH = 4.4;
export const DIRT_SHOULDER_WIDTH = 7.2;

export interface Vec2 {
  x: number;
  z: number;
}

export interface PolylineRoad {
  id: string;
  points: Vec2[];
  halfWidth: number;
  shoulderWidth: number;
  type: 'asphalt' | 'gravel';
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface LandmarkSpec {
  id: string;
  name: string;
  kind:
    | 'homestead'
    | 'garage'
    | 'shop'
    | 'psk'
    | 'gas'
    | 'repair'
    | 'apartments'
    | 'sauna'
    | 'farm'
    | 'sawmill'
    | 'cottage'
    | 'grandma'
    | 'lighthouse'
    | 'lake_cabin'
    | 'quarry'
    | 'east_cabin'
    | 'north_outpost'
    | 'west_outpost'
    | 'south_pier'
    | 'bus_stop'
    | 'mosque'
    | 'speedway'
    | 'airport'
    | 'boxing'
    | 'lookout'
    | 'pub';
  x: number;
  z: number;
  rotation: number;
  flatRadius: number;
  padHeight: number;
}

export interface VehicleSpawnSpec {
  id: string;
  name: string;
  kind: VehicleKind;
  x: number;
  z: number;
  heading: number;
  color: string;
}

export interface CollisionBox {
  x: number;
  z: number;
  hw: number; // half width X
  hd: number; // half depth Z
}

function hash2(ix: number, iz: number): number {
  let n = Math.imul(ix, 374761393) + Math.imul(iz, 668265263);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function noise2D(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

export function fbm2D(x: number, z: number, octaves = 4): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += noise2D(x * freq, z * freq) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.02;
  }
  return sum / norm;
}

// Organic stretched oval Ring Highway
export function getHighwayPoint(angle: number): Vec2 {
  const wobbleX = Math.sin(angle * 3.0 + 0.5) * 95 + Math.cos(angle * 2.0 - 0.8) * 62;
  const wobbleZ = Math.cos(angle * 3.0 - 0.4) * 78 + Math.sin(angle * 4.0 + 0.9) * 44;
  return {
    x: Math.cos(angle) * HIGHWAY_RX + wobbleX,
    z: Math.sin(angle) * HIGHWAY_RZ + wobbleZ,
  };
}

export function buildHighwayPoints(segments = 320): Vec2[] {
  const pts: Vec2[] = [];
  for (let i = 0; i < segments; i++) {
    pts.push(getHighwayPoint((i / segments) * Math.PI * 2));
  }
  return pts;
}

export const HIGHWAY_POINTS = buildHighwayPoints(320);

// 8 Radial SUN-RAY HIGHWAYS radiating outward from the Ring Highway like sunbeams!
export interface SunRayHighway {
  id: string;
  angle: number;
  start: Vec2;
  end: Vec2;
  halfWidth: number;
}

export const SUN_RAY_HIGHWAYS: SunRayHighway[] = [
  { angle: 0, id: 'ray_e', start: getHighwayPoint(0), end: { x: 3560, z: -155 }, halfWidth: 7.4 },
  { angle: 0.42, id: 'ray_se', start: getHighwayPoint(0.42), end: { x: 3320, z: 1220 }, halfWidth: 7.0 },
  { angle: Math.PI * 0.5, id: 'ray_s', start: getHighwayPoint(Math.PI * 0.5), end: { x: 80, z: 2560 }, halfWidth: 7.4 },
  { angle: Math.PI * 0.78, id: 'ray_sw', start: getHighwayPoint(Math.PI * 0.78), end: { x: -2920, z: 1920 }, halfWidth: 7.0 },
  { angle: Math.PI, id: 'ray_w', start: getHighwayPoint(Math.PI), end: { x: -3560, z: 140 }, halfWidth: 7.4 },
  { angle: -Math.PI * 0.76, id: 'ray_nw', start: getHighwayPoint(-Math.PI * 0.76), end: { x: -2860, z: -1880 }, halfWidth: 7.0 },
  { angle: -Math.PI * 0.48, id: 'ray_n', start: getHighwayPoint(-Math.PI * 0.48), end: { x: 220, z: -2580 }, halfWidth: 7.4 },
  { angle: -0.34, id: 'ray_ne', start: getHighwayPoint(-0.34), end: { x: 3260, z: -1480 }, halfWidth: 7.0 },
];

export const BOAT_SPAWN = { x: -348, z: -182, heading: -Math.PI * 0.5 };

// Dedicated separate Kesäjärvi Speedway racing circuit far outside the city!
export const RACE_TRACK = {
  cx: -1900,
  cz: 1120,
  rx: 270,
  rz: 175,
  halfWidth: 11.5,
  baseY: 6.2,
};

export function getRaceTrackPoint(angle: number): { x: number; z: number; tx: number; tz: number } {
  const x = RACE_TRACK.cx + Math.cos(angle) * RACE_TRACK.rx;
  const z = RACE_TRACK.cz + Math.sin(angle) * RACE_TRACK.rz;
  const tx = -Math.sin(angle) * RACE_TRACK.rx;
  const tz = Math.cos(angle) * RACE_TRACK.rz;
  const len = Math.hypot(tx, tz) || 1;
  return { x, z, tx: tx / len, tz: tz / len };
}

export function getRaceTrackDistance(x: number, z: number): number {
  const ang = Math.atan2((z - RACE_TRACK.cz) / RACE_TRACK.rz, (x - RACE_TRACK.cx) / RACE_TRACK.rx);
  const pt = getRaceTrackPoint(ang);
  return Math.hypot(x - pt.x, z - pt.z);
}

// ---- TWO HUGE FLAT ELEVATED AIRPORTS ON TOP OF THE LAND ----
export interface HangarSpec {
  id: string;
  label: string;
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  facingZ: 1 | -1; // +1 opens south toward runway, -1 opens north toward runway
}

export interface AirportSpec {
  id: 'efkj' | 'efva';
  code: string;
  name: string;
  cx: number;
  cz: number;
  baseY: number;
  runwayLen: number;
  runwayWidth: number;
  apronSide: 1 | -1; // +1 apron south of runway, -1 apron north of runway
  padHalfX: number;
  padHalfZ: number;
  hangars: HangarSpec[];
  towerX: number;
  towerZ: number;
  terminalX: number;
  terminalZ: number;
}

export const AIRPORTS: AirportSpec[] = [
  {
    id: 'efkj',
    code: 'EFKJ',
    name: 'Kesäjärvi Regional Airport',
    cx: -3650,
    cz: -1450,
    baseY: 11.0,
    runwayLen: 780,
    runwayWidth: 38,
    apronSide: 1,
    padHalfX: 465,
    padHalfZ: 145,
    hangars: [
      { id: 'efkj_h1', label: 'H1', x: -3780, z: -1355, w: 26, d: 24, h: 10.5, facingZ: -1 },
      { id: 'efkj_h2', label: 'H2', x: -3740, z: -1355, w: 26, d: 24, h: 10.5, facingZ: -1 },
      { id: 'efkj_h3', label: 'H3', x: -3700, z: -1355, w: 26, d: 24, h: 10.5, facingZ: -1 },
    ],
    towerX: -3590,
    towerZ: -1360,
    terminalX: -3628,
    terminalZ: -1356,
  },
  {
    id: 'efva',
    code: 'EFVA',
    name: 'Vuori Alpine Airfield',
    cx: 3850,
    cz: 1450,
    baseY: 14.5,
    runwayLen: 780,
    runwayWidth: 38,
    apronSide: -1,
    padHalfX: 465,
    padHalfZ: 145,
    hangars: [
      { id: 'efva_h1', label: 'H1', x: 3740, z: 1355, w: 30, d: 28, h: 12.0, facingZ: 1 },
      { id: 'efva_h2', label: 'H2', x: 3790, z: 1355, w: 34, d: 30, h: 12.5, facingZ: 1 },
    ],
    towerX: 3910,
    towerZ: 1360,
    terminalX: 3868,
    terminalZ: 1356,
  },
];

export function isOnAirportRunway(x: number, z: number, margin = 0): AirportSpec | null {
  for (const ap of AIRPORTS) {
    if (
      Math.abs(x - ap.cx) <= ap.runwayLen * 0.5 + margin &&
      Math.abs(z - ap.cz) <= ap.runwayWidth * 0.5 + margin
    ) {
      return ap;
    }
  }
  return null;
}

export function isOnAirportPad(x: number, z: number, extraMargin = 0): AirportSpec | null {
  for (const ap of AIRPORTS) {
    if (
      Math.abs(x - ap.cx) <= ap.padHalfX + extraMargin &&
      Math.abs(z - ap.cz) <= ap.padHalfZ + extraMargin
    ) {
      return ap;
    }
  }
  return null;
}

// Fun angled wooden/steel car jump ramps placed near Homestead, Highway, PSK & Speedway!
export interface JumpRampSpec {
  id: string;
  x: number;
  z: number;
  heading: number; // direction the ramp climbs toward (+Z local when heading=0)
  width: number;
  length: number;
  height: number;
}

export const JUMP_RAMPS: JumpRampSpec[] = [
  { id: 'ramp_home', x: 470, z: -12, heading: -Math.PI * 0.5, width: 7.5, length: 14, height: 3.8 },
  { id: 'ramp_speedway', x: -1900, z: 945, heading: Math.PI * 0.5, width: 9.0, length: 15, height: 4.4 },
  { id: 'ramp_psk', x: -18, z: -1155, heading: -Math.PI * 0.5, width: 8.0, length: 14, height: 4.0 },
  { id: 'ramp_highway', x: 350, z: -HIGHWAY_RZ, heading: Math.PI * 0.5, width: 8.5, length: 16, height: 4.6 },
];

export function getJumpRampHeightAt(x: number, z: number): { height: number; slope: number } | null {
  for (const r of JUMP_RAMPS) {
    const dx = x - r.x;
    const dz = z - r.z;
    const fx = Math.sin(r.heading);
    const fz = Math.cos(r.heading);
    const rx = Math.cos(r.heading);
    const rz = -Math.sin(r.heading);
    const localAlong = dx * fx + dz * fz;
    const localLat = dx * rx + dz * rz;
    if (Math.abs(localLat) <= r.width * 0.5 && Math.abs(localAlong) <= r.length * 0.5) {
      const t = (localAlong + r.length * 0.5) / r.length; // 0 at lip start, 1 at high launch edge
      const baseY = getTerrainHeight(r.x, r.z);
      return {
        height: baseY + t * r.height,
        slope: r.height / r.length,
      };
    }
  }
  return null;
}

export function getSunRayHighwayDistance(x: number, z: number): { dist: number; halfWidth: number } {
  let bestSq = 1e14;
  let bw = 7.4;
  for (let i = 0; i < SUN_RAY_HIGHWAYS.length; i++) {
    const r = SUN_RAY_HIGHWAYS[i];
    const dSq = distToSegmentSq(x, z, r.start.x, r.start.z, r.end.x, r.end.z);
    if (dSq < bestSq) {
      bestSq = dSq;
      bw = r.halfWidth;
    }
  }
  return { dist: Math.sqrt(bestSq), halfWidth: bw };
}

export function getHighwayHeight(angle: number): number {
  return (
    6.4 +
    Math.sin(angle * 2.0 + 0.4) * 4.0 +
    Math.cos(angle * 3.0 - 0.9) * 2.6 +
    Math.sin(angle * 5.0 + 0.3) * 1.1
  );
}

function distToSegmentSq(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const vx = bx - ax;
  const vz = bz - az;
  const wx = px - ax;
  const wz = pz - az;
  const lenSq = vx * vx + vz * vz;
  if (lenSq < 1e-6) return wx * wx + wz * wz;
  let t = (wx * vx + wz * vz) / lenSq;
  if (t < 0) t = 0;
  else if (t > 1) t = 1;
  const dx = px - (ax + vx * t);
  const dz = pz - (az + vz * t);
  return dx * dx + dz * dz;
}

export function getHighwayDistance(x: number, z: number): { dist: number; angle: number } {
  const n = HIGHWAY_POINTS.length;
  let bestIdx = 0;
  let bestSq = 1e18;
  for (let i = 0; i < n; i += 8) {
    const p = HIGHWAY_POINTS[i];
    const dSq = (x - p.x) * (x - p.x) + (z - p.z) * (z - p.z);
    if (dSq < bestSq) {
      bestSq = dSq;
      bestIdx = i;
    }
  }
  for (let k = -10; k <= 10; k++) {
    const i = (bestIdx + k + n) % n;
    const a = HIGHWAY_POINTS[i];
    const b = HIGHWAY_POINTS[(i + 1) % n];
    const dSq = distToSegmentSq(x, z, a.x, a.z, b.x, b.z);
    if (dSq < bestSq) {
      bestSq = dSq;
      bestIdx = i;
    }
  }
  const bp = HIGHWAY_POINTS[bestIdx];
  return { dist: Math.sqrt(bestSq), angle: Math.atan2(bp.z / HIGHWAY_RZ, bp.x / HIGHWAY_RX) };
}

// Big scenic Nordic Lake + secondary East Backcountry Lake beyond the east mountain pass!
export function getLakeDepthFactor(x: number, z: number): number {
  const cx = -760;
  const cz = 180;
  const warp = (fbm2D(x * 0.0032 + 11.3, z * 0.0032 - 4.7, 2) - 0.5) * 0.45;
  const main = Math.sqrt(((x - cx) / 380) ** 2 + ((z - cz) / 270) ** 2) + warp;
  const cove = Math.sqrt(((x + 480) / 170) ** 2 + ((z + 110) / 185) ** 2) + warp * 0.5;
  const eastPond = Math.sqrt(((x - 3140) / 220) ** 2 + ((z - 320) / 160) ** 2) + warp * 0.4;
  const northTarns = Math.sqrt(((x + 620) / 190) ** 2 + ((z + 1950) / 135) ** 2) + warp * 0.35;
  const d = Math.min(main, cove, eastPond, northTarns);
  return 1 - smoothstep(0.68, 1.08, d);
}

// Stretched rolling Finnish terrain with open drivable ridge passes & wide outer valleys (NOT a bowl!)
export function getRawTerrainHeight(x: number, z: number): number {
  const macro = fbm2D(x * 0.0007 + 4.2, z * 0.0007 + 8.1, 3);
  const mid = fbm2D(x * 0.0024 - 3.1, z * 0.0024 + 2.4, 3);
  const micro = fbm2D(x * 0.009 + 1.5, z * 0.009 - 6.3, 2);

  let h = 3.2 + (macro - 0.42) * 40 + (mid - 0.5) * 16 + (micro - 0.5) * 3.0;

  // Scenic mountain ridges framing the inner valley — WITH OPEN PASSES to massive outer valleys!
  const sq = (v: number) => v * v;
  const eastRidge = Math.exp(-sq((x - 2460) / 210)) * (1 - Math.exp(-sq((z + 140) / 280)));
  const westRidge = Math.exp(-sq((x + 2520) / 220)) * (1 - Math.exp(-sq((z - 110) / 290)));
  const northRidge = Math.exp(-sq((z + 1720) / 190)) * (1 - Math.exp(-sq((x - 220) / 310)));
  const southRidge = Math.exp(-sq((z - 1780) / 200)) * (1 - Math.exp(-sq((x + 120) / 320)));

  const ridgeNoise = fbm2D(x * 0.0018 + 19.2, z * 0.0018 - 9.4, 2);
  h += (eastRidge + westRidge + northRidge + southRidge) * (30 + ridgeNoise * 46);

  // Towering lone peak Mt. Vuori (tallest mountain in the entire world!) topped by the Grand Mosque
  const vuoriD = Math.hypot((x - 1380) / 360, (z + 1020) / 320);
  if (vuoriD < 2.2) {
    const massif = Math.exp(-vuoriD * vuoriD * 1.15);
    const crag = (fbm2D(x * 0.0055 + 7.4, z * 0.0055 - 2.1, 2) - 0.5) * 14 * Math.min(1, vuoriD * 0.9);
    h += massif * 82 + crag * massif;
  }

  // Far wilderness outer hills near the very edges of 12km × 9km map
  const edgeX = smoothstep(5150, 5880, Math.abs(x));
  const edgeZ = smoothstep(3850, 4440, Math.abs(z));
  h += (edgeX + edgeZ) * (24 + ridgeNoise * 34);

  const lake = getLakeDepthFactor(x, z);
  if (lake > 0) {
    h = h * (1 - lake) + (WATER_LEVEL - 8.4) * lake;
  }

  return h;
}

export const LANDMARKS: LandmarkSpec[] = [
  // Player's Homestead & Garage (central-east valley)
  { id: 'homestead', name: 'Homestead', kind: 'homestead', x: 520, z: -48, rotation: 0, flatRadius: 42, padHeight: 4.5 },
  { id: 'garage', name: 'Home Garage', kind: 'garage', x: 550, z: -42, rotation: 0, flatRadius: 24, padHeight: 4.5 },

  // Central Village: Walk-in Teimo's Shop + Pub Nappo + Gas Canopy + Fleetari-style Repair Shop
  { id: 'shop', name: "Teimo's Kyläkauppa", kind: 'shop', x: 42, z: -38, rotation: 0, flatRadius: 38, padHeight: 3.8 },
  { id: 'pub_nappo', name: 'Pub Nappo', kind: 'pub', x: 68, z: -38, rotation: 0, flatRadius: 24, padHeight: 3.8 },
  { id: 'gas', name: 'Kesä-Bensa Fuel', kind: 'gas', x: 14, z: -28, rotation: 0, flatRadius: 18, padHeight: 3.8 },
  { id: 'repair', name: 'Mäkelä Repair Shop', kind: 'repair', x: 112, z: 36, rotation: Math.PI, flatRadius: 34, padHeight: 3.8 },

  // BIG L-shaped PSK Supermarket near North Ring Highway & North Sun-Ray!
  { id: 'psk', name: 'PSK Supermarket', kind: 'psk', x: 0, z: -1240, rotation: 0, flatRadius: 82, padHeight: 6.4 },

  // GRAND MOSQUE atop the towering Mt. Vuori peak!
  { id: 'mosque', name: 'Vuori Mountain Mosque', kind: 'mosque', x: 1380, z: -1020, rotation: 0, flatRadius: 74, padHeight: 74 },

  // Enterable Coastal Lighthouse on a scenic headland inside Kesäjärvi Lake!
  { id: 'lighthouse', name: 'Kesäjärvi Lighthouse', kind: 'lighthouse', x: -1020, z: 220, rotation: 0, flatRadius: 28, padHeight: 5.5 },

  // Grandma (Mummo)'s cozy cottage along the inner scenic road!
  { id: 'grandma', name: "Grandma's Cottage", kind: 'grandma', x: 840, z: -420, rotation: 0, flatRadius: 30, padHeight: 6.8 },

  // Big Nordic Apartment Blocks near Western Highway Town!
  { id: 'apartments', name: 'Peräjärvi Apartments', kind: 'apartments', x: -1520, z: -180, rotation: 0, flatRadius: 76, padHeight: 5.5 },

  // Inner valley rural houses & workplaces
  { id: 'sauna', name: 'Lakeside Sauna', kind: 'sauna', x: -360, z: -195, rotation: -Math.PI * 0.35, flatRadius: 24, padHeight: 0.4 },
  { id: 'farm', name: 'North Farmhouse', kind: 'farm', x: -140, z: -920, rotation: 0, flatRadius: 50, padHeight: 8.2 },
  { id: 'sawmill', name: 'South Sawmill', kind: 'sawmill', x: 420, z: 780, rotation: 0, flatRadius: 46, padHeight: 5.5 },
  { id: 'cottage', name: 'East Cottage', kind: 'cottage', x: 1120, z: -420, rotation: 0, flatRadius: 32, padHeight: 7.4 },
  { id: 'lake_cabin', name: 'South Cove Cabin', kind: 'lake_cabin', x: -580, z: 620, rotation: 0, flatRadius: 30, padHeight: 4.0 },
  { id: 'south_pier', name: 'South Highway Stop', kind: 'bus_stop', x: 0, z: 1380, rotation: Math.PI, flatRadius: 22, padHeight: 6.4 },

  // FAR BEYOND THE MOUNTAINS (across open mountain passes!)
  { id: 'quarry', name: 'East Quarry Depot', kind: 'quarry', x: 2980, z: -160, rotation: 0, flatRadius: 72, padHeight: 6.2 },
  { id: 'east_cabin', name: 'Pondside Cabin', kind: 'east_cabin', x: 3060, z: 540, rotation: 0, flatRadius: 34, padHeight: 3.4 },
  { id: 'north_outpost', name: 'North Ridge Outpost', kind: 'north_outpost', x: 220, z: -2220, rotation: 0, flatRadius: 58, padHeight: 7.6 },
  { id: 'west_outpost', name: 'West Timber Camp', kind: 'west_outpost', x: -3040, z: 140, rotation: 0, flatRadius: 54, padHeight: 6.8 },
  { id: 'speedway', name: 'Kesäjärvi Speedway', kind: 'speedway', x: -1900, z: 1120, rotation: 0, flatRadius: 42, padHeight: 6.2 },
  { id: 'boxing', name: 'Sisu Boxing Studio', kind: 'boxing', x: 245, z: -165, rotation: 0, flatRadius: 34, padHeight: 4.4 },
  { id: 'lookout', name: 'Pinewood Lookout', kind: 'lookout', x: 220, z: -1465, rotation: 0, flatRadius: 24, padHeight: 10.5 },
  { id: 'airport_efkj', name: 'Kesäjärvi Airport (EFKJ)', kind: 'airport', x: -3650, z: -1450, rotation: 0, flatRadius: 65, padHeight: 11.0 },
  { id: 'airport_efva', name: 'Vuori Airfield (EFVA)', kind: 'airport', x: 3850, z: 1450, rotation: 0, flatRadius: 65, padHeight: 14.5 },
];

function sampleCatmullRom(ctrl: Vec2[], samplesPerSeg = 12): Vec2[] {
  const out: Vec2[] = [];
  for (let i = 0; i < ctrl.length - 1; i++) {
    const p0 = ctrl[Math.max(0, i - 1)];
    const p1 = ctrl[i];
    const p2 = ctrl[i + 1];
    const p3 = ctrl[Math.min(ctrl.length - 1, i + 2)];
    for (let s = 0; s < samplesPerSeg; s++) {
      const t = s / samplesPerSeg;
      const t2 = t * t;
      const t3 = t2 * t;
      out.push({
        x:
          0.5 *
          (2 * p1.x +
            (-p0.x + p2.x) * t +
            (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
            (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
        z:
          0.5 *
          (2 * p1.z +
            (-p0.z + p2.z) * t +
            (2 * p0.z - 5 * p1.z + 4 * p2.z - p3.z) * t2 +
            (-p0.z + 3 * p1.z - 3 * p2.z + p3.z) * t3),
      });
    }
  }
  out.push(ctrl[ctrl.length - 1]);
  return out;
}

function makeRoad(
  id: string,
  pts: Vec2[],
  halfWidth: number,
  shoulderWidth: number,
  type: 'asphalt' | 'gravel' = 'gravel'
): PolylineRoad {
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.z < minZ) minZ = p.z;
    if (p.z > maxZ) maxZ = p.z;
  }
  return {
    id,
    points: pts,
    halfWidth,
    shoulderWidth,
    type,
    minX: minX - shoulderWidth - 20,
    maxX: maxX + shoulderWidth + 20,
    minZ: minZ - shoulderWidth - 20,
    maxZ: maxZ + shoulderWidth + 20,
  };
}

// Main East-West spine stretching > 6.1 km from West Timber Camp to East Pondside Cabin!
const EW_SPINE: Vec2[] = [
  { x: -3040, z: 140 },
  { x: -2520, z: 110 },
  getHighwayPoint(Math.PI),
  { x: -1520, z: -180 },
  { x: -1020, z: -320 },
  { x: -450, z: -165 },
  { x: -185, z: -60 },
  { x: 0, z: 0 },
  { x: 240, z: -12 },
  { x: 520, z: -12 },
  { x: 1020, z: 40 },
  { x: 1620, z: -45 },
  getHighwayPoint(0),
  { x: 2460, z: -140 },
  { x: 2980, z: -160 },
  { x: 3090, z: 210 },
  { x: 3060, z: 540 },
];

// Main North-South spine stretching > 3.6 km from North Ridge Outpost to South Highway
// Routed cleanly west of PSK Supermarket (no highway inside PSK!)
const NS_SPINE: Vec2[] = [
  { x: 220, z: -2220 },
  { x: 220, z: -1720 },
  { x: -68, z: -1355 },
  { x: -102, z: -1245 },
  { x: -96, z: -1140 },
  { x: -105, z: -920 },
  { x: -55, z: -430 },
  { x: 0, z: 0 },
  { x: 120, z: 380 },
  { x: 420, z: 780 },
  { x: 260, z: 1090 },
  getHighwayPoint(Math.PI * 0.5),
];

// Fittan's drunken driving circuit across inner country roads!
export const FITTAN_LOOP_POINTS: Vec2[] = sampleCatmullRom(
  [
    { x: 0, z: 0 },
    { x: 240, z: -12 },
    { x: 520, z: -12 },
    { x: 820, z: -200 },
    { x: 1080, z: -420 },
    { x: 720, z: -760 },
    { x: 220, z: -900 },
    { x: -105, z: -920 },
    { x: -290, z: -560 },
    { x: -330, z: -195 },
    { x: -185, z: -60 },
    { x: 0, z: 0 },
  ],
  14
);

const SOUTH_LOOP: Vec2[] = [
  { x: -185, z: -60 },
  { x: -210, z: 240 },
  { x: -380, z: 510 },
  { x: -580, z: 620 },
  { x: -180, z: 920 },
  { x: 420, z: 780 },
  { x: 960, z: 620 },
  { x: 1320, z: 310 },
  { x: 1020, z: 40 },
];

const WEST_APT_SPUR: Vec2[] = [
  { x: -1520, z: -180 },
  { x: -1280, z: -580 },
  { x: -780, z: -830 },
  { x: -105, z: -920 },
];

const SW_HIGHWAY_LINK: Vec2[] = [
  { x: -580, z: 620 },
  { x: -1080, z: 860 },
  getHighwayPoint(Math.PI * 0.78),
];

// Paved asphalt mountain road winding smoothly up Mt. Vuori to the Grand Mosque courtyard!
const MOSQUE_ROAD: Vec2[] = [
  { x: 1080, z: -420 },
  { x: 1240, z: -560 },
  { x: 1580, z: -690 },
  { x: 1690, z: -870 },
  { x: 1610, z: -1020 },
  { x: 1500, z: -890 },
  { x: 1380, z: -960 },
];

// Extra paved asphalt connectors around the valley & backcountry!
const NORTH_EAST_BYPASS: Vec2[] = [
  { x: -96, z: -1140 },
  { x: -12, z: -1180 },
  { x: 460, z: -1160 },
  { x: 960, z: -1180 },
  { x: 1520, z: -1290 },
  { x: 2040, z: -1120 },
  getHighwayPoint(-0.34),
];

const SOUTH_EAST_ROAD: Vec2[] = [
  { x: 420, z: 780 },
  { x: 1080, z: 980 },
  { x: 1680, z: 920 },
  { x: 2140, z: 540 },
  getHighwayPoint(0.42),
];

const LAKE_SHORE_LOOP: Vec2[] = [
  { x: -330, z: -195 },
  { x: -640, z: -380 },
  { x: -1040, z: -180 },
  { x: -1020, z: 185 },
  { x: -1060, z: 460 },
  { x: -580, z: 620 },
];

// Additional paved asphalt highways around outer corners & to Kesäjärvi Speedway!
const SPEEDWAY_HIGHWAY: Vec2[] = [
  { x: -1520, z: -180 },
  { x: -1620, z: 320 },
  { x: -1560, z: 760 },
  { x: -1640, z: 980 },
  { x: -1900, z: 945 },
];

const NW_HIGHWAY: Vec2[] = [
  { x: -3040, z: 140 },
  { x: -2720, z: -780 },
  { x: -2060, z: -1480 },
  { x: -1120, z: -1960 },
  { x: 220, z: -2220 },
];

const SE_OUTER_HIGHWAY: Vec2[] = [
  getHighwayPoint(Math.PI * 0.5),
  { x: 1120, z: 1580 },
  { x: 2260, z: 1260 },
  { x: 3060, z: 540 },
];

const EAST_MOUNTAIN_LOOP: Vec2[] = [
  getHighwayPoint(-0.34),
  { x: 2740, z: -980 },
  { x: 3120, z: -560 },
  { x: 2980, z: -160 },
];

const AIRPORT1_HIGHWAY: Vec2[] = [
  { x: -3040, z: 140 },
  { x: -3280, z: -480 },
  { x: -3540, z: -980 },
  { x: -3628, z: -1310 },
];

const AIRPORT2_HIGHWAY: Vec2[] = [
  { x: 3060, z: 540 },
  { x: 3420, z: 880 },
  { x: 3720, z: 1160 },
  { x: 3868, z: 1310 },
];

export const DIRT_ROADS: PolylineRoad[] = [
  makeRoad('ew_spine', sampleCatmullRom(EW_SPINE, 12), 5.6, 8.4, 'asphalt'),
  makeRoad('ns_spine', sampleCatmullRom(NS_SPINE, 12), 5.6, 8.4, 'asphalt'),
  makeRoad('mosque_road', sampleCatmullRom(MOSQUE_ROAD, 12), 5.0, 7.6, 'asphalt'),
  makeRoad('fittan_loop', FITTAN_LOOP_POINTS, 4.4, 6.8, 'asphalt'),
  makeRoad('south_loop', sampleCatmullRom(SOUTH_LOOP, 12), 4.4, 6.8, 'asphalt'),
  makeRoad('west_apt_spur', sampleCatmullRom(WEST_APT_SPUR, 10), 4.4, 6.8, 'asphalt'),
  makeRoad('sw_link', sampleCatmullRom(SW_HIGHWAY_LINK, 10), 4.4, 6.8, 'asphalt'),
  makeRoad('ne_bypass', sampleCatmullRom(NORTH_EAST_BYPASS, 10), 4.8, 7.2, 'asphalt'),
  makeRoad('se_road', sampleCatmullRom(SOUTH_EAST_ROAD, 10), 4.8, 7.2, 'asphalt'),
  makeRoad('lake_loop', sampleCatmullRom(LAKE_SHORE_LOOP, 10), 4.2, 6.6, 'asphalt'),
  makeRoad('speedway_highway', sampleCatmullRom(SPEEDWAY_HIGHWAY, 10), 5.4, 8.2, 'asphalt'),
  makeRoad('nw_highway', sampleCatmullRom(NW_HIGHWAY, 12), 5.6, 8.4, 'asphalt'),
  makeRoad('se_outer_highway', sampleCatmullRom(SE_OUTER_HIGHWAY, 12), 5.4, 8.2, 'asphalt'),
  makeRoad('east_mountain_loop', sampleCatmullRom(EAST_MOUNTAIN_LOOP, 10), 5.0, 7.6, 'asphalt'),
  makeRoad('airport1_highway', sampleCatmullRom(AIRPORT1_HIGHWAY, 10), 5.8, 8.8, 'asphalt'),
  makeRoad('airport2_highway', sampleCatmullRom(AIRPORT2_HIGHWAY, 10), 5.8, 8.8, 'asphalt'),
];

// AABB-accelerated paved inner asphalt road distance query!
export function getAsphaltRoadDistance(x: number, z: number): { dist: number; halfWidth: number; shoulderWidth: number } {
  let bestSq = 1e14;
  let bw = 5.6;
  let bs = 8.4;
  for (let r = 0; r < DIRT_ROADS.length; r++) {
    const road = DIRT_ROADS[r];
    if (road.type !== 'asphalt') continue;
    if (x < road.minX || x > road.maxX || z < road.minZ || z > road.maxZ) continue;
    const pts = road.points;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const dSq = distToSegmentSq(x, z, a.x, a.z, b.x, b.z);
      if (dSq < bestSq) {
        bestSq = dSq;
        bw = road.halfWidth;
        bs = road.shoulderWidth;
      }
    }
  }
  return { dist: Math.sqrt(bestSq), halfWidth: bw, shoulderWidth: bs };
}

// AABB-accelerated inner road distance query!
export function getDirtRoadDistance(x: number, z: number): { dist: number; halfWidth: number; shoulderWidth: number; isAsphalt: boolean } {
  let bestSq = 1e14;
  let bw = DIRT_HALF_WIDTH;
  let bs = DIRT_SHOULDER_WIDTH;
  let isAsphalt = false;
  for (let r = 0; r < DIRT_ROADS.length; r++) {
    const road = DIRT_ROADS[r];
    if (x < road.minX || x > road.maxX || z < road.minZ || z > road.maxZ) continue;
    const pts = road.points;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const dSq = distToSegmentSq(x, z, a.x, a.z, b.x, b.z);
      if (dSq < bestSq) {
        bestSq = dSq;
        bw = road.halfWidth;
        bs = road.shoulderWidth;
        isAsphalt = road.type === 'asphalt';
      }
    }
  }
  return { dist: Math.sqrt(bestSq), halfWidth: bw, shoulderWidth: bs, isAsphalt };
}

// Exact terrain grid dimensions SHARED 1:1 with the rendered Three.js PlaneGeometry so legs NEVER sink!
export const GRID_RES_X = 280;
export const GRID_RES_Z = 210;
const STEP_X = WORLD_SIZE_X / (GRID_RES_X - 1);
const STEP_Z = WORLD_SIZE_Z / (GRID_RES_Z - 1);
const heightGrid = new Float32Array(GRID_RES_X * GRID_RES_Z);
let gridsBuilt = false;

function buildTerrainGrids(): void {
  if (gridsBuilt) return;
  gridsBuilt = true;

  for (let iz = 0; iz < GRID_RES_Z; iz++) {
    const z = -WORLD_HALF_Z + iz * STEP_Z;
    for (let ix = 0; ix < GRID_RES_X; ix++) {
      const x = -WORLD_HALF_X + ix * STEP_X;
      let h = getRawTerrainHeight(x, z);

      for (let k = 0; k < LANDMARKS.length; k++) {
        const lm = LANDMARKS[k];
        const dx = x - lm.x;
        const dz = z - lm.z;
        const maxR = lm.flatRadius + 32;
        if (dx * dx + dz * dz < maxR * maxR) {
          const d = Math.hypot(dx, dz);
          const blend = 1 - smoothstep(lm.flatRadius * 0.65, maxR, d);
          h = h * (1 - blend) + lm.padHeight * blend;
        }
      }

      const hw = getHighwayDistance(x, z);
      if (hw.dist < HIGHWAY_SHOULDER_WIDTH + 30) {
        const hwBlend = 1 - smoothstep(HIGHWAY_SHOULDER_WIDTH - 2, HIGHWAY_SHOULDER_WIDTH + 30, hw.dist);
        h = h * (1 - hwBlend) + getHighwayHeight(hw.angle) * hwBlend;
      }

      // Smoothly level the 8 radial SUN-RAY highways out through mountain passes!
      const sr = getSunRayHighwayDistance(x, z);
      if (sr.dist < sr.halfWidth + 28) {
        const srBlend = 1 - smoothstep(sr.halfWidth + 1, sr.halfWidth + 28, sr.dist);
        const rayTarget = Math.max(WATER_LEVEL + 2.2, Math.min(18, h * 0.65 + 3.2));
        h = h * (1 - srBlend * 0.78) + rayTarget * (srBlend * 0.78);
      }

      const dr = getDirtRoadDistance(x, z);
      const distToMosque = Math.hypot(x - 1380, z + 1020);
      if (dr.dist < dr.shoulderWidth + 18 && distToMosque > 70) {
        const grade = 1 - smoothstep(dr.halfWidth + 2, dr.shoulderWidth + 18, dr.dist);
        // Let the mountain mosque switchback climb naturally up to 74m!
        const nearVuori = distToMosque < 420;
        const passTarget = nearVuori ? Math.max(WATER_LEVEL + 1.5, h) : Math.max(WATER_LEVEL + 1.2, Math.min(22, h * 0.8 + 1.8));
        h = h * (1 - grade * 0.52) + passTarget * (grade * 0.52);
      }

      // Re-lock the Mosque summit terrace strictly flat at 74m so it NEVER floats!
      if (distToMosque < 106) {
        const mBlend = 1 - smoothstep(54, 106, distToMosque);
        h = h * (1 - mBlend) + 74 * mBlend;
      }

      // Flatten the entire Kesäjärvi Speedway oval racing grounds cleanly!
      const swD = Math.hypot((x - RACE_TRACK.cx) / (RACE_TRACK.rx + 68), (z - RACE_TRACK.cz) / (RACE_TRACK.rz + 68));
      if (swD < 1.35) {
        const swBlend = 1 - smoothstep(0.95, 1.35, swD);
        h = h * (1 - swBlend) + RACE_TRACK.baseY * swBlend;
      }

      // Lock BOTH Airport Plateaus 100% strictly flat ON TOP OF THE LAND with smooth embankment skirts!
      for (let a = 0; a < AIRPORTS.length; a++) {
        const ap = AIRPORTS[a];
        const overX = Math.max(0, Math.abs(x - ap.cx) - ap.padHalfX);
        const overZ = Math.max(0, Math.abs(z - ap.cz) - ap.padHalfZ);
        const outsideDist = Math.hypot(overX, overZ);
        if (outsideDist < 175) {
          const apBlend = 1 - smoothstep(0, 175, outsideDist);
          h = h * (1 - apBlend) + ap.baseY * apBlend;
        }
      }

      heightGrid[iz * GRID_RES_X + ix] = h;
    }
  }
}

export function getTerrainHeight(x: number, z: number): number {
  buildTerrainGrids();
  const gx = (x + WORLD_HALF_X) / STEP_X;
  const gz = (z + WORLD_HALF_Z) / STEP_Z;
  const ix = Math.max(0, Math.min(GRID_RES_X - 2, Math.floor(gx)));
  const iz = Math.max(0, Math.min(GRID_RES_Z - 2, Math.floor(gz)));
  const fx = Math.max(0, Math.min(1, gx - ix));
  const fz = Math.max(0, Math.min(1, gz - iz));
  const i00 = iz * GRID_RES_X + ix;
  const h00 = heightGrid[i00];
  const h10 = heightGrid[i00 + 1];
  const h01 = heightGrid[i00 + GRID_RES_X];
  const h11 = heightGrid[i00 + GRID_RES_X + 1];
  // Exact diagonal triangle interpolation matching Three.js PlaneGeometry so wheels NEVER sink through tilted quads!
  if (fx + fz <= 1) {
    return h00 + (h10 - h00) * fx + (h01 - h00) * fz;
  }
  return h11 + (h01 - h11) * (1 - fx) + (h10 - h11) * (1 - fz);
}

// Exact rendered drivable surface elevation including +0.14m raised asphalt highway ribbons & airport aprons!
export function getDriveableSurfaceY(x: number, z: number): number {
  const ap = isOnAirportPad(x, z, 2);
  if (ap) return ap.baseY + 0.08;
  const base = getTerrainHeight(x, z);
  if (getHighwayDistance(x, z).dist <= HIGHWAY_HALF_WIDTH + 0.5) return base + 0.14;
  if (getSunRayHighwayDistance(x, z).dist <= 7.8) return base + 0.14;
  const dr = getDirtRoadDistance(x, z);
  if (dr.isAsphalt && dr.dist <= dr.halfWidth + 0.4) return base + 0.14;
  if (getRaceTrackDistance(x, z) <= RACE_TRACK.halfWidth + 0.8) return RACE_TRACK.baseY + 0.12;
  return base;
}

export function getTerrainNormal(x: number, z: number): { nx: number; ny: number; nz: number } {
  const e = 1.8;
  const hL = getTerrainHeight(x - e, z);
  const hR = getTerrainHeight(x + e, z);
  const hD = getTerrainHeight(x, z - e);
  const hU = getTerrainHeight(x, z + e);
  const nx = hL - hR;
  const ny = 2 * e;
  const nz = hD - hU;
  const inv = 1 / Math.hypot(nx, ny, nz);
  return { nx: nx * inv, ny: ny * inv, nz: nz * inv };
}

export const SHOP_INTERIOR = {
  minX: 33.5,
  maxX: 50.5,
  minZ: -49.5,
  maxZ: -35.8,
  counterX: 42,
  counterZ: -45.5,
  doorX: 42,
  doorZ: -36.0,
};

// Huge NON-SQUARE L-SHAPED PSK Supermarket:
//   Main wide hall: x ∈ [-32, 32], z ∈ [-1264, -1240]
//   Front-right wing: x ∈ [8, 32], z ∈ [-1240, -1220]
//   Front entrance doorway: x ∈ [-4.2, 4.2], z = -1240
export const PSK_INTERIOR = {
  minX: -31.5,
  maxX: 31.5,
  minZ: -1263.5,
  maxZ: -1240.2,
  wingMinX: 8.2,
  wingMaxX: 31.5,
  wingMinZ: -1240.2,
  wingMaxZ: -1220.4,
  counterX: -12,
  counterZ: -1255.0,
  doorX: 0,
  doorZ: -1240.0,
};

// Grand Mosque atop Mt. Vuori (x:1380, z:-1020)
export const MOSQUE_SPEC = {
  x: 1380,
  z: -1020,
  baseY: 74,
  halfW: 17,
  halfD: 13,
};

export const LIGHTHOUSE_SPEC = {
  x: -1020,
  z: 220,
  baseY: 5.5,
  outerR: 6.0,
  innerR: 4.85,
  height: 30,
  stairTurns: 3.2,
  topFloorY: 5.5 + 24.5,
  doorAngle: 0, // +Z face
};

export interface EnterableHouseSpec {
  id: string;
  name: string;
  cx: number;
  cz: number;
  w: number;
  d: number;
  h: number;
  baseY: number;
  wallColor: string;
  roofColor: string;
  trimColor: string;
  hasPorch: boolean;
  loot: { id: string; kind: 'food' | 'drink' | 'cigarettes' | 'part'; itemId: string; ox: number; oz: number; label: string }[];
}

export const ENTERABLE_HOUSES: EnterableHouseSpec[] = [
  {
    id: 'house_homestead', name: 'Homestead House',
    cx: 520, cz: -56, w: 12.2, d: 8.6, h: 4.1, baseY: 4.5,
    wallColor: '#b34133', roofColor: '#2d343d', trimColor: '#efeae0', hasPorch: true,
    loot: [
      { id: 'loot_home_coffee', kind: 'drink', itemId: 'coffee', ox: -3.0, oz: -1.6, label: 'Hot Coffee Mug' },
      { id: 'loot_home_cigs', kind: 'cigarettes', itemId: 'cigarettes', ox: 2.2, oz: -1.2, label: 'Koskenpoika Pack' },
      { id: 'loot_home_batt', kind: 'part', itemId: 'battery', ox: -4.2, oz: 1.4, label: '12V Battery' },
    ],
  },
  {
    id: 'house_grandma', name: "Grandma's Cottage",
    cx: 840, cz: -428, w: 9.8, d: 7.4, h: 3.8, baseY: 6.8,
    wallColor: '#d9b85c', roofColor: '#4c3228', trimColor: '#f3efe6', hasPorch: true,
    loot: [
      { id: 'loot_gma_bread', kind: 'food', itemId: 'bread', ox: -2.2, oz: -1.1, label: "Grandma's Rye Bread" },
      { id: 'loot_gma_milk', kind: 'drink', itemId: 'milk', ox: 2.0, oz: -1.1, label: 'Fresh Milk Carton' },
    ],
  },
  {
    id: 'house_farm', name: 'North Farmhouse',
    cx: -140, cz: -930, w: 13.4, d: 9.4, h: 4.5, baseY: 8.2,
    wallColor: '#cca643', roofColor: '#2f343c', trimColor: '#f3efe6', hasPorch: true,
    loot: [
      { id: 'loot_farm_plugs', kind: 'part', itemId: 'spark_plugs', ox: 3.8, oz: -2.0, label: 'Spark Plug Set' },
      { id: 'loot_farm_saus', kind: 'food', itemId: 'sausage', ox: -3.2, oz: -1.6, label: 'Makkara Pack' },
    ],
  },
  {
    id: 'house_cottage', name: 'East Cottage',
    cx: 1120, cz: -428, w: 10.2, d: 8.0, h: 3.8, baseY: 7.4,
    wallColor: '#4a6e82', roofColor: '#2a3038', trimColor: '#f0ece2', hasPorch: true,
    loot: [
      { id: 'loot_east_alt', kind: 'part', itemId: 'alternator', ox: 2.8, oz: -1.5, label: 'Alternator Unit' },
      { id: 'loot_east_cigs', kind: 'cigarettes', itemId: 'cigarettes', ox: -2.4, oz: -1.0, label: 'Cigarette Pack' },
    ],
  },
  {
    id: 'house_lake_cabin', name: 'South Cove Cabin',
    cx: -584, cz: 628, w: 9.2, d: 7.4, h: 3.6, baseY: 4.0,
    wallColor: '#6f5b47', roofColor: '#2f353d', trimColor: '#e8e0cf', hasPorch: true,
    loot: [
      { id: 'loot_cove_soda', kind: 'drink', itemId: 'soda_pack', ox: -2.0, oz: -1.1, label: 'Kola Six-Pack' },
      { id: 'loot_cove_chips', kind: 'food', itemId: 'chips', ox: 2.1, oz: -0.9, label: 'Potato Chips' },
    ],
  },
  {
    id: 'house_east_cabin', name: 'Pondside Cabin',
    cx: 3060, cz: 550, w: 9.6, d: 7.6, h: 3.7, baseY: 3.4,
    wallColor: '#a63d30', roofColor: '#2f353d', trimColor: '#efe9de', hasPorch: true,
    loot: [
      { id: 'loot_pond_rad', kind: 'part', itemId: 'radiator', ox: 2.5, oz: -1.6, label: 'Brass Radiator' },
      { id: 'loot_pond_bread', kind: 'food', itemId: 'bread', ox: -2.3, oz: -1.2, label: 'Rye Bread Loaf' },
    ],
  },
  {
    id: 'house_north_outpost', name: 'North Outpost Cabin',
    cx: 220, cz: -2234, w: 12.0, d: 8.6, h: 4.1, baseY: 7.6,
    wallColor: '#a84534', roofColor: '#2b323a', trimColor: '#f1ece2', hasPorch: true,
    loot: [
      { id: 'loot_nout_carb', kind: 'part', itemId: 'carburetor', ox: 3.2, oz: -1.8, label: 'Dual-Barrel Carb' },
      { id: 'loot_nout_cigs', kind: 'cigarettes', itemId: 'cigarettes', ox: -2.8, oz: -1.2, label: 'Cigarette Pack' },
    ],
  },
  {
    id: 'house_west_outpost', name: 'West Timber Lodge',
    cx: -3040, cz: 152, w: 12.2, d: 8.4, h: 4.1, baseY: 6.8,
    wallColor: '#5d6b56', roofColor: '#2e343c', trimColor: '#eee9df', hasPorch: true,
    loot: [
      { id: 'loot_west_exh', kind: 'part', itemId: 'exhaust', ox: 3.1, oz: -1.6, label: 'Steel Exhaust Pipe' },
      { id: 'loot_west_saus', kind: 'food', itemId: 'sausage', ox: -2.8, oz: -1.3, label: 'Makkara Sausages' },
    ],
  },
];

export const GRANDMA_POS = { x: 840, z: -422.4, y: 6.8 };

export function isInsideShop(x: number, z: number): boolean {
  return x > SHOP_INTERIOR.minX && x < SHOP_INTERIOR.maxX && z > SHOP_INTERIOR.minZ && z < SHOP_INTERIOR.maxZ;
}

export function isInsidePSK(x: number, z: number): boolean {
  const inMain =
    x > PSK_INTERIOR.minX &&
    x < PSK_INTERIOR.maxX &&
    z > PSK_INTERIOR.minZ &&
    z < PSK_INTERIOR.maxZ;
  const inWing =
    x > PSK_INTERIOR.wingMinX &&
    x < PSK_INTERIOR.wingMaxX &&
    z >= PSK_INTERIOR.wingMinZ &&
    z < PSK_INTERIOR.wingMaxZ;
  return inMain || inWing;
}

export function isInsideMosque(x: number, z: number): boolean {
  return (
    x > MOSQUE_SPEC.x - MOSQUE_SPEC.halfW + 0.8 &&
    x < MOSQUE_SPEC.x + MOSQUE_SPEC.halfW - 0.8 &&
    z > MOSQUE_SPEC.z - MOSQUE_SPEC.halfD + 0.8 &&
    z < MOSQUE_SPEC.z + MOSQUE_SPEC.halfD - 0.8
  );
}

export const BOXING_STUDIO = {
  cx: 245,
  cz: -165,
  w: 22,
  d: 18,
  h: 6.2,
  baseY: 4.4,
  doorX: 245,
  doorZ: -156,
  deskX: 238,
  deskZ: -160,
  ringX: 247,
  ringZ: -166,
};

export const APARTMENT_INTERIOR = {
  cx: -1525,
  cz: -156,
  w: 28,
  d: 11.5,
  baseY: 5.5,
  doorX: -1525,
  doorZ: -150.25,
  minX: -1538.4,
  maxX: -1511.6,
  minZ: -161.2,
  maxZ: -150.4,
};

export const MECCA_SPEC = {
  cx: 0,
  cz: -7600,
  baseY: 12,
  radius: 175,
  spawnX: 0,
  spawnZ: -7512,
};

export const DUBAI_SPEC = {
  cx: 7800,
  cz: -7400,
  baseY: 6,
  radius: 190,
  spawnX: 7800,
  spawnZ: -7310,
};

export function isInsideBoxingStudio(x: number, z: number): boolean {
  return (
    x > BOXING_STUDIO.cx - BOXING_STUDIO.w * 0.48 &&
    x < BOXING_STUDIO.cx + BOXING_STUDIO.w * 0.48 &&
    z > BOXING_STUDIO.cz - BOXING_STUDIO.d * 0.48 &&
    z < BOXING_STUDIO.cz + BOXING_STUDIO.d * 0.48
  );
}

export const PUB_NAPPO = {
  cx: 68,
  cz: -38,
  w: 15,
  d: 11,
  h: 4.3,
  baseY: 3.8,
  doorX: 68,
  doorZ: -32.5,
  barX: 68,
  barZ: -41.2,
};

export interface SleepBedSpec {
  id: string;
  label: string;
  x: number;
  y: number;
  z: number;
  rotY: number;
}

export const SLEEP_BEDS: SleepBedSpec[] = [
  { id: 'bed_home', label: 'Homestead Bed', x: 523.8, y: 4.5, z: -58.0, rotY: 0 },
  { id: 'bed_apt', label: 'Apartment Bed', x: -1534.5, y: 5.5, z: -158.0, rotY: Math.PI * 0.5 },
  { id: 'bed_grandma', label: "Grandma's Guest Bed", x: 842.8, y: 6.8, z: -429.6, rotY: 0 },
];

export function isInsidePubNappo(x: number, z: number): boolean {
  return (
    x > PUB_NAPPO.cx - PUB_NAPPO.w * 0.48 &&
    x < PUB_NAPPO.cx + PUB_NAPPO.w * 0.48 &&
    z > PUB_NAPPO.cz - PUB_NAPPO.d * 0.48 &&
    z < PUB_NAPPO.cz + PUB_NAPPO.d * 0.48
  );
}

export function isInsideApartment(x: number, z: number): boolean {
  return (
    x > APARTMENT_INTERIOR.minX &&
    x < APARTMENT_INTERIOR.maxX &&
    z > APARTMENT_INTERIOR.minZ &&
    z < APARTMENT_INTERIOR.maxZ
  );
}

export function getEnterableHouseAt(x: number, z: number): EnterableHouseSpec | null {
  for (let i = 0; i < ENTERABLE_HOUSES.length; i++) {
    const h = ENTERABLE_HOUSES[i];
    if (x > h.cx - h.w * 0.48 && x < h.cx + h.w * 0.48 && z > h.cz - h.d * 0.48 && z < h.cz + h.d * 0.48) {
      return h;
    }
  }
  return null;
}

export function getSurfaceAt(x: number, z: number): SurfaceType {
  if (isInsideShop(x, z) || isInsidePSK(x, z) || isInsideMosque(x, z) || getEnterableHouseAt(x, z)) return 'tile';
  const h = getTerrainHeight(x, z);
  if (h < WATER_LEVEL - 0.15) return 'water';
  if (isOnAirportPad(x, z, 0)) {
    return 'asphalt';
  }
  if (getHighwayDistance(x, z).dist <= HIGHWAY_HALF_WIDTH + 0.6) return 'asphalt';
  if (getRaceTrackDistance(x, z) <= RACE_TRACK.halfWidth + 1.0) return 'asphalt';
  const sr = getSunRayHighwayDistance(x, z);
  if (sr.dist <= sr.halfWidth + 0.6) return 'asphalt';
  const dr = getDirtRoadDistance(x, z);
  if (dr.dist <= dr.halfWidth + 0.9) return dr.isAsphalt ? 'asphalt' : 'gravel';
  if (h < WATER_LEVEL + 1.8) return 'sand';
  const f = noise2D(x * 0.008 + 5, z * 0.008 - 3);
  return f > 0.56 ? 'forest' : 'grass';
}

export function isOnRoadOrClearance(x: number, z: number, extraMargin = 4): boolean {
  if (getHighwayDistance(x, z).dist < HIGHWAY_SHOULDER_WIDTH + extraMargin) return true;
  if (getRaceTrackDistance(x, z) < RACE_TRACK.halfWidth + 24 + extraMargin) return true;
  if (getSunRayHighwayDistance(x, z).dist < 10.5 + extraMargin) return true;
  if (getDirtRoadDistance(x, z).dist < DIRT_SHOULDER_WIDTH + extraMargin * 0.7) return true;
  // Keep airport plateaus & long landing approach corridors completely clear of trees!
  for (const ap of AIRPORTS) {
    if (
      Math.abs(x - ap.cx) < ap.padHalfX + 340 + extraMargin &&
      Math.abs(z - ap.cz) < ap.padHalfZ + 65 + extraMargin
    ) {
      return true;
    }
  }
  // Keep entire Speedway infield/grandstand clear of trees
  if (Math.hypot((x - RACE_TRACK.cx) / (RACE_TRACK.rx + 46), (z - RACE_TRACK.cz) / (RACE_TRACK.rz + 46)) < 1.0) return true;
  // Keep Lighthouse causeway clear of trees
  if (Math.hypot(x - (-1020), z - 220) < 42) return true;
  // Keep tiny secret F1 clearing clear so it looks discoverable!
  if (Math.hypot(x - 3440, z - (-2140)) < 28) return true;
  for (let i = 0; i < LANDMARKS.length; i++) {
    const lm = LANDMARKS[i];
    const r = lm.flatRadius + extraMargin * 0.6;
    const dx = x - lm.x;
    const dz = z - lm.z;
    if (dx * dx + dz * dz < r * r) return true;
  }
  return false;
}

export function getNearestLocationName(x: number, z: number): string {
  if (Math.hypot(x - MECCA_SPEC.cx, z - MECCA_SPEC.cz) < MECCA_SPEC.radius + 80) return 'Mecca · Al-Haram Sanctuary';
  if (Math.hypot(x - DUBAI_SPEC.cx, z - DUBAI_SPEC.cz) < DUBAI_SPEC.radius + 90) return 'Dubai · Marina Boulevard';
  if (isInsideShop(x, z)) return "Inside Teimo's Shop";
  if (isInsidePubNappo(x, z)) return 'Inside Pub Nappo';
  if (isInsidePSK(x, z)) return 'Inside PSK Supermarket';
  if (isInsideMosque(x, z)) return 'Vuori Mountain Mosque';
  if (isInsideBoxingStudio(x, z)) return 'Sisu Boxing Studio';
  if (isInsideApartment(x, z)) return 'Peräjärvi Apartments · Lobby';
  const eh = getEnterableHouseAt(x, z);
  if (eh) return `Inside ${eh.name}`;
  const ap = isOnAirportPad(x, z, 25);
  if (ap) return `${ap.name} (${ap.code})`;
  if (Math.hypot(x - LIGHTHOUSE_SPEC.x, z - LIGHTHOUSE_SPEC.z) < LIGHTHOUSE_SPEC.outerR + 2) return 'Kesäjärvi Lighthouse';
  if (Math.hypot(x - 3440, z - (-2140)) < 65) return 'Secret Valley Clearing';
  for (let i = 0; i < LANDMARKS.length; i++) {
    const lm = LANDMARKS[i];
    const r = Math.max(60, lm.flatRadius + 24);
    if ((x - lm.x) ** 2 + (z - lm.z) ** 2 < r * r) return lm.name;
  }
  if (Math.hypot((x - RACE_TRACK.cx) / (RACE_TRACK.rx + 45), (z - RACE_TRACK.cz) / (RACE_TRACK.rz + 45)) < 1.0) return 'Kesäjärvi Speedway';
  if (getHighwayDistance(x, z).dist < HIGHWAY_SHOULDER_WIDTH + 14) return 'Ring Highway';
  if (getLakeDepthFactor(x, z) > 0.15) return 'Kesäjärvi Lake';
  if (getDirtRoadDistance(x, z).dist < DIRT_SHOULDER_WIDTH + 12) return 'Country Dirt Road';
  if (x > 2580) return 'East Mountain Valley';
  if (x < -2580) return 'West Wilderness';
  if (z < -1840) return 'North Ridge Valley';
  if (z > 1880) return 'South Outlands';
  return 'Nordic Pine Woods';
}

// Cached 512x512 RGBA splat map shared between GPU Terrain Shader AND O(1) Grass Placement!
let cachedSplatBytes: Uint8Array | null = null;
const SPLAT_RES = 512;

export function buildTerrainSplatData(res = SPLAT_RES): Uint8Array {
  if (cachedSplatBytes && res === SPLAT_RES) return cachedSplatBytes;
  buildTerrainGrids();
  const data = new Uint8Array(res * res * 4);
  for (let iz = 0; iz < res; iz++) {
    const z = -WORLD_HALF_Z + (iz / (res - 1)) * WORLD_SIZE_Z;
    for (let ix = 0; ix < res; ix++) {
      const x = -WORLD_HALF_X + (ix / (res - 1)) * WORLD_SIZE_X;
      const idx = (iz * res + ix) * 4;

      const h = getTerrainHeight(x, z);
      const hw = getHighwayDistance(x, z);
      const rtDist = getRaceTrackDistance(x, z);
      const sr = getSunRayHighwayDistance(x, z);
      const dr = getDirtRoadDistance(x, z);
      const asphalt = Math.max(
        isOnAirportPad(x, z, 6) ? 1 : 0,
        1 - smoothstep(HIGHWAY_HALF_WIDTH - 0.5, HIGHWAY_HALF_WIDTH + 1.5, hw.dist),
        1 - smoothstep(RACE_TRACK.halfWidth - 0.5, RACE_TRACK.halfWidth + 2.0, rtDist),
        1 - smoothstep(sr.halfWidth - 0.5, sr.halfWidth + 1.5, sr.dist),
        dr.isAsphalt ? 1 - smoothstep(dr.halfWidth - 0.5, dr.halfWidth + 1.4, dr.dist) : 0
      );

      let gravel = 0;
      if (hw.dist >= HIGHWAY_HALF_WIDTH - 0.4 && hw.dist < HIGHWAY_SHOULDER_WIDTH + 2.5) {
        gravel = Math.max(gravel, 1 - smoothstep(HIGHWAY_HALF_WIDTH + 0.6, HIGHWAY_SHOULDER_WIDTH + 1.6, hw.dist));
      }
      if (sr.dist >= sr.halfWidth - 0.4 && sr.dist < sr.halfWidth + 5.5) {
        gravel = Math.max(gravel, 1 - smoothstep(sr.halfWidth + 0.4, sr.halfWidth + 5.0, sr.dist));
      }
      if (dr.dist < dr.shoulderWidth + 2.5) {
        gravel = Math.max(gravel, 1 - smoothstep(dr.halfWidth - 0.5, dr.shoulderWidth + 0.8, dr.dist));
      }
      if (Math.hypot(x - 36, z + 30) < 46) gravel = Math.max(gravel, 1 - smoothstep(22, 44, Math.hypot(x - 36, z + 30)));
      if (Math.hypot(x - 112, z - 36) < 34) gravel = Math.max(gravel, 1 - smoothstep(16, 32, Math.hypot(x - 112, z - 36)));
      if (Math.hypot(x - 536, z + 40) < 32) gravel = Math.max(gravel, 1 - smoothstep(14, 30, Math.hypot(x - 536, z + 40)));
      if (Math.hypot(x + 1520, z + 180) < 62) gravel = Math.max(gravel, 1 - smoothstep(34, 60, Math.hypot(x + 1520, z + 180)));
      if (Math.hypot(x, z + 1236) < 76) gravel = Math.max(gravel, 1 - smoothstep(50, 74, Math.hypot(x, z + 1236)));
      if (Math.hypot(x - 840, z + 420) < 24) gravel = Math.max(gravel, 1 - smoothstep(12, 23, Math.hypot(x - 840, z + 420)));

      const sand = h < WATER_LEVEL + 2.6 ? 1 - smoothstep(0.0, 2.8, Math.max(0, h - WATER_LEVEL)) : 0;
      const forestMask = fbm2D(x * 0.0028 + 9.2, z * 0.0028 - 6.1, 2);

      data[idx] = Math.round(Math.max(0, Math.min(1, asphalt)) * 255);
      data[idx + 1] = Math.round(Math.max(0, Math.min(1, gravel)) * 255);
      data[idx + 2] = Math.round(Math.max(0, Math.min(1, sand)) * 255);
      data[idx + 3] = Math.round(Math.max(0, Math.min(1, forestMask)) * 255);
    }
  }
  if (res === SPLAT_RES) cachedSplatBytes = data;
  return data;
}

// Instant O(1) check if (x, z) is on road/gravel/sand/building apron (for zero-lag grass scattering!)
export function isRoadOrPadFast(x: number, z: number): boolean {
  if (!cachedSplatBytes) buildTerrainSplatData(SPLAT_RES);
  const data = cachedSplatBytes!;
  const ix = Math.max(0, Math.min(SPLAT_RES - 1, Math.round(((x + WORLD_HALF_X) / WORLD_SIZE_X) * (SPLAT_RES - 1))));
  const iz = Math.max(0, Math.min(SPLAT_RES - 1, Math.round(((z + WORLD_HALF_Z) / WORLD_SIZE_Z) * (SPLAT_RES - 1))));
  const idx = (iz * SPLAT_RES + ix) * 4;
  return data[idx] > 35 || data[idx + 1] > 80 || data[idx + 2] > 140;
}

export function findNearestRoadPoint(x: number, z: number): { x: number; z: number; heading: number } {
  const hw = getHighwayDistance(x, z);
  const hp = getHighwayPoint(hw.angle);
  let best = { x: hp.x, z: hp.z, heading: hw.angle + Math.PI * 0.5 };
  let bestDist = hw.dist;
  for (const road of DIRT_ROADS) {
    for (let i = 0; i < road.points.length - 1; i++) {
      const a = road.points[i];
      const b = road.points[i + 1];
      const d = Math.hypot(x - a.x, z - a.z);
      if (d < bestDist) {
        bestDist = d;
        best = { x: a.x, z: a.z, heading: Math.atan2(b.x - a.x, b.z - a.z) };
      }
    }
  }
  return best;
}

export const VEHICLE_SPAWNS: VehicleSpawnSpec[] = [
  { id: 'kallio', name: 'Kallio 1200', kind: 'kallio', x: 534, z: -26, heading: -Math.PI * 0.5, color: '#c85a32' },
  { id: 'satsuma', name: 'Satsuma AMP Project', kind: 'satsuma', x: 550, z: -38, heading: 0, color: '#d8b436' },
  { id: 'hayosiko', name: 'Hayosiko Blue Van', kind: 'hayosiko', x: 544, z: -20, heading: -Math.PI * 0.5, color: '#2b6cb0' },
  { id: 'moped', name: 'Jonnez Moped', kind: 'moped', x: 525, z: -34, heading: 0.25, color: '#b93829' },
  { id: 'ferndale', name: 'Ferndale V8', kind: 'ferndale', x: 102, z: 18, heading: -Math.PI * 0.72, color: '#d49a2a' },
  { id: 'truck_sawmill', name: 'Sisu Timber Truck', kind: 'truck', x: 444, z: 766, heading: -Math.PI * 0.45, color: '#3b5c42' },
  { id: 'truck_psk', name: 'Sisu Cargo Truck', kind: 'truck', x: -18, z: -1220, heading: Math.PI * 0.5, color: '#b8422b' },
  { id: 'rust_forest', name: 'Rusty Forest Sedan', kind: 'rusty', x: -315, z: -510, heading: 0.65, color: '#7a4b32' },
  { id: 'rust_city', name: 'Rusty Apartment Wagon', kind: 'rusty', x: -1482, z: -150, heading: Math.PI * 0.5, color: '#5c6652' },
  { id: 'rust_ridge', name: 'Abandoned Quarry Coupe', kind: 'rusty', x: 2952, z: -135, heading: -1.1, color: '#6b4739' },
  { id: 'rust_north', name: 'Old Outpost Sedan', kind: 'rusty', x: 248, z: -2192, heading: 2.4, color: '#5f5b55' },
  // Classic Finnish icon vehicles: Ruscko wagon, Svoboda retro sedan & Valmet farm tractor!
  { id: 'ruscko', name: 'Ruscko 1962 Wagon', kind: 'ruscko', x: 562, z: -30, heading: -Math.PI * 0.5, color: '#8fa382' },
  { id: 'svoboda', name: 'Svoboda 1300', kind: 'svoboda', x: 30, z: -18, heading: 0.4, color: '#d8cfb8' },
  { id: 'tractor', name: 'Valmet 502 Tractor', kind: 'tractor', x: -124, z: -912, heading: Math.PI * 0.5, color: '#cf4826' },
  // 5 MORE drivable cars across Kesäjärvi!
  { id: 'corris', name: 'Corris 1300 Deluxe', kind: 'corris', x: 76, z: -22, heading: -0.35, color: '#d6cbb8' },
  { id: 'manta', name: 'Manta Rally Coupe', kind: 'manta', x: -1870, z: 1098, heading: Math.PI * 0.5, color: '#1d4ed8' },
  { id: 'pickup', name: 'Kuningas 4x4 Pickup', kind: 'pickup', x: 2992, z: -135, heading: -1.4, color: '#4a5d3b' },
  { id: 'cabrio', name: 'Korsu Summer Cabrio', kind: 'cabrio', x: 16, z: -1208, heading: Math.PI * 0.5, color: '#b91c1c' },
  { id: 'hatch', name: 'Pony GTI Hatchback', kind: 'hatch', x: -1512, z: -144, heading: 0.0, color: '#15803d' },
  // 5 Flyable Aircraft parked cleanly inside the open Airport Hangars ("garages")!
  { id: 'plane_cessna', name: 'Cessna 172 Skyhawk', kind: 'cessna', x: -3780, z: -1356, heading: Math.PI, color: '#f4f6f8' },
  { id: 'plane_cub', name: 'Piper Super Cub', kind: 'cub', x: -3740, z: -1356, heading: Math.PI, color: '#f2c12e' },
  { id: 'plane_extra', name: 'Extra 300 Aerobatic', kind: 'extra', x: -3700, z: -1356, heading: Math.PI, color: '#c8232c' },
  { id: 'plane_biplane', name: 'Antonov An-2 Biplane', kind: 'biplane', x: 3740, z: 1356, heading: 0, color: '#5c6b4e' },
  { id: 'plane_jet', name: 'Learjet 45 Business Jet', kind: 'jet', x: 3790, z: 1356, heading: 0, color: '#f5f4f0' },
  // SECRET off-grid Formula 1 car hidden beyond the far NE mountains with no roads!
  { id: 'f1_secret', name: 'Formula K-94 V10', kind: 'f1', x: 3440, z: -2140, heading: -2.2, color: '#d82226' },
];

// Build hollow 4-wall doorway colliders for EVERY enterable house!
function buildHollowHouseColliders(h: EnterableHouseSpec): CollisionBox[] {
  const wt = 0.35;
  const doorHalf = 1.05;
  const hw = h.w * 0.5;
  const hd = h.d * 0.5;
  const sideW = Math.max(0.4, (h.w - doorHalf * 2) * 0.5);
  return [
    { x: h.cx - hw, z: h.cz, hw: wt, hd }, // left wall
    { x: h.cx + hw, z: h.cz, hw: wt, hd }, // right wall
    { x: h.cx, z: h.cz - hd, hw, hd: wt }, // back wall
    { x: h.cx - doorHalf - sideW * 0.5, z: h.cz + hd, hw: sideW * 0.5, hd: wt }, // front-left
    { x: h.cx + doorHalf + sideW * 0.5, z: h.cz + hd, hw: sideW * 0.5, hd: wt }, // front-right
  ];
}

export const BUILDING_BOX_COLLIDERS: CollisionBox[] = [
  // Home Garage
  { x: 550, z: -50, hw: 5.5, hd: 1.0 },
  { x: 544.5, z: -43, hw: 0.8, hd: 6.0 },
  { x: 555.5, z: -43, hw: 0.8, hd: 6.0 },
  // Walk-in Teimo's Shop hollow walls
  { x: 33.2, z: -42.5, hw: 0.6, hd: 7.4 },
  { x: 50.8, z: -42.5, hw: 0.6, hd: 7.4 },
  { x: 42, z: -50.2, hw: 9.2, hd: 0.6 },
  { x: 36.2, z: -35.2, hw: 3.6, hd: 0.6 },
  { x: 47.8, z: -35.2, hw: 3.6, hd: 0.6 },
  { x: 42, z: -45.8, hw: 4.6, hd: 0.7 },
  // Hollow Pub Nappo walls (right next to Teimo's Shop! Open front doorway at z=-32.5, x ∈ [65.8, 70.2])
  { x: 60.5, z: -38, hw: 0.55, hd: 5.7 },
  { x: 75.5, z: -38, hw: 0.55, hd: 5.7 },
  { x: 68, z: -43.5, hw: 7.7, hd: 0.55 },
  { x: 63.1, z: -32.5, hw: 2.7, hd: 0.55 },
  { x: 72.9, z: -32.5, hw: 2.7, hd: 0.55 },
  { x: 68, z: -41.2, hw: 4.2, hd: 0.55 }, // wooden bar counter
  // Huge NON-SQUARE L-SHAPED PSK Supermarket hollow perimeter walls!
  //   Main hall: x ∈ [-32, 32], z ∈ [-1264, -1240]
  //   Front-right wing: x ∈ [8, 32], z ∈ [-1240, -1220]
  //   Open front doorway: x ∈ [-4.2, 4.2], z = -1240
  { x: -32.2, z: -1252.0, hw: 0.65, hd: 12.6 }, // left outer wall
  { x: 0.0, z: -1264.2, hw: 32.6, hd: 0.65 },   // full back outer wall
  { x: 32.2, z: -1242.0, hw: 0.65, hd: 22.6 },  // full right outer wall (hall + wing)
  { x: -18.1, z: -1239.8, hw: 13.9, hd: 0.65 }, // front-left wall up to doorway (-32..-4.2)
  { x: 6.1, z: -1239.8, hw: 1.9, hd: 0.65 },    // short pillar beside doorway (4.2..8.0)
  { x: 7.8, z: -1229.9, hw: 0.65, hd: 10.2 },   // wing inner-left wall (z -1240..-1220)
  { x: 20.0, z: -1219.8, hw: 12.4, hd: 0.65 },  // wing front wall (x 8..32)
  { x: -12.0, z: -1255.0, hw: 5.5, hd: 0.8 },   // checkout desk tucked near back-left

  // Grand Vuori Mountain Mosque hollow prayer hall walls (open double portal at +Z x ∈ [1376.5, 1383.5])
  { x: 1380 - 17.2, z: -1020, hw: 0.7, hd: 13.5 },
  { x: 1380 + 17.2, z: -1020, hw: 0.7, hd: 13.5 },
  { x: 1380, z: -1020 - 13.2, hw: 17.6, hd: 0.7 },
  { x: 1380 - 10.35, z: -1020 + 13.2, hw: 6.85, hd: 0.7 },
  { x: 1380 + 10.35, z: -1020 + 13.2, hw: 6.85, hd: 0.7 },

  // Repair shop
  { x: 112, z: 48, hw: 9.5, hd: 2.5 },
  // Big Apartment Blocks near western highway (South block -1525,-156 is now HOLLOW & ENTERABLE!)
  { x: -1546, z: -204, hw: 14, hd: 6.5 },
  { x: -1502, z: -204, hw: 14, hd: 6.5 },
  // Hollow south apartment block walls (open lobby doorway at z = -150.25, x ∈ [-1527.2, -1522.8])
  { x: -1539.2, z: -156, hw: 0.5, hd: 5.9 },
  { x: -1510.8, z: -156, hw: 0.5, hd: 5.9 },
  { x: -1525, z: -161.9, hw: 14.4, hd: 0.5 },
  { x: -1533.1, z: -150.2, hw: 6.1, hd: 0.5 },
  { x: -1516.9, z: -150.2, hw: 6.1, hd: 0.5 },
  // Hollow Sisu Boxing Studio walls (open front doorway at z = -156, x ∈ [242.5, 247.5])
  { x: 234, z: -165, hw: 0.6, hd: 9.2 },
  { x: 256, z: -165, hw: 0.6, hd: 9.2 },
  { x: 245, z: -174.2, hw: 11.4, hd: 0.6 },
  { x: 238.2, z: -155.8, hw: 4.3, hd: 0.6 },
  { x: 251.8, z: -155.8, hw: 4.3, hd: 0.6 },
  // Non-house auxiliary buildings
  { x: -165, z: -916, hw: 7.8, hd: 5.5 }, // barn
  { x: -365, z: -202, hw: 3.6, hd: 3.0 }, // sauna
  { x: 428, z: 788, hw: 8.5, hd: 4.8 }, // sawmill shed
  { x: 2980, z: -174, hw: 9.0, hd: 5.5 }, // quarry depot
  // All 8 enterable Nordic houses with real doorways!
  ...ENTERABLE_HOUSES.flatMap(buildHollowHouseColliders),
  // Hollow side & rear walls for ALL Airport Hangars so planes can taxi straight out the open bay!
  ...AIRPORTS.flatMap((ap) =>
    ap.hangars.flatMap((h) => [
      { x: h.x - h.w * 0.5, z: h.z, hw: 0.65, hd: h.d * 0.5 },
      { x: h.x + h.w * 0.5, z: h.z, hw: 0.65, hd: h.d * 0.5 },
      { x: h.x, z: h.z - h.facingZ * h.d * 0.5, hw: h.w * 0.5, hd: 0.65 },
    ])
  ),
];
