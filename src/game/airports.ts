import * as THREE from 'three';
import { AIRPORTS, AirportSpec, JUMP_RAMPS, getTerrainHeight } from './worldLayout';
import { ProceduralTexturePack } from './textures';
import { applyAsphaltWeatherShader, SeasonUniformRef, WetnessUniformRef } from './shaders';

function makeRunwayTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 2048;
  const ctx = c.getContext('2d')!;

  // Rich weathered dark tarmac
  ctx.fillStyle = '#2d3136';
  ctx.fillRect(0, 0, c.width, c.height);
  for (let i = 0; i < 4200; i++) {
    const shade = 36 + Math.floor(Math.random() * 24);
    ctx.fillStyle = `rgba(${shade},${shade + 2},${shade + 5},0.35)`;
    ctx.fillRect(Math.random() * c.width, Math.random() * c.height, 2 + Math.random() * 3, 4 + Math.random() * 14);
  }

  // Subtle tire rubber skid zone along center
  const skidGrad = ctx.createLinearGradient(170, 0, 342, 0);
  skidGrad.addColorStop(0, 'rgba(12,14,16,0)');
  skidGrad.addColorStop(0.5, 'rgba(12,14,16,0.48)');
  skidGrad.addColorStop(1, 'rgba(12,14,16,0)');
  ctx.fillStyle = skidGrad;
  ctx.fillRect(150, 120, 212, c.height - 240);

  // Solid crisp white edge lines
  ctx.fillStyle = '#f2f1ec';
  ctx.fillRect(18, 0, 10, c.height);
  ctx.fillRect(c.width - 28, 0, 10, c.height);

  // Piano-key threshold markings at both ends
  for (const baseY of [28, c.height - 148]) {
    for (let k = 0; k < 8; k++) {
      const bx = 54 + k * 52;
      if (k === 4) continue;
      ctx.fillRect(bx, baseY, 26, 120);
    }
  }

  // Aiming point bars (touchdown markers)
  ctx.fillRect(92, 340, 56, 145);
  ctx.fillRect(c.width - 148, 340, 56, 145);
  ctx.fillRect(92, c.height - 485, 56, 145);
  ctx.fillRect(c.width - 148, c.height - 485, 56, 145);

  // Runway designator numbers ("09" at west end, "27" at east end)
  ctx.fillStyle = '#f4f3ef';
  ctx.font = 'bold 92px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.save();
  ctx.translate(c.width / 2, 240);
  ctx.rotate(Math.PI);
  ctx.fillText('09', 0, 0);
  ctx.restore();
  ctx.fillText('27', c.width / 2, c.height - 240);

  // Dashed centerline down middle
  for (let y = 390; y < c.height - 390; y += 112) {
    ctx.fillRect(c.width / 2 - 7, y, 14, 62);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeSignTexture(title: string, subtitle: string, bg: string, fg: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = fg;
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, 500, 116);
  ctx.fillStyle = fg;
  ctx.font = 'bold 54px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, 50);
  ctx.font = '600 24px sans-serif';
  ctx.fillText(subtitle, 256, 94);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeHangarBayLabel(label: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 96;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#e5a93c';
  ctx.fillRect(0, 0, 160, 96);
  ctx.strokeStyle = '#181c20';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 152, 88);
  ctx.fillStyle = '#181c20';
  ctx.font = 'bold 56px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 80, 50);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeRampStripeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#5c4b3a';
  ctx.fillRect(0, 0, 256, 256);
  // Bright amber/black launch chevrons
  ctx.fillStyle = '#f2c12e';
  for (let y = 0; y < 256; y += 64) {
    ctx.beginPath();
    ctx.moveTo(20, y + 48);
    ctx.lineTo(128, y + 8);
    ctx.lineTo(236, y + 48);
    ctx.lineTo(236, y + 62);
    ctx.lineTo(128, y + 22);
    ctx.lineTo(20, y + 62);
    ctx.closePath();
    ctx.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  return t;
}

export interface AirportsSystem {
  group: THREE.Group;
  update: (elapsed: number, windStrength: number) => void;
  dispose: () => void;
}

export function buildAirportsAndRamps(
  texPack: ProceduralTexturePack,
  seasonRef?: SeasonUniformRef,
  wetnessRef?: WetnessUniformRef
): AirportsSystem {
  const group = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const texs: THREE.Texture[] = [];
  const beacons: THREE.Object3D[] = [];
  const windsocks: THREE.Object3D[] = [];

  const runwayTex = makeRunwayTexture();
  texs.push(runwayTex);

  const runwayMat = new THREE.MeshStandardMaterial({
    map: runwayTex,
    roughness: 0.82,
    metalness: 0.05,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  applyAsphaltWeatherShader(runwayMat, seasonRef, wetnessRef);
  mats.push(runwayMat);

  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0xa2a5a6,
    roughness: 0.88,
    metalness: 0.04,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const hangarWallMat = new THREE.MeshStandardMaterial({
    map: texPack.roofTin,
    color: 0x6f7b85,
    roughness: 0.56,
    metalness: 0.45,
  });
  const hangarTrimMat = new THREE.MeshStandardMaterial({
    color: 0x2a3b4c,
    roughness: 0.45,
    metalness: 0.35,
  });
  const hangarFloorMat = new THREE.MeshStandardMaterial({
    color: 0x8d9194,
    roughness: 0.85,
  });
  const yellowLineMat = new THREE.MeshStandardMaterial({
    color: 0xf2c12e,
    roughness: 0.65,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x6ea6c4,
    roughness: 0.14,
    metalness: 0.35,
    transparent: true,
    opacity: 0.58,
  });
  const whiteEdgeMat = new THREE.MeshStandardMaterial({ color: 0xfff5dc, emissive: 0xffe09c, emissiveIntensity: 1.5 });
  const greenLightMat = new THREE.MeshStandardMaterial({ color: 0x4ade80, emissive: 0x22c55e, emissiveIntensity: 1.9 });
  const redLightMat = new THREE.MeshStandardMaterial({ color: 0xf87171, emissive: 0xef4444, emissiveIntensity: 1.9 });
  const warmHangarLightMat = new THREE.MeshStandardMaterial({ color: 0xffeec4, emissive: 0xffc668, emissiveIntensity: 1.4 });
  const beaconMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x22d3ee, emissiveIntensity: 2.5 });
  const orangeMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.72 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf4f4f2, roughness: 0.65 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x4b5563, metalness: 0.75, roughness: 0.38 });
  mats.push(
    concreteMat,
    hangarWallMat,
    hangarTrimMat,
    hangarFloorMat,
    yellowLineMat,
    glassMat,
    whiteEdgeMat,
    greenLightMat,
    redLightMat,
    warmHangarLightMat,
    beaconMat,
    orangeMat,
    whiteMat,
    steelMat
  );

  const buildAirport = (ap: AirportSpec) => {
    const ag = new THREE.Group();
    ag.position.set(ap.cx, ap.baseY, ap.cz);

    // 1. Wide flat graded concrete apron & ground skirt (zero gaps, strictly flat!)
    const padGeo = new THREE.BoxGeometry(ap.padHalfX * 2, 1.4, ap.padHalfZ * 2);
    const padMesh = new THREE.Mesh(padGeo, concreteMat);
    padMesh.position.y = -0.68;
    padMesh.receiveShadow = true;
    padMesh.matrixAutoUpdate = false;
    padMesh.updateMatrix();
    ag.add(padMesh);
    geos.push(padGeo);

    // 2. Main East–West 780m × 38m asphalt runway with painted 09 / 27 markings!
    const rwGeo = new THREE.PlaneGeometry(ap.runwayWidth, ap.runwayLen);
    rwGeo.rotateX(-Math.PI / 2);
    rwGeo.rotateY(Math.PI / 2);
    const rwMesh = new THREE.Mesh(rwGeo, runwayMat);
    rwMesh.position.y = 0.08;
    rwMesh.receiveShadow = true;
    rwMesh.matrixAutoUpdate = false;
    rwMesh.updateMatrix();
    ag.add(rwMesh);
    geos.push(rwGeo);

    // 3. Yellow taxiway centerline linking apron straight onto the runway
    const taxiZ = ap.apronSide * 62;
    const taxiMainGeo = new THREE.PlaneGeometry(ap.runwayLen * 0.62, 0.7);
    taxiMainGeo.rotateX(-Math.PI / 2);
    const taxiMain = new THREE.Mesh(taxiMainGeo, yellowLineMat);
    taxiMain.position.set(0, 0.09, taxiZ);
    ag.add(taxiMain);
    geos.push(taxiMainGeo);

    for (const txOff of [-220, 0, 220]) {
      const connGeo = new THREE.PlaneGeometry(0.7, Math.abs(taxiZ) - ap.runwayWidth * 0.5);
      connGeo.rotateX(-Math.PI / 2);
      const conn = new THREE.Mesh(connGeo, yellowLineMat);
      conn.position.set(txOff, 0.09, ap.apronSide * (ap.runwayWidth * 0.5 + (Math.abs(taxiZ) - ap.runwayWidth * 0.5) * 0.5));
      ag.add(conn);
      geos.push(connGeo);
    }

    // 4. Instanced Runway Edge Lights + Threshold Green/Red Bars
    const lampGeo = new THREE.SphereGeometry(0.32, 6, 6);
    geos.push(lampGeo);
    const numPairs = 16;
    const edgeInst = new THREE.InstancedMesh(lampGeo, whiteEdgeMat, numPairs * 2);
    const dummy = new THREE.Object3D();
    let ei = 0;
    for (let i = 0; i < numPairs; i++) {
      const x = -ap.runwayLen * 0.46 + (i / (numPairs - 1)) * ap.runwayLen * 0.92;
      for (const s of [-1, 1]) {
        dummy.position.set(x, 0.35, s * (ap.runwayWidth * 0.5 + 1.4));
        dummy.updateMatrix();
        edgeInst.setMatrixAt(ei++, dummy.matrix);
      }
    }
    edgeInst.instanceMatrix.needsUpdate = true;
    edgeInst.computeBoundingSphere();
    ag.add(edgeInst);

    const thrCount = 7;
    const greenInst = new THREE.InstancedMesh(lampGeo, greenLightMat, thrCount * 2);
    const redInst = new THREE.InstancedMesh(lampGeo, redLightMat, thrCount * 2);
    let gi = 0;
    let ri = 0;
    for (let k = 0; k < thrCount; k++) {
      const z = -ap.runwayWidth * 0.42 + (k / (thrCount - 1)) * ap.runwayWidth * 0.84;
      dummy.position.set(-ap.runwayLen * 0.5 - 0.8, 0.4, z);
      dummy.updateMatrix();
      greenInst.setMatrixAt(gi++, dummy.matrix);
      dummy.position.set(ap.runwayLen * 0.5 + 0.8, 0.4, z);
      dummy.updateMatrix();
      redInst.setMatrixAt(ri++, dummy.matrix);
    }
    greenInst.instanceMatrix.needsUpdate = true;
    redInst.instanceMatrix.needsUpdate = true;
    greenInst.computeBoundingSphere();
    redInst.computeBoundingSphere();
    ag.add(greenInst, redInst);

    // 5. Open-Front Arched Steel Hangars ("plane garages") — planes sit squarely inside!
    ap.hangars.forEach((h) => {
      const hg = new THREE.Group();
      hg.position.set(h.x - ap.cx, 0, h.z - ap.cz);

      // Thick interior hangar floor slab
      const floorGeo = new THREE.BoxGeometry(h.w, 0.14, h.d);
      const floor = new THREE.Mesh(floorGeo, hangarFloorMat);
      floor.position.y = 0.05;
      floor.receiveShadow = true;
      hg.add(floor);
      geos.push(floorGeo);

      // Side walls + solid back wall (front bay WIDE OPEN so planes taxi straight out!)
      const sideGeo = new THREE.BoxGeometry(0.6, h.h * 0.68, h.d);
      for (const sx of [-1, 1]) {
        const sw = new THREE.Mesh(sideGeo, hangarWallMat);
        sw.position.set(sx * (h.w * 0.5 - 0.3), h.h * 0.34, 0);
        sw.castShadow = true;
        sw.receiveShadow = true;
        hg.add(sw);
      }
      const backGeo = new THREE.BoxGeometry(h.w, h.h * 0.68, 0.6);
      const back = new THREE.Mesh(backGeo, hangarWallMat);
      back.position.set(0, h.h * 0.34, -h.facingZ * (h.d * 0.5 - 0.3));
      back.castShadow = true;
      hg.add(back);

      // Arched corrugated hangar roof shell
      const roofGeo = new THREE.CylinderGeometry(h.w * 0.51, h.w * 0.51, h.d + 0.6, 18, 1, true, 0, Math.PI);
      roofGeo.rotateZ(Math.PI / 2);
      roofGeo.rotateY(Math.PI / 2);
      roofGeo.scale(1, 0.36, 1);
      const roofMatDouble = hangarWallMat.clone();
      roofMatDouble.side = THREE.DoubleSide;
      mats.push(roofMatDouble);
      const roof = new THREE.Mesh(roofGeo, roofMatDouble);
      roof.position.y = h.h * 0.68;
      roof.castShadow = true;
      hg.add(roof);

      // Steel arched doorway header + open sliding door panels tucked to the sides
      const headerGeo = new THREE.BoxGeometry(h.w + 0.6, 1.3, 1.1);
      const header = new THREE.Mesh(headerGeo, hangarTrimMat);
      header.position.set(0, h.h * 0.68 - 0.25, h.facingZ * (h.d * 0.5));
      hg.add(header);

      const bayTex = makeHangarBayLabel(h.label);
      texs.push(bayTex);
      const labelMat = new THREE.MeshStandardMaterial({ map: bayTex, roughness: 0.4 });
      mats.push(labelMat);
      const labelPlane = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.0), labelMat);
      labelPlane.position.set(0, h.h * 0.68 - 0.15, h.facingZ * (h.d * 0.5 + 0.62));
      if (h.facingZ < 0) labelPlane.rotation.y = Math.PI;
      hg.add(labelPlane);

      // Overhead warm bay lighting strips
      const stripGeo = new THREE.BoxGeometry(h.w * 0.55, 0.16, 0.7);
      for (const lz of [-h.d * 0.2, h.d * 0.2]) {
        const strip = new THREE.Mesh(stripGeo, warmHangarLightMat);
        strip.position.set(0, h.h * 0.64, lz);
        hg.add(strip);
      }
      geos.push(sideGeo, backGeo, roofGeo, headerGeo, stripGeo);

      // Taxi guide line from inside hangar out toward apron
      const guideGeo = new THREE.PlaneGeometry(0.45, h.d + 22);
      guideGeo.rotateX(-Math.PI / 2);
      const guide = new THREE.Mesh(guideGeo, yellowLineMat);
      guide.position.set(0, 0.13, h.facingZ * 10);
      hg.add(guide);
      geos.push(guideGeo);

      ag.add(hg);
    });

    // 6. Control Tower with angled glass observation deck & rotating cyan airport beacon
    const tw = new THREE.Group();
    tw.position.set(ap.towerX - ap.cx, 0, ap.towerZ - ap.cz);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.6, 19, 8), whiteMat);
    shaft.position.y = 9.5;
    shaft.castShadow = true;
    const deck = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 3.2, 2.2, 8), hangarTrimMat);
    deck.position.y = 19.6;
    const cabGlass = new THREE.Mesh(new THREE.CylinderGeometry(5.3, 4.6, 3.6, 8), glassMat);
    cabGlass.position.y = 22.4;
    const cabRoof = new THREE.Mesh(new THREE.CylinderGeometry(6.0, 5.6, 0.85, 8), hangarTrimMat);
    cabRoof.position.y = 24.5;
    const beaconArm = new THREE.Group();
    beaconArm.position.y = 25.8;
    const bOrb1 = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 8), beaconMat);
    bOrb1.position.x = 0.7;
    const bOrb2 = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 8), redLightMat);
    bOrb2.position.x = -0.7;
    beaconArm.add(bOrb1, bOrb2);
    beacons.push(beaconArm);
    tw.add(shaft, deck, cabGlass, cabRoof, beaconArm);
    ag.add(tw);

    // 7. Terminal building with bold ICAO signboard
    const tm = new THREE.Group();
    tm.position.set(ap.terminalX - ap.cx, 0, ap.terminalZ - ap.cz);
    const tBody = new THREE.Mesh(new THREE.BoxGeometry(28, 7.2, 16), whiteMat);
    tBody.position.y = 3.6;
    tBody.castShadow = true;
    tBody.receiveShadow = true;
    const tRoof = new THREE.Mesh(new THREE.BoxGeometry(30.5, 0.8, 18.5), hangarTrimMat);
    tRoof.position.y = 7.6;
    const tGlass = new THREE.Mesh(new THREE.BoxGeometry(22, 3.4, 0.4), glassMat);
    tGlass.position.set(0, 2.8, -ap.apronSide * 8.1);
    const sTex = makeSignTexture(ap.code, ap.name.toUpperCase(), '#182433', '#f2c12e');
    texs.push(sTex);
    const sMat = new THREE.MeshStandardMaterial({ map: sTex, roughness: 0.4 });
    mats.push(sMat);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(14, 3.4), sMat);
    sign.position.set(0, 5.9, -ap.apronSide * 8.22);
    if (ap.apronSide > 0) sign.rotation.y = Math.PI;
    tm.add(tBody, tRoof, tGlass, sign);
    ag.add(tm);

    // 8. Swaying Orange/White Airport Windsock beside midfield!
    const wsBase = new THREE.Group();
    wsBase.position.set(85, 0, ap.apronSide * 30);
    const wsPole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 7.8, 8), steelMat);
    wsPole.position.y = 3.9;
    const sockPivot = new THREE.Group();
    sockPivot.position.y = 7.6;
    for (let s = 0; s < 4; s++) {
      const seg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45 - s * 0.08, 0.52 - s * 0.08, 0.92, 10, 1, true),
        s % 2 === 0 ? orangeMat : whiteMat
      );
      seg.rotation.z = Math.PI / 2;
      seg.position.x = 0.65 + s * 0.88;
      sockPivot.add(seg);
    }
    windsocks.push(sockPivot);
    wsBase.add(wsPole, sockPivot);
    ag.add(wsBase);

    group.add(ag);
  };

  AIRPORTS.forEach(buildAirport);

  // ---- Build 4 Fun Striped Jump Ramps so cars can launch into the sky! ----
  const rampTex = makeRampStripeTexture();
  texs.push(rampTex);
  const rampTopMat = new THREE.MeshStandardMaterial({ map: rampTex, roughness: 0.72 });
  const rampSideMat = new THREE.MeshStandardMaterial({ color: 0x3b352d, roughness: 0.85 });
  mats.push(rampTopMat, rampSideMat);

  JUMP_RAMPS.forEach((r) => {
    const shape = new THREE.Shape();
    shape.moveTo(-r.length * 0.5, 0);
    shape.lineTo(r.length * 0.5, 0);
    shape.lineTo(r.length * 0.5, r.height);
    shape.closePath();
    const rGeo = new THREE.ExtrudeGeometry(shape, { depth: r.width, bevelEnabled: false });
    rGeo.translate(0, 0, -r.width * 0.5);
    // Align climb along +Z local
    rGeo.rotateY(-Math.PI / 2);
    geos.push(rGeo);
    const mesh = new THREE.Mesh(rGeo, [rampSideMat, rampTopMat]);
    mesh.position.set(r.x, getTerrainHeight(r.x, r.z) - 0.15, r.z);
    mesh.rotation.y = r.heading;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    group.add(mesh);
  });

  return {
    group,
    update: (elapsed: number, windStrength: number) => {
      for (const b of beacons) {
        b.rotation.y = elapsed * 2.4;
      }
      for (let i = 0; i < windsocks.length; i++) {
        const ws = windsocks[i];
        ws.rotation.y = 0.6 + Math.sin(elapsed * 0.9 + i) * 0.25;
        ws.rotation.z = -0.55 + Math.min(0.55, windStrength * 0.5) + Math.sin(elapsed * 3.8 + i) * 0.08;
      }
    },
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      texs.forEach((t) => t.dispose());
    },
  };
}
