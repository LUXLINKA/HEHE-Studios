import * as THREE from 'three';
import { GRANDMA_POS, PSK_INTERIOR, SHOP_INTERIOR, getTerrainHeight } from './worldLayout';

export interface AnimatedNpc {
  group: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftForearm: THREE.Group;
  rightForearm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  torso: THREE.Mesh;
  patrol?: Array<{ x: number; z: number }>;
  patrolIdx: number;
  speed: number;
  phase: number;
  baseY: number;
  isTeimo?: boolean;
  isGrandma?: boolean;
  staggerTimer: number;
  vx: number;
  vz: number;
  hp: number;
  dead: boolean;
  respawnTimer: number;
  homeX: number;
  homeZ: number;
}

// Smooth organic Lathe profiles (no blocky Minecraft cubes!)
function buildTorsoGeo(): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0.01, -0.28),
    new THREE.Vector2(0.165, -0.27),
    new THREE.Vector2(0.175, -0.14), // waist / hips
    new THREE.Vector2(0.168, -0.02), // slight waist taper
    new THREE.Vector2(0.205, 0.14), // ribcage
    new THREE.Vector2(0.228, 0.25), // rounded broad chest/shoulders
    new THREE.Vector2(0.175, 0.30), // trapezius slope
    new THREE.Vector2(0.075, 0.32), // collar base
    new THREE.Vector2(0.01, 0.32),
  ];
  const g = new THREE.LatheGeometry(pts, 14);
  g.scale(1.12, 1.0, 0.72);
  g.computeVertexNormals();
  return g;
}

function buildHeadGeo(): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0.01, -0.14), // chin bottom
    new THREE.Vector2(0.068, -0.125), // jaw
    new THREE.Vector2(0.105, -0.075), // cheeks
    new THREE.Vector2(0.118, 0.01), // mid face
    new THREE.Vector2(0.124, 0.085), // temples / brow
    new THREE.Vector2(0.112, 0.145), // upper forehead
    new THREE.Vector2(0.065, 0.185), // crown
    new THREE.Vector2(0.01, 0.195),
  ];
  const g = new THREE.LatheGeometry(pts, 16);
  g.scale(0.96, 1.0, 1.08);
  g.computeVertexNormals();
  return g;
}

function buildPelvisGeo(): THREE.SphereGeometry {
  const g = new THREE.SphereGeometry(0.18, 12, 10);
  g.scale(1.15, 0.7, 0.8);
  return g;
}

function buildShoeGeo(): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.01, -0.12),
    new THREE.Vector2(0.068, -0.10),
    new THREE.Vector2(0.072, 0.03),
    new THREE.Vector2(0.066, 0.11),
    new THREE.Vector2(0.045, 0.155),
    new THREE.Vector2(0.01, 0.165),
  ];
  const g = new THREE.LatheGeometry(pts, 12);
  g.rotateX(Math.PI / 2);
  g.scale(0.95, 0.56, 1.0);
  g.computeVertexNormals();
  return g;
}

// Build shared reusable geometries once so all NPCs stay ultra fast!
interface SharedNpcGeos {
  torso: THREE.BufferGeometry;
  pelvis: THREE.BufferGeometry;
  neck: THREE.BufferGeometry;
  head: THREE.BufferGeometry;
  ear: THREE.BufferGeometry;
  nose: THREE.BufferGeometry;
  eyeBall: THREE.BufferGeometry;
  pupil: THREE.BufferGeometry;
  brow: THREE.BufferGeometry;
  shoulder: THREE.BufferGeometry;
  upperArm: THREE.BufferGeometry;
  foreArm: THREE.BufferGeometry;
  hand: THREE.BufferGeometry;
  thigh: THREE.BufferGeometry;
  calf: THREE.BufferGeometry;
  shoe: THREE.BufferGeometry;
  glassesRim: THREE.BufferGeometry;
  mustache: THREE.BufferGeometry;
  hairCap: THREE.BufferGeometry;
  sideHair: THREE.BufferGeometry;
  capDome: THREE.BufferGeometry;
  capBrim: THREE.BufferGeometry;
  dispose: () => void;
}

