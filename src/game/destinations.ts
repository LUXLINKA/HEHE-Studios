import * as THREE from 'three';
import { BOXING_STUDIO, DUBAI_SPEC, MECCA_SPEC, PSK_INTERIOR, PUB_NAPPO, SLEEP_BEDS, getTerrainHeight } from './worldLayout';

export interface DestinationsSystem {
  group: THREE.Group;
  meccaGreeters: Array<{ x: number; z: number; name: string }>;
  dubaiGreeters: Array<{ x: number; z: number; name: string }>;
  meccaReturnPos: { x: number; z: number };
  dubaiReturnPos: { x: number; z: number };
  boxingDeskPos: { x: number; z: number };
  update: (
    dt: number,
    elapsed: number,
    boxingActive: boolean,
    boxingRedHp: number,
    boxingBlueHp: number,
    activeZone: 'finland' | 'mecca' | 'dubai'
  ) => void;
  dispose: () => void;
}

function makeBannerTex(title: string, subtitle: string, bg: string, fg: string, border: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 160;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = border;
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 496, 144);
  ctx.fillStyle = fg;
  ctx.font = 'bold 54px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, 62);
  ctx.font = '600 24px sans-serif';
  ctx.fillStyle = border;
  ctx.fillText(subtitle, 256, 114);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeKaabaKiswahTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  // Rich deep matte black silk Kiswah cloth
  ctx.fillStyle = '#0d0e11';
  ctx.fillRect(0, 0, 512, 512);
  // Subtle woven brocade shimmer lines
  ctx.strokeStyle = '#181a20';
  ctx.lineWidth = 2;
  for (let y = 0; y < 512; y += 16) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }
  // Dignified embroidered golden Hizam belt near upper third
  ctx.fillStyle = '#d4a63a';
  ctx.fillRect(0, 128, 512, 46);
  ctx.fillStyle = '#14161a';
  ctx.fillRect(0, 136, 512, 30);
  // Geometric golden ornamentation inside band
  ctx.fillStyle = '#e8c15a';
  for (let x = 14; x < 512; x += 38) {
    ctx.fillRect(x, 142, 22, 6);
    ctx.fillRect(x + 6, 152, 16, 8);
  }
  // Gold embroidered upper trim
  ctx.fillStyle = '#c99b32';
  ctx.fillRect(0, 16, 512, 10);
  ctx.fillRect(0, 182, 512, 5);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function makeMarbleTileTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f2f0eb';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#dedad0';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 256; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(22, 22);
  return t;
}

function makeBoxerMesh(trunkHex: string, gloveHex: string): {
  root: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  torso: THREE.Group;
} {
  const root = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xdda886, roughness: 0.62 });
  const trunkMat = new THREE.MeshStandardMaterial({ color: trunkHex, roughness: 0.55 });
  const gloveMat = new THREE.MeshStandardMaterial({ color: gloveHex, roughness: 0.35, metalness: 0.1 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x1e2226, roughness: 0.75 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x2c2017, roughness: 0.85 });

  for (const sx of [-0.14, 0.14]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.068, 0.72, 8), skinMat);
    leg.position.set(sx, 0.42, 0);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.24), bootMat);
    boot.position.set(sx, 0.07, 0.04);
    root.add(leg, boot);
  }
  const trunks = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.26, 0.28), trunkMat);
  trunks.position.set(0, 0.86, 0);
  root.add(trunks);

  const torso = new THREE.Group();
  torso.position.set(0, 0.98, 0);
  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.52, 0.28), skinMat);
  chest.position.y = 0.26;
  chest.castShadow = true;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), skinMat);
  head.position.y = 0.68;
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.155, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), hairMat);
  hair.position.y = 0.7;
  torso.add(chest, head, hair);

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.29, 0.44, 0);
  const laMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.055, 0.48, 8), skinMat);
  laMesh.rotation.x = Math.PI * 0.36;
  laMesh.position.set(0, -0.05, 0.2);
  const lg = new THREE.Mesh(new THREE.SphereGeometry(0.105, 10, 8), gloveMat);
  lg.position.set(0, 0.04, 0.42);
  leftArm.add(laMesh, lg);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.29, 0.44, 0);
  const raMesh = laMesh.clone();
  const rg = lg.clone();
  rightArm.add(raMesh, rg);

  torso.add(leftArm, rightArm);
  root.add(torso);
  return { root, leftArm, rightArm, torso };
}

