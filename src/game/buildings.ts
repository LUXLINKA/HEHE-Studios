import * as THREE from 'three';
import {
  DIRT_ROADS,
  ENTERABLE_HOUSES,
  EnterableHouseSpec,
  HIGHWAY_HALF_WIDTH,
  HIGHWAY_POINTS,
  HIGHWAY_RX,
  HIGHWAY_RZ,
  LANDMARKS,
  LIGHTHOUSE_SPEC,
  MOSQUE_SPEC,
  PSK_INTERIOR,
  RACE_TRACK,
  SHOP_INTERIOR,
  SUN_RAY_HIGHWAYS,
  getHighwayHeight,
  getRaceTrackPoint,
  getTerrainHeight,
} from './worldLayout';
import { ProceduralTexturePack } from './textures';
import { applyAsphaltWeatherShader, SeasonUniformRef, WetnessUniformRef } from './shaders';

// Realistic architectural Finnish overhanging gable roof — NOT a plain kid-style triangle!
// Includes sloped deck panels, wide eave overhang, fascia boards, gable bargeboards,
// metal ridge cap, rain gutters, corner downspouts, rafter tails & attic gable vents.
function makePitchedRoof(
  width: number,
  depth: number,
  height: number,
  roofMat: THREE.Material,
  trimMat?: THREE.Material,
  wallMat?: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const ovX = 0.72; // wide authentic Nordic eave overhang
  const ovZ = 0.65;
  const hw = width * 0.5 + ovX;
  const hd = depth * 0.5 + ovZ;
  const slopeLen = Math.hypot(hw, height) + 0.16;
  const slopeAng = Math.atan2(height, hw);

  const gutterMat = new THREE.MeshStandardMaterial({ color: 0x262b30, metalness: 0.65, roughness: 0.42 });
  const fasciaMat = trimMat ?? gutterMat;

  // Solid recessed triangular gable end infill walls (painted siding inside bargeboards)
  if (wallMat) {
    const tri = new THREE.Shape();
    tri.moveTo(-width * 0.5, 0);
    tri.lineTo(0, height - 0.1);
    tri.lineTo(width * 0.5, 0);
    tri.closePath();
    const gGeo = new THREE.ExtrudeGeometry(tri, { depth: 0.24, bevelEnabled: false });
    for (const sz of [-depth * 0.5 + 0.02, depth * 0.5 - 0.22]) {
      const gw = new THREE.Mesh(gGeo, wallMat);
      gw.position.z = sz;
      gw.castShadow = true;
      gw.receiveShadow = true;
      g.add(gw);
    }
    // Classic gable attic louver vent
    for (const sz of [-depth * 0.5 - 0.05, depth * 0.5 + 0.05]) {
      const vent = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.52, 0.1), fasciaMat);
      vent.position.set(0, height * 0.48, sz);
      const slats = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.36, 0.12), gutterMat);
      slats.position.set(0, height * 0.48, sz);
      g.add(vent, slats);
    }
  }

  // Twin sloped overhanging roof planes with crisp edge thickness
  for (const side of [-1, 1]) {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(slopeLen, 0.22, hd * 2), roofMat);
    panel.position.set(side * (hw * 0.5), height * 0.5 + 0.04, 0);
    panel.rotation.z = -side * slopeAng;
    panel.castShadow = true;
    panel.receiveShadow = true;
    g.add(panel);

    // Side fascia board along eave
    const fascia = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, hd * 2 + 0.04), fasciaMat);
    fascia.position.set(side * hw, 0.02, 0);
    g.add(fascia);

    // Half-round dark metal rain gutter along eave
    const gutter = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, hd * 2 + 0.1, 8, 1, false, 0, Math.PI), gutterMat);
    gutter.rotation.x = Math.PI / 2;
    gutter.rotation.z = Math.PI;
    gutter.position.set(side * (hw + 0.09), -0.06, 0);
    g.add(gutter);

    // Corner vertical downspout pipe
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 3.6, 8), gutterMat);
    pipe.position.set(side * (width * 0.5 + 0.14), -1.85, depth * 0.5 + 0.06);
    g.add(pipe);

    // Gable front & back angled bargeboards
    for (const sz of [-hd, hd]) {
      const barge = new THREE.Mesh(new THREE.BoxGeometry(slopeLen + 0.08, 0.24, 0.1), fasciaMat);
      barge.position.set(side * (hw * 0.5), height * 0.5 - 0.02, sz);
      barge.rotation.z = -side * slopeAng;
      g.add(barge);
    }
  }

  // Dark standing-seam metal ridge cap running down peak
  const ridgeCap = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, hd * 2 + 0.18), gutterMat);
  ridgeCap.position.set(0, height + 0.14, 0);
  g.add(ridgeCap);

  // Subtle exposed rafter tails underneath both eaves
  const tailCount = Math.max(4, Math.round(depth / 1.45));
  for (let i = 0; i < tailCount; i++) {
    const rz = -depth * 0.45 + (i / (tailCount - 1)) * (depth * 0.9);
    for (const side of [-1, 1]) {
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.12, 0.09), fasciaMat);
      tail.position.set(side * (width * 0.5 + 0.28), -0.06, rz);
      tail.rotation.z = -side * slopeAng;
      g.add(tail);
    }
  }

  return g;
}

function makeWindow(w: number, h: number, glassMat: THREE.Material, trimMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.BoxGeometry(w + 0.18, h + 0.18, 0.1), trimMat));
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glassMat);
  glass.position.z = 0.06;
  g.add(glass);
  g.add(new THREE.Mesh(new THREE.BoxGeometry(0.06, h, 0.12), trimMat));
  g.add(new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, 0.12), trimMat));
  return g;
}

// Regular OPEN multi-tier metal grocery gondola shelf (NOT a solid bookshelf cube!)
// Thin vertical steel corner posts + 3 thin open horizontal metal decks + slender back lip
function makeOpenMetalGondola(lengthZ: number, widthX: number, steelMat: THREE.Material, deckMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const postGeo = new THREE.BoxGeometry(0.055, 1.9, 0.055);
  const deckGeo = new THREE.BoxGeometry(widthX, 0.045, lengthZ);
  const lipGeo = new THREE.BoxGeometry(0.03, 0.06, lengthZ);

  // 4 thin vertical steel posts (plus mid posts for long racks)
  const postCount = Math.max(2, Math.round(lengthZ / 2.2) + 1);
  for (let i = 0; i < postCount; i++) {
    const pz = -lengthZ / 2 + (i / (postCount - 1)) * lengthZ;
    for (const sx of [-widthX / 2 + 0.03, widthX / 2 - 0.03]) {
      const p = new THREE.Mesh(postGeo, steelMat);
      p.position.set(sx, 1.12, pz);
      g.add(p);
    }
  }

  // 3 thin horizontal open metal decks (bottom y=0.50, mid y=1.08, top y=1.66) — open air between every tier!
  const deckHeights = [0.5, 1.08, 1.66];
  deckHeights.forEach((dy) => {
    const deck = new THREE.Mesh(deckGeo, deckMat);
    deck.position.set(0, dy, 0);
    deck.receiveShadow = true;
    g.add(deck);
    // Subtle front price rail lip
    const lip = new THREE.Mesh(lipGeo, steelMat);
    lip.position.set(widthX / 2 - 0.015, dy + 0.015, 0);
    g.add(lip);
  });

  // Thin top stabilizing crossbar
  const topCap = new THREE.Mesh(new THREE.BoxGeometry(widthX, 0.05, lengthZ), steelMat);
  topCap.position.set(0, 2.06, 0);
  g.add(topCap);

  return g;
}

function makeNordicHouse(
  w: number,
  h: number,
  d: number,
  wallMat: THREE.Material,
  roofMat: THREE.Material,
  trimMat: THREE.Material,
  glassMat: THREE.Material,
  hasPorch = true
): THREE.Group {
  const g = new THREE.Group();
  const foundMat = new THREE.MeshStandardMaterial({ color: 0x5c5b57, roughness: 0.92 });
  const brickMat = new THREE.MeshStandardMaterial({ color: 0x7c342a, roughness: 0.88 });
  const capMat = new THREE.MeshStandardMaterial({ color: 0x2a2e33, roughness: 0.55, metalness: 0.5 });
  const doorMat = new THREE.MeshStandardMaterial({ color: 0x5c3a23, roughness: 0.76 });

  const found = new THREE.Mesh(new THREE.BoxGeometry(w + 0.35, 1.35, d + 0.35), foundMat);
  found.position.y = 0.08;
  g.add(found);
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
  body.position.y = 0.75 + h / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const c = new THREE.Mesh(new THREE.BoxGeometry(0.24, h + 0.08, 0.24), trimMat);
      c.position.set(sx * (w / 2), 0.75 + h / 2, sz * (d / 2));
      g.add(c);
    }
  }
  const roof = makePitchedRoof(w, d, h * 0.62, roofMat, trimMat, wallMat);
  roof.position.y = 0.74 + h;
  g.add(roof);

  // Stepped brick chimney with flashing collar & rain cap
  const chim = new THREE.Mesh(new THREE.BoxGeometry(0.86, 2.3, 0.86), brickMat);
  chim.position.set(w * 0.22, 0.75 + h + h * 0.44, -d * 0.18);
  chim.castShadow = true;
  const chimRim = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.16, 1.06), capMat);
  chimRim.position.set(w * 0.22, 0.75 + h + h * 0.44 + 1.16, -d * 0.18);
  const chimCap = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.08, 1.18), capMat);
  chimCap.position.set(w * 0.22, 0.75 + h + h * 0.44 + 1.48, -d * 0.18);
  g.add(chim, chimRim, chimCap);

  for (const ox of [-w * 0.28, w * 0.28]) {
    const wf = makeWindow(1.18, 1.24, glassMat, trimMat);
    wf.position.set(ox, 0.75 + h * 0.56, d / 2 + 0.02);
    g.add(wf);
    const wb = makeWindow(1.18, 1.24, glassMat, trimMat);
    wb.rotation.y = Math.PI;
    wb.position.set(ox, 0.75 + h * 0.56, -d / 2 - 0.02);
    g.add(wb);
  }
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.14, 2.15, 0.14), doorMat);
  door.position.set(0, 1.82, d / 2 + 0.02);
  g.add(door);

  if (hasPorch) {
    const deck = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.36, 2.0), foundMat);
    deck.position.set(0, 0.58, d / 2 + 1.0);
    g.add(deck);
    const canopy = makePitchedRoof(3.4, 2.0, 0.72, roofMat, trimMat);
    canopy.position.set(0, 3.05, d / 2 + 1.0);
    g.add(canopy);
    for (const sx of [-1.45, 1.45]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.15, 2.48, 0.15), trimMat);
      post.position.set(sx, 1.82, d / 2 + 1.8);
      g.add(post);
    }
  }
  return g;
}