function createSharedGeos(): SharedNpcGeos {
  const torso = buildTorsoGeo();
  const pelvis = buildPelvisGeo();
  const neck = new THREE.CylinderGeometry(0.058, 0.068, 0.14, 10);
  const head = buildHeadGeo();
  const ear = new THREE.SphereGeometry(0.028, 8, 8);
  ear.scale(0.55, 1.15, 0.85);
  const nose = new THREE.SphereGeometry(0.024, 10, 8);
  nose.scale(0.8, 1.25, 1.35);
  const eyeBall = new THREE.SphereGeometry(0.022, 10, 8);
  const pupil = new THREE.SphereGeometry(0.011, 8, 8);
  const brow = new THREE.CapsuleGeometry(0.008, 0.036, 4, 6);
  brow.rotateZ(Math.PI / 2);
  const shoulder = new THREE.SphereGeometry(0.072, 10, 8);
  const upperArm = new THREE.CylinderGeometry(0.062, 0.052, 0.28, 10);
  upperArm.translate(0, -0.14, 0);
  const foreArm = new THREE.CylinderGeometry(0.05, 0.04, 0.26, 10);
  foreArm.translate(0, -0.13, 0);
  const hand = new THREE.SphereGeometry(0.048, 10, 8);
  hand.scale(0.82, 1.1, 0.62);
  const thigh = new THREE.CylinderGeometry(0.092, 0.074, 0.4, 10);
  thigh.translate(0, -0.2, 0);
  const calf = new THREE.CylinderGeometry(0.072, 0.054, 0.38, 10);
  calf.translate(0, -0.19, 0);
  const shoe = buildShoeGeo();
  const glassesRim = new THREE.TorusGeometry(0.036, 0.0055, 8, 18);
  const mustache = new THREE.TorusGeometry(0.048, 0.011, 7, 14, Math.PI * 0.92);
  mustache.rotateZ(Math.PI * 0.04);
  const hairCap = new THREE.SphereGeometry(0.132, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.54);
  hairCap.scale(0.98, 0.95, 1.1);
  const sideHair = new THREE.SphereGeometry(0.088, 10, 8);
  sideHair.scale(0.68, 0.72, 1.15);
  const capDome = new THREE.SphereGeometry(0.134, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52);
  capDome.scale(1.0, 0.84, 1.08);
  const capBrim = new THREE.CylinderGeometry(0.115, 0.125, 0.016, 12, 1, false, -Math.PI * 0.5, Math.PI);
  capBrim.scale(0.95, 1, 1.25);

  const all: THREE.BufferGeometry[] = [
    torso, pelvis, neck, head, ear, nose, eyeBall, pupil, brow,
    shoulder, upperArm, foreArm, hand, thigh, calf, shoe,
    glassesRim, mustache, hairCap, sideHair, capDome, capBrim,
  ];
  return {
    torso, pelvis, neck, head, ear, nose, eyeBall, pupil, brow,
    shoulder, upperArm, foreArm, hand, thigh, calf, shoe,
    glassesRim, mustache, hairCap, sideHair, capDome, capBrim,
    dispose: () => all.forEach((g) => g.dispose()),
  };
}