export function buildDestinations(): DestinationsSystem {
  const group = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const texs: THREE.Texture[] = [];

  // =========================================================================
  // 1. MECCA — AL-HARAM SANCTUARY (x: 0, z: -7600, baseY: 12)
  // =========================================================================
  const meccaGroup = new THREE.Group();
  meccaGroup.position.set(MECCA_SPEC.cx, MECCA_SPEC.baseY, MECCA_SPEC.cz);

  const desertMat = new THREE.MeshStandardMaterial({ color: 0xdec295, roughness: 0.94 });
  const desertGround = new THREE.Mesh(new THREE.PlaneGeometry(4400, 4400), desertMat);
  desertGround.rotation.x = -Math.PI / 2;
  desertGround.position.y = -0.18;
  meccaGroup.add(desertGround);

  // Gleaming cool white marble Mataf plaza
  const marbleTex = makeMarbleTileTex();
  texs.push(marbleTex);
  const marbleMat = new THREE.MeshStandardMaterial({ map: marbleTex, roughness: 0.34, metalness: 0.04 });
  const creamMat = new THREE.MeshStandardMaterial({ color: 0xeadec8, roughness: 0.56 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xe6b647, metalness: 0.88, roughness: 0.2 });
  const archGlowMat = new THREE.MeshStandardMaterial({ color: 0xfff3cf, emissive: 0xffd27a, emissiveIntensity: 0.8 });
  mats.push(desertMat, marbleMat, creamMat, goldMat, archGlowMat);

  const plaza = new THREE.Mesh(new THREE.CircleGeometry(185, 64), marbleMat);
  plaza.rotation.x = -Math.PI / 2;
  plaza.receiveShadow = true;
  meccaGroup.add(plaza);

  // Subtle concentric marble tawaf lane rings around Kaaba
  for (let r = 18; r <= 66; r += 12) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(r - 0.35, r + 0.35, 64), creamMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.02;
    meccaGroup.add(ring);
  }

  // ---- Central KAABA draped in Kiswah black silk with golden Hizam belt ----
  const kiswahTex = makeKaabaKiswahTex();
  texs.push(kiswahTex);
  const kiswahMat = new THREE.MeshStandardMaterial({ map: kiswahTex, roughness: 0.72, metalness: 0.06 });
  mats.push(kiswahMat);

  const kaabaPlinth = new THREE.Mesh(new THREE.BoxGeometry(14.5, 0.45, 16.5), marbleMat);
  kaabaPlinth.position.y = 0.22;
  const kaaba = new THREE.Mesh(new THREE.BoxGeometry(11.6, 13.8, 12.8), kiswahMat);
  kaaba.position.y = 7.1;
  kaaba.castShadow = true;
  const kaabaDoor = new THREE.Mesh(new THREE.BoxGeometry(2.0, 3.2, 0.16), goldMat);
  kaabaDoor.position.set(1.8, 3.5, 6.45);
  const kaabaCap = new THREE.Mesh(new THREE.BoxGeometry(11.8, 0.38, 13.0), marbleMat);
  kaabaCap.position.y = 14.1;
  meccaGroup.add(kaabaPlinth, kaaba, kaabaDoor, kaabaCap);

  // Hatim semi-circular low marble wall
  const hatim = new THREE.Mesh(new THREE.TorusGeometry(6.8, 0.42, 8, 24, Math.PI), marbleMat);
  hatim.rotation.x = Math.PI / 2;
  hatim.rotation.z = Math.PI;
  hatim.position.set(0, 0.75, -8.5);
  meccaGroup.add(hatim);

  // Maqam Ibrahim small golden glass kiosk
  const maqam = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.2, 2.8, 8), goldMat);
  maqam.position.set(9.8, 1.4, 9.2);
  meccaGroup.add(maqam);

  // ---- Grand Surrounding Sanctuary Arcade Ring + 4 Towering Marble Minarets ----
  const arcSegments = 28;
  const arcRadius = 112;
  const colGeo = new THREE.CylinderGeometry(1.15, 1.3, 14, 10);
  const wallGeo = new THREE.BoxGeometry(26, 4.5, 10);
  const colInst = new THREE.InstancedMesh(colGeo, creamMat, arcSegments);
  const archTopInst = new THREE.InstancedMesh(wallGeo, marbleMat, arcSegments);
  const glowInst = new THREE.InstancedMesh(new THREE.BoxGeometry(10, 6.2, 1.2), archGlowMat, arcSegments);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < arcSegments; i++) {
    const a = (i / arcSegments) * Math.PI * 2;
    const x = Math.cos(a) * arcRadius;
    const z = Math.sin(a) * arcRadius;
    // Leave wide welcoming south entrance gap
    const isGate = Math.abs(Math.atan2(Math.sin(a - Math.PI * 0.5), Math.cos(a - Math.PI * 0.5))) < 0.2;
    dummy.position.set(x, isGate ? -40 : 7, z);
    dummy.rotation.set(0, -a + Math.PI * 0.5, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    colInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(x, isGate ? -40 : 15.2, z);
    dummy.updateMatrix();
    archTopInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(Math.cos(a) * (arcRadius + 4.8), isGate ? -40 : 6.4, Math.sin(a) * (arcRadius + 4.8));
    dummy.updateMatrix();
    glowInst.setMatrixAt(i, dummy.matrix);
  }
  colInst.instanceMatrix.needsUpdate = true;
  archTopInst.instanceMatrix.needsUpdate = true;
  glowInst.instanceMatrix.needsUpdate = true;
  colInst.computeBoundingSphere();
  archTopInst.computeBoundingSphere();
  glowInst.computeBoundingSphere();
  meccaGroup.add(colInst, archTopInst, glowInst);

  // 4 Tall Marble Minarets with golden finials
  for (const [mx, mz] of [
    [-88, -88], [88, -88], [-88, 88], [88, 88],
  ]) {
    const mg = new THREE.Group();
    mg.position.set(mx, 0, mz);
    const base = new THREE.Mesh(new THREE.BoxGeometry(8.5, 16, 8.5), creamMat);
    base.position.y = 8;
    const shaft1 = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.2, 42, 12), marbleMat);
    shaft1.position.y = 35;
    const balc1 = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 3.2, 2.2, 12), creamMat);
    balc1.position.y = 54;
    const shaft2 = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 2.3, 22, 12), marbleMat);
    shaft2.position.y = 66;
    const spire = new THREE.Mesh(new THREE.ConeGeometry(1.9, 10, 12), goldMat);
    spire.position.y = 82;
    const cres = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.25, 8, 16, Math.PI * 1.45), goldMat);
    cres.position.y = 88.5;
    cres.rotation.z = Math.PI * 0.3;
    mg.add(base, shaft1, balc1, shaft2, spire, cres);
    meccaGroup.add(mg);
  }

  // ---- VERY LARGE CROWD OF 540+ ANIMATED WORSHIPPERS (ultra-fast InstancedMesh!) ----
  const tawafCount = 320;
  const prayerCount = 220;
  const totalWorshippers = tawafCount + prayerCount;

  const ihramBodyGeo = new THREE.CylinderGeometry(0.22, 0.31, 1.38, 7);
  ihramBodyGeo.translate(0, 0.69, 0);
  const ihramHeadGeo = new THREE.SphereGeometry(0.16, 7, 6);
  ihramHeadGeo.translate(0, 1.56, 0);
  const ihramMat = new THREE.MeshStandardMaterial({ color: 0xf9fafb, roughness: 0.78 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xc99c7c, roughness: 0.65 });
  mats.push(ihramMat, skinMat);
  geos.push(ihramBodyGeo, ihramHeadGeo);

  const crowdBodies = new THREE.InstancedMesh(ihramBodyGeo, ihramMat, totalWorshippers);
  const crowdHeads = new THREE.InstancedMesh(ihramHeadGeo, skinMat, totalWorshippers);
  crowdBodies.frustumCulled = false;
  crowdHeads.frustumCulled = false;

  const tmpColor = new THREE.Color();
  const garmentShades = [0xffffff, 0xf5f5f2, 0xeee9df, 0xe8f0ec, 0xf8f6f0, 0x2f3b4a, 0x3b4d3e];
  const tawafMeta: Array<{ radius: number; angle: number; speed: number }> = [];
  for (let i = 0; i < tawafCount; i++) {
    const ring = i % 10;
    tawafMeta.push({
      radius: 15.5 + ring * 2.9 + (Math.random() - 0.5) * 0.9,
      angle: Math.random() * Math.PI * 2,
      speed: 0.08 + (10 - ring) * 0.011,
    });
    tmpColor.setHex(garmentShades[i % (i % 5 === 0 ? garmentShades.length : 5)]);
    crowdBodies.setColorAt(i, tmpColor);
  }

  const prayerMeta: Array<{ x: number; z: number; yaw: number; phase: number }> = [];
  for (let i = 0; i < prayerCount; i++) {
    const ringIdx = Math.floor(i / 44); // 5 dense concentric prayer rows!
    const slot = i % 44;
    const ang = (slot / 44) * Math.PI * 2;
    const rad = 52 + ringIdx * 8.2;
    const px = Math.cos(ang) * rad;
    const pz = Math.sin(ang) * rad;
    // Skip small gap right along south entry walkway
    const nearWalk = pz > 42 && Math.abs(px) < 10;
    prayerMeta.push({
      x: nearWalk ? px + (px >= 0 ? 12 : -12) : px,
      z: pz,
      yaw: Math.atan2(-px, -pz), // face Kaaba at center!
      phase: ringIdx * 0.08,
    });
    tmpColor.setHex(garmentShades[i % garmentShades.length]);
    crowdBodies.setColorAt(tawafCount + i, tmpColor);
  }
  if (crowdBodies.instanceColor) crowdBodies.instanceColor.needsUpdate = true;
  meccaGroup.add(crowdBodies, crowdHeads);

  // Welcome sign & Return Ticket Gate near south courtyard plaza
  const meccaBannerTex = makeBannerTex('AL-HARAM SANCTUARY', 'SALAM · PEACE & HONESTY', '#134e3e', '#f8f5ec', '#e5b84b');
  texs.push(meccaBannerTex);
  const meccaSign = new THREE.Mesh(
    new THREE.BoxGeometry(14, 3.8, 0.4),
    new THREE.MeshStandardMaterial({ map: meccaBannerTex, roughness: 0.4 })
  );
  meccaSign.position.set(0, 6.2, 98);
  meccaGroup.add(meccaSign);
  for (const sx of [-6.4, 6.4]) {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 6.8, 10), marbleMat);
    pillar.position.set(sx, 3.4, 98);
    meccaGroup.add(pillar);
  }

  // 3 Honest Greeting Pilgrims positioned cleanly at entrance plaza
  const meccaGreeters = [
    { x: MECCA_SPEC.cx - 5.5, z: MECCA_SPEC.cz + 86, name: 'Brother Yusuf' },
    { x: MECCA_SPEC.cx + 5.5, z: MECCA_SPEC.cz + 84, name: 'BrotherTariq'.replace('Tariq', ' Tariq') },
    { x: MECCA_SPEC.cx + 0, z: MECCA_SPEC.cz + 74, name: 'Imam Kareem' },
  ];
  for (const g of meccaGreeters) {
    const p = new THREE.Group();
    const robe = new THREE.Mesh(ihramBodyGeo, ihramMat);
    const hd = new THREE.Mesh(ihramHeadGeo, skinMat);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.16, 0.08, 10), ihramMat);
    cap.position.y = 1.66;
    p.add(robe, hd, cap);
    p.position.set(g.x - MECCA_SPEC.cx, 0, g.z - MECCA_SPEC.cz);
    meccaGroup.add(p);
  }

  group.add(meccaGroup);

  // =========================================================================
  // 2. DUBAI — MARINA SKYLINE & BURJ TOWER (x: 7800, z: -7400, baseY: 6)
  // =========================================================================
  const dubaiGroup = new THREE.Group();
  dubaiGroup.position.set(DUBAI_SPEC.cx, DUBAI_SPEC.baseY, DUBAI_SPEC.cz);

  const dSand = new THREE.Mesh(new THREE.PlaneGeometry(4200, 4200), desertMat);
  dSand.rotation.x = -Math.PI / 2;
  dSand.position.y = -0.2;
  dubaiGroup.add(dSand);

  // Turquoise Gulf Lagoon & Promenade Deck
  const gulfMat = new THREE.MeshPhysicalMaterial({ color: 0x0ea5e9, roughness: 0.12, metalness: 0.25 });
  const boulevMat = new THREE.MeshStandardMaterial({ color: 0xefe7d6, roughness: 0.55 });
  const glassTowerMat = new THREE.MeshPhysicalMaterial({ color: 0x62a8cf, metalness: 0.85, roughness: 0.12 });
  const silverMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.16 });
  const darkGlassMat = new THREE.MeshPhysicalMaterial({ color: 0x264860, metalness: 0.82, roughness: 0.15 });
  const palmLeafMat = new THREE.MeshStandardMaterial({ color: 0x2f7d32, roughness: 0.78, side: THREE.DoubleSide });
  const palmTrunkMat = new THREE.MeshStandardMaterial({ color: 0x7c5a3c, roughness: 0.9 });
  mats.push(gulfMat, boulevMat, glassTowerMat, silverMat, darkGlassMat, palmLeafMat, palmTrunkMat);

  const blvd = new THREE.Mesh(new THREE.BoxGeometry(240, 0.35, 220), boulevMat);
  blvd.position.y = -0.05;
  blvd.receiveShadow = true;
  dubaiGroup.add(blvd);

  const fountainPool = new THREE.Mesh(new THREE.CylinderGeometry(28, 28, 0.5, 32), gulfMat);
  fountainPool.position.set(0, 0.2, 12);
  dubaiGroup.add(fountainPool);

  const fountainJets: THREE.Mesh[] = [];
  for (let i = -3; i <= 3; i++) {
    const jet = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35, 0.65, 16, 8),
      new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.72 })
    );
    jet.position.set(i * 6.5, 8, 12);
    fountainJets.push(jet);
    dubaiGroup.add(jet);
  }

  // Towering Burj-inspired stepped skyscraper (~215m tall!)
  const burj = new THREE.Group();
  burj.position.set(0, 0, -56);
  const tiers = [
    { r: 22, h: 36, y: 18 },
    { r: 16.5, h: 42, y: 55 },
    { r: 12, h: 44, y: 96 },
    { r: 8.2, h: 38, y: 135 },
    { r: 4.5, h: 32, y: 168 },
  ];
  tiers.forEach((tr) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(tr.r * 0.85, tr.r, tr.h, 6), silverMat);
    m.position.y = tr.y;
    m.castShadow = true;
    burj.add(m);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(tr.r * 0.87, tr.r * 0.99, tr.h * 0.86, 6), glassTowerMat);
    band.position.y = tr.y;
    burj.add(band);
  });
  const needle = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 2.2, 48, 8), silverMat);
  needle.position.y = 206;
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(1.1, 8, 8), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x38bdf8, emissiveIntensity: 3.0 }));
  beacon.position.y = 230;
  burj.add(needle, beacon);
  dubaiGroup.add(burj);

  // Flanking futuristic glass skyscrapers + curved Sail Tower
  const towerSpecs = [
    { x: -64, z: -48, w: 22, h: 92, d: 20, mat: darkGlassMat },
    { x: -92, z: -18, w: 18, h: 72, d: 18, mat: glassTowerMat },
    { x: 66, z: -44, w: 24, h: 108, d: 22, mat: glassTowerMat },
    { x: 96, z: -12, w: 20, h: 78, d: 18, mat: darkGlassMat },
    { x: -58, z: 32, w: 19, h: 64, d: 19, mat: silverMat },
    { x: 60, z: 36, w: 20, h: 68, d: 20, mat: darkGlassMat },
  ];
  towerSpecs.forEach((ts) => {
    const t = new THREE.Mesh(new THREE.BoxGeometry(ts.w, ts.h, ts.d), ts.mat);
    t.position.set(ts.x, ts.h * 0.5, ts.z);
    t.castShadow = true;
    const crown = new THREE.Mesh(new THREE.BoxGeometry(ts.w + 1.2, 1.4, ts.d + 1.2), goldMat);
    crown.position.set(ts.x, ts.h + 0.5, ts.z);
    dubaiGroup.add(t, crown);
  });

  // Palm-lined golden boulevard!
  for (let i = -3; i <= 3; i++) {
    for (const sx of [-24, 24]) {
      const palm = new THREE.Group();
      palm.position.set(sx, 0, 26 + i * 16);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.36, 9.5, 7), palmTrunkMat);
      trunk.position.y = 4.75;
      palm.add(trunk);
      for (let f = 0; f < 6; f++) {
        const frond = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.08, 4.2), palmLeafMat);
        frond.position.y = 9.5;
        frond.rotation.y = (f / 6) * Math.PI * 2;
        frond.rotation.x = 0.45;
        frond.translateZ(1.9);
        palm.add(frond);
      }
      dubaiGroup.add(palm);
    }
  }

  const dubaiBannerTex = makeBannerTex('DUBAI MARINA', 'SALAM · WELCOME TO DUBAI', '#0f2744', '#f8fafc', '#38bdf8');
  texs.push(dubaiBannerTex);
  const dubaiSign = new THREE.Mesh(
    new THREE.BoxGeometry(14, 3.8, 0.4),
    new THREE.MeshStandardMaterial({ map: dubaiBannerTex, roughness: 0.32 })
  );
  dubaiSign.position.set(0, 6.2, 98);
  dubaiGroup.add(dubaiSign);
  for (const sx of [-6.4, 6.4]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 6.8, 10), silverMat);
    p.position.set(sx, 3.4, 98);
    dubaiGroup.add(p);
  }

  const dubaiGreeters = [
    { x: DUBAI_SPEC.cx - 4.5, z: DUBAI_SPEC.cz + 84, name: 'Omar (Guide)' },
    { x: DUBAI_SPEC.cx + 4.5, z: DUBAI_SPEC.cz + 82, name: 'Rashid (Marina)' },
  ];
  for (const g of dubaiGreeters) {
    const p = new THREE.Group();
    const robe = new THREE.Mesh(ihramBodyGeo, ihramMat);
    const hd = new THREE.Mesh(ihramHeadGeo, skinMat);
    p.add(robe, hd);
    p.position.set(g.x - DUBAI_SPEC.cx, 0, g.z - DUBAI_SPEC.cz);
    dubaiGroup.add(p);
  }

  group.add(dubaiGroup);

  // =========================================================================
  // 3. SISU BOXING STUDIO (x: 245, z: -165, baseY: 4.4) — BET & WIN MONEY!
  // =========================================================================
  const bxGroup = new THREE.Group();
  const bxY = getTerrainHeight(BOXING_STUDIO.cx, BOXING_STUDIO.cz);
  bxGroup.position.set(BOXING_STUDIO.cx, bxY, BOXING_STUDIO.cz);

  const brickMat = new THREE.MeshStandardMaterial({ color: 0x8f3e32, roughness: 0.85 });
  const gymFloorMat = new THREE.MeshStandardMaterial({ color: 0x2a2f35, roughness: 0.72 });
  const canvasMat = new THREE.MeshStandardMaterial({ color: 0xe8e2d3, roughness: 0.85 });
  const ropeRed = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 });
  const ropeWhite = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });
  const ropeBlue = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.5 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x374151, metalness: 0.7, roughness: 0.35 });
  mats.push(brickMat, gymFloorMat, canvasMat, ropeRed, ropeWhite, ropeBlue, steelMat);

  const bW = BOXING_STUDIO.w;
  const bD = BOXING_STUDIO.d;
  const bH = BOXING_STUDIO.h;
  const bxFloor = new THREE.Mesh(new THREE.BoxGeometry(bW + 0.4, 0.24, bD + 0.4), gymFloorMat);
  bxFloor.position.y = 0.08;
  bxFloor.receiveShadow = true;
  const bxRoof = new THREE.Mesh(new THREE.BoxGeometry(bW + 1.2, 0.45, bD + 1.2), steelMat);
  bxRoof.position.y = bH + 0.22;
  const bxLeft = new THREE.Mesh(new THREE.BoxGeometry(0.6, bH, bD), brickMat);
  bxLeft.position.set(-bW * 0.5, bH * 0.5, 0);
  const bxRight = new THREE.Mesh(new THREE.BoxGeometry(0.6, bH, bD), brickMat);
  bxRight.position.set(bW * 0.5, bH * 0.5, 0);
  const bxBack = new THREE.Mesh(new THREE.BoxGeometry(bW, bH, 0.6), brickMat);
  bxBack.position.set(0, bH * 0.5, -bD * 0.5);
  const bxFrontL = new THREE.Mesh(new THREE.BoxGeometry(8.5, bH, 0.6), brickMat);
  bxFrontL.position.set(-6.75, bH * 0.5, bD * 0.5);
  const bxFrontR = new THREE.Mesh(new THREE.BoxGeometry(8.5, bH, 0.6), brickMat);
  bxFrontR.position.set(6.75, bH * 0.5, bD * 0.5);
  const bxHeader = new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.2, 0.6), brickMat);
  bxHeader.position.set(0, bH - 1.1, bD * 0.5);
  bxGroup.add(bxFloor, bxRoof, bxLeft, bxRight, bxBack, bxFrontL, bxFrontR, bxHeader);

  const bxSignTex = makeBannerTex('SISU BOXING CLUB', 'LIVE BOUTS · BET & WIN 2×', '#18181b', '#facc15', '#dc2626');
  texs.push(bxSignTex);
  const bxSign = new THREE.Mesh(
    new THREE.BoxGeometry(10.5, 2.5, 0.28),
    new THREE.MeshStandardMaterial({ map: bxSignTex, roughness: 0.35 })
  );
  bxSign.position.set(0, bH + 0.9, bD * 0.5 + 0.45);
  bxGroup.add(bxSign);

  // Raised Square Boxing Ring inside!
  const ringOffsetX = BOXING_STUDIO.ringX - BOXING_STUDIO.cx;
  const ringOffsetZ = BOXING_STUDIO.ringZ - BOXING_STUDIO.cz;
  const ringDeck = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.92, 7.6), steelMat);
  ringDeck.position.set(ringOffsetX, 0.54, ringOffsetZ);
  const ringMatMesh = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.14, 7.2), canvasMat);
  ringMatMesh.position.set(ringOffsetX, 1.04, ringOffsetZ);
  ringMatMesh.receiveShadow = true;
  bxGroup.add(ringDeck, ringMatMesh);

  for (const sx of [-3.55, 3.55]) {
    for (const sz of [-3.55, 3.55]) {
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.11, 2.35, 10),
        sx < 0 && sz > 0 ? ropeRed : sx > 0 && sz < 0 ? ropeBlue : steelMat
      );
      post.position.set(ringOffsetX + sx, 1.75, ringOffsetZ + sz);
      bxGroup.add(post);
    }
  }
  const ropeMats = [ropeRed, ropeWhite, ropeBlue];
  for (let r = 0; r < 3; r++) {
    const ry = 1.62 + r * 0.44;
    for (const sz of [-3.5, 3.5]) {
      const rp = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 7.1, 6), ropeMats[r]);
      rp.rotation.z = Math.PI / 2;
      rp.position.set(ringOffsetX, ry, ringOffsetZ + sz);
      bxGroup.add(rp);
    }
    for (const sx of [-3.5, 3.5]) {
      const rp = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 7.1, 6), ropeMats[r]);
      rp.rotation.x = Math.PI / 2;
      rp.position.set(ringOffsetX + sx, ry, ringOffsetZ);
      bxGroup.add(rp);
    }
  }

  // Warm overhead ring light truss
  const ringLight = new THREE.PointLight(0xfff0cc, 3.8, 28, 1.4);
  ringLight.position.set(ringOffsetX, 5.2, ringOffsetZ);
  const lampBar = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.22, 4.2), new THREE.MeshStandardMaterial({ color: 0xfff8dc, emissive: 0xffd27a, emissiveIntensity: 1.5 }));
  lampBar.position.set(ringOffsetX, 5.5, ringOffsetZ);
  bxGroup.add(ringLight, lampBar);

  // Heavy punching bags & Betting Desk
  for (const bz of [-4, 0, 4]) {
    const bag = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 1.35, 10), ropeRed);
    bag.position.set(-9.0, 2.2, bz);
    bxGroup.add(bag);
  }
  const deskMesh = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.12, 1.1), steelMat);
  deskMesh.position.set(BOXING_STUDIO.deskX - BOXING_STUDIO.cx, 0.62, BOXING_STUDIO.deskZ - BOXING_STUDIO.cz);
  const deskTop = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.08, 1.25), new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 }));
  deskTop.position.set(BOXING_STUDIO.deskX - BOXING_STUDIO.cx, 1.18, BOXING_STUDIO.deskZ - BOXING_STUDIO.cz);
  bxGroup.add(deskMesh, deskTop);

  // Two live sparring boxers inside the ring!
  const redBoxer = makeBoxerMesh('#dc2626', '#ef4444');
  const blueBoxer = makeBoxerMesh('#2563eb', '#3b82f6');
  redBoxer.root.position.set(ringOffsetX - 1.35, 1.11, ringOffsetZ);
  redBoxer.root.rotation.y = Math.PI * 0.5;
  blueBoxer.root.position.set(ringOffsetX + 1.35, 1.11, ringOffsetZ);
  blueBoxer.root.rotation.y = -Math.PI * 0.5;
  bxGroup.add(redBoxer.root, blueBoxer.root);

  group.add(bxGroup);

  // =========================================================================
  // 4. EXTRA SCENIC LOCATION — PINEWOOD LOOKOUT TOWER (x: 220, z: -1465)
  // =========================================================================
  const lookG = new THREE.Group();
  const lY = getTerrainHeight(220, -1465);
  lookG.position.set(220, lY, -1465);
  const timberMat = new THREE.MeshStandardMaterial({ color: 0x6b4a2b, roughness: 0.85 });
  mats.push(timberMat);
  for (const sx of [-2.4, 2.4]) {
    for (const sz of [-2.4, 2.4]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.42, 16, 0.42), timberMat);
      leg.position.set(sx, 8, sz);
      leg.castShadow = true;
      lookG.add(leg);
    }
  }
  const deck = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.35, 6.4), timberMat);
  deck.position.y = 16;
  const roof = new THREE.Mesh(new THREE.ConeGeometry(4.8, 3.0, 4), new THREE.MeshStandardMaterial({ color: 0x8f3328, roughness: 0.65 }));
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 20.4;
  lookG.add(deck, roof);
  group.add(lookG);

  // =========================================================================
  // 5. PUB NAPPO — Iconic Finnish Village Pub next to Teimo's Shop! (x: 68, z: -38)
  // =========================================================================
  const pubG = new THREE.Group();
  const pubY = getTerrainHeight(PUB_NAPPO.cx, PUB_NAPPO.cz);
  pubG.position.set(PUB_NAPPO.cx, pubY, PUB_NAPPO.cz);
  const pubWallMat = new THREE.MeshStandardMaterial({ color: 0x6b3a2e, roughness: 0.82 });
  const pubWoodMat = new THREE.MeshStandardMaterial({ color: 0x4b2f1c, roughness: 0.72 });
  const pubFloorMat = new THREE.MeshStandardMaterial({ color: 0x3b2a1e, roughness: 0.78 });
  const pubRoofMat = new THREE.MeshStandardMaterial({ color: 0x25282e, roughness: 0.72 });
  const pubGoldMat = new THREE.MeshStandardMaterial({ color: 0xd4a63a, metalness: 0.82, roughness: 0.28 });
  const pubSignTex = makeBannerTex('PUB NAPPO', 'COLD BEER · MILKS · SNACKS', '#241410', '#f6d27a', '#d97706');
  const pubSignMat = new THREE.MeshStandardMaterial({ map: pubSignTex, emissive: new THREE.Color('#d97706'), emissiveIntensity: 0.55 });
  mats.push(pubWallMat, pubWoodMat, pubFloorMat, pubRoofMat, pubGoldMat, pubSignMat);
  texs.push(pubSignTex);

  const pW = PUB_NAPPO.w;
  const pD = PUB_NAPPO.d;
  const pH = PUB_NAPPO.h;
  const pubFloor = new THREE.Mesh(new THREE.BoxGeometry(pW, 0.22, pD), pubFloorMat);
  pubFloor.position.y = 0.08;
  pubFloor.receiveShadow = true;
  const pubLeftW = new THREE.Mesh(new THREE.BoxGeometry(0.55, pH, pD), pubWallMat);
  pubLeftW.position.set(-pW / 2, pH / 2, 0);
  const pubRightW = pubLeftW.clone();
  pubRightW.position.x = pW / 2;
  const pubBackW = new THREE.Mesh(new THREE.BoxGeometry(pW, pH, 0.55), pubWallMat);
  pubBackW.position.set(0, pH / 2, -pD / 2);
  const pubFrontL = new THREE.Mesh(new THREE.BoxGeometry(5.4, pH, 0.55), pubWallMat);
  pubFrontL.position.set(-4.8, pH / 2, pD / 2);
  const pubFrontR = pubFrontL.clone();
  pubFrontR.position.x = 4.8;
  const pubDoorHeader = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.5, 0.65), pubWallMat);
  pubDoorHeader.position.set(0, pH - 0.75, pD / 2);
  const pubRoof = new THREE.Mesh(new THREE.BoxGeometry(pW + 1.2, 0.48, pD + 1.2), pubRoofMat);
  pubRoof.position.y = pH + 0.24;
  pubRoof.castShadow = true;
  // Glowing neon PUB NAPPO sign mounted on front facade!
  const pubSign = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.45, 0.22), pubSignMat);
  pubSign.position.set(0, pH + 0.95, pD / 2 + 0.35);
  // Warm glowing side windows
  const pubWinMat = new THREE.MeshStandardMaterial({ color: 0xfde68a, emissive: 0xf59e0b, emissiveIntensity: 0.5, roughness: 0.2 });
  mats.push(pubWinMat);
  for (const wx of [-4.8, 4.8]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.5, 0.14), pubWinMat);
    win.position.set(wx, 2.0, pD / 2 + 0.28);
    pubG.add(win);
  }
  pubG.add(pubFloor, pubLeftW, pubRightW, pubBackW, pubFrontL, pubFrontR, pubDoorHeader, pubRoof, pubSign);

  // Interior bar counter, brass beer taps, barstools & stacked beer boxes!
  const barDesk = new THREE.Mesh(new THREE.BoxGeometry(7.8, 1.15, 1.05), pubWoodMat);
  barDesk.position.set(0, 0.68, -3.2);
  const barTop = new THREE.Mesh(new THREE.BoxGeometry(8.1, 0.1, 1.28), new THREE.MeshStandardMaterial({ color: 0x261710, roughness: 0.28 }));
  barTop.position.set(0, 1.28, -3.2);
  pubG.add(barDesk, barTop);
  for (const tx of [-1.2, -0.4, 0.4, 1.2]) {
    const tapBase = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.45, 10), pubGoldMat);
    tapBase.position.set(tx, 1.52, -3.15);
    const tapHandle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.24, 0.04), new THREE.MeshStandardMaterial({ color: 0x1a1d21 }));
    tapHandle.position.set(tx, 1.82, -3.1);
    pubG.add(tapBase, tapHandle);
  }
  const stoolMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.55 });
  mats.push(stoolMat);
  for (const sx of [-2.8, -1.4, 0, 1.4, 2.8]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.16, 0.72, 10), pubGoldMat);
    pole.position.set(sx, 0.44, -2.05);
    const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.1, 12), stoolMat);
    seat.position.set(sx, 0.82, -2.05);
    pubG.add(pole, seat);
  }
  // Friendly Bartender behind Pub Nappo counter
  const btBody = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.3, 1.2, 10), new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.8 }));
  btBody.position.set(0, 1.05, -4.2);
  const btHead = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), new THREE.MeshStandardMaterial({ color: 0xe2b191, roughness: 0.65 }));
  btHead.position.set(0, 1.86, -4.2);
  pubG.add(btBody, btHead);

  // Wooden booth tables + stacked beer boxes inside corner
  for (const tx of [-4.6, 4.6]) {
    const tbl = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.12, 1.2), pubWoodMat);
    tbl.position.set(tx, 0.84, 1.4);
    const tLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 0.76, 8), pubWoodMat);
    tLeg.position.set(tx, 0.45, 1.4);
    pubG.add(tbl, tLeg);
  }
  const beerCrateMat = new THREE.MeshStandardMaterial({ color: 0x1b4f8c, roughness: 0.48 });
  mats.push(beerCrateMat);
  for (let s = 0; s < 3; s++) {
    const crate = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.34, 0.36), beerCrateMat);
    crate.position.set(5.4, 0.35 + s * 0.35, -4.0);
    pubG.add(crate);
  }
  // Vintage jukebox & dartboard
  const juke = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.75, 0.62), new THREE.MeshStandardMaterial({ color: 0x92400e, emissive: 0xd97706, emissiveIntensity: 0.3 }));
  juke.position.set(-5.8, 0.96, -4.1);
  const dart = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.06, 18), new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.8 }));
  dart.rotation.z = Math.PI / 2;
  dart.position.set(-7.15, 1.9, 0.5);
  const pubLight = new THREE.PointLight(0xffb85c, 4.2, 22, 1.2);
  pubLight.position.set(0, 3.6, -0.5);
  pubG.add(juke, dart, pubLight);
  group.add(pubG);

  // =========================================================================
  // 6. INTERACTABLE BEDS (Homestead, Peräjärvi Apartments, Grandma's Cottage)
  // =========================================================================
  const bedFrameMat = new THREE.MeshStandardMaterial({ color: 0x5c3c24, roughness: 0.78 });
  const mattressMat = new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.9 });
  const duvetMat = new THREE.MeshStandardMaterial({ color: 0x2c5282, roughness: 0.85 });
  const pillowMat = new THREE.MeshStandardMaterial({ color: 0xeef2f6, roughness: 0.92 });
  const lampShadeMat = new THREE.MeshStandardMaterial({ color: 0xfde68a, emissive: 0xfbbf24, emissiveIntensity: 0.55 });
  mats.push(bedFrameMat, mattressMat, duvetMat, pillowMat, lampShadeMat);

  SLEEP_BEDS.forEach((b) => {
    const bg = new THREE.Group();
    const gy = getTerrainHeight(b.x, b.z);
    bg.position.set(b.x, gy, b.z);
    bg.rotation.y = b.rotY;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.34, 2.2), bedFrameMat);
    frame.position.y = 0.25;
    const headboard = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.92, 0.14), bedFrameMat);
    headboard.position.set(0, 0.56, -1.04);
    const mattress = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.2, 2.02), mattressMat);
    mattress.position.set(0, 0.48, 0);
    const duvet = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.14, 1.38), duvetMat);
    duvet.position.set(0, 0.58, 0.32);
    const pillowL = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.14, 0.38), pillowMat);
    pillowL.position.set(-0.34, 0.62, -0.68);
    const pillowR = pillowL.clone();
    pillowR.position.x = 0.34;
    const nightstand = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.54, 0.46), bedFrameMat);
    nightstand.position.set(1.06, 0.28, -0.78);
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.28, 10), lampShadeMat);
    lamp.position.set(1.06, 0.68, -0.78);
    bg.add(frame, headboard, mattress, duvet, pillowL, pillowR, nightstand, lamp);
    group.add(bg);
  });

  // =========================================================================
  // 7. BETTER PSK SUPERMARKET UPGRADES (Coolers, Beer Pallets, Bakery, Fuel Canopy & Aisle Banners)
  // =========================================================================
  const pskExtraG = new THREE.Group();
  const pskBaseY = getTerrainHeight(PSK_INTERIOR.counterX, PSK_INTERIOR.counterZ);
  pskExtraG.position.set(0, pskBaseY, 0);

  const pskBlueEx = new THREE.MeshStandardMaterial({ color: 0x14478e, roughness: 0.4, metalness: 0.25 });
  const pskYelEx = new THREE.MeshStandardMaterial({ color: 0xffd42a, roughness: 0.35 });
  const coolerGlow = new THREE.MeshStandardMaterial({ color: 0xe0f2fe, emissive: 0x7dd3fc, emissiveIntensity: 0.65, roughness: 0.15 });
  const bakeryMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.68 });
  mats.push(pskBlueEx, pskYelEx, coolerGlow, bakeryMat);

  // Illuminated Dairy & Milk Cooler along back-left interior wall
  const dairyCase = new THREE.Mesh(new THREE.BoxGeometry(8.8, 2.5, 0.9), pskBlueEx);
  dairyCase.position.set(-22, 1.35, -1263.4);
  const dairyGlass = new THREE.Mesh(new THREE.BoxGeometry(8.2, 1.85, 0.12), coolerGlow);
  dairyGlass.position.set(-22, 1.48, -1262.9);
  pskExtraG.add(dairyCase, dairyGlass);

  // Pallet stacks of Beer Boxes inside PSK Beverage Wing!
  for (let px = 0; px < 3; px++) {
    for (let py = 0; py < 3; py++) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.42, 0.46), beerCrateMat);
      box.position.set(-14 + px * 0.78, 0.38 + py * 0.43, -1246);
      pskExtraG.add(box);
    }
  }

  // Fresh Bakery & Produce Counter inside right annex wing
  const bakery = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.05, 1.8), bakeryMat);
  bakery.position.set(20, 0.62, -1229);
  const bakeryCanopy = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.25, 2.0), pskYelEx);
  bakeryCanopy.position.set(20, 2.75, -1229);
  pskExtraG.add(bakery, bakeryCanopy);

  // Overhead Aisle Banners hanging from the PSK ceiling!
  const banners: Array<{ text: string; sub: string; x: number; z: number; bg: string }> = [
    { text: 'DAIRY & MILK', sub: 'Fresh Cold Cartons', x: -22, z: -1258, bg: '#1e40af' },
    { text: 'BEER & DRINKS', sub: '24-Pack Beer Boxes', x: -12, z: -1247, bg: '#b45309' },
    { text: 'FRESH BAKERY', sub: 'Rye Bread & Pulla', x: 20, z: -1230, bg: '#7c2d12' },
    { text: 'AUTO & PARTS', sub: 'Satsuma Oils & Fluids', x: 20, z: -1254, bg: '#1e293b' },
  ];
  banners.forEach((bn) => {
    const tex = makeBannerTex(bn.text, bn.sub, bn.bg, '#ffffff', '#ffd42a');
    texs.push(tex);
    const mat = new THREE.MeshStandardMaterial({ map: tex, emissive: new THREE.Color(bn.bg), emissiveIntensity: 0.35 });
    mats.push(mat);
    const board = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.4, 0.14), mat);
    board.position.set(bn.x, 5.5, bn.z);
    pskExtraG.add(board);
  });

  // Outdoor PSK Fuel Canopy & Gas Islands (right of PSK parking apron!)
  const canopyRoof = new THREE.Mesh(new THREE.BoxGeometry(16, 0.65, 9), pskBlueEx);
  canopyRoof.position.set(-28, 5.2, -1210);
  const canopyTrim = new THREE.Mesh(new THREE.BoxGeometry(16.2, 0.25, 9.2), pskYelEx);
  canopyTrim.position.set(-28, 5.65, -1210);
  pskExtraG.add(canopyRoof, canopyTrim);
  for (const lx of [-34, -22]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.55, 5.2, 0.55), new THREE.MeshStandardMaterial({ color: 0xe5e7eb }));
    col.position.set(lx, 2.6, -1210);
    const pump = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.85, 0.7), pskYelEx);
    pump.position.set(lx + 2.2, 0.92, -1210);
    pskExtraG.add(col, pump);
  }
  group.add(pskExtraG);

  return {
    group,
    meccaGreeters,
    dubaiGreeters,
    meccaReturnPos: { x: MECCA_SPEC.cx, z: MECCA_SPEC.cz + 95 },
    dubaiReturnPos: { x: DUBAI_SPEC.cx, z: DUBAI_SPEC.cz + 95 },
    boxingDeskPos: { x: BOXING_STUDIO.deskX, z: BOXING_STUDIO.deskZ },
    update: (_dt, elapsed, boxingActive, boxingRedHp, boxingBlueHp, activeZone) => {
      // Animate Mecca crowd ONLY when player is in Mecca (blazing 120 FPS in Finland!)
      if (activeZone === 'mecca') {
        // Tawaf circling around Kaaba
        for (let i = 0; i < tawafCount; i++) {
          const m = tawafMeta[i];
          const a = m.angle - elapsed * m.speed;
          const x = Math.cos(a) * m.radius;
          const z = Math.sin(a) * m.radius;
          const bob = Math.abs(Math.sin(elapsed * 4.5 + i)) * 0.04;
          dummy.position.set(x, bob, z);
          dummy.rotation.set(0, -a, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          crowdBodies.setMatrixAt(i, dummy.matrix);
          crowdHeads.setMatrixAt(i, dummy.matrix);
        }
        // Synchronized calm congregational Salah prayers (stand -> bow -> prostrate -> rise)
        const prayerCycle = elapsed * 0.38;
        const pPhase = prayerCycle % 1.0;
        const bend =
          pPhase < 0.38 ? 0.0 :
          pPhase < 0.56 ? 0.65 : // ruku (bowing)
          pPhase < 0.82 ? 1.18 : // sujud (prostrating)
          0.0;
        for (let i = 0; i < prayerCount; i++) {
          const p = prayerMeta[i];
          const idx = tawafCount + i;
          const scaleY = bend > 1.0 ? 0.58 : bend > 0.4 ? 0.84 : 1.0;
          dummy.position.set(p.x, 0, p.z);
          dummy.rotation.set(bend * 0.72, p.yaw, 0);
          dummy.scale.set(1, scaleY, 1);
          dummy.updateMatrix();
          crowdBodies.setMatrixAt(idx, dummy.matrix);
          crowdHeads.setMatrixAt(idx, dummy.matrix);
        }
        crowdBodies.instanceMatrix.needsUpdate = true;
        crowdHeads.instanceMatrix.needsUpdate = true;
      }

      // Animate Dubai fountains ONLY when in Dubai!
      if (activeZone === 'dubai') {
        for (let i = 0; i < fountainJets.length; i++) {
          const s = 0.55 + Math.sin(elapsed * 3.1 + i * 0.7) * 0.42;
          fountainJets[i].scale.y = s;
          fountainJets[i].position.y = s * 8;
        }
      }

      // Animate sparring / live bout boxers inside Sisu Boxing Studio!
      const speed = boxingActive ? 9.5 : 3.2;
      const redSwing = Math.sin(elapsed * speed) > 0.5 ? 0.55 : 0;
      const blueSwing = Math.cos(elapsed * (speed * 0.92)) > 0.5 ? 0.55 : 0;
      redBoxer.torso.rotation.x = boxingRedHp <= 0 ? 1.45 : 0.14 + Math.sin(elapsed * 4) * 0.05;
      blueBoxer.torso.rotation.x = boxingBlueHp <= 0 ? 1.45 : 0.14 + Math.cos(elapsed * 4.2) * 0.05;
      redBoxer.root.position.x = ringOffsetX - 1.15 + Math.sin(elapsed * (boxingActive ? 3.8 : 1.3)) * 0.35;
      blueBoxer.root.position.x = ringOffsetX + 1.15 - Math.cos(elapsed * (boxingActive ? 3.5 : 1.2)) * 0.35;
      redBoxer.leftArm.position.z = redSwing * 0.32;
      redBoxer.rightArm.position.z = (redSwing ? 0 : 0.14);
      blueBoxer.leftArm.position.z = blueSwing * 0.32;
      blueBoxer.rightArm.position.z = (blueSwing ? 0 : 0.14);
    },
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      texs.forEach((t) => t.dispose());
    },
  };
}