// HOLLOW, WALK-IN, ENTERABLE FINNISH HOUSE with real doorway, plank floor,
// retro wallpaper interior, furniture, realistic overhanging roof & porch steps!
function makeEnterableNordicHouse(
  spec: EnterableHouseSpec,
  texPack: ProceduralTexturePack,
  roofMat: THREE.Material,
  trimMat: THREE.Material,
  windowGlassMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const { w, d, h } = spec;
  const hw = w * 0.5;
  const hd = d * 0.5;
  const wt = 0.28;
  const doorW = 2.1;
  const sideW = (w - doorW) * 0.5;

  const extMat = new THREE.MeshStandardMaterial({ map: texPack.woodRed, color: new THREE.Color(spec.wallColor), roughness: 0.85 });
  // Override siding texture cleanly without red tint multiply
  extMat.map = null;
  const intWallMat = new THREE.MeshStandardMaterial({ map: texPack.wallpaper, roughness: 0.9 });
  const floorMat = new THREE.MeshStandardMaterial({ map: texPack.woodPlank, roughness: 0.82 });
  const foundMat = new THREE.MeshStandardMaterial({ color: 0x5c5b57, roughness: 0.92 });
  const brickMat = new THREE.MeshStandardMaterial({ color: 0x7c342a, roughness: 0.88 });
  const capMat = new THREE.MeshStandardMaterial({ color: 0x262b30, roughness: 0.55, metalness: 0.5 });
  const furnMat = new THREE.MeshStandardMaterial({ color: 0x7a5432, roughness: 0.78 });
  const rugMat = new THREE.MeshStandardMaterial({ color: 0x9c3e32, roughness: 0.95 });
  const stoveMat = new THREE.MeshStandardMaterial({ color: 0x2c3036, roughness: 0.45, metalness: 0.6 });
  const doorMat = new THREE.MeshStandardMaterial({ color: 0x5a3a22, roughness: 0.72 });
  const customRoofMat = new THREE.MeshStandardMaterial({ map: texPack.roofTin, color: new THREE.Color(spec.roofColor), roughness: 0.48, metalness: 0.42 });

  // Raised concrete foundation skirt + warm interior plank floor (top at local y = 0.22!)
  const found = new THREE.Mesh(new THREE.BoxGeometry(w + 0.36, 0.5, d + 0.36), foundMat);
  found.position.y = -0.05;
  const floor = new THREE.Mesh(new THREE.BoxGeometry(w - 0.1, 0.24, d - 0.1), floorMat);
  floor.position.y = 0.10;
  floor.receiveShadow = true;
  const ceiling = new THREE.Mesh(new THREE.BoxGeometry(w - 0.12, 0.16, d - 0.12), trimMat);
  ceiling.position.y = h + 0.24;
  g.add(found, floor, ceiling);

  // Exterior wall panels + interior wallpaper liner (hollow 4 walls!)
  const buildWall = (lw: number, ld: number, px: number, pz: number, rotY = 0) => {
    const ext = new THREE.Mesh(new THREE.BoxGeometry(lw, h, ld), extMat);
    ext.position.set(px, 0.22 + h * 0.5, pz);
    ext.rotation.y = rotY;
    ext.castShadow = true;
    ext.receiveShadow = true;
    g.add(ext);
  };
  buildWall(wt, d, -hw, 0); // left
  buildWall(wt, d, hw, 0); // right
  buildWall(w, wt, 0, -hd); // back
  buildWall(sideW, wt, -doorW * 0.5 - sideW * 0.5, hd); // front left
  buildWall(sideW, wt, doorW * 0.5 + sideW * 0.5, hd); // front right

  // Header transom above front doorway
  const headH = h - 2.35;
  const fHead = new THREE.Mesh(new THREE.BoxGeometry(doorW + 0.12, headH, wt), extMat);
  fHead.position.set(0, 0.22 + 2.35 + headH * 0.5, hd);
  g.add(fHead);

  // Interior wallpaper thin inner sheets for cozy real room feel
  const wpL = new THREE.Mesh(new THREE.PlaneGeometry(d - 0.35, h - 0.1), intWallMat);
  wpL.rotation.y = Math.PI / 2;
  wpL.position.set(-hw + 0.16, 0.22 + h * 0.5, 0);
  const wpR = wpL.clone();
  wpR.rotation.y = -Math.PI / 2;
  wpR.position.x = hw - 0.16;
  const wpB = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.35, h - 0.1), intWallMat);
  wpB.position.set(0, 0.22 + h * 0.5, -hd + 0.16);
  g.add(wpL, wpR, wpB);

  // Door frame trim + open wooden entrance door swung inward invitingly!
  for (const sx of [-doorW * 0.5, doorW * 0.5]) {
    const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.42, 0.38), trimMat);
    jamb.position.set(sx, 1.4, hd);
    g.add(jamb);
  }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(doorW + 0.28, 0.14, 0.38), trimMat);
  lintel.position.set(0, 2.6, hd);
  const openDoor = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.28, 0.08), doorMat);
  openDoor.position.set(-doorW * 0.5 + 0.16, 1.36, hd - 0.58);
  openDoor.rotation.y = Math.PI * 0.42;
  g.add(lintel, openDoor);

  // Corner exterior trim boards
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const c = new THREE.Mesh(new THREE.BoxGeometry(0.24, h + 0.15, 0.24), trimMat);
      c.position.set(sx * hw, 0.22 + h * 0.5, sz * hd);
      g.add(c);
    }
  }

  // Exterior windows
  for (const ox of [-w * 0.32, w * 0.32]) {
    const wf = makeWindow(1.25, 1.25, windowGlassMat, trimMat);
    wf.position.set(ox, 0.22 + h * 0.52, hd + 0.15);
    g.add(wf);
    const wb = makeWindow(1.25, 1.25, windowGlassMat, trimMat);
    wb.rotation.y = Math.PI;
    wb.position.set(ox, 0.22 + h * 0.52, -hd - 0.15);
    g.add(wb);
  }

  // Realistic overhanging non-kid gable roof + stepped brick chimney!
  const roof = makePitchedRoof(w, d, Math.max(2.3, h * 0.62), customRoofMat, trimMat, extMat);
  roof.position.y = 0.22 + h;
  g.add(roof);
  const chim = new THREE.Mesh(new THREE.BoxGeometry(0.88, 2.4, 0.88), brickMat);
  chim.position.set(w * 0.22, 0.22 + h + h * 0.46, -d * 0.16);
  const chimRim = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.16, 1.08), capMat);
  chimRim.position.set(w * 0.22, 0.22 + h + h * 0.46 + 1.2, -d * 0.16);
  const chimCap = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.08, 1.2), capMat);
  chimCap.position.set(w * 0.22, 0.22 + h + h * 0.46 + 1.52, -d * 0.16);
  g.add(chim, chimRim, chimCap);

  // Cozy interior furniture (table, stools, braided rug, iron woodstove & kitchen counter!)
  const rug = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.03, 2.2), rugMat);
  rug.position.set(0, 0.235, 0.2);
  const tableTop = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.08, 1.15), furnMat);
  tableTop.position.set(-1.4, 0.96, -1.2);
  for (const lx of [-2.3, -0.5]) {
    for (const lz of [-1.65, -0.75]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.74, 0.08), furnMat);
      leg.position.set(lx, 0.58, lz);
      g.add(leg);
    }
  }
  const stove = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.35, 0.95), stoveMat);
  stove.position.set(w * 0.28, 0.9, -hd + 0.85);
  const flue = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, h - 1.1, 8), stoveMat);
  flue.position.set(w * 0.28, 0.9 + h * 0.5, -hd + 0.85);
  const counter = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.92, 0.75), furnMat);
  counter.position.set(0.2, 0.68, -hd + 0.68);
  g.add(rug, tableTop, stove, flue, counter);

  // Covered timber front porch + railings + wooden steps
  if (spec.hasPorch) {
    const pDeck = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.22, 2.2), floorMat);
    pDeck.position.set(0, 0.11, hd + 1.1);
    const step = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.14, 0.75), floorMat);
    step.position.set(0, 0.07, hd + 2.45);
    const pRoof = makePitchedRoof(4.5, 2.2, 0.78, customRoofMat, trimMat);
    pRoof.position.set(0, 2.86, hd + 1.1);
    g.add(pDeck, step, pRoof);
    for (const sx of [-2.05, 2.05]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.75, 0.14), trimMat);
      post.position.set(sx, 1.48, hd + 2.02);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 1.95), trimMat);
      rail.position.set(sx, 1.02, hd + 1.05);
      g.add(post, rail);
    }
  }
  return g;
}