function makeCharacter(
  geos: SharedNpcGeos,
  opts: {
    shirtColor: string;
    pantsColor: string;
    skinColor?: string;
    hairColor?: string;
    glasses?: boolean;
    mustache?: boolean;
    vest?: boolean;
    balding?: boolean;
    hatColor?: string;
    scale?: number;
    castShadow?: boolean;
  }
): Omit<AnimatedNpc, 'patrol' | 'patrolIdx' | 'speed' | 'phase' | 'baseY' | 'isTeimo' | 'staggerTimer' | 'vx' | 'vz' | 'hp' | 'dead' | 'respawnTimer' | 'homeX' | 'homeZ'> {
  const group = new THREE.Group();
  const s = opts.scale ?? 1;
  group.scale.setScalar(s);

  const skinMat = new THREE.MeshStandardMaterial({ color: opts.skinColor ?? '#dfbaa0', roughness: 0.62 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: opts.shirtColor, roughness: 0.78 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: opts.pantsColor, roughness: 0.85 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x2a241f, roughness: 0.72 });
  const hairMat = new THREE.MeshStandardMaterial({ color: opts.hairColor ?? '#4a3728', roughness: 0.84 });
  const scleraMat = new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.3 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e2024, roughness: 0.3, metalness: 0.55 });
  const lipMat = new THREE.MeshStandardMaterial({ color: '#b57a68', roughness: 0.68 });
  const cs = !!opts.castShadow;

  // Pelvis / Hips
  const pelvis = new THREE.Mesh(geos.pelvis, pantsMat);
  pelvis.position.y = 0.82;
  pelvis.castShadow = cs;
  group.add(pelvis);

  // Tapered organic legs with rounded shoes
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.105, 0.82, 0);
  const lt = new THREE.Mesh(geos.thigh, pantsMat);
  const lc = new THREE.Mesh(geos.calf, pantsMat);
  lc.position.y = -0.38;
  const ls = new THREE.Mesh(geos.shoe, shoeMat);
  ls.position.set(0, -0.77, 0.045);
  lt.castShadow = cs;
  lc.castShadow = cs;
  leftLeg.add(lt, lc, ls);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.105, 0.82, 0);
  const rt = new THREE.Mesh(geos.thigh, pantsMat);
  const rc = new THREE.Mesh(geos.calf, pantsMat);
  rc.position.y = -0.38;
  const rs = new THREE.Mesh(geos.shoe, shoeMat);
  rs.position.set(0, -0.77, 0.045);
  rt.castShadow = cs;
  rc.castShadow = cs;
  rightLeg.add(rt, rc, rs);
  group.add(leftLeg, rightLeg);

  // Smooth sculpted torso (waist -> chest -> sloping shoulders)
  const torso = new THREE.Mesh(geos.torso, shirtMat);
  torso.position.y = 1.13;
  torso.castShadow = cs;
  group.add(torso);

  // Optional tailored shopkeeper vest / crisp shirt front for Teimo!
  if (opts.vest) {
    const vestMat = new THREE.MeshStandardMaterial({ color: '#5c412d', roughness: 0.82 });
    const collarMat = new THREE.MeshStandardMaterial({ color: '#eee9dc', roughness: 0.72 });
    const tieMat = new THREE.MeshStandardMaterial({ color: '#8c2d25', roughness: 0.72 });

    const vestBody = new THREE.Mesh(geos.torso, vestMat);
    vestBody.scale.set(1.03, 0.88, 1.04);
    vestBody.position.set(0, 1.11, 0);
    group.add(vestBody);

    const shirtV = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.24, 0.03), collarMat);
    shirtV.position.set(0, 1.29, 0.16);
    shirtV.rotation.x = -0.08;
    group.add(shirtV);

    const tie = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.024, 0.26, 6), tieMat);
    tie.position.set(0, 1.24, 0.175);
    group.add(tie);
  }

  // Smooth neck connecting torso & head naturally
  const neck = new THREE.Mesh(geos.neck, skinMat);
  neck.position.set(0, 1.46, 0);
  group.add(neck);

  // Articulated rounded arms with elbow bend & smooth hands
  const makeArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.265, 1.38, 0);
    const sh = new THREE.Mesh(geos.shoulder, shirtMat);
    const ua = new THREE.Mesh(geos.upperArm, shirtMat);
    ua.castShadow = cs;
    const forearm = new THREE.Group();
    forearm.position.set(0, -0.27, 0);
    const fa = new THREE.Mesh(geos.foreArm, opts.vest ? shirtMat : skinMat);
    fa.castShadow = cs;
    const hd = new THREE.Mesh(geos.hand, skinMat);
    hd.position.set(0, -0.275, 0.01);
    forearm.add(fa, hd);
    arm.add(sh, ua, forearm);
    return { arm, forearm };
  };
  const left = makeArm(-1);
  const right = makeArm(1);
  group.add(left.arm, right.arm);

  // Sculpted organic HEAD with ears, nose bridge, eyes, eyebrows, lips, glasses, mustache & hair!
  const head = new THREE.Group();
  head.position.set(0, 1.63, 0.01);
  const skull = new THREE.Mesh(geos.head, skinMat);
  skull.castShadow = cs;
  head.add(skull);

  // Ears
  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(geos.ear, skinMat);
    ear.position.set(sx * 0.118, 0.02, -0.01);
    head.add(ear);
  }

  // Sculpted nose, gentle warm cheek blush & friendly subtle smile!
  const nose = new THREE.Mesh(geos.nose, skinMat);
  nose.position.set(0, 0.008, 0.132);
  nose.scale.set(0.75, 0.95, 0.92);
  head.add(nose);

  const cheekMat = new THREE.MeshStandardMaterial({ color: '#dfa092', roughness: 0.78 });
  for (const sx of [-0.064, 0.064]) {
    const blush = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), cheekMat);
    blush.scale.set(1.2, 0.75, 0.32);
    blush.position.set(sx, -0.012, 0.114);
    head.add(blush);
  }

  const mouth = new THREE.Mesh(
    new THREE.TorusGeometry(0.026, 0.006, 6, 12, Math.PI * 0.78),
    lipMat
  );
  mouth.rotation.z = Math.PI * 1.11;
  mouth.position.set(0, -0.056, 0.116);
  head.add(mouth);

  // Expressive friendly eyes (white sclera + warm blue/hazel iris + dark pupil + catchlight) & gentle arched brows!
  const irisColors = ['#3b6fa0', '#4f7a52', '#6e5237'];
  const irisColor = irisColors[Math.floor((opts.shirtColor.charCodeAt(1) || 1) % irisColors.length)];
  const irisMat = new THREE.MeshStandardMaterial({ color: irisColor, roughness: 0.25 });
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  for (const sx of [-0.044, 0.044]) {
    const white = new THREE.Mesh(geos.eyeBall, scleraMat);
    white.scale.set(1.05, 0.92, 0.65);
    white.position.set(sx, 0.046, 0.113);
    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.0125, 8, 8), irisMat);
    iris.position.set(sx, 0.046, 0.123);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.007, 6, 6), darkMat);
    pupil.position.set(sx, 0.046, 0.129);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.0032, 6, 6), glintMat);
    glint.position.set(sx + 0.004, 0.051, 0.133);
    const brow = new THREE.Mesh(geos.brow, hairMat);
    brow.scale.set(0.95, 0.72, 0.85);
    brow.position.set(sx, 0.082, 0.118);
    // Gentle relaxed neutral arc (no angry slanted "thief" brows!)
    brow.rotation.z = Math.PI / 2 + (sx < 0 ? 0.05 : -0.05);
    head.add(white, iris, pupil, glint, brow);
  }

  // Teimo's iconic thin round 1970s glasses with nose bridge & side arms!
  if (opts.glasses) {
    for (const sx of [-0.048, 0.048]) {
      const rim = new THREE.Mesh(geos.glassesRim, darkMat);
      rim.position.set(sx, 0.048, 0.136);
      head.add(rim);
      const temple = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.007, 0.14), darkMat);
      temple.position.set(sx + (sx < 0 ? -0.036 : 0.036), 0.052, 0.068);
      head.add(temple);
    }
    const bridge = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.028, 6), darkMat);
    bridge.rotation.z = Math.PI / 2;
    bridge.position.set(0, 0.052, 0.139);
    head.add(bridge);
  }

  // Curved natural Finnish mustache (fuller when wearing Teimo's classic cap!)
  if (opts.mustache) {
    const stache = new THREE.Mesh(geos.mustache, hairMat);
    stache.position.set(0, -0.044, 0.125);
    stache.scale.set(1.18, 1.25, 1.15);
    stache.rotation.x = 0.15;
    head.add(stache);
  }

  // Hair styling (receding smooth side hair for Teimo vs full swept cap for others!)
  if (opts.balding) {
    for (const sx of [-1, 1]) {
      const tuft = new THREE.Mesh(geos.sideHair, hairMat);
      tuft.position.set(sx * 0.095, 0.065, -0.035);
      head.add(tuft);
    }
    const back = new THREE.Mesh(new THREE.SphereGeometry(0.118, 12, 8, 0, Math.PI * 2, Math.PI * 0.35, Math.PI * 0.45), hairMat);
    back.position.set(0, 0.04, -0.026);
    back.scale.set(0.95, 0.85, 1.05);
    head.add(back);
  } else {
    const hair = new THREE.Mesh(geos.hairCap, hairMat);
    hair.position.set(0, 0.06, -0.012);
    head.add(hair);
  }

  // Smooth cap lifted higher so eyes & friendly brows are completely clear (no thief look!)
  if (opts.hatColor) {
    const capMat = new THREE.MeshStandardMaterial({ color: opts.hatColor, roughness: 0.78 });
    const dome = new THREE.Mesh(geos.capDome, capMat);
    dome.position.set(0, 0.114, -0.012);
    const brim = new THREE.Mesh(geos.capBrim, capMat);
    brim.position.set(0, 0.122, 0.105);
    brim.scale.set(0.88, 1.0, 0.85);
    brim.rotation.x = -0.06;
    head.add(dome, brim);
  }

  group.add(head);
  return {
    group,
    head,
    leftArm: left.arm,
    rightArm: right.arm,
    leftForearm: left.forearm,
    rightForearm: right.forearm,
    leftLeg,
    rightLeg,
    torso,
  };
}

export interface NpcSystem {
  group: THREE.Group;
  teimo: AnimatedNpc;
  grandma: AnimatedNpc;
  pushOrHit: (
    x: number,
    z: number,
    dirX: number,
    dirZ: number,
    force: number,
    radius: number,
    damage?: number
  ) => { name: string; killed: boolean; hp: number } | null;
  update: (dt: number, elapsed: number, playerX: number, playerZ: number) => void;
  dispose: () => void;
}

export function buildWorldNpcs(): NpcSystem {
  const group = new THREE.Group();
  const geos = createSharedGeos();
  const npcs: AnimatedNpc[] = [];

  // 1. Detailed TEIMO behind the counter: NO glasses, fuller mustache, and classic dark shopkeeper cap!
  const teimoParts = makeCharacter(geos, {
    shirtColor: '#8d6c4d',
    pantsColor: '#3a3a3e',
    hairColor: '#594637',
    glasses: false,
    mustache: true,
    vest: true,
    balding: false,
    hatColor: '#253547',
    scale: 1.02,
    castShadow: true,
  });
  const teimoY = getTerrainHeight(SHOP_INTERIOR.counterX, SHOP_INTERIOR.counterZ) + 0.2;
  teimoParts.group.position.set(SHOP_INTERIOR.counterX, teimoY, SHOP_INTERIOR.counterZ - 1.25);
  group.add(teimoParts.group);
  const teimo: AnimatedNpc = {
    ...teimoParts,
    patrolIdx: 0,
    speed: 0,
    phase: 0,
    baseY: teimoY,
    isTeimo: true,
    staggerTimer: 0,
    vx: 0,
    vz: 0,
    hp: 100,
    dead: false,
    respawnTimer: 0,
    homeX: SHOP_INTERIOR.counterX,
    homeZ: SHOP_INTERIOR.counterZ - 1.25,
  };
  npcs.push(teimo);

  // 2. Repair Shop Mechanic (Mäkelä Korjaamo) in blue overalls & cap
  const mechY = getTerrainHeight(106, 36) + 0.1;
  const mechParts = makeCharacter(geos, {
    shirtColor: '#244d78',
    pantsColor: '#1f3955',
    hairColor: '#3b2b1e',
    mustache: true,
    hatColor: '#b93829',
    castShadow: true,
  });
  mechParts.group.position.set(106, mechY, 36);
  mechParts.group.rotation.y = Math.PI;
  group.add(mechParts.group);
  npcs.push({ ...mechParts, patrolIdx: 0, speed: 0, phase: 1.4, baseY: mechY, staggerTimer: 0, vx: 0, vz: 0, hp: 100, dead: false, respawnTimer: 0, homeX: 106, homeZ: 36 });

  // 2b. PSK Supermarket clerk behind checkout desk
  const pskY = getTerrainHeight(PSK_INTERIOR.counterX, PSK_INTERIOR.counterZ) + 0.18;
  const pskParts = makeCharacter(geos, {
    shirtColor: '#1b5096',
    pantsColor: '#252c36',
    hairColor: '#5c422c',
    hatColor: '#f2c12e',
    castShadow: false,
  });
  pskParts.group.position.set(PSK_INTERIOR.counterX, pskY, PSK_INTERIOR.counterZ - 1.3);
  group.add(pskParts.group);
  npcs.push({ ...pskParts, patrolIdx: 0, speed: 0, phase: 0.6, baseY: pskY, staggerTimer: 0, vx: 0, vz: 0, hp: 100, dead: false, respawnTimer: 0, homeX: PSK_INTERIOR.counterX, homeZ: PSK_INTERIOR.counterZ - 1.3 });

  // 2c. GRANDMA (Mummo) on her porch — white hair bun, cardigan, woven apron & NO chunky neck ring!
  const gmaY = getTerrainHeight(GRANDMA_POS.x, GRANDMA_POS.z) + 0.34;
  const gmaParts = makeCharacter(geos, {
    shirtColor: '#8d5d72',
    pantsColor: '#4e4852',
    skinColor: '#e8ccb6',
    hairColor: '#dcdcd8',
    glasses: true,
    mustache: false,
    balding: false,
    scale: 0.9,
    castShadow: true,
  });
  // Add Grandma's silver hair bun & woven front apron (chunky red neck ring REMOVED!)
  const bun = new THREE.Mesh(
    new THREE.SphereGeometry(0.072, 10, 8),
    new THREE.MeshStandardMaterial({ color: '#d8d8d4', roughness: 0.85 })
  );
  bun.position.set(0, 0.14, -0.14);
  gmaParts.head.add(bun);
  const apron = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.56, 0.04),
    new THREE.MeshStandardMaterial({ color: '#f2ece0', roughness: 0.86 })
  );
  apron.position.set(0, 0.92, 0.155);
  gmaParts.group.add(apron);

  gmaParts.group.position.set(GRANDMA_POS.x, gmaY, GRANDMA_POS.z);
  group.add(gmaParts.group);
  const grandma: AnimatedNpc = {
    ...gmaParts,
    patrolIdx: 0,
    speed: 0,
    phase: 2.2,
    baseY: gmaY,
    isGrandma: true,
    staggerTimer: 0,
    vx: 0,
    vz: 0,
    hp: 90,
    dead: false,
    respawnTimer: 0,
    homeX: GRANDMA_POS.x,
    homeZ: GRANDMA_POS.z,
  };
  npcs.push(grandma);

  // 3. Walking Town, Apartment Courtyard, Pier, & Village NPCs!
  const walkers: Array<{ shirt: string; pants: string; hat?: string; hair?: string; patrol: Array<{ x: number; z: number }>; speed: number }> = [
    { shirt: '#b5563b', pants: '#2d3748', hair: '#3b2a1e', patrol: [{ x: -1512, z: -180 }, { x: -1548, z: -180 }], speed: 1.45 },
    { shirt: '#497355', pants: '#3b352c', hat: '#d8c37c', patrol: [{ x: -1540, z: -168 }, { x: -1496, z: -168 }], speed: 1.2 },
    { shirt: '#4a6b8c', pants: '#222831', hair: '#7a5a3a', patrol: [{ x: -1522, z: -192 }, { x: -1522, z: -162 }], speed: 1.35 },
    { shirt: '#c9963c', pants: '#2c3e50', hair: '#2e241b', patrol: [{ x: 24, z: -20 }, { x: 52, z: -20 }], speed: 1.3 },
    { shirt: '#7d4a58', pants: '#363b40', hair: '#8c653e', patrol: [{ x: 8, z: -14 }, { x: 8, z: -36 }], speed: 1.15 },
    { shirt: '#6a8f73', pants: '#4a4236', hair: '#543c29', patrol: [{ x: -356, z: -186 }, { x: -366, z: -190 }], speed: 0.9 },
    { shirt: '#8c3b2e', pants: '#283644', hat: '#4f3a25', patrol: [{ x: -128, z: -912 }, { x: -152, z: -912 }], speed: 1.1 },
    { shirt: '#d4822a', pants: '#2e3338', hat: '#e5b93c', patrol: [{ x: 2968, z: -148 }, { x: 2994, z: -152 }], speed: 1.35 },
  ];

  walkers.forEach((w, idx) => {
    const p = makeCharacter(geos, { shirtColor: w.shirt, pantsColor: w.pants, hatColor: w.hat, hairColor: w.hair });
    const start = w.patrol[0];
    const sy = getTerrainHeight(start.x, start.z);
    p.group.position.set(start.x, sy, start.z);
    group.add(p.group);
    npcs.push({
      ...p,
      patrol: w.patrol,
      patrolIdx: 1 % w.patrol.length,
      speed: w.speed,
      phase: idx * 0.9,
      baseY: sy,
      staggerTimer: 0,
      vx: 0,
      vz: 0,
      hp: 100,
      dead: false,
      respawnTimer: 0,
      homeX: start.x,
      homeZ: start.z,
    });
  });

  const pushOrHit = (
    x: number,
    z: number,
    dirX: number,
    dirZ: number,
    force: number,
    radius: number,
    damage = 0
  ): { name: string; killed: boolean; hp: number } | null => {
    for (const npc of npcs) {
      if (npc.dead) continue;
      const dx = npc.group.position.x - x;
      const dz = npc.group.position.z - z;
      const d = Math.hypot(dx, dz);
      if (d < radius) {
        npc.vx = dirX * force;
        npc.vz = dirZ * force;
        npc.staggerTimer = 0.65;
        let killed = false;
        if (damage > 0) {
          npc.hp = Math.max(0, npc.hp - damage);
          if (npc.hp <= 0) {
            npc.dead = true;
            npc.respawnTimer = 28;
            npc.group.rotation.x = -Math.PI * 0.48;
            npc.group.position.y = npc.baseY + 0.12;
            killed = true;
          }
        }
        const name = npc.isTeimo ? 'Teimo' : npc.isGrandma ? 'Grandma' : 'Villager';
        return { name, killed, hp: npc.hp };
      }
    }
    return null;
  };

  const update = (dt: number, elapsed: number, playerX: number, playerZ: number) => {
    for (const npc of npcs) {
      if (npc.dead) {
        npc.respawnTimer -= dt;
        if (npc.respawnTimer <= 0) {
          npc.dead = false;
          npc.hp = 100;
          npc.group.rotation.x = 0;
          npc.group.position.set(npc.homeX, npc.baseY, npc.homeZ);
        }
        continue;
      }
      // Hit / shove stagger knockback!
      if (npc.staggerTimer > 0) {
        npc.staggerTimer -= dt;
        npc.group.position.x += npc.vx * dt;
        npc.group.position.z += npc.vz * dt;
        npc.vx *= Math.pow(0.08, dt);
        npc.vz *= Math.pow(0.08, dt);
        if (npc.isTeimo) {
          // Keep Teimo inside behind the counter
          npc.group.position.x = Math.max(38.4, Math.min(45.6, npc.group.position.x));
          npc.group.position.z = Math.max(-48.6, Math.min(-46.6, npc.group.position.z));
        } else {
          npc.group.position.y = getTerrainHeight(npc.group.position.x, npc.group.position.z);
        }
        npc.torso.rotation.x = Math.sin(npc.staggerTimer * 18) * 0.25;
        npc.leftArm.rotation.x = -0.8;
        npc.rightArm.rotation.x = -0.8;
        continue;
      } else {
        npc.torso.rotation.x = THREE.MathUtils.damp(npc.torso.rotation.x, 0, 8, dt);
      }

      if (npc.isTeimo) {
        const dx = playerX - npc.group.position.x;
        const dz = playerZ - npc.group.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 18) {
          const targetYaw = Math.atan2(dx, dz);
          npc.group.rotation.y = THREE.MathUtils.lerp(npc.group.rotation.y, targetYaw, Math.min(1, dt * 4));
        }
        // Subtle natural breathing & friendly counter gesture/wave
        npc.torso.scale.y = 1 + Math.sin(elapsed * 2.1) * 0.014;
        npc.head.rotation.x = Math.sin(elapsed * 1.1) * 0.04;
        npc.leftArm.rotation.x = -0.18 + Math.sin(elapsed * 1.4) * 0.06;
        npc.leftForearm.rotation.x = -0.45;
        if (dist < 7.5) {
          npc.rightArm.rotation.x = -0.95 + Math.sin(elapsed * 4.5) * 0.22;
          npc.rightForearm.rotation.x = -0.65;
          npc.rightArm.rotation.z = -0.22;
        } else {
          npc.rightArm.rotation.x = -0.14 + Math.sin(elapsed * 1.3 + 1) * 0.06;
          npc.rightForearm.rotation.x = -0.32;
          npc.rightArm.rotation.z = 0;
        }
        continue;
      }

      if (npc.isGrandma) {
        const dx = playerX - npc.group.position.x;
        const dz = playerZ - npc.group.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 14) {
          npc.group.rotation.y = THREE.MathUtils.lerp(npc.group.rotation.y, Math.atan2(dx, dz), Math.min(1, dt * 3));
        }
        npc.torso.scale.y = 1 + Math.sin(elapsed * 1.6) * 0.012;
        npc.head.rotation.x = Math.sin(elapsed * 0.9) * 0.05;
        npc.leftArm.rotation.x = -0.35 + Math.sin(elapsed * 1.2) * 0.08;
        npc.leftForearm.rotation.x = -0.65;
        npc.rightArm.rotation.x = dist < 7 ? -0.9 + Math.sin(elapsed * 3.8) * 0.18 : -0.32;
        npc.rightForearm.rotation.x = -0.7;
        continue;
      }

      const pdx = playerX - npc.group.position.x;
      const pdz = playerZ - npc.group.position.z;
      if (pdx * pdx + pdz * pdz > 280 * 280) continue;

      if (!npc.patrol || npc.patrol.length < 2) {
        npc.torso.scale.y = 1 + Math.sin(elapsed * 2.0 + npc.phase) * 0.012;
        npc.rightArm.rotation.x = -0.4 + Math.sin(elapsed * 1.8 + npc.phase) * 0.25;
        npc.rightForearm.rotation.x = -0.65;
        npc.leftArm.rotation.x = -0.15;
        npc.leftForearm.rotation.x = -0.35;
        continue;
      }

      const tgt = npc.patrol[npc.patrolIdx];
      const dx = tgt.x - npc.group.position.x;
      const dz = tgt.z - npc.group.position.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.8) {
        npc.patrolIdx = (npc.patrolIdx + 1) % npc.patrol.length;
      } else {
        const vx = (dx / d) * npc.speed;
        const vz = (dz / d) * npc.speed;
        npc.group.position.x += vx * dt;
        npc.group.position.z += vz * dt;
        npc.group.position.y = getTerrainHeight(npc.group.position.x, npc.group.position.z);
        npc.group.rotation.y = Math.atan2(vx, vz);
      }

      const walk = elapsed * 5.0 * (npc.speed / 1.3) + npc.phase;
      const swing = Math.sin(walk) * 0.44;
      npc.leftLeg.rotation.x = swing;
      npc.rightLeg.rotation.x = -swing;
      npc.leftArm.rotation.x = -swing * 0.65;
      npc.rightArm.rotation.x = swing * 0.65;
      npc.leftForearm.rotation.x = -Math.max(0.18, -swing * 0.7);
      npc.rightForearm.rotation.x = -Math.max(0.18, swing * 0.7);
      npc.head.rotation.y = Math.sin(walk * 0.5) * 0.08;
    }
  };

  return {
    group,
    teimo,
    grandma,
    pushOrHit,
    update,
    dispose: () => geos.dispose(),
  };
}