// Elongated oval Ring Highway + 8 radial SUN-RAY asphalt highways radiating outward like sunbeams!
export function buildRingHighwayMesh(
  texPack: ProceduralTexturePack,
  seasonRef?: SeasonUniformRef,
  wetnessRef?: WetnessUniformRef
): {
  group: THREE.Group;
  lampBulbMat: THREE.MeshStandardMaterial;
  dispose: () => void;
} {
  const group = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];

  const n = HIGHWAY_POINTS.length;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  let distAccum = 0;

  for (let i = 0; i <= n; i++) {
    const p = HIGHWAY_POINTS[i % n];
    const pPrev = HIGHWAY_POINTS[(i - 1 + n) % n];
    const pNext = HIGHWAY_POINTS[(i + 1) % n];
    const tx = pNext.x - pPrev.x;
    const tz = pNext.z - pPrev.z;
    const tLen = Math.hypot(tx, tz) || 1;
    const nx = -tz / tLen;
    const nz = tx / tLen;
    if (i > 0) distAccum += Math.hypot(p.x - pPrev.x, p.z - pPrev.z);
    const lx = p.x - nx * HIGHWAY_HALF_WIDTH;
    const lz = p.z - nz * HIGHWAY_HALF_WIDTH;
    const rx = p.x + nx * HIGHWAY_HALF_WIDTH;
    const rz = p.z + nz * HIGHWAY_HALF_WIDTH;
    const skLx = p.x - nx * (HIGHWAY_HALF_WIDTH + 5.2);
    const skLz = p.z - nz * (HIGHWAY_HALF_WIDTH + 5.2);
    const skRx = p.x + nx * (HIGHWAY_HALF_WIDTH + 5.2);
    const skRz = p.z + nz * (HIGHWAY_HALF_WIDTH + 5.2);
    const ly = getTerrainHeight(lx, lz) + 0.14;
    const ry = getTerrainHeight(rx, rz) + 0.14;
    const sLy = getTerrainHeight(skLx, skLz) - 2.4;
    const sRy = getTerrainHeight(skRx, skRz) - 2.4;
    positions.push(
      skLx, sLy, skLz,
      lx, ly, lz,
      rx, ry, rz,
      skRx, sRy, skRz
    );
    uvs.push(
      -0.25, distAccum / 24,
      0, distAccum / 24,
      1, distAccum / 24,
      1.25, distAccum / 24
    );
    if (i < n) {
      const b = i * 4;
      indices.push(
        b, b + 1, b + 4, b + 1, b + 5, b + 4,
        b + 1, b + 2, b + 5, b + 2, b + 6, b + 5,
        b + 2, b + 3, b + 6, b + 3, b + 7, b + 6
      );
    }
  }

  const roadGeo = new THREE.BufferGeometry();
  roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  roadGeo.setIndex(indices);
  roadGeo.computeVertexNormals();
  geos.push(roadGeo);

  const roadMat = new THREE.MeshStandardMaterial({
    map: texPack.asphalt,
    bumpMap: texPack.asphaltBump,
    bumpScale: 0.08,
    roughness: 0.84,
    metalness: 0.04,
    envMapIntensity: 0.55,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  applyAsphaltWeatherShader(roadMat, seasonRef, wetnessRef);
  mats.push(roadMat);
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.receiveShadow = true;
  roadMesh.matrixAutoUpdate = false;
  roadMesh.updateMatrix();
  group.add(roadMesh);

  // Build all 8 radial SUN-RAY asphalt highway ribbons hugging the terrain smoothly with embankment skirts!
  SUN_RAY_HIGHWAYS.forEach((ray) => {
    const segs = 48;
    const rPos: number[] = [];
    const rUv: number[] = [];
    const rIdx: number[] = [];
    const dx = ray.end.x - ray.start.x;
    const dz = ray.end.z - ray.start.z;
    const len = Math.hypot(dx, dz) || 1;
    const nx = -dz / len;
    const nz = dx / len;

    for (let s = 0; s <= segs; s++) {
      const f = s / segs;
      const cx = ray.start.x + dx * f;
      const cz = ray.start.z + dz * f;
      const lx = cx - nx * ray.halfWidth;
      const lz = cz - nz * ray.halfWidth;
      const rx = cx + nx * ray.halfWidth;
      const rz = cz + nz * ray.halfWidth;
      const skLx = cx - nx * (ray.halfWidth + 4.4);
      const skLz = cz - nz * (ray.halfWidth + 4.4);
      const skRx = cx + nx * (ray.halfWidth + 4.4);
      const skRz = cz + nz * (ray.halfWidth + 4.4);
      const ly = getTerrainHeight(lx, lz) + 0.14;
      const ry = getTerrainHeight(rx, rz) + 0.14;
      rPos.push(
        skLx, getTerrainHeight(skLx, skLz) - 2.4, skLz,
        lx, ly, lz,
        rx, ry, rz,
        skRx, getTerrainHeight(skRx, skRz) - 2.4, skRz
      );
      rUv.push(-0.25, (len * f) / 24, 0, (len * f) / 24, 1, (len * f) / 24, 1.25, (len * f) / 24);
      if (s < segs) {
        const b = s * 4;
        rIdx.push(
          b, b + 1, b + 4, b + 1, b + 5, b + 4,
          b + 1, b + 2, b + 5, b + 2, b + 6, b + 5,
          b + 2, b + 3, b + 6, b + 3, b + 7, b + 6
        );
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(rPos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(rUv, 2));
    g.setIndex(rIdx);
    g.computeVertexNormals();
    geos.push(g);
    const m = new THREE.Mesh(g, roadMat);
    m.receiveShadow = true;
    m.matrixAutoUpdate = false;
    m.updateMatrix();
    group.add(m);
  });

  // Render crisp asphalt ribbons with grounded edge heights & skirts (zero floating asphalt anywhere!)
  DIRT_ROADS.forEach((road) => {
    if (road.type !== 'asphalt') return;
    const pts = road.points;
    if (pts.length < 2) return;
    const rPos: number[] = [];
    const rUv: number[] = [];
    const rIdx: number[] = [];
    let dAcc = 0;

    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const pPrev = pts[Math.max(0, i - 1)];
      const pNext = pts[Math.min(pts.length - 1, i + 1)];
      const tx = pNext.x - pPrev.x;
      const tz = pNext.z - pPrev.z;
      const tLen = Math.hypot(tx, tz) || 1;
      const nx = -tz / tLen;
      const nz = tx / tLen;
      if (i > 0) dAcc += Math.hypot(p.x - pPrev.x, p.z - pPrev.z);
      const lx = p.x - nx * road.halfWidth;
      const lz = p.z - nz * road.halfWidth;
      const rx = p.x + nx * road.halfWidth;
      const rz = p.z + nz * road.halfWidth;
      const skLx = p.x - nx * (road.halfWidth + 3.6);
      const skLz = p.z - nz * (road.halfWidth + 3.6);
      const skRx = p.x + nx * (road.halfWidth + 3.6);
      const skRz = p.z + nz * (road.halfWidth + 3.6);
      const ly = getTerrainHeight(lx, lz) + 0.14;
      const ry = getTerrainHeight(rx, rz) + 0.14;
      rPos.push(
        skLx, getTerrainHeight(skLx, skLz) - 2.2, skLz,
        lx, ly, lz,
        rx, ry, rz,
        skRx, getTerrainHeight(skRx, skRz) - 2.2, skRz
      );
      rUv.push(-0.22, dAcc / 22, 0, dAcc / 22, 1, dAcc / 22, 1.22, dAcc / 22);
      if (i < pts.length - 1) {
        const np = pts[i + 1];
        const mx = (p.x + np.x) * 0.5;
        const mz = (p.z + np.z) * 0.5;
        // Hard safety guard: never draw asphalt triangles inside PSK building footprint
        const insidePskPad = mx > -38 && mx < 38 && mz > -1268 && mz < -1214;
        if (!insidePskPad) {
          const b = i * 4;
          rIdx.push(
            b, b + 1, b + 4, b + 1, b + 5, b + 4,
            b + 1, b + 2, b + 5, b + 2, b + 6, b + 5,
            b + 2, b + 3, b + 6, b + 3, b + 7, b + 6
          );
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(rPos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(rUv, 2));
    g.setIndex(rIdx);
    g.computeVertexNormals();
    geos.push(g);
    const m = new THREE.Mesh(g, roadMat);
    m.receiveShadow = true;
    m.matrixAutoUpdate = false;
    m.updateMatrix();
    group.add(m);
  });

  // Reflector posts & wooden utility poles around the Ring Highway
  const postGeo = new THREE.BoxGeometry(0.14, 1.05, 0.08);
  postGeo.translate(0, 0.52, 0);
  const postMat = new THREE.MeshStandardMaterial({ color: 0xeeeeee, roughness: 0.5 });
  const refGeo = new THREE.BoxGeometry(0.16, 0.16, 0.1);
  refGeo.translate(0, 0.85, 0);
  const refMat = new THREE.MeshStandardMaterial({ color: 0xffaa22, emissive: 0xff8800, emissiveIntensity: 0.55 });
  const poleGeo = new THREE.CylinderGeometry(0.14, 0.22, 9.2, 6);
  poleGeo.translate(0, 4.6, 0);
  const poleMat = new THREE.MeshStandardMaterial({ map: texPack.barkPine, roughness: 0.92 });
  const armGeo = new THREE.BoxGeometry(2.5, 0.18, 0.18);
  armGeo.translate(0, 8.6, 0);
  const lampBulbMat = new THREE.MeshStandardMaterial({ color: 0xffe4a0, emissive: 0xffb84d, emissiveIntensity: 0.2 });
  geos.push(postGeo, refGeo, poleGeo, armGeo);
  mats.push(postMat, refMat, poleMat, lampBulbMat);

  const posts = new THREE.InstancedMesh(postGeo, postMat, n + 128);
  const refs = new THREE.InstancedMesh(refGeo, refMat, n + 128);
  const poles = new THREE.InstancedMesh(poleGeo, poleMat, Math.floor(n / 5));
  const arms = new THREE.InstancedMesh(armGeo, poleMat, Math.floor(n / 5));
  const dummy = new THREE.Object3D();
  let ri = 0;
  let pi = 0;

  for (let i = 0; i < n; i++) {
    const p = HIGHWAY_POINTS[i];
    const pPrev = HIGHWAY_POINTS[(i - 1 + n) % n];
    const pNext = HIGHWAY_POINTS[(i + 1) % n];
    const tx = pNext.x - pPrev.x;
    const tz = pNext.z - pPrev.z;
    const tLen = Math.hypot(tx, tz) || 1;
    const nx = -tz / tLen;
    const nz = tx / tLen;
    const yaw = Math.atan2(tx, tz);
    const y = getHighwayHeight(Math.atan2(p.z / HIGHWAY_RZ, p.x / HIGHWAY_RX));

    if (i % 2 === 0 && ri < posts.count) {
      const side = i % 4 === 0 ? 1 : -1;
      dummy.position.set(p.x + nx * side * (HIGHWAY_HALF_WIDTH + 1.5), y - 0.1, p.z + nz * side * (HIGHWAY_HALF_WIDTH + 1.5));
      dummy.rotation.set(0, yaw, 0);
      dummy.updateMatrix();
      posts.setMatrixAt(ri, dummy.matrix);
      refs.setMatrixAt(ri, dummy.matrix);
      ri++;
    }
    if (i % 5 === 0 && pi < poles.count) {
      const px = p.x + nx * (HIGHWAY_HALF_WIDTH + 6.2);
      const pz = p.z + nz * (HIGHWAY_HALF_WIDTH + 6.2);
      dummy.position.set(px, getTerrainHeight(px, pz) - 0.3, pz);
      dummy.rotation.set(0, yaw, 0);
      dummy.updateMatrix();
      poles.setMatrixAt(pi, dummy.matrix);
      arms.setMatrixAt(pi, dummy.matrix);
      pi++;
    }
  }

  // Reflector posts along the 8 SUN-RAY highways
  SUN_RAY_HIGHWAYS.forEach((ray) => {
    const dx = ray.end.x - ray.start.x;
    const dz = ray.end.z - ray.start.z;
    const len = Math.hypot(dx, dz) || 1;
    const nx = -dz / len;
    const nz = dx / len;
    const yaw = Math.atan2(dx, dz);
    for (let k = 1; k <= 12 && ri < posts.count; k++) {
      const f = k / 13;
      const side = k % 2 === 0 ? 1 : -1;
      const px = ray.start.x + dx * f + nx * side * (ray.halfWidth + 1.4);
      const pz = ray.start.z + dz * f + nz * side * (ray.halfWidth + 1.4);
      dummy.position.set(px, getTerrainHeight(px, pz) - 0.05, pz);
      dummy.rotation.set(0, yaw, 0);
      dummy.updateMatrix();
      posts.setMatrixAt(ri, dummy.matrix);
      refs.setMatrixAt(ri, dummy.matrix);
      ri++;
    }
  });

  posts.count = ri;
  refs.count = ri;
  poles.count = pi;
  arms.count = pi;
  [posts, refs, poles, arms].forEach((m) => {
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
    group.add(m);
  });

  // ---- DEDICATED KESÄJÄRVI SPEEDWAY (SEPARATE RACING CIRCUIT OUTSIDE CITY!) ----
  const rSegs = 128;
  const rtPos: number[] = [];
  const rtUv: number[] = [];
  const rtIdx: number[] = [];
  let rtDist = 0;
  let prevRx = 0;
  let prevRz = 0;
  for (let i = 0; i <= rSegs; i++) {
    const ang = (i / rSegs) * Math.PI * 2;
    const pt = getRaceTrackPoint(ang);
    const nx = -pt.tz;
    const nz = pt.tx;
    if (i > 0) rtDist += Math.hypot(pt.x - prevRx, pt.z - prevRz);
    prevRx = pt.x;
    prevRz = pt.z;
    const ry = RACE_TRACK.baseY + 0.16;
    rtPos.push(
      pt.x - nx * RACE_TRACK.halfWidth, ry, pt.z - nz * RACE_TRACK.halfWidth,
      pt.x + nx * RACE_TRACK.halfWidth, ry, pt.z + nz * RACE_TRACK.halfWidth
    );
    rtUv.push(0, rtDist / 18, 1, rtDist / 18);
    if (i < rSegs) {
      const b = i * 2;
      rtIdx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    }
  }
  const rtGeo = new THREE.BufferGeometry();
  rtGeo.setAttribute('position', new THREE.Float32BufferAttribute(rtPos, 3));
  rtGeo.setAttribute('uv', new THREE.Float32BufferAttribute(rtUv, 2));
  rtGeo.setIndex(rtIdx);
  rtGeo.computeVertexNormals();
  geos.push(rtGeo);
  const rtMesh = new THREE.Mesh(rtGeo, roadMat);
  rtMesh.receiveShadow = true;
  rtMesh.matrixAutoUpdate = false;
  rtMesh.updateMatrix();
  group.add(rtMesh);

  // Red & white alternating FIA racing curbs along inner & outer edges (instanced = super fast!)
  const curbGeo = new THREE.BoxGeometry(1.15, 0.24, 5.2);
  const curbRedMat = new THREE.MeshStandardMaterial({ color: 0xc92822, roughness: 0.72 });
  const curbWhtMat = new THREE.MeshStandardMaterial({ color: 0xf0ece2, roughness: 0.72 });
  geos.push(curbGeo);
  mats.push(curbRedMat, curbWhtMat);
  const curbRed = new THREE.InstancedMesh(curbGeo, curbRedMat, rSegs);
  const curbWht = new THREE.InstancedMesh(curbGeo, curbWhtMat, rSegs);
  let cr = 0;
  let cw = 0;
  for (let i = 0; i < rSegs; i++) {
    const ang = (i / rSegs) * Math.PI * 2;
    const pt = getRaceTrackPoint(ang);
    const nx = -pt.tz;
    const nz = pt.tx;
    const yaw = Math.atan2(pt.tx, pt.tz);
    for (const side of [-1, 1]) {
      dummy.position.set(
        pt.x + nx * side * (RACE_TRACK.halfWidth + 0.52),
        RACE_TRACK.baseY + 0.14,
        pt.z + nz * side * (RACE_TRACK.halfWidth + 0.52)
      );
      dummy.rotation.set(0, yaw, 0);
      dummy.updateMatrix();
      if ((i + (side > 0 ? 1 : 0)) % 2 === 0 && cr < curbRed.count) {
        curbRed.setMatrixAt(cr++, dummy.matrix);
      } else if (cw < curbWht.count) {
        curbWht.setMatrixAt(cw++, dummy.matrix);
      }
    }
  }
  curbRed.count = cr;
  curbWht.count = cw;
  [curbRed, curbWht].forEach((m) => {
    m.instanceMatrix.needsUpdate = true;
    m.matrixAutoUpdate = false;
    m.updateMatrix();
    m.computeBoundingSphere();
    group.add(m);
  });

  // Start / Finish Gantry & Checkered Strip at angle = -Math.PI / 2 (north straight!)
  const sfPt = getRaceTrackPoint(-Math.PI * 0.5);
  const sfYaw = Math.atan2(sfPt.tx, sfPt.tz);
  const gantry = new THREE.Group();
  gantry.position.set(sfPt.x, RACE_TRACK.baseY, sfPt.z);
  gantry.rotation.y = sfYaw;
  const steelDark = new THREE.MeshStandardMaterial({ color: 0x262c34, metalness: 0.72, roughness: 0.36 });
  const bannerMat = new THREE.MeshStandardMaterial({
    map: (() => {
      const c = document.createElement('canvas');
      c.width = 512;
      c.height = 96;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#181c22';
      ctx.fillRect(0, 0, 512, 96);
      for (let i = 0; i < 16; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#f5f2ea' : '#181c22';
        ctx.fillRect(i * 32, 0, 32, 22);
        ctx.fillStyle = i % 2 === 1 ? '#f5f2ea' : '#181c22';
        ctx.fillRect(i * 32, 74, 32, 22);
      }
      ctx.fillStyle = '#ffd42a';
      ctx.font = 'bold 34px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('KESÄJÄRVI SPEEDWAY · START', 256, 48);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      return t;
    })(),
    roughness: 0.4,
  });
  mats.push(steelDark, bannerMat);
  const checkerGeo = new THREE.PlaneGeometry(RACE_TRACK.halfWidth * 1.96, 3.6);
  const checkerTex = (() => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 64;
    const ctx = c.getContext('2d')!;
    for (let y = 0; y < 4; y++) {
      for (let x = 0; x < 16; x++) {
        ctx.fillStyle = (x + y) % 2 === 0 ? '#f7f5f0' : '#191b1f';
        ctx.fillRect(x * 16, y * 16, 16, 16);
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const checkerMat = new THREE.MeshStandardMaterial({ map: checkerTex, roughness: 0.72, polygonOffset: true, polygonOffsetFactor: -2 });
  mats.push(checkerMat);
  geos.push(checkerGeo);
  const sfLine = new THREE.Mesh(checkerGeo, checkerMat);
  sfLine.rotation.x = -Math.PI / 2;
  sfLine.position.y = 0.22;
  gantry.add(sfLine);
  for (const sx of [-1, 1]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.9, 9.2, 0.9), steelDark);
    pillar.position.set(sx * (RACE_TRACK.halfWidth + 2.4), 4.6, 0);
    pillar.castShadow = true;
    gantry.add(pillar);
  }
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(RACE_TRACK.halfWidth * 2 + 5.6, 2.3, 1.1), steelDark);
  bridge.position.set(0, 8.2, 0);
  const signF = new THREE.Mesh(new THREE.PlaneGeometry(RACE_TRACK.halfWidth * 1.9, 2.0), bannerMat);
  signF.position.set(0, 8.2, 0.58);
  const signB = signF.clone();
  signB.rotation.y = Math.PI;
  signB.position.z = -0.58;
  gantry.add(bridge, signF, signB);

  // Grandstand overlooking the start/finish straight!
  const standWood = new THREE.MeshStandardMaterial({ color: 0x6b4d34, roughness: 0.85 });
  const standRoof = new THREE.MeshStandardMaterial({ color: 0x264468, roughness: 0.5, metalness: 0.35 });
  mats.push(standWood, standRoof);
  for (let tier = 0; tier < 4; tier++) {
    const bench = new THREE.Mesh(new THREE.BoxGeometry(36, 0.7 + tier * 0.65, 2.0), standWood);
    bench.position.set(0, (0.7 + tier * 0.65) * 0.5, 20 + tier * 2.1);
    bench.castShadow = true;
    gantry.add(bench);
  }
  const gRoof = new THREE.Mesh(new THREE.BoxGeometry(38, 0.35, 11.5), standRoof);
  gRoof.position.set(0, 7.6, 23.2);
  gRoof.rotation.x = 0.12;
  gantry.add(gRoof);
  for (const sx of [-16, 0, 16]) {
    const sp = new THREE.Mesh(new THREE.BoxGeometry(0.45, 7.6, 0.45), steelDark);
    sp.position.set(sx, 3.8, 27.6);
    gantry.add(sp);
  }
  gantry.matrixAutoUpdate = false;
  gantry.updateMatrix();
  group.add(gantry);

  return {
    group,
    lampBulbMat,
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}

export interface HouseLootSpot {
  id: string;
  kind: 'food' | 'drink' | 'cigarettes' | 'part';
  itemId: string;
  label: string;
  x: number;
  y: number;
  z: number;
  mesh: THREE.Object3D;
}

export interface WorldBuildingsResult {
  group: THREE.Group;
  garageLight: THREE.PointLight;
  shopLight: THREE.PointLight;
  shopInsideLight: THREE.PointLight;
  pskLight: THREE.PointLight;
  repairLight: THREE.PointLight;
  aptMatEmissive: THREE.MeshStandardMaterial;
  warmWindowMat: THREE.MeshStandardMaterial;
  rowboat: THREE.Group;
  doorLeftPivot: THREE.Group;
  doorRightPivot: THREE.Group;
  lighthouseBeamGroup: THREE.Group;
  finnishFlagMesh: THREE.Mesh;
  radioPos: THREE.Vector3;
  houseLoot: HouseLootSpot[];
  mailboxPos: THREE.Vector3;
  repairInteractPos: THREE.Vector3;
  garageInteractPos: THREE.Vector3;
  fuelInteractPos: THREE.Vector3;
  dispose: () => void;
}

export function buildWorldBuildings(texPack: ProceduralTexturePack): WorldBuildingsResult {
  const group = new THREE.Group();

  const wallRed = new THREE.MeshStandardMaterial({ map: texPack.woodRed, roughness: 0.85 });
  const wallYellow = new THREE.MeshStandardMaterial({ map: texPack.woodYellow, roughness: 0.85 });
  const wallCream = new THREE.MeshStandardMaterial({ map: texPack.woodCream, roughness: 0.82 });
  const wallMint = new THREE.MeshStandardMaterial({ map: texPack.woodMint, roughness: 0.84 });
  const wallBlue = new THREE.MeshStandardMaterial({ map: texPack.woodBlue, roughness: 0.84 });
  const wallLog = new THREE.MeshStandardMaterial({ map: texPack.woodLog, roughness: 0.88 });
  const roofMat = new THREE.MeshStandardMaterial({ map: texPack.roofTin, roughness: 0.48, metalness: 0.42 });
  const concreteMat = new THREE.MeshStandardMaterial({ map: texPack.concrete, roughness: 0.92 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xeee9dc, roughness: 0.76 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x354d5e, roughness: 0.1, metalness: 0.25, envMapIntensity: 1.4 });
  const doorGlassMat = new THREE.MeshPhysicalMaterial({ color: 0x8db6cf, transparent: true, opacity: 0.45, roughness: 0.08 });
  const warmWindowMat = new THREE.MeshStandardMaterial({
    color: 0xffe4a0,
    emissive: 0xffb84d,
    emissiveIntensity: 0.35,
    roughness: 0.18,
  });
  const aptMatEmissive = new THREE.MeshStandardMaterial({
    map: texPack.aptFacade,
    emissiveMap: texPack.aptFacadeEmissive,
    emissive: new THREE.Color('#ffcf7d'),
    emissiveIntensity: 0.15,
    roughness: 0.82,
  });
  const blueMetalMat = new THREE.MeshStandardMaterial({ color: 0x1d5284, roughness: 0.42, metalness: 0.3 });
  const redPumpMat = new THREE.MeshStandardMaterial({ color: 0xb93829, roughness: 0.35, metalness: 0.35 });
  const woodDeckMat = new THREE.MeshStandardMaterial({ color: 0x8b6a44, roughness: 0.88 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xadb3ba, metalness: 0.78, roughness: 0.3 });
  const shelfDeckMat = new THREE.MeshStandardMaterial({ color: 0xd6d2c8, roughness: 0.55, metalness: 0.25 });

  const mailboxPos = new THREE.Vector3(528, getTerrainHeight(528, -20), -20);
  const garageInteractPos = new THREE.Vector3(550, getTerrainHeight(550, -34), -34);
  const fuelInteractPos = new THREE.Vector3(14, getTerrainHeight(14, -22), -22);
  const repairInteractPos = new THREE.Vector3(112, getTerrainHeight(112, 26), 26);

  // ---- 1. PLAYER HOMESTEAD + GARAGE + MAILBOX + FINNISH FLAGPOLE ----
  const hm = LANDMARKS.find((l) => l.id === 'homestead')!;
  const homeY = getTerrainHeight(hm.x, hm.z);
  const homeGroup = new THREE.Group();
  homeGroup.position.set(hm.x, homeY - 0.1, hm.z);
  const mbPost = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.35, 0.16), woodDeckMat);
  mbPost.position.set(8, 0.65, 28);
  const mbBox = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.34, 0.68), blueMetalMat);
  mbBox.position.set(8, 1.36, 28);
  homeGroup.add(mbPost, mbBox);
  // Classic Finnish courtyard flagpole with Nordic Cross flag!
  const fPole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.11, 11.5, 10), trimMat);
  fPole.position.set(-14, 5.75, 10);
  const flagCanvas = document.createElement('canvas');
  flagCanvas.width = 128; flagCanvas.height = 80;
  const fctx = flagCanvas.getContext('2d')!;
  fctx.fillStyle = '#f8f8f5'; fctx.fillRect(0, 0, 128, 80);
  fctx.fillStyle = '#003580';
  fctx.fillRect(0, 29, 128, 22);
  fctx.fillRect(36, 0, 22, 80);
  const finnishFlagMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 1.6),
    new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(flagCanvas), side: THREE.DoubleSide, roughness: 0.72 })
  );
  finnishFlagMesh.position.set(-12.7, 10.6, 10);
  homeGroup.add(fPole, finnishFlagMesh);
  group.add(homeGroup);

  const gm = LANDMARKS.find((l) => l.id === 'garage')!;
  const garageGroup = new THREE.Group();
  garageGroup.position.set(gm.x, getTerrainHeight(gm.x, gm.z) - 0.1, gm.z);
  const gPad = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.35, 13.5), concreteMat);
  gPad.position.y = 0.08;
  gPad.receiveShadow = true;
  garageGroup.add(gPad);
  const gBack = new THREE.Mesh(new THREE.BoxGeometry(10.6, 4.2, 0.45), wallCream);
  gBack.position.set(0, 2.3, -5.8);
  garageGroup.add(gBack);
  for (const sx of [-5.1, 5.1]) {
    const side = new THREE.Mesh(new THREE.BoxGeometry(0.45, 4.2, 11.8), wallCream);
    side.position.set(sx, 2.3, 0);
    garageGroup.add(side);
  }
  const gHead = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.9, 0.45), wallCream);
  gHead.position.set(0, 3.95, 5.8);
  garageGroup.add(gHead);
  const gRoof = makePitchedRoof(11.2, 12.2, 2.5, roofMat);
  gRoof.position.y = 4.35;
  garageGroup.add(gRoof);
  const gBench = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.0, 1.15), woodDeckMat);
  gBench.position.set(-2.2, 0.72, -4.8);
  garageGroup.add(gBench);
  const garageLight = new THREE.PointLight(0xffcf82, 1.5, 24, 1.5);
  garageLight.position.set(0, 3.6, 1.2);
  garageGroup.add(garageLight);
  group.add(garageGroup);

  // ---- 2. UPGRADED WALK-IN TEIMO'S KYLÄKAUPPA SHOP (SWINGING DOUBLE DOOR, RAISED TILED FLOOR, OPEN METAL SHELVES!) ----
  const shopY = getTerrainHeight(SHOP_INTERIOR.counterX, SHOP_INTERIOR.counterZ);
  const shopGroup = new THREE.Group();
  shopGroup.position.set(42, shopY, -42.5);

  // Concrete apron outside shop & gas station
  const sApron = new THREE.Mesh(new THREE.BoxGeometry(48, 0.24, 30), concreteMat);
  sApron.position.set(-14, -0.06, 6);
  sApron.receiveShadow = true;
  shopGroup.add(sApron);

  // Raised checkered linoleum interior floor (top surface at EXACT local y = +0.20!)
  const tileFloor = new THREE.Mesh(
    new THREE.BoxGeometry(17.6, 0.22, 15.0),
    new THREE.MeshStandardMaterial({ map: texPack.shopTile, roughness: 0.58 })
  );
  tileFloor.position.set(0, 0.09, 0);
  tileFloor.receiveShadow = true;
  shopGroup.add(tileFloor);

  // Concrete entrance step outside front door
  const stepMat = new THREE.MeshStandardMaterial({ color: 0x8b867d, roughness: 0.88 });
  const entryStep = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.14, 1.1), stepMat);
  entryStep.position.set(0, 0.07, 7.95);
  entryStep.receiveShadow = true;
  shopGroup.add(entryStep);

  // Hollow Interior Walls + wooden baseboards
  const baseboardMat = new THREE.MeshStandardMaterial({ color: 0x4e3c2c, roughness: 0.82 });
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.45, 4.6, 15.0), wallCream);
  leftWall.position.set(-8.6, 2.48, 0);
  leftWall.castShadow = true;
  const rightWall = leftWall.clone();
  rightWall.position.x = 8.6;
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(17.6, 4.6, 0.45), wallCream);
  backWall.position.set(0, 2.48, -7.3);
  backWall.castShadow = true;
  const bbL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.24, 14.5), baseboardMat);
  bbL.position.set(-8.32, 0.32, 0);
  const bbR = bbL.clone();
  bbR.position.x = 8.32;
  const bbB = new THREE.Mesh(new THREE.BoxGeometry(16.8, 0.24, 0.12), baseboardMat);
  bbB.position.set(0, 0.32, -7.02);
  shopGroup.add(leftWall, rightWall, backWall, bbL, bbR, bbB);

  // Front wall split around wide double-door opening (-2.0 .. +2.0) + large display windows!
  const frontLeft = new THREE.Mesh(new THREE.BoxGeometry(6.8, 4.6, 0.45), wallCream);
  frontLeft.position.set(-5.4, 2.48, 7.3);
  const frontRight = frontLeft.clone();
  frontRight.position.x = 5.4;
  const frontHeader = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.48, 0.45), wallCream);
  frontHeader.position.set(0, 4.04, 7.3);
  const winL = makeWindow(3.2, 1.9, doorGlassMat, trimMat);
  winL.position.set(-5.2, 2.15, 7.56);
  const winR = makeWindow(3.2, 1.9, doorGlassMat, trimMat);
  winR.position.set(5.2, 2.15, 7.56);
  shopGroup.add(frontLeft, frontRight, frontHeader, winL, winR);

  // REAL HINGED SWINGING DOUBLE STOREFRONT DOORS!
  const makeDoorLeaf = (side: -1 | 1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 1.98, 0.2, 7.32);
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x3f5b73, roughness: 0.58 });
    const leafW = 1.92;
    const cx = -side * (leafW / 2);

    const frameBottom = new THREE.Mesh(new THREE.BoxGeometry(leafW, 0.85, 0.09), woodMat);
    frameBottom.position.set(cx, 0.425, 0);
    const frameTop = new THREE.Mesh(new THREE.BoxGeometry(leafW, 0.24, 0.09), woodMat);
    frameTop.position.set(cx, 2.96, 0);
    const stileOuter = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.08, 0.09), woodMat);
    stileOuter.position.set(-side * 0.09, 1.54, 0);
    const stileInner = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.08, 0.09), woodMat);
    stileInner.position.set(-side * (leafW - 0.09), 1.54, 0);
    const pane = new THREE.Mesh(new THREE.BoxGeometry(leafW - 0.36, 1.98, 0.03), doorGlassMat);
    pane.position.set(cx, 1.84, 0);
    const kickplate = new THREE.Mesh(new THREE.BoxGeometry(leafW - 0.14, 0.28, 0.11), steelMat);
    kickplate.position.set(cx, 0.14, 0);
    const pushBar = new THREE.Mesh(new THREE.BoxGeometry(leafW - 0.38, 0.07, 0.14), steelMat);
    pushBar.position.set(cx, 1.05, -0.05);
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.42, 8), steelMat);
    handle.position.set(-side * (leafW - 0.22), 1.24, 0.1);
    pivot.add(frameBottom, frameTop, stileOuter, stileInner, pane, kickplate, pushBar, handle);
    return pivot;
  };
  const doorLeftPivot = makeDoorLeaf(-1);
  const doorRightPivot = makeDoorLeaf(1);
  shopGroup.add(doorLeftPivot, doorRightPivot);

  // Storefront blue fascia, roof & crisp signboard
  const sFascia = new THREE.Mesh(new THREE.BoxGeometry(18.2, 1.15, 15.6), blueMetalMat);
  sFascia.position.set(0, 5.2, 0);
  sFascia.castShadow = true;
  const sRoof = new THREE.Mesh(new THREE.BoxGeometry(18.4, 0.3, 15.8), roofMat);
  sRoof.position.set(0, 5.9, 0);
  const sSign = new THREE.Mesh(new THREE.BoxGeometry(9.6, 1.9, 0.25), new THREE.MeshStandardMaterial({ map: texPack.shopSign, roughness: 0.35 }));
  sSign.position.set(0, 6.35, 7.85);
  shopGroup.add(sFascia, sRoof, sSign);

  // Interior Ceiling Fluorescent Tube Lights
  const tubeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xeef6ff, emissiveIntensity: 1.55 });
  for (const tz of [-3.5, 2.2]) {
    const housing = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.12, 0.52), steelMat);
    housing.position.set(0, 4.62, tz);
    const tube = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.08, 0.32), tubeMat);
    tube.position.set(0, 4.54, tz);
    shopGroup.add(housing, tube);
  }
  const shopInsideLight = new THREE.PointLight(0xfff4dd, 3.0, 24, 1.25);
  shopInsideLight.position.set(0, 3.85, 0);
  shopGroup.add(shopInsideLight);

  // Teimo's Cash Register Counter, Register, Coffee Urn & Service Bell
  const counterMat = new THREE.MeshStandardMaterial({ color: 0xd1c7b2, roughness: 0.62 });
  const counter = new THREE.Mesh(new THREE.BoxGeometry(8.8, 1.08, 1.15), counterMat);
  counter.position.set(0, 0.74, -3.2);
  counter.castShadow = true;
  counter.receiveShadow = true;
  const counterTop = new THREE.Mesh(new THREE.BoxGeometry(9.0, 0.06, 1.3), woodDeckMat);
  counterTop.position.set(0, 1.25, -3.2);
  const register = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.45, 0.56), new THREE.MeshStandardMaterial({ color: 0x3b4046, roughness: 0.4, metalness: 0.5 }));
  register.position.set(1.2, 1.5, -3.2);
  const coffeeUrn = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.58, 12), steelMat);
  coffeeUrn.position.set(-2.6, 1.56, -3.2);
  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 8), new THREE.MeshStandardMaterial({ color: 0xe5c158, metalness: 0.9, roughness: 0.2 }));
  bell.scale.set(1, 0.65, 1);
  bell.position.set(2.3, 1.32, -2.85);
  shopGroup.add(counter, counterTop, register, coffeeUrn, bell);

  // Regular OPEN Multi-Tier Metal Grocery Gondola Shelves (items sit INSIDE these open decks!)
  const leftGondola = makeOpenMetalGondola(6.4, 0.82, steelMat, shelfDeckMat);
  leftGondola.position.set(-6.4, 0, -0.8); // world x=35.6, z=-43.3
  const centerGondola = makeOpenMetalGondola(4.6, 0.86, steelMat, shelfDeckMat);
  centerGondola.position.set(-2.8, 0, 1.6); // world x=39.2, z=-40.9
  const rightGondola = makeOpenMetalGondola(6.4, 0.84, steelMat, shelfDeckMat);
  rightGondola.position.set(6.2, 0, -0.8); // world x=48.2, z=-43.3
  const cooler = new THREE.Mesh(
    new THREE.BoxGeometry(1.15, 2.55, 3.8),
    new THREE.MeshStandardMaterial({ color: 0xd8e8f2, emissive: 0x8cc2e6, emissiveIntensity: 0.28, roughness: 0.2 })
  );
  cooler.position.set(7.7, 1.48, 4.4);
  shopGroup.add(leftGondola, centerGondola, rightGondola, cooler);

  // Gas Station Canopy & Pumps outside shop
  const canopyX = -28;
  const canopyRoof = new THREE.Mesh(new THREE.BoxGeometry(12, 0.72, 8.2), new THREE.MeshStandardMaterial({ color: 0xf2ede2, roughness: 0.45 }));
  canopyRoof.position.set(canopyX, 4.6, 14.5);
  canopyRoof.castShadow = true;
  const gasBanner = new THREE.Mesh(new THREE.BoxGeometry(12.2, 1.15, 0.2), new THREE.MeshStandardMaterial({ map: texPack.gasSign, roughness: 0.35 }));
  gasBanner.position.set(canopyX, 4.85, 18.65);
  const gasBannerB = gasBanner.clone();
  gasBannerB.position.z = 10.35;
  gasBannerB.rotation.y = Math.PI;
  shopGroup.add(canopyRoof, gasBanner, gasBannerB);
  for (const px of [canopyX - 4.4, canopyX + 4.4]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.42, 4.4, 0.42), steelMat);
    col.position.set(px, 2.25, 14.5);
    shopGroup.add(col);
  }
  for (const fx of [canopyX - 1.8, canopyX + 1.8]) {
    const pump = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.85, 0.55), redPumpMat);
    pump.position.set(fx, 1.15, 14.5);
    pump.castShadow = true;
    shopGroup.add(pump);
  }
  // Extra Teimo storefront polish: striped blue-white awning, ALE sale posters, bike rack, trash bin & backroom door!
  const awning = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.14, 1.9), blueMetalMat);
  awning.position.set(0, 3.62, 8.35);
  awning.rotation.x = 0.32;
  shopGroup.add(awning);
  const posterMat = new THREE.MeshStandardMaterial({ map: texPack.storePoster, roughness: 0.72 });
  for (const px of [-6.0, -4.3, 4.3, 6.0]) {
    const post = new THREE.Mesh(new THREE.PlaneGeometry(0.88, 1.24), posterMat);
    post.position.set(px, 2.15, 7.62);
    shopGroup.add(post);
  }
  const trashBin = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 0.85, 10), new THREE.MeshStandardMaterial({ color: 0x3b4840, roughness: 0.7 }));
  trashBin.position.set(3.2, 0.44, 8.2);
  shopGroup.add(trashBin);
  // Steel bike rack outside left wall
  for (let b = 0; b < 4; b++) {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.03, 6, 12, Math.PI), steelMat);
    hoop.position.set(-5.8 + b * 0.75, 0.15, 9.2);
    shopGroup.add(hoop);
  }
  // Backroom door behind Teimo
  const brDoor = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.25, 0.1), new THREE.MeshStandardMaterial({ color: 0x5c4632, roughness: 0.75 }));
  brDoor.position.set(-5.2, 1.32, -7.02);
  shopGroup.add(brDoor);

  const shopLight = new THREE.PointLight(0xffe1aa, 2.0, 34, 1.4);
  shopLight.position.set(canopyX, 4.1, 14.5);
  shopGroup.add(shopLight);
  group.add(shopGroup);

  // ---- 2b. HUGE NON-SQUARE L-SHAPED ENTERABLE PSK SUPERMARKET (x:0, z:-1240) ----
  //   Main wide hall: x ∈ [-32, 32], z ∈ [-1264, -1240] (64m × 24m!)
  //   Front-right annex wing: x ∈ [8, 32], z ∈ [-1240, -1220] (24m × 20m!)
  //   Wide open front entrance: x ∈ [-4.2, 4.2], z = -1240
  //   ALL shelves line the interior perimeter walls — wide open center floor!
  const pskY = getTerrainHeight(PSK_INTERIOR.counterX, PSK_INTERIOR.counterZ);
  const pskGroup = new THREE.Group();
  pskGroup.position.set(0, pskY, 0);

  const pskBlue = new THREE.MeshStandardMaterial({ color: 0x14478e, roughness: 0.42, metalness: 0.25 });
  const pskYellow = new THREE.MeshStandardMaterial({ color: 0xffd42a, roughness: 0.35, metalness: 0.2 });
  const pskTileMat = new THREE.MeshStandardMaterial({ map: texPack.shopTile, roughness: 0.42 });

  // Huge paved courtyard apron + front-left parking lot alongside the wing
  const pskApron = new THREE.Mesh(new THREE.BoxGeometry(108, 0.26, 78), concreteMat);
  pskApron.position.set(0, -0.08, -1236);
  pskApron.receiveShadow = true;
  pskGroup.add(pskApron);

  // L-shaped checkered tile floors (top at local y = 0.18)
  const pskMainFloor = new THREE.Mesh(new THREE.BoxGeometry(64.4, 0.22, 24.4), pskTileMat);
  pskMainFloor.position.set(0, 0.07, -1252);
  pskMainFloor.receiveShadow = true;
  const pskWingFloor = new THREE.Mesh(new THREE.BoxGeometry(24.4, 0.22, 20.4), pskTileMat);
  pskWingFloor.position.set(20, 0.07, -1230);
  pskWingFloor.receiveShadow = true;
  pskGroup.add(pskMainFloor, pskWingFloor);

  // Outer hollow perimeter shell walls (tall 7.2m supermarket ceiling!)
  const pH = 7.2;
  const pLeftW = new THREE.Mesh(new THREE.BoxGeometry(0.65, pH, 24.6), wallCream);
  pLeftW.position.set(-32.2, pH * 0.5 + 0.1, -1252);
  const pBackW = new THREE.Mesh(new THREE.BoxGeometry(65.0, pH, 0.65), wallCream);
  pBackW.position.set(0, pH * 0.5 + 0.1, -1264.2);
  const pRightW = new THREE.Mesh(new THREE.BoxGeometry(0.65, pH, 45.0), wallCream);
  pRightW.position.set(32.2, pH * 0.5 + 0.1, -1242);
  const pFrontLeftW = new THREE.Mesh(new THREE.BoxGeometry(28.0, pH, 0.65), wallCream);
  pFrontLeftW.position.set(-18.2, pH * 0.5 + 0.1, -1239.8);
  const pFrontPillar = new THREE.Mesh(new THREE.BoxGeometry(3.8, pH, 0.65), wallCream);
  pFrontPillar.position.set(6.1, pH * 0.5 + 0.1, -1239.8);
  const pDoorHeader = new THREE.Mesh(new THREE.BoxGeometry(8.8, 2.8, 0.65), wallCream);
  pDoorHeader.position.set(0, pH - 1.3, -1239.8);
  const pWingInnerW = new THREE.Mesh(new THREE.BoxGeometry(0.65, pH, 20.6), wallCream);
  pWingInnerW.position.set(7.8, pH * 0.5 + 0.1, -1229.9);
  const pWingFrontW = new THREE.Mesh(new THREE.BoxGeometry(24.8, pH, 0.65), wallCream);
  pWingFrontW.position.set(20.0, pH * 0.5 + 0.1, -1219.8);

  // L-shaped roofs + crisp PSK blue/yellow fascia & bright entrance canopy
  const pRoofMain = new THREE.Mesh(new THREE.BoxGeometry(66.2, 0.5, 26.2), roofMat);
  pRoofMain.position.set(0, pH + 0.25, -1252);
  const pRoofWing = new THREE.Mesh(new THREE.BoxGeometry(26.2, 0.5, 22.2), roofMat);
  pRoofWing.position.set(20, pH + 0.25, -1230);
  const pFasciaMain = new THREE.Mesh(new THREE.BoxGeometry(66.6, 1.5, 26.6), pskBlue);
  pFasciaMain.position.set(0, pH - 0.15, -1252);
  const pBandMain = new THREE.Mesh(new THREE.BoxGeometry(66.9, 0.44, 26.9), pskYellow);
  pBandMain.position.set(0, pH - 0.85, -1252);
  const pFasciaWing = new THREE.Mesh(new THREE.BoxGeometry(26.6, 1.5, 22.6), pskBlue);
  pFasciaWing.position.set(20, pH - 0.15, -1230);
  const pBandWing = new THREE.Mesh(new THREE.BoxGeometry(26.9, 0.44, 22.9), pskYellow);
  pBandWing.position.set(20, pH - 0.85, -1230);

  // Front entrance overhang canopy + huge glowing PSK facade signs
  const pCanopy = new THREE.Mesh(new THREE.BoxGeometry(16.0, 0.4, 5.2), pskBlue);
  pCanopy.position.set(-2, 4.45, -1237.2);
  const pSignMain = new THREE.Mesh(new THREE.BoxGeometry(22.0, 3.6, 0.35), new THREE.MeshStandardMaterial({ map: texPack.pskSign, roughness: 0.3 }));
  pSignMain.position.set(-10, pH + 1.4, -1238.4);
  const pSignWing = new THREE.Mesh(new THREE.BoxGeometry(14.0, 2.8, 0.35), new THREE.MeshStandardMaterial({ map: texPack.pskSign, roughness: 0.3 }));
  pSignWing.position.set(20, pH + 1.2, -1218.5);
  pskGroup.add(
    pLeftW, pBackW, pRightW, pFrontLeftW, pFrontPillar, pDoorHeader, pWingInnerW, pWingFrontW,
    pRoofMain, pRoofWing, pFasciaMain, pBandMain, pFasciaWing, pBandWing,
    pCanopy, pSignMain, pSignWing
  );

  // Tall roadside PSK highway pylon sign!
  const pylonPole = new THREE.Mesh(new THREE.BoxGeometry(0.95, 19.5, 0.95), pskBlue);
  pylonPole.position.set(-44, 9.75, -1210);
  const pylonHead = new THREE.Mesh(
    new THREE.BoxGeometry(8.8, 3.8, 0.7),
    new THREE.MeshStandardMaterial({ map: texPack.pskSign, roughness: 0.28, emissive: new THREE.Color('#224466'), emissiveIntensity: 0.4 })
  );
  pylonHead.position.set(-44, 18.2, -1210);
  pskGroup.add(pylonPole, pylonHead);

  // Checkout desk tucked neatly back-left (leaving the ENTIRE middle floor wide open!)
  const pCounter = new THREE.Mesh(new THREE.BoxGeometry(10.6, 1.15, 1.3), pskBlue);
  pCounter.position.set(PSK_INTERIOR.counterX, 0.72, PSK_INTERIOR.counterZ);
  const pCounterTop = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.08, 1.45), pskYellow);
  pCounterTop.position.set(PSK_INTERIOR.counterX, 1.28, PSK_INTERIOR.counterZ);
  pskGroup.add(pCounter, pCounterTop);

  // PERIMETER WALL-SIDE SHELVES (ZERO shelves in the middle of the supermarket!)
  const addWallRack = (len: number, wx: number, wz: number, rotY: number) => {
    const rack = makeOpenMetalGondola(len, 0.9, steelMat, shelfDeckMat);
    rack.position.set(wx, 0.02, wz);
    rack.rotation.y = rotY;
    pskGroup.add(rack);
  };
  // Back wall racks (3 huge spans running E–W along z = -1262.7)
  addWallRack(14.5, -22, -1262.7, Math.PI * 0.5);
  addWallRack(16.0, 1, -1262.7, Math.PI * 0.5);
  addWallRack(16.0, 20, -1262.7, Math.PI * 0.5);
  // Left outer wall rack
  addWallRack(17.5, -30.7, -1252, 0);
  // Front-left interior wall rack
  addWallRack(17.5, -19, -1241.3, Math.PI * 0.5);
  // Right full-length wall racks (spanning main hall + front-right wing!)
  addWallRack(18.0, 30.7, -1251, 0);
  addWallRack(18.0, 30.7, -1231, 0);
  // Wing inner-left wall rack & wing front wall rack
  addWallRack(15.0, 9.3, -1231, 0);
  addWallRack(17.0, 19.5, -1221.3, Math.PI * 0.5);

  // Painted parking stall lines outside PSK + Shopping cart corral!
  const stallMat = new THREE.MeshBasicMaterial({ color: 0xf4f4f0 });
  for (let i = -3; i <= 2; i++) {
    const line = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 5.4), stallMat);
    line.rotation.x = -Math.PI / 2;
    line.position.set(-14 + i * 3.8, 0.06, -1208);
    pskGroup.add(line);
  }
  const corral = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.05, 4.6), new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.7, roughness: 0.35, wireframe: true }));
  corral.position.set(-22, 0.55, -1216);
  pskGroup.add(corral);

  // Automatic glass entrance sliding doors frame + overhead LED strip light bars
  const doorGlass = new THREE.Mesh(new THREE.BoxGeometry(8.2, 4.0, 0.14), new THREE.MeshPhysicalMaterial({ color: 0x7ec0d8, transparent: true, opacity: 0.42, roughness: 0.08 }));
  doorGlass.position.set(0, 2.2, -1239.8);
  const stripMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xeef8ff, emissiveIntensity: 1.5 });
  for (const sx of [-18, -4, 10, 22]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.1, 0.45), stripMat);
    strip.position.set(sx, 6.95, -1252);
    pskGroup.add(strip);
  }
  // Drink vending machine outside PSK front entrance!
  const vend = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.1, 0.9), pskBlue);
  vend.position.set(-7.6, 1.15, -1238.9);
  const vendScreen = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.1, 0.08), new THREE.MeshStandardMaterial({ color: 0xdbeafe, emissive: 0x38bdf8, emissiveIntensity: 0.8 }));
  vendScreen.position.set(-7.6, 1.38, -1238.44);
  pskGroup.add(doorGlass, vend, vendScreen);

  const pskLight = new THREE.PointLight(0xf6f9ff, 4.6, 66, 1.0);
  pskLight.position.set(4, 6.0, -1250);
  const pskWingLight = new THREE.PointLight(0xf6f9ff, 3.2, 40, 1.1);
  pskWingLight.position.set(20, 6.0, -1230);
  pskGroup.add(pskLight, pskWingLight);
  group.add(pskGroup);

  // ---- 2b2. GRAND VUORI MOUNTAIN MOSQUE (GROUNDED FIRMLY ON MT. VUORI PEAK!) ----
  const mqBaseY = getTerrainHeight(MOSQUE_SPEC.x, MOSQUE_SPEC.z);
  const mqGroup = new THREE.Group();
  mqGroup.position.set(MOSQUE_SPEC.x, mqBaseY, MOSQUE_SPEC.z);

  const limestoneMat = new THREE.MeshStandardMaterial({ color: 0xeee8d8, roughness: 0.72, metalness: 0.04 });
  const marbleMat = new THREE.MeshStandardMaterial({ color: 0xf4f2ec, roughness: 0.42, metalness: 0.08 });
  const domeTurquoise = new THREE.MeshStandardMaterial({ color: 0x1e7e8c, roughness: 0.34, metalness: 0.25 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xe6be4f, roughness: 0.22, metalness: 0.85 });
  const carpetMat = new THREE.MeshStandardMaterial({ color: 0x155d47, roughness: 0.92 });
  const mqWindowMat = new THREE.MeshStandardMaterial({ color: 0x4ca8c4, emissive: 0xffd27f, emissiveIntensity: 0.35, roughness: 0.2 });

  // Deep solid limestone mountain foundation plinth anchored 24m straight down into Mt. Vuori — NEVER floats!
  const mqPlinth = new THREE.Mesh(new THREE.BoxGeometry(60, 24, 54), limestoneMat);
  mqPlinth.position.set(0, -12.0, 2);
  mqPlinth.receiveShadow = true;
  const terrace = new THREE.Mesh(new THREE.BoxGeometry(58, 0.4, 52), marbleMat);
  terrace.position.set(0, -0.1, 2);
  terrace.receiveShadow = true;
  mqGroup.add(mqPlinth, terrace);
  // Wide front southern entrance ramp & stone steps extending seamlessly into the summit approach
  const ramp = new THREE.Mesh(new THREE.BoxGeometry(16, 12, 10), limestoneMat);
  ramp.position.set(0, -6.2, 30.5);
  mqGroup.add(ramp);
  for (let st = 0; st < 5; st++) {
    const stair = new THREE.Mesh(new THREE.BoxGeometry(14, 0.35, 1.5), marbleMat);
    stair.position.set(0, -1.5 + st * 0.36, 30.8 - st * 1.1);
    mqGroup.add(stair);
  }
  // Low stone balustrade parapet around courtyard edges (open south entrance)
  const paraL = new THREE.Mesh(new THREE.BoxGeometry(21, 1.15, 0.65), limestoneMat);
  paraL.position.set(-18.5, 0.62, 27.6);
  const paraR = paraL.clone();
  paraR.position.x = 18.5;
  const paraW = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.15, 51), limestoneMat);
  paraW.position.set(-28.7, 0.62, 2.2);
  const paraE = paraW.clone();
  paraE.position.x = 28.7;
  mqGroup.add(paraL, paraR, paraW, paraE);

  // Hollow cream limestone prayer hall (34m × 26m, 12m tall!) with open double arched portal at +Z!
  const mH = 12.2;
  const mqFloor = new THREE.Mesh(new THREE.BoxGeometry(34.2, 0.22, 26.2), marbleMat);
  mqFloor.position.set(0, 0.12, 0);
  const mqCarpet = new THREE.Mesh(new THREE.BoxGeometry(30.0, 0.08, 22.0), carpetMat);
  mqCarpet.position.set(0, 0.26, -0.5);
  const mqWallL = new THREE.Mesh(new THREE.BoxGeometry(0.9, mH, 26.8), limestoneMat);
  mqWallL.position.set(-17.1, mH * 0.5 + 0.1, 0);
  const mqWallR = mqWallL.clone();
  mqWallR.position.x = 17.1;
  const mqWallB = new THREE.Mesh(new THREE.BoxGeometry(35.0, mH, 0.9), limestoneMat);
  mqWallB.position.set(0, mH * 0.5 + 0.1, -13.1);
  const mqFrontL = new THREE.Mesh(new THREE.BoxGeometry(13.8, mH, 0.9), limestoneMat);
  mqFrontL.position.set(-10.4, mH * 0.5 + 0.1, 13.1);
  const mqFrontR = mqFrontL.clone();
  mqFrontR.position.x = 10.4;
  const mqPortalHeader = new THREE.Mesh(new THREE.BoxGeometry(7.6, 5.2, 1.3), limestoneMat);
  mqPortalHeader.position.set(0, mH - 2.5, 13.1);
  const mqPortalTrim = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.55, 1.55), goldMat);
  mqPortalTrim.position.set(0, mH - 5.1, 13.1);
  const mqCornice = new THREE.Mesh(new THREE.BoxGeometry(36.2, 0.85, 28.0), goldMat);
  mqCornice.position.set(0, mH + 0.4, 0);
  const mqRoof = new THREE.Mesh(new THREE.BoxGeometry(35.6, 0.65, 27.4), limestoneMat);
  mqRoof.position.set(0, mH + 0.75, 0);
  mqGroup.add(mqFloor, mqCarpet, mqWallL, mqWallR, mqWallB, mqFrontL, mqFrontR, mqPortalHeader, mqPortalTrim, mqCornice, mqRoof);

  // Recessed interior Mihrab niche & stepped Minbar pulpit + stone columns + hanging chandelier
  const mihrab = new THREE.Mesh(new THREE.BoxGeometry(3.8, 6.2, 0.8), goldMat);
  mihrab.position.set(0, 3.2, -12.35);
  const mihrabInner = new THREE.Mesh(new THREE.BoxGeometry(2.6, 5.1, 0.5), domeTurquoise);
  mihrabInner.position.set(0, 2.85, -12.15);
  mqGroup.add(mihrab, mihrabInner);
  for (let ms = 0; ms < 4; ms++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.55 + ms * 0.45, 0.8), new THREE.MeshStandardMaterial({ color: 0x6b4628, roughness: 0.7 }));
    step.position.set(3.4, 0.4 + ms * 0.22, -11.8 + (3 - ms) * 0.65);
    mqGroup.add(step);
  }
  for (const cx of [-9.5, 9.5]) {
    for (const cz of [-6.0, 5.0]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.85, mH - 0.5, 12), marbleMat);
      col.position.set(cx, mH * 0.5, cz);
      mqGroup.add(col);
    }
  }
  const chandRod = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 6.2, 8), goldMat);
  chandRod.position.set(0, mH - 2.6, 0);
  const chandRing = new THREE.Mesh(new THREE.TorusGeometry(2.8, 0.14, 8, 22), goldMat);
  chandRing.rotation.x = Math.PI * 0.5;
  chandRing.position.set(0, mH - 5.6, 0);
  mqGroup.add(chandRod, chandRing);
  const mqLight = new THREE.PointLight(0xffdfb0, 3.6, 36, 1.1);
  mqLight.position.set(0, mH - 4.8, 0);
  mqGroup.add(mqLight);

  // Arched glowing stained windows around exterior walls
  for (const wz of [-8.0, -2.5, 3.0, 8.2]) {
    const winL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 4.6, 2.0), mqWindowMat);
    winL.position.set(-17.55, 6.4, wz);
    const winR = winL.clone();
    winR.position.x = 17.55;
    mqGroup.add(winL, winR);
  }
  for (const wx of [-11.5, -5.8, 5.8, 11.5]) {
    const winB = new THREE.Mesh(new THREE.BoxGeometry(2.2, 4.6, 0.24), mqWindowMat);
    winB.position.set(wx, 6.4, -13.55);
    mqGroup.add(winB);
  }

  // Grand Turquoise Central Dome on arched drum + golden crescent finial!
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(9.8, 10.4, 3.4, 24), limestoneMat);
  drum.position.set(0, mH + 2.4, 0);
  const mainDome = new THREE.Mesh(
    new THREE.SphereGeometry(9.6, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.54),
    domeTurquoise
  );
  mainDome.position.set(0, mH + 3.9, 0);
  const mainSpire = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.22, 4.6, 8), goldMat);
  mainSpire.position.set(0, mH + 15.2, 0);
  const mainCrescent = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.16, 8, 16, Math.PI * 1.45), goldMat);
  mainCrescent.position.set(0, mH + 17.6, 0);
  mainCrescent.rotation.z = Math.PI * 0.25;
  mqGroup.add(drum, mainDome, mainSpire, mainCrescent);

  // 4 Secondary corner domes
  for (const dx of [-11.2, 11.2]) {
    for (const dz of [-7.8, 7.8]) {
      const sd = new THREE.Mesh(
        new THREE.SphereGeometry(3.6, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.54),
        domeTurquoise
      );
      sd.position.set(dx, mH + 1.0, dz);
      const sf = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 1.8, 6), goldMat);
      sf.position.set(dx, mH + 5.2, dz);
      mqGroup.add(sd, sf);
    }
  }

  // 4 Towering Slender Stone Minarets (36m tall!) visible from miles away across Kesäjärvi!
  for (const mx of [-20.5, 20.5]) {
    for (const mz of [-16.2, 16.2]) {
      const minG = new THREE.Group();
      minG.position.set(mx, 0, mz);
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(3.6, 5.2, 3.6), limestoneMat);
      plinth.position.y = 2.6;
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.55, 28.5, 14), limestoneMat);
      shaft.position.y = 19.2;
      const balc1 = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 1.65, 1.15, 14), goldMat);
      balc1.position.y = 22.0;
      const balc2 = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.45, 0.95, 14), goldMat);
      balc2.position.y = 30.8;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(1.35, 6.2, 14), domeTurquoise);
      cone.position.y = 36.2;
      const fin = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 2.2, 6), goldMat);
      fin.position.y = 40.0;
      const cres = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.08, 6, 12, Math.PI * 1.45), goldMat);
      cres.position.y = 41.2;
      cres.rotation.z = Math.PI * 0.25;
      minG.add(plinth, shaft, balc1, balc2, cone, fin, cres);
      mqGroup.add(minG);
    }
  }
  group.add(mqGroup);

  // ---- 2c. ENTERABLE KESÄJÄRVI LIGHTHOUSE WITH REAL SPIRAL STAIRS & SPEAKING RADIO! ----
  const lh = LIGHTHOUSE_SPEC;
  const lhGroup = new THREE.Group();
  lhGroup.position.set(lh.x, lh.baseY, lh.z);

  // Rocky headland base + gravel causeway connecting to lake shore
  const rockMat = new THREE.MeshStandardMaterial({ map: texPack.rock, roughness: 0.94 });
  const mound = new THREE.Mesh(new THREE.CylinderGeometry(11.5, 16.5, 8.8, 14), rockMat);
  mound.position.y = -4.3;
  const lhApron = new THREE.Mesh(new THREE.CylinderGeometry(8.2, 9.2, 0.4, 16), concreteMat);
  lhApron.position.y = 0.0;
  lhGroup.add(mound, lhApron);

  // Hollow red/white striped tower shell (built as open arc segments leaving doorway at +Z!)
  const stripeMat = new THREE.MeshStandardMaterial({ map: texPack.lighthouseStripe, side: THREE.DoubleSide, roughness: 0.72 });
  const segs = 20;
  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI * 2;
    const aMid = a0 + Math.PI / segs;
    const sinM = Math.sin(aMid);
    const cosM = Math.cos(aMid);
    const isDoorOpening = cosM > 0.88 && Math.abs(sinM) < 0.42;
    const panelH = isDoorOpening ? lh.height - 3.6 : lh.height;
    const panelY = isDoorOpening ? 3.6 + panelH * 0.5 : panelH * 0.5;
    const arcW = (2 * Math.PI * lh.outerR) / segs + 0.14;
    const wall = new THREE.Mesh(new THREE.BoxGeometry(arcW, panelH, 0.55), stripeMat);
    wall.position.set(Math.sin(aMid) * lh.outerR, panelY, Math.cos(aMid) * lh.outerR);
    wall.rotation.y = aMid;
    lhGroup.add(wall);
  }

  // Real climbable helical SPIRAL STAIRCASE wrapping up inside the lighthouse tower!
  const lhStepMat = new THREE.MeshStandardMaterial({ color: 0x5c4732, roughness: 0.84 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0x262a2e, metalness: 0.7, roughness: 0.35 });
  const stairCount = 72;
  const totalRise = lh.topFloorY - lh.baseY;
  const centerPole = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.8, totalRise + 2, 10), railMat);
  centerPole.position.y = totalRise * 0.5;
  lhGroup.add(centerPole);
  for (let s = 0; s <= stairCount; s++) {
    const f = s / stairCount;
    const ang = f * lh.stairTurns * Math.PI * 2;
    const sy = 0.35 + f * (totalRise - 0.35);
    const sr = 3.05;
    const step = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.18, 0.95), lhStepMat);
    step.position.set(Math.sin(ang) * sr, sy, Math.cos(ang) * sr);
    step.rotation.y = ang + Math.PI * 0.5;
    lhGroup.add(step);
  }

  // Top observation floor, balcony railing, glass lantern room & rotating spotlight beam!
  const topFloor = new THREE.Mesh(new THREE.CylinderGeometry(lh.outerR + 0.8, lh.outerR + 0.4, 0.55, 20), concreteMat);
  topFloor.position.y = totalRise;
  const railRing = new THREE.Mesh(new THREE.TorusGeometry(lh.outerR + 0.65, 0.1, 8, 24), railMat);
  railRing.rotation.x = Math.PI / 2;
  railRing.position.y = totalRise + 1.15;
  const glassDrum = new THREE.Mesh(
    new THREE.CylinderGeometry(3.2, 3.2, 3.8, 16, 1, true),
    new THREE.MeshPhysicalMaterial({ color: 0xdff2ff, transparent: true, opacity: 0.4, roughness: 0.08, side: THREE.DoubleSide })
  );
  glassDrum.position.y = totalRise + 2.1;
  const domeRoof = new THREE.Mesh(new THREE.ConeGeometry(3.6, 2.4, 16), new THREE.MeshStandardMaterial({ color: 0xba3128, roughness: 0.42 }));
  domeRoof.position.y = totalRise + 5.1;
  lhGroup.add(topFloor, railRing, glassDrum, domeRoof);

  const lighthouseBeamGroup = new THREE.Group();
  lighthouseBeamGroup.position.y = totalRise + 2.2;
  const lampCore = new THREE.Mesh(new THREE.SphereGeometry(0.65, 12, 10), new THREE.MeshBasicMaterial({ color: 0xfff3b8 }));
  const beamMat = new THREE.MeshBasicMaterial({ color: 0xfff2a8, transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide });
  const beamCone = new THREE.Mesh(new THREE.ConeGeometry(6.5, 42, 16, 1, true), beamMat);
  beamCone.rotation.z = Math.PI / 2;
  beamCone.position.x = 21;
  const beamCone2 = beamCone.clone();
  beamCone2.rotation.z = -Math.PI / 2;
  beamCone2.position.x = -21;
  lighthouseBeamGroup.add(lampCore, beamCone, beamCone2);
  lhGroup.add(lighthouseBeamGroup);

  // Vintage speaking RADIO on a wooden crate inside the top lantern deck!
  const crate = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.85, 0.85), woodDeckMat);
  crate.position.set(2.1, totalRise + 0.65, 2.1);
  const radioBody = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.34, 0.28), new THREE.MeshStandardMaterial({ color: 0x4e3522, roughness: 0.65 }));
  radioBody.position.set(2.1, totalRise + 1.24, 2.1);
  const radioDial = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, 0.04), new THREE.MeshStandardMaterial({ color: 0xffd86e, emissive: 0xffb830, emissiveIntensity: 0.9 }));
  radioDial.position.set(2.1, totalRise + 1.25, 2.24);
  lhGroup.add(crate, radioBody, radioDial);
  const radioPos = new THREE.Vector3(lh.x + 2.1, lh.baseY + totalRise + 1.2, lh.z + 2.1);
  group.add(lhGroup);

  // ---- 3. MÄKELÄ AUTO REPAIR SHOP ----
  const rm = LANDMARKS.find((l) => l.id === 'repair')!;
  const repairGroup = new THREE.Group();
  repairGroup.position.set(rm.x, getTerrainHeight(rm.x, rm.z) - 0.1, rm.z);
  repairGroup.rotation.y = rm.rotation;

  const rPad = new THREE.Mesh(new THREE.BoxGeometry(24, 0.32, 18), concreteMat);
  rPad.position.set(0, 0.06, 0);
  rPad.receiveShadow = true;
  repairGroup.add(rPad);
  const rBack = new THREE.Mesh(new THREE.BoxGeometry(20, 5.2, 0.5), wallBlue);
  rBack.position.set(0, 2.7, -8);
  rBack.castShadow = true;
  repairGroup.add(rBack);
  for (const sx of [-9.8, 9.8]) {
    const rs = new THREE.Mesh(new THREE.BoxGeometry(0.5, 5.2, 16), wallBlue);
    rs.position.set(sx, 2.7, 0);
    repairGroup.add(rs);
  }
  const rRoof = new THREE.Mesh(new THREE.BoxGeometry(21, 0.45, 17), roofMat);
  rRoof.position.set(0, 5.4, 0);
  rRoof.castShadow = true;
  repairGroup.add(rRoof);
  const rSign = new THREE.Mesh(new THREE.BoxGeometry(11.5, 2.1, 0.28), new THREE.MeshStandardMaterial({ map: texPack.repairSign, roughness: 0.35 }));
  rSign.position.set(0, 6.2, 8.2);
  repairGroup.add(rSign);
  const liftMat = new THREE.MeshStandardMaterial({ color: '#d98a22', metalness: 0.45, roughness: 0.38 });
  for (const lx of [-3.6, -0.4]) {
    const lp = new THREE.Mesh(new THREE.BoxGeometry(0.35, 3.6, 0.35), liftMat);
    lp.position.set(lx, 1.9, -2.5);
    repairGroup.add(lp);
  }
  const repairLight = new THREE.PointLight(0xffe1aa, 2.2, 30, 1.4);
  repairLight.position.set(0, 4.4, 2);
  repairGroup.add(repairLight);
  group.add(repairGroup);

  // ---- 4. WORKING 4–5 STORY NORDIC APARTMENT BLOCKS NEAR HIGHWAY (SOUTH BLOCK ENTERABLE!) ----
  const aptDefs = [
    { x: -1546, z: -204, w: 26, h: 16.5, d: 11.5, enterable: false },
    { x: -1502, z: -204, w: 26, h: 19.5, d: 11.5, enterable: false },
    { x: -1525, z: -156, w: 28, h: 14.5, d: 11.5, enterable: true },
  ];
  const aptPlaza = new THREE.Mesh(new THREE.BoxGeometry(102, 0.35, 92), concreteMat);
  aptPlaza.position.set(-1522, getTerrainHeight(-1522, -180) - 0.05, -180);
  aptPlaza.receiveShadow = true;
  group.add(aptPlaza);

  // Parking lot stripes + cozy courtyard street lamps
  const aptLineMat = new THREE.MeshBasicMaterial({ color: 0xf4f4f0 });
  for (let i = -3; i <= 3; i++) {
    const ln = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 5.2), aptLineMat);
    ln.rotation.x = -Math.PI / 2;
    ln.position.set(-1525 + i * 3.6, getTerrainHeight(-1522, -180) + 0.14, -180);
    group.add(ln);
  }
  const lampOrbMat = new THREE.MeshStandardMaterial({ color: 0xfff3cf, emissive: 0xffc86b, emissiveIntensity: 1.8 });
  for (const [lx, lz] of [[-1540, -172], [-1510, -172], [-1532, -143], [-1518, -143]]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 5.2, 6), steelMat);
    pole.position.set(lx, getTerrainHeight(lx, lz) + 2.6, lz);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), lampOrbMat);
    orb.position.set(lx, getTerrainHeight(lx, lz) + 5.3, lz);
    group.add(pole, orb);
  }

  aptDefs.forEach((a) => {
    const ag = new THREE.Group();
    const gy = getTerrainHeight(a.x, a.z);
    ag.position.set(a.x, gy - 0.1, a.z);

    if (a.enterable) {
      // Hollow enterable ground-floor apartment lobby with open front doorway!
      const gH = 4.2;
      const lobbyFloor = new THREE.Mesh(new THREE.BoxGeometry(a.w, 0.2, a.d), new THREE.MeshStandardMaterial({ map: texPack.shopTile, roughness: 0.45 }));
      lobbyFloor.position.y = 0.08;
      const wL = new THREE.Mesh(new THREE.BoxGeometry(0.5, gH, a.d), wallCream);
      wL.position.set(-a.w * 0.5, gH * 0.5, 0);
      const wR = new THREE.Mesh(new THREE.BoxGeometry(0.5, gH, a.d), wallCream);
      wR.position.set(a.w * 0.5, gH * 0.5, 0);
      const wBack = new THREE.Mesh(new THREE.BoxGeometry(a.w, gH, 0.5), wallCream);
      wBack.position.set(0, gH * 0.5, -a.d * 0.5);
      const wFL = new THREE.Mesh(new THREE.BoxGeometry(11.6, gH, 0.5), wallCream);
      wFL.position.set(-8.2, gH * 0.5, a.d * 0.5);
      const wFR = new THREE.Mesh(new THREE.BoxGeometry(11.6, gH, 0.5), wallCream);
      wFR.position.set(8.2, gH * 0.5, a.d * 0.5);
      const wHead = new THREE.Mesh(new THREE.BoxGeometry(4.8, 1.35, 0.5), wallCream);
      wHead.position.set(0, gH - 0.68, a.d * 0.5);
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.24, 2.2), concreteMat);
      canopy.position.set(0, 3.25, a.d * 0.5 + 1.1);
      // Interior warm sofa, coffee table, kitchenette counter, stairwell & mailbox bank
      const sofa = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.85, 1.1), new THREE.MeshStandardMaterial({ color: 0x2f5b48, roughness: 0.88 }));
      sofa.position.set(-7.2, 0.52, -2.5);
      const table = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.52, 0.9), woodDeckMat);
      table.position.set(-7.2, 0.34, -0.8);
      const kitchen = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.96, 0.95), new THREE.MeshStandardMaterial({ color: 0xd9d2c4, roughness: 0.5 }));
      kitchen.position.set(7.6, 0.54, -4.6);
      const stairBlock = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.2, 2.8), concreteMat);
      stairBlock.position.set(0.8, 1.1, -3.9);
      const lobbyLight = new THREE.PointLight(0xffebc2, 2.8, 26, 1.2);
      lobbyLight.position.set(0, 3.4, 0);
      ag.add(lobbyFloor, wL, wR, wBack, wFL, wFR, wHead, canopy, sofa, table, kitchen, stairBlock, lobbyLight);

      // Upper apartment floors sitting cleanly above the working lobby!
      const upperH = a.h - gH;
      const upper = new THREE.Mesh(new THREE.BoxGeometry(a.w, upperH, a.d), aptMatEmissive);
      upper.position.y = gH + upperH / 2;
      upper.castShadow = true;
      ag.add(upper);
    } else {
      const tower = new THREE.Mesh(new THREE.BoxGeometry(a.w, a.h, a.d), aptMatEmissive);
      tower.position.y = a.h / 2;
      tower.castShadow = true;
      tower.receiveShadow = true;
      ag.add(tower);
    }

    const roof = new THREE.Mesh(new THREE.BoxGeometry(a.w + 0.8, 0.7, a.d + 0.8), roofMat);
    roof.position.y = a.h + 0.35;
    ag.add(roof);
    const floors = Math.floor(a.h / 3.4);
    for (let fl = 1; fl < floors; fl++) {
      for (const bx of [-a.w * 0.3, a.w * 0.3]) {
        const balc = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.1, 1.45), concreteMat);
        balc.position.set(bx, fl * 3.4, a.d / 2 + 0.72);
        balc.castShadow = true;
        ag.add(balc);
      }
    }
    group.add(ag);
  });

  // ---- 5. LAKESIDE SAUNA + PIER + DECORATIVE ROWBOAT ----
  const lmSauna = LANDMARKS.find((l) => l.id === 'sauna')!;
  const saunaGroup = new THREE.Group();
  saunaGroup.position.set(lmSauna.x, getTerrainHeight(lmSauna.x, lmSauna.z) - 0.15, lmSauna.z);
  saunaGroup.rotation.y = lmSauna.rotation;
  const saunaCabin = makeNordicHouse(6.2, 3.0, 4.8, wallLog, roofMat, trimMat, warmWindowMat, false);
  saunaCabin.position.set(0, 0, -5);
  saunaGroup.add(saunaCabin);
  const pierDeck = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.26, 14.5), woodDeckMat);
  pierDeck.position.set(0, 0.15, 7.8);
  saunaGroup.add(pierDeck);
  const rowboat = new THREE.Group();
  rowboat.add(new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.55, 3.8), wallRed));
  rowboat.position.set(3.2, -0.5, 11.5);
  rowboat.visible = false; // replaced by drivable Terhi 410 motor boat in engine.ts!
  saunaGroup.add(rowboat);
  group.add(saunaGroup);

  // ---- 6. ALL 8 ENTERABLE HOUSES WITH OVERHANGING ROOFS, INTERIORS & COLLECTIBLE LOOT! ----
  const houseLoot: HouseLootSpot[] = [];
  ENTERABLE_HOUSES.forEach((eh) => {
    const hg = makeEnterableNordicHouse(eh, texPack, roofMat, trimMat, warmWindowMat);
    const groundY = getTerrainHeight(eh.cx, eh.cz);
    hg.position.set(eh.cx, groundY - 0.08, eh.cz);
    group.add(hg);

    eh.loot.forEach((lt) => {
      const col = lt.kind === 'part' ? 0xe5a93c : lt.kind === 'cigarettes' ? 0xc43b2a : lt.kind === 'drink' ? 0x3b86b8 : 0xb85236;
      const box = new THREE.Group();
      const mesh = lt.kind === 'part'
        ? new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, 0.34), new THREE.MeshStandardMaterial({ color: col, metalness: 0.45, roughness: 0.35 }))
        : new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.26, 0.16), new THREE.MeshStandardMaterial({ color: col, roughness: 0.45 }));
      const glow = new THREE.Mesh(
        new THREE.RingGeometry(0.26, 0.34, 14),
        new THREE.MeshBasicMaterial({ color: lt.kind === 'part' ? 0xffd42a : 0xfff0c0, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
      );
      glow.rotation.x = -Math.PI / 2;
      glow.position.y = -0.11;
      box.add(mesh, glow);
      const lx = eh.cx + lt.ox;
      const lz = eh.cz + lt.oz;
      const ly = groundY + 0.92;
      box.position.set(lx, ly, lz);
      group.add(box);
      houseLoot.push({
        id: lt.id,
        kind: lt.kind,
        itemId: lt.itemId,
        label: lt.label,
        x: lx,
        y: ly,
        z: lz,
        mesh: box,
      });
    });
  });

  // Auxiliary Barns, Silos & Sawmill Log Stacks!
  const auxDefs = [
    { id: 'farm', hasBarn: true },
    { id: 'sawmill', hasLogs: true },
    { id: 'quarry', hasLogs: true },
    { id: 'north_outpost', hasBarn: true },
    { id: 'west_outpost', hasLogs: true },
  ];
  auxDefs.forEach((sh) => {
    const lm = LANDMARKS.find((l) => l.id === sh.id)!;
    const grp = new THREE.Group();
    grp.position.set(lm.x, getTerrainHeight(lm.x, lm.z) - 0.12, lm.z);
    if (sh.hasBarn) {
      const barn = makeNordicHouse(14.0, 5.4, 9.4, wallRed, roofMat, trimMat, glassMat, false);
      barn.position.set(-22, 0, 4);
      barn.rotation.y = Math.PI * 0.4;
      grp.add(barn);
      const silo = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 13.2, 14), steelMat);
      silo.position.set(-34, 6.4, -2);
      grp.add(silo);
    }
    if (sh.hasLogs) {
      const logMat = new THREE.MeshStandardMaterial({ color: 0xb5864c, roughness: 0.85 });
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 4 - r; c++) {
          const log = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 7.6, 8), logMat);
          log.rotation.z = Math.PI / 2;
          log.position.set(-14, 0.42 + r * 0.68, -4 + c * 0.84 + r * 0.42);
          log.castShadow = true;
          grp.add(log);
        }
      }
    }
    group.add(grp);
  });

  // Roadside bus stop shelter at South Highway Stop
  const busLm = LANDMARKS.find((l) => l.id === 'south_pier')!;
  const busG = new THREE.Group();
  busG.position.set(busLm.x, getTerrainHeight(busLm.x, busLm.z), busLm.z);
  const bBack = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.3, 0.18), new THREE.MeshStandardMaterial({ color: 0x2b5f8f, roughness: 0.5 }));
  bBack.position.set(0, 1.15, -1.0);
  const bRoof = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.18, 2.2), new THREE.MeshStandardMaterial({ color: 0xf2c12e, roughness: 0.45 }));
  bRoof.position.set(0, 2.35, -0.1);
  busG.add(bBack, bRoof);
  group.add(busG);

  // Extra scattered scenic roadside houses across the massive 7.6km Finnish valley
  const extraSpots = [
    { x: -1880, z: 420, wall: wallYellow, rot: 1.2 },
    { x: 1680, z: -680, wall: wallRed, rot: 2.1 },
    { x: 1890, z: 490, wall: wallMint, rot: -0.9 },
    { x: -860, z: 1140, wall: wallBlue, rot: 0.4 },
    { x: 980, z: 1160, wall: wallCream, rot: -2.4 },
    { x: -940, z: -1150, wall: wallRed, rot: 0.9 },
    { x: 2740, z: -480, wall: wallYellow, rot: -1.4 },
    { x: -2720, z: -380, wall: wallMint, rot: 0.7 },
    { x: 640, z: -1980, wall: wallBlue, rot: 2.8 },
    { x: -1460, z: -1940, wall: wallCream, rot: 0.3 },
    { x: 1720, z: 1940, wall: wallRed, rot: -0.6 },
    { x: -1620, z: 1980, wall: wallYellow, rot: 1.9 },
    { x: 480, z: -1130, wall: wallYellow, rot: 0.2 },
    { x: 1510, z: 960, wall: wallBlue, rot: -1.8 },
    { x: -640, z: -420, wall: wallRed, rot: 1.5 },
    { x: 1290, z: -530, wall: wallCream, rot: -0.5 },
    { x: 2180, z: 470, wall: wallMint, rot: 2.2 },
    { x: -1080, z: -150, wall: wallYellow, rot: 0.7 },
  ];
  extraSpots.forEach((sp) => {
    const h = makeNordicHouse(8.8, 3.8, 6.6, sp.wall, roofMat, trimMat, warmWindowMat, true);
    h.position.set(sp.x, getTerrainHeight(sp.x, sp.z) - 0.15, sp.z);
    h.rotation.y = sp.rot;
    group.add(h);
  });

  // ---- EXTRA FINNISH COUNTRYSIDE STRUCTURES ----
  const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x6b4b30, roughness: 0.88 });
  const redSteelMat = new THREE.MeshStandardMaterial({ color: 0xb9382b, roughness: 0.55, metalness: 0.3 });
  const whiteSteelMat = new THREE.MeshStandardMaterial({ color: 0xe9e6df, roughness: 0.55, metalness: 0.25 });
  const beaconRedMat = new THREE.MeshStandardMaterial({ color: 0xff3b30, emissive: 0xff2218, emissiveIntensity: 1.6 });

  // 1) Timber Forest Watchtowers overlooking the valleys
  const watchSpots = [
    { x: 1880, z: -340, rot: -0.8 },
    { x: -1080, z: -960, rot: 0.6 },
    { x: -240, z: 1090, rot: 2.2 },
  ];
  watchSpots.forEach((ws) => {
    const tg = new THREE.Group();
    const gy = getTerrainHeight(ws.x, ws.z);
    tg.position.set(ws.x, gy - 0.3, ws.z);
    tg.rotation.y = ws.rot;
    for (const lx of [-1.7, 1.7]) {
      for (const lz of [-1.7, 1.7]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.32, 13.5, 0.32), darkWoodMat);
        leg.position.set(lx, 6.4, lz);
        tg.add(leg);
      }
    }
    const deck = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.32, 4.6), darkWoodMat);
    deck.position.y = 12.2;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.8, 3.8), wallYellow);
    cabin.position.y = 13.7;
    const roof = makePitchedRoof(4.2, 4.2, 1.6, roofMat, trimMat);
    roof.position.y = 15.1;
    const rail = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.16, 4.8), trimMat);
    rail.position.y = 13.1;
    tg.add(deck, cabin, roof, rail);
    group.add(tg);
  });

  // 2) Tall Red/White Radio & Communications Masts with aviation warning beacons!
  const mastSpots = [
    { x: -720, z: -1380 },
    { x: 1940, z: 740 },
    { x: 2560, z: -920 },
  ];
  mastSpots.forEach((ms) => {
    const mg = new THREE.Group();
    mg.position.set(ms.x, getTerrainHeight(ms.x, ms.z) - 0.3, ms.z);
    for (let seg = 0; seg < 6; seg++) {
      const mMat = seg % 2 === 0 ? redSteelMat : whiteSteelMat;
      const rBot = 1.6 - seg * 0.2;
      const rTop = 1.4 - seg * 0.2;
      const part = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, 7.2, 4), mMat);
      part.position.y = 3.6 + seg * 7.2;
      mg.add(part);
    }
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 8), beaconRedMat);
    beacon.position.y = 43.8;
    const baseHouse = new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.8, 4.2), concreteMat);
    baseHouse.position.set(3.8, 1.4, 0);
    mg.add(beacon, baseHouse);
    group.add(mg);
  });

  // 3) Roadside Rest & Mini-Fuel Stop Canopies along the new asphalt bypasses!
  const restStops = [
    { x: 920, z: -1202, rot: 0 },
    { x: 1120, z: 1005, rot: 0.2 },
    { x: -2760, z: 162, rot: 0.1 },
  ];
  restStops.forEach((rs) => {
    const rg = new THREE.Group();
    rg.position.set(rs.x, getTerrainHeight(rs.x, rs.z) - 0.08, rs.z);
    rg.rotation.y = rs.rot;
    const pad = new THREE.Mesh(new THREE.BoxGeometry(16, 0.25, 11), concreteMat);
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(12, 0.45, 7), new THREE.MeshStandardMaterial({ color: 0x1e5c8e, roughness: 0.4 }));
    canopy.position.y = 4.6;
    const fascia = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.28, 7.2), new THREE.MeshStandardMaterial({ color: 0xf2c12e, roughness: 0.4 }));
    fascia.position.y = 4.32;
    for (const px of [-4.6, 4.6]) {
      for (const pz of [-2.4, 2.4]) {
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 4.5, 8), whiteSteelMat);
        pillar.position.set(px, 2.25, pz);
        rg.add(pillar);
      }
    }
    const pump1 = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.85, 0.65), redSteelMat);
    pump1.position.set(-2.0, 1.0, 0);
    const pump2 = pump1.clone();
    pump2.position.x = 2.0;
    const booth = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.9, 3.0), wallCream);
    booth.position.set(6.0, 1.5, -2.5);
    const boothRoof = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.24, 3.5), roofMat);
    boothRoof.position.set(6.0, 3.05, -2.5);
    rg.add(pad, canopy, fascia, pump1, pump2, booth, boothRoof);
    group.add(rg);
  });

  // 4) Extra Red Finnish Hay Barns & Silver Grain Silos scattered across meadows
  const barnSpots = [
    { x: 760, z: 820, rot: 0.5 },
    { x: -1180, z: -640, rot: -0.9 },
    { x: 1640, z: -1280, rot: 1.4 },
    { x: -1760, z: 980, rot: 0.2 },
  ];
  barnSpots.forEach((bs) => {
    const bg = new THREE.Group();
    bg.position.set(bs.x, getTerrainHeight(bs.x, bs.z) - 0.15, bs.z);
    bg.rotation.y = bs.rot;
    const barn = makeNordicHouse(13.0, 5.2, 8.6, wallRed, roofMat, trimMat, glassMat, false);
    const silo = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 2.8, 12.2, 12), steelMat);
    silo.position.set(-9.5, 6.0, -1.5);
    const siloDome = new THREE.Mesh(new THREE.SphereGeometry(2.8, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), steelMat);
    siloDome.position.set(-9.5, 12.1, -1.5);
    bg.add(barn, silo, siloDome);
    group.add(bg);
  });

  // 5) Lakeside Fishing Piers & Timber Boathouses
  const pierSpots = [
    { x: -960, z: 420, rot: 0.6 },
    { x: 3080, z: 390, rot: Math.PI },
  ];
  pierSpots.forEach((ps) => {
    const pg = new THREE.Group();
    pg.position.set(ps.x, getTerrainHeight(ps.x, ps.z) - 0.1, ps.z);
    pg.rotation.y = ps.rot;
    const dock = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.24, 16), darkWoodMat);
    dock.position.set(0, 0.4, 8);
    for (let pz = 2; pz <= 15; pz += 4) {
      for (const px of [-1.3, 1.3]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 3.2, 6), darkWoodMat);
        post.position.set(px, -0.8, pz);
        pg.add(post);
      }
    }
    const house = makeNordicHouse(6.2, 3.2, 5.2, wallBlue, roofMat, trimMat, warmWindowMat, false);
    house.position.set(0, 0, -2.5);
    pg.add(dock, house);
    group.add(pg);
  });

  // 6) Extra Roadside Bus Stop Shelters around key junctions
  const extraBusStops = [
    { x: -24, z: -1202, rot: Math.PI },
    { x: -1490, z: -162, rot: Math.PI * 0.5 },
    { x: 520, z: 6, rot: 0 },
    { x: 1098, z: -432, rot: -0.6 },
  ];
  extraBusStops.forEach((eb) => {
    const g = new THREE.Group();
    g.position.set(eb.x, getTerrainHeight(eb.x, eb.z), eb.z);
    g.rotation.y = eb.rot;
    const back = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.3, 0.18), new THREE.MeshStandardMaterial({ color: 0x2b5f8f, roughness: 0.5 }));
    back.position.set(0, 1.15, -1.0);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.18, 2.2), new THREE.MeshStandardMaterial({ color: 0xf2c12e, roughness: 0.45 }));
    roof.position.set(0, 2.35, -0.1);
    const bench = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.12, 0.52), darkWoodMat);
    bench.position.set(0, 0.55, -0.62);
    g.add(back, roof, bench);
    group.add(g);
  });

  // Freeze static building matrices for significantly higher FPS!
  const animatedSet = new Set<THREE.Object3D>([
    rowboat,
    doorLeftPivot,
    doorRightPivot,
    lighthouseBeamGroup,
    finnishFlagMesh,
    ...houseLoot.map((l) => l.mesh),
  ]);
  const isOrUnderAnimated = (obj: THREE.Object3D): boolean => {
    let cur: THREE.Object3D | null = obj;
    while (cur) {
      if (animatedSet.has(cur)) return true;
      cur = cur.parent;
    }
    return false;
  };
  group.updateMatrixWorld(true);
  group.traverse((obj) => {
    if (obj === group || (obj as THREE.Light).isLight || isOrUnderAnimated(obj)) return;
    obj.matrixAutoUpdate = false;
  });

  return {
    group,
    garageLight,
    shopLight,
    shopInsideLight,
    pskLight,
    repairLight,
    aptMatEmissive,
    warmWindowMat,
    rowboat,
    doorLeftPivot,
    doorRightPivot,
    lighthouseBeamGroup,
    finnishFlagMesh,
    radioPos,
    houseLoot,
    mailboxPos,
    repairInteractPos,
    garageInteractPos,
    fuelInteractPos,
    dispose: () => {
      group.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) (obj as THREE.Mesh).geometry.dispose();
      });
    },
  };
}
