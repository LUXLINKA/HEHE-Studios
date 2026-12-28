import * as THREE from 'three';
import { ProceduralTexturePack } from './textures';
import { PAINT_SWATCHES, PartId, SatsumaPartId, VehicleKind } from './types';
import { SATSUMA_TEMPLATE_URL, SatsumaSkinTextures, loadSatsumaSkinTextures } from './satsumaSkin';

export interface VehicleRig {
  id: string;
  name: string;
  kind: VehicleKind;
  root: THREE.Group;
  bodyGroup: THREE.Group;
  paintMaterials: THREE.MeshPhysicalMaterial[];
  steeringWheel: THREE.Group;
  hoodPivot?: THREE.Group;
  wheels: Array<{ steer: THREE.Group; spin: THREE.Group }>;
  spotLeft?: THREE.SpotLight;
  spotRight?: THREE.SpotLight;
  headlightMat: THREE.MeshStandardMaterial;
  brakeMat: THREE.MeshStandardMaterial;
  roofRackGroup?: THREE.Group;
  rallyLightsGroup?: THREE.Group;
  sportExhaustMesh?: THREE.Mesh;
  stockExhaustMesh?: THREE.Mesh;
  cockpitEye: THREE.Vector3;
  radius: number;
  maxSpeedMs: number;
  accel: number;
  setPaint?: (paintId: string) => void;
  setInstalledParts?: (parts: PartId[]) => void;
  setSatsumaParts?: (parts: SatsumaPartId[]) => void;
  setW12?: (enabled: boolean) => void;
  setGripTires?: (enabled: boolean) => void;
  setRaceLivery?: (enabled: boolean) => void;
  setGtWheels?: (enabled: boolean) => void;
  setGtSteering?: (enabled: boolean) => void;
  setGtSkin?: (enabled: boolean) => void;
  setSkinEnabled?: (enabled: boolean) => void;
  setSkinUrl?: (url: string | null) => void;
  setHeadlights: (on: boolean) => void;
  setBraking: (on: boolean) => void;
  updateVisuals: (dt: number, steerAngle: number, wheelSpin: number, pitch: number, roll: number, hoodOpen: boolean) => void;
}

export interface MotorBoatRig {
  root: THREE.Group;
  hull: THREE.Group;
  propeller: THREE.Group;
  outboard: THREE.Group;
  steeringWheel: THREE.Group;
  cockpitEye: THREE.Vector3;
  update: (dt: number, steerAngle: number, throttle: number, elapsed: number) => void;
}

// Hands removed inside vehicles per user request — keeps cockpit view crystal clear!
function makeHandsOnWheel(_wheelRadius: number, _handYOffset = 0, _isMoped = false): THREE.Group {
  return new THREE.Group();
}

// Multi-part realistic wheel: rounded torus sidewall + tread band + deep-dish rim + hub + lug nuts!
function makeDetailedWheel(
  radius: number,
  width: number,
  tireMat: THREE.Material,
  rimMat: THREE.Material,
  hubMat: THREE.Material,
  chromeMat: THREE.Material,
  isBike = false
): { steer: THREE.Group; spin: THREE.Group } {
  const steer = new THREE.Group();
  const spin = new THREE.Group();

  // Outer rubber tread cylinder
  const treadGeo = new THREE.CylinderGeometry(radius, radius, width * 0.86, 24);
  treadGeo.rotateZ(Math.PI / 2);
  const tread = new THREE.Mesh(treadGeo, tireMat);
  tread.castShadow = true;
  spin.add(tread);

  // Rounded tire shoulders (left & right sidewall bevels)
  const swGeo = new THREE.TorusGeometry(radius * 0.8, radius * 0.2, 8, 22);
  swGeo.rotateY(Math.PI / 2);
  for (const sx of [-width * 0.28, width * 0.28]) {
    const sw = new THREE.Mesh(swGeo, tireMat);
    sw.position.x = sx;
    spin.add(sw);
  }

  // Deep-dish wheel rim lip + inner disc
  const rimBarrelGeo = new THREE.CylinderGeometry(radius * 0.62, radius * 0.62, width * 0.94, 18);
  rimBarrelGeo.rotateZ(Math.PI / 2);
  spin.add(new THREE.Mesh(rimBarrelGeo, rimMat));

  const dishRingGeo = new THREE.TorusGeometry(radius * 0.56, radius * 0.055, 8, 18);
  dishRingGeo.rotateY(Math.PI / 2);
  for (const sx of [-width * 0.44, width * 0.44]) {
    const ring = new THREE.Mesh(dishRingGeo, chromeMat);
    ring.position.x = sx;
    spin.add(ring);
  }

  // Center hubcap
  const capGeo = new THREE.CylinderGeometry(radius * 0.22, radius * 0.25, width + 0.035, 12);
  capGeo.rotateZ(Math.PI / 2);
  spin.add(new THREE.Mesh(capGeo, hubMat));

  // Spokes / Lug nuts
  if (isBike) {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI;
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.014, radius * 1.16, 0.014), chromeMat);
      spoke.rotation.x = a;
      spin.add(spoke);
    }
  } else {
    const lugGeo = new THREE.CylinderGeometry(0.018, 0.018, width + 0.042, 6);
    lugGeo.rotateZ(Math.PI / 2);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const lug = new THREE.Mesh(lugGeo, chromeMat);
      lug.position.set(0, Math.sin(a) * radius * 0.36, Math.cos(a) * radius * 0.36);
      spin.add(lug);
    }
  }

  steer.add(spin);
  return { steer, spin };
}

function addWingMirror(parent: THREE.Group, side: -1 | 1, x: number, y: number, z: number, mat: THREE.Material, glassMat: THREE.Material): void {
  const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.035, 0.035), mat);
  stalk.position.set(x + side * 0.06, y, z);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.11, 0.08), mat);
  head.position.set(x + side * 0.16, y + 0.025, z - 0.01);
  const lens = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.085), glassMat);
  lens.position.set(x + side * 0.16, y + 0.025, z - 0.052);
  lens.rotation.y = Math.PI;
  parent.add(stalk, head, lens);
}

function addDoorHandle(parent: THREE.Group, x: number, y: number, z: number, mat: THREE.Material): void {
  const h = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.035, 0.16), mat);
  h.position.set(x, y, z);
  parent.add(h);
}

function addRoundHeadlight(
  parent: THREE.Group,
  x: number,
  y: number,
  z: number,
  radius: number,
  chromeMat: THREE.Material,
  headlightMat: THREE.Material
): void {
  const bezel = new THREE.Mesh(new THREE.TorusGeometry(radius, radius * 0.14, 8, 18), chromeMat);
  bezel.position.set(x, y, z);
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.94, radius * 0.94, 0.06, 16), headlightMat);
  lens.rotation.x = Math.PI / 2;
  lens.position.set(x, y, z - 0.015);
  parent.add(bezel, lens);
}

function addDashboardGauges(parent: THREE.Group, driverX: number, y: number, z: number, trimMat: THREE.Material): void {
  const dialFace = new THREE.MeshStandardMaterial({ color: 0x161c20, emissive: 0x263842, emissiveIntensity: 0.45, roughness: 0.35 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xc2c8ce, metalness: 0.78, roughness: 0.25 });
  const needleMat = new THREE.MeshStandardMaterial({ color: 0xe6482e, emissive: 0xaa2211, emissiveIntensity: 0.4 });
  for (const ox of [-0.11, 0.11]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.008, 6, 14), rimMat);
    ring.position.set(driverX + ox, y, z);
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.058, 14), dialFace);
    face.rotation.y = Math.PI;
    face.position.set(driverX + ox, y, z - 0.006);
    const needle = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.044, 0.004), needleMat);
    needle.position.set(driverX + ox + 0.008, y + 0.01, z - 0.01);
    needle.rotation.z = ox < 0 ? 0.4 : -0.35;
    parent.add(ring, face, needle);
  }
  const radio = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.03), trimMat);
  radio.position.set(0, y - 0.06, z + 0.01);
  parent.add(radio);
}

function addShifterAndHandbrake(parent: THREE.Group, y: number, z: number, trimMat: THREE.Material, chromeMat: THREE.Material): void {
  const boot = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.06, 0.08, 8), trimMat);
  boot.position.set(0, y, z);
  const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.012, 0.28, 8), chromeMat);
  stalk.position.set(0, y + 0.16, z);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.034, 10, 8), trimMat);
  knob.position.set(0, y + 0.3, z);
  const hb = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.048, 0.24), trimMat);
  hb.position.set(0.05, y + 0.04, z - 0.32);
  hb.rotation.x = 0.28;
  parent.add(boot, stalk, knob, hb);
}

function addBumperWithOverriders(
  parent: THREE.Group,
  width: number,
  y: number,
  z: number,
  bumperMat: THREE.Material,
  rubberMat: THREE.Material
): void {
  const bar = new THREE.Mesh(new THREE.BoxGeometry(width, 0.13, 0.16), bumperMat);
  bar.position.set(0, y, z);
  bar.castShadow = true;
  parent.add(bar);
  const signZ = z >= 0 ? 1 : -1;
  for (const sx of [-width * 0.24, width * 0.24]) {
    const ov = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.22, 0.12), rubberMat);
    ov.position.set(sx, y + 0.02, z + signZ * 0.06);
    parent.add(ov);
  }
}

export function createVehicle(
  id: string,
  name: string,
  kind: VehicleKind,
  colorHex: string,
  texPack: ProceduralTexturePack
): VehicleRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const paintMaterials: THREE.MeshPhysicalMaterial[] = [];
  const mainPaint = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(colorHex),
    metalness: kind === 'rusty' ? 0.08 : kind === 'ferndale' ? 0.56 : 0.32,
    roughness: kind === 'rusty' ? 0.88 : kind === 'ferndale' ? 0.18 : 0.28,
    clearcoat: kind === 'rusty' ? 0.0 : 1.0,
    clearcoatRoughness: 0.13,
    map: kind === 'rusty' ? texPack.rustPatina : null,
  });
  paintMaterials.push(mainPaint);

  // Per-panel materials for Satsuma UV template skinning (defaults to user-provided template_80b49b6a.png)
  const isSatsuma = kind === 'satsuma';
  let satsumaSkinEnabled = isSatsuma;
  let satsumaSkinTextures: SatsumaSkinTextures | null = null;
  let satsumaUsingCustomSkin = false;
  let satsumaCurrentColorHex = colorHex;
  const satsumaPanelMats = isSatsuma
    ? {
        left: mainPaint.clone(),
        right: mainPaint.clone(),
        hood: mainPaint.clone(),
        roof: mainPaint.clone(),
        front: mainPaint.clone(),
        rear: mainPaint.clone(),
      }
    : null;
  if (satsumaPanelMats) {
    Object.values(satsumaPanelMats).forEach((m) => paintMaterials.push(m));
  }
  const applySatsumaSkinMaps = () => {
    if (!satsumaPanelMats) return;
    if (satsumaSkinEnabled && satsumaSkinTextures) {
      satsumaPanelMats.left.map = satsumaSkinTextures.leftSide;
      satsumaPanelMats.right.map = satsumaSkinTextures.rightSide;
      satsumaPanelMats.hood.map = satsumaSkinTextures.hood;
      satsumaPanelMats.roof.map = satsumaSkinTextures.roof;
      satsumaPanelMats.front.map = satsumaSkinTextures.front;
      satsumaPanelMats.rear.map = satsumaSkinTextures.rear;
      if (satsumaUsingCustomSkin) {
        Object.values(satsumaPanelMats).forEach((m) => m.color.set('#ffffff'));
      } else {
        Object.values(satsumaPanelMats).forEach((m) => m.color.set(satsumaCurrentColorHex));
      }
    } else {
      Object.values(satsumaPanelMats).forEach((m) => {
        m.map = null;
        m.color.set(satsumaCurrentColorHex);
      });
    }
    Object.values(satsumaPanelMats).forEach((m) => {
      m.needsUpdate = true;
    });
  };
  const disposeSatsumaSkinTextures = (tex: SatsumaSkinTextures | null) => {
    if (!tex) return;
    tex.leftSide.dispose();
    tex.rightSide.dispose();
    tex.hood.dispose();
    tex.roof.dispose();
    tex.front.dispose();
    tex.rear.dispose();
  };
  const loadSkinForSatsuma = (url: string | null) => {
    if (!isSatsuma) return;
    const targetUrl = url || SATSUMA_TEMPLATE_URL;
    satsumaUsingCustomSkin = Boolean(url);
    loadSatsumaSkinTextures(targetUrl, (textures) => {
      disposeSatsumaSkinTextures(satsumaSkinTextures);
      satsumaSkinTextures = textures;
      applySatsumaSkinMaps();
    });
  };
  if (isSatsuma) {
    loadSkinForSatsuma(null);
  }

  const chromeMat = new THREE.MeshStandardMaterial({
    color: kind === 'rusty' ? 0x7b7268 : 0xe4e8ec,
    metalness: kind === 'rusty' ? 0.38 : 0.94,
    roughness: kind === 'rusty' ? 0.62 : 0.12,
  });
  const trimBlackMat = new THREE.MeshStandardMaterial({ color: 0x1d2024, roughness: 0.72, metalness: 0.18 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x17191b, roughness: 0.92 });
  const rimMat = new THREE.MeshStandardMaterial({ color: kind === 'rusty' ? 0x6b5e54 : 0xcbd0d6, metalness: 0.78, roughness: 0.26 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x263844, roughness: 0.08, metalness: 0.28, transparent: true, opacity: 0.58 });
  const interiorMat = new THREE.MeshStandardMaterial({ color: 0x2b2723, roughness: 0.88 });
  const seatMat = new THREE.MeshStandardMaterial({ color: kind === 'ferndale' ? 0x5c2220 : 0x453b31, roughness: 0.88 });
  const headlightMat = new THREE.MeshStandardMaterial({ color: 0xfff7e0, emissive: 0xffe4a0, emissiveIntensity: 0.2, roughness: 0.14 });
  const blinkerMat = new THREE.MeshStandardMaterial({ color: 0xe68a1e, emissive: 0xd97311, emissiveIntensity: 0.25, roughness: 0.28 });
  const brakeMat = new THREE.MeshStandardMaterial({ color: 0x9c1e1c, emissive: 0xee2211, emissiveIntensity: 0.12, roughness: 0.2 });
  const reverseMat = new THREE.MeshStandardMaterial({ color: 0xeee9dd, roughness: 0.22 });
  const shadowMat = new THREE.MeshBasicMaterial({ map: texPack.contactShadow, transparent: true, depthWrite: false, opacity: 0.6 });

  const steeringWheel = new THREE.Group();
  const wheels: Array<{ steer: THREE.Group; spin: THREE.Group }> = [];
  let hoodPivot: THREE.Group | undefined;
  let roofRackGroup: THREE.Group | undefined;
  let rallyLightsGroup: THREE.Group | undefined;
  let sportExhaustMesh: THREE.Mesh | undefined;
  let stockExhaustMesh: THREE.Mesh | undefined;
  let spotLeft: THREE.SpotLight | undefined;
  let spotRight: THREE.SpotLight | undefined;
  const satsumaPartMeshes: Partial<Record<SatsumaPartId, THREE.Object3D>> = {};

  let cockpitEye = new THREE.Vector3(0.36, 1.32, -0.02);
  let radius = 2.1;
  let maxSpeedMs = 31;
  let accel = 12.5;
  let currentHoodAngle = 0;

  if (kind === 'moped') {
    // ---- DETAILED JONNEZ-STYLE 2-STROKE MOTORBIKE ----
    cockpitEye = new THREE.Vector3(0, 1.24, -0.22);
    radius = 1.0;
    maxSpeedMs = 23;
    accel = 13.5;

    const sPlane = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 2.3), shadowMat);
    sPlane.rotation.x = -Math.PI / 2;
    sPlane.position.y = 0.04;
    root.add(sPlane);

    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, 1.28), trimBlackMat);
    frame.position.set(0, 0.56, 0);
    frame.castShadow = true;
    const tank = new THREE.Mesh(new THREE.CapsuleGeometry(0.145, 0.34, 6, 12), mainPaint);
    tank.rotation.x = Math.PI / 2;
    tank.position.set(0, 0.8, 0.24);
    tank.castShadow = true;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.11, 0.64), trimBlackMat);
    seat.position.set(0, 0.74, -0.28);
    const rearFender = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.44), mainPaint);
    rearFender.position.set(0, 0.64, -0.68);
    rearFender.rotation.x = -0.24;
    const frontFender = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.38), mainPaint);
    frontFender.position.set(0, 0.66, 0.72);
    frontFender.rotation.x = 0.22;
    const eng = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.26, 0.36), chromeMat);
    eng.position.set(0, 0.42, 0.06);
    const cylHead = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.16, 8), trimBlackMat);
    cylHead.position.set(0, 0.54, 0.12);
    cylHead.rotation.x = 0.45;
    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.048, 0.98, 10), chromeMat);
    exhaust.rotation.x = Math.PI / 2;
    exhaust.position.set(-0.18, 0.34, -0.34);
    bodyGroup.add(frame, tank, seat, rearFender, frontFender, eng, cylHead, exhaust);

    steeringWheel.position.set(0, 0.96, 0.52);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.74, 10), chromeMat);
    bar.rotation.z = Math.PI / 2;
    steeringWheel.add(bar);
    for (const sx of [-0.35, 0.35]) {
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.14, 10), trimBlackMat);
      grip.rotation.z = Math.PI / 2;
      grip.position.x = sx;
      const mirrorStalk = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.18, 6), chromeMat);
      mirrorStalk.position.set(sx * 0.75, 0.1, 0);
      const mir = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.02, 10), chromeMat);
      mir.rotation.x = Math.PI / 2;
      mir.position.set(sx * 0.78, 0.18, -0.01);
      steeringWheel.add(grip, mirrorStalk, mir);
    }
    const forkL = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.7, 8), chromeMat);
    forkL.position.set(-0.095, -0.3, 0.12);
    forkL.rotation.x = 0.28;
    const forkR = forkL.clone();
    forkR.position.x = 0.095;
    steeringWheel.add(forkL, forkR);
    const speedo = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.06, 12), trimBlackMat);
    speedo.rotation.x = -0.7;
    speedo.position.set(0, 0.06, 0.04);
    steeringWheel.add(speedo);
    addRoundHeadlight(steeringWheel, 0, -0.05, 0.16, 0.095, chromeMat, headlightMat);
    steeringWheel.add(makeHandsOnWheel(0.32, 0, true));
    bodyGroup.add(steeringWheel);

    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 0.06), brakeMat);
    tail.position.set(0, 0.68, -0.82);
    bodyGroup.add(tail);

    const wF = makeDetailedWheel(0.31, 0.11, tireMat, rimMat, chromeMat, chromeMat, true);
    wF.steer.position.set(0, 0.31, 0.72);
    const wR = makeDetailedWheel(0.31, 0.13, tireMat, rimMat, chromeMat, chromeMat, true);
    wR.steer.position.set(0, 0.31, -0.68);
    root.add(wF.steer, wR.steer);
    wheels.push(wF, wR);

    spotLeft = new THREE.SpotLight(0xfff0c8, 0, 44, Math.PI / 5, 0.5, 1.3);
    spotLeft.position.set(0, 0.9, 0.7);
    spotLeft.target.position.set(0, 0.1, 18);
    bodyGroup.add(spotLeft, spotLeft.target);
  } else if (kind === 'hayosiko') {
    // ---- DETAILED BLUE HAYOSIKO CARGO VAN ----
    cockpitEye = new THREE.Vector3(0.42, 1.68, 1.18);
    radius = 2.55;
    maxSpeedMs = 28;
    accel = 10.5;

    const sPlane = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 5.5), shadowMat);
    sPlane.rotation.x = -Math.PI / 2;
    sPlane.position.y = 0.04;
    root.add(sPlane);

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.24, 4.5), trimBlackMat);
    chassis.position.set(0, 0.42, -0.05);
    const hull = new THREE.Mesh(new THREE.BoxGeometry(1.98, 1.72, 4.56), mainPaint);
    hull.position.set(0, 1.24, -0.05);
    hull.castShadow = true;
    hull.receiveShadow = true;
    const roofCap = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.14, 4.44), new THREE.MeshStandardMaterial({ color: 0xe6e4dc, roughness: 0.45 }));
    roofCap.position.set(0, 2.13, -0.05);
    roofCap.castShadow = true;
    bodyGroup.add(chassis, hull, roofCap);

    // Side body rub strips, sliding door seam, wing mirrors, handles & mudflaps
    for (const s of [-1, 1]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.09, 4.52), trimBlackMat);
      strip.position.set(s * 0.995, 0.92, -0.05);
      const sw = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 0.62), glassMat);
      sw.position.set(s * 0.995, 1.64, 1.38);
      sw.rotation.y = s > 0 ? Math.PI / 2 : -Math.PI / 2;
      const rearSideWindow = new THREE.Mesh(new THREE.PlaneGeometry(1.42, 0.56), glassMat);
      rearSideWindow.position.set(s * 0.995, 1.64, -0.35);
      rearSideWindow.rotation.y = s > 0 ? Math.PI / 2 : -Math.PI / 2;
      const flap = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.04), trimBlackMat);
      flap.position.set(s * 0.88, 0.28, -1.86);
      bodyGroup.add(strip, sw, rearSideWindow, flap);
      addWingMirror(bodyGroup, s as -1 | 1, s * 0.98, 1.56, 2.02, trimBlackMat, glassMat);
      addDoorHandle(bodyGroup, s * 1.005, 1.18, 0.98, chromeMat);
    }

    // Front windshield + wipers
    const ws = new THREE.Mesh(new THREE.PlaneGeometry(1.78, 0.72), glassMat);
    ws.position.set(0, 1.66, 2.24);
    for (const wx of [-0.42, 0.35]) {
      const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.024, 0.025), trimBlackMat);
      wiper.position.set(wx, 1.34, 2.255);
      wiper.rotation.z = 0.14;
      bodyGroup.add(wiper);
    }
    // Slatted front grille + chrome badge + headlights + amber blinkers
    const grille = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.38, 0.1), trimBlackMat);
    grille.position.set(0, 0.84, 2.24);
    bodyGroup.add(ws, grille);
    for (let gy = -0.1; gy <= 0.1; gy += 0.1) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.025, 0.12), chromeMat);
      slat.position.set(0, 0.84 + gy, 2.25);
      bodyGroup.add(slat);
    }
    for (const s of [-0.66, 0.66]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.2, 0.08), headlightMat);
      hl.position.set(s, 0.84, 2.28);
      const blk = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.2, 0.08), blinkerMat);
      blk.position.set(s * 1.28, 0.84, 2.275);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.38, 0.08), brakeMat);
      tl.position.set(s * 1.12, 0.96, -2.35);
      const rv = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.085), reverseMat);
      rv.position.set(s * 1.12, 0.72, -2.35);
      bodyGroup.add(hl, blk, tl, rv);
    }
    addBumperWithOverriders(bodyGroup, 2.06, 0.46, 2.32, trimBlackMat, trimBlackMat);
    addBumperWithOverriders(bodyGroup, 2.06, 0.46, -2.38, trimBlackMat, trimBlackMat);

    const plateMat = new THREE.MeshStandardMaterial({ map: texPack.licensePlate, roughness: 0.45 });
    const pf = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.13, 0.02), plateMat);
    pf.position.set(0, 0.46, 2.42);
    const pr = pf.clone();
    pr.position.set(0, 0.68, -2.35);
    bodyGroup.add(pf, pr);

    addDashboardGauges(bodyGroup, 0.42, 1.4, 2.02, trimBlackMat);
    addShifterAndHandbrake(bodyGroup, 1.1, 1.62, trimBlackMat, chromeMat);

    steeringWheel.position.set(0.42, 1.42, 1.72);
    steeringWheel.rotation.x = -0.45;
    steeringWheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.022, 8, 18), trimBlackMat));
    steeringWheel.add(new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.032, 0.022), chromeMat));
    steeringWheel.add(makeHandsOnWheel(0.18));
    bodyGroup.add(steeringWheel);

    for (const [wx, wz] of [
      [0.95, 1.46], [-0.95, 1.46], [0.95, -1.46], [-0.95, -1.46],
    ]) {
      const w = makeDetailedWheel(0.39, 0.27, tireMat, rimMat, trimBlackMat, chromeMat);
      w.steer.position.set(wx, 0.39, wz);
      root.add(w.steer);
      wheels.push(w);
    }

    spotLeft = new THREE.SpotLight(0xfff0c8, 0, 62, Math.PI / 5, 0.55, 1.3);
    spotLeft.position.set(0.65, 0.9, 2.3);
    spotLeft.target.position.set(0.4, 0.1, 24);
    spotRight = new THREE.SpotLight(0xfff0c8, 0, 62, Math.PI / 5, 0.55, 1.3);
    spotRight.position.set(-0.65, 0.9, 2.3);
    spotRight.target.position.set(-0.4, 0.1, 24);
    bodyGroup.add(spotLeft, spotLeft.target, spotRight, spotRight.target);
  } else if (kind === 'ferndale') {
    // ---- DETAILED 1970s FERNDALE V8 MUSCLE COUPE ----
    cockpitEye = new THREE.Vector3(0.42, 1.24, -0.15);
    radius = 2.45;
    maxSpeedMs = 42;
    accel = 17.5;

    const sPlane = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 5.7), shadowMat);
    sPlane.rotation.x = -Math.PI / 2;
    sPlane.position.y = 0.04;
    root.add(sPlane);

    const lower = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.56, 4.82), mainPaint);
    lower.position.set(0, 0.68, 0);
    lower.castShadow = true;
    const scoop = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.16, 1.18), trimBlackMat);
    scoop.position.set(0, 1.01, 1.18);
    const intake = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.08, 0.06), chromeMat);
    intake.position.set(0, 1.03, 1.78);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.48, 1.94), mainPaint);
    cabin.position.set(0, 1.2, -0.35);
    cabin.castShadow = true;
    // Dual chrome racing stripes
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0x1a1c1e, roughness: 0.35 });
    for (const sx of [-0.22, 0.22]) {
      const hs = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.015, 1.68), stripeMat);
      hs.position.set(sx, 0.968, 1.48);
      const rs = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.015, 1.88), stripeMat);
      rs.position.set(sx, 1.448, -0.35);
      bodyGroup.add(hs, rs);
    }
    const ws = new THREE.Mesh(new THREE.PlaneGeometry(1.56, 0.56), glassMat);
    ws.position.set(0, 1.19, 0.72);
    ws.rotation.x = -0.68;
    const rGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.52), glassMat);
    rGlass.position.set(0, 1.2, -1.36);
    rGlass.rotation.y = Math.PI;
    rGlass.rotation.x = -0.6;
    // Lip rear spoiler
    const spoiler = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.14, 0.24), trimBlackMat);
    spoiler.position.set(0, 1.04, -2.26);
    spoiler.rotation.x = -0.2;
    bodyGroup.add(lower, scoop, intake, cabin, ws, rGlass, spoiler);

    for (const s of [-1, 1]) {
      const sg = new THREE.Mesh(new THREE.PlaneGeometry(1.68, 0.42), glassMat);
      sg.position.set(s * 0.82, 1.2, -0.35);
      sg.rotation.y = s > 0 ? Math.PI / 2 : -Math.PI / 2;
      const chromeTrim = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.04, 4.78), chromeMat);
      chromeTrim.position.set(s * 0.995, 0.62, 0);
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.052, 0.46, 12), chromeMat);
      pipe.rotation.x = Math.PI / 2;
      pipe.position.set(s * 0.56, 0.34, -2.44);
      bodyGroup.add(sg, chromeTrim, pipe);
      addWingMirror(bodyGroup, s as -1 | 1, s * 0.88, 1.05, 0.38, chromeMat, glassMat);
      addDoorHandle(bodyGroup, s * 1.0, 0.86, -0.18, chromeMat);
    }

    // Slatted muscle grille + quad round chrome headlights + amber blinkers + chrome bumpers
    const grille = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.28, 0.08), trimBlackMat);
    grille.position.set(0, 0.7, 2.38);
    bodyGroup.add(grille);
    for (const s of [-0.74, -0.5, 0.5, 0.74]) {
      addRoundHeadlight(bodyGroup, s, 0.7, 2.43, 0.095, chromeMat, headlightMat);
    }
    for (const s of [-0.88, 0.88]) {
      const blk = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.07), blinkerMat);
      blk.position.set(s, 0.55, 2.4);
      bodyGroup.add(blk);
    }
    for (const s of [-0.66, 0.66]) {
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.16, 0.08), brakeMat);
      tl.position.set(s, 0.7, -2.42);
      bodyGroup.add(tl);
    }
    addBumperWithOverriders(bodyGroup, 2.06, 0.44, 2.48, chromeMat, trimBlackMat);
    addBumperWithOverriders(bodyGroup, 2.06, 0.44, -2.48, chromeMat, trimBlackMat);
    addDashboardGauges(bodyGroup, 0.42, 0.99, 0.52, trimBlackMat);
    addShifterAndHandbrake(bodyGroup, 0.68, 0.15, trimBlackMat, chromeMat);

    steeringWheel.position.set(0.42, 1.0, 0.34);
    steeringWheel.rotation.x = -0.32;
    steeringWheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.02, 8, 18), trimBlackMat));
    steeringWheel.add(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.026, 0.02), chromeMat));
    steeringWheel.add(makeHandsOnWheel(0.17));
    bodyGroup.add(steeringWheel);

    for (const [wx, wz] of [
      [0.95, 1.48], [-0.95, 1.48], [0.95, -1.42], [-0.95, -1.42],
    ]) {
      const w = makeDetailedWheel(0.37, 0.28, tireMat, chromeMat, trimBlackMat, chromeMat);
      w.steer.position.set(wx, 0.37, wz);
      root.add(w.steer);
      wheels.push(w);
    }

    spotLeft = new THREE.SpotLight(0xfff0c8, 0, 74, Math.PI / 5, 0.5, 1.2);
    spotLeft.position.set(0.65, 0.78, 2.4);
    spotLeft.target.position.set(0.4, 0.1, 26);
    spotRight = new THREE.SpotLight(0xfff0c8, 0, 74, Math.PI / 5, 0.5, 1.2);
    spotRight.position.set(-0.65, 0.78, 2.4);
    spotRight.target.position.set(-0.4, 0.1, 26);
    bodyGroup.add(spotLeft, spotLeft.target, spotRight, spotRight.target);
  } else if (kind === 'truck') {
    // ---- MASSIVE HEAVY FINNISH SISU TIMBER / CARGO TRUCK ----
    cockpitEye = new THREE.Vector3(0.62, 2.52, 2.18);
    radius = 3.85;
    maxSpeedMs = 24;
    accel = 7.4;

    const sPlane = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 8.8), shadowMat);
    sPlane.rotation.x = -Math.PI / 2;
    sPlane.position.y = 0.04;
    root.add(sPlane);

    // Heavy twin steel frame rails
    const frame = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.34, 7.6), trimBlackMat);
    frame.position.set(0, 0.72, -0.2);
    frame.castShadow = true;
    bodyGroup.add(frame);

    // Tall upright Finnish cab
    const cabLower = new THREE.Mesh(new THREE.BoxGeometry(2.46, 1.38, 2.25), mainPaint);
    cabLower.position.set(0, 1.56, 2.1);
    cabLower.castShadow = true;
    const cabUpper = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.92, 2.02), mainPaint);
    cabUpper.position.set(0, 2.66, 2.0);
    cabUpper.castShadow = true;
    const roofVisor = new THREE.Mesh(new THREE.BoxGeometry(2.44, 0.14, 0.44), trimBlackMat);
    roofVisor.position.set(0, 3.06, 3.06);
    roofVisor.rotation.x = 0.35;
    const ws = new THREE.Mesh(new THREE.PlaneGeometry(2.18, 0.76), glassMat);
    ws.position.set(0, 2.62, 3.02);
    bodyGroup.add(cabLower, cabUpper, roofVisor, ws);

    // Chrome vertical exhaust stacks + roof beacon/horns + wide side mirrors
    for (const s of [-1, 1]) {
      const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.072, 2.6, 10), chromeMat);
      stack.position.set(s * 1.24, 2.28, 0.85);
      const sideGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 0.68), glassMat);
      sideGlass.position.set(s * 1.22, 2.62, 2.12);
      sideGlass.rotation.y = s > 0 ? Math.PI / 2 : -Math.PI / 2;
      const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.46, 0.16), trimBlackMat);
      mirror.position.set(s * 1.48, 2.58, 2.65);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 0.04), chromeMat);
      arm.position.set(s * 1.32, 2.65, 2.65);
      const step = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.56), chromeMat);
      step.position.set(s * 1.26, 0.68, 2.38);
      const flap = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.46, 0.05), trimBlackMat);
      flap.position.set(s * 0.96, 0.42, -3.55);
      bodyGroup.add(stack, sideGlass, mirror, arm, step, flap);
    }

    // Tall grille + chrome bumpers + round amber worklights + taillights
    const grille = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.86, 0.1), trimBlackMat);
    grille.position.set(0, 1.42, 3.24);
    bodyGroup.add(grille);
    for (let gy = -0.3; gy <= 0.3; gy += 0.15) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.035, 0.12), chromeMat);
      slat.position.set(0, 1.42 + gy, 3.25);
      bodyGroup.add(slat);
    }
    for (const s of [-0.95, 0.95]) {
      addRoundHeadlight(bodyGroup, s, 1.05, 3.28, 0.14, chromeMat, headlightMat);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.2, 0.08), brakeMat);
      tl.position.set(s * 0.96, 0.86, -4.02);
      bodyGroup.add(tl);
    }
    addBumperWithOverriders(bodyGroup, 2.52, 0.72, 3.32, chromeMat, trimBlackMat);

    // Timber log flatbed OR enclosed canvas cargo box depending on spawn ID
    const deck = new THREE.Mesh(new THREE.BoxGeometry(2.48, 0.18, 4.95), new THREE.MeshStandardMaterial({ color: 0x5c422a, roughness: 0.86 }));
    deck.position.set(0, 1.0, -1.55);
    bodyGroup.add(deck);
    if (id.includes('sawmill')) {
      const logMat = new THREE.MeshStandardMaterial({ color: 0x9b6b3e, roughness: 0.88 });
      for (const sx of [-1.2, 1.2]) {
        for (const sz of [-0.2, -1.6, -3.0]) {
          const stake = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.65, 0.1), chromeMat);
          stake.position.set(sx, 1.85, sz);
          bodyGroup.add(stake);
        }
      }
      for (let row = 0; row < 3; row++) {
        const count = 4 - (row % 2);
        for (let c = 0; c < count; c++) {
          const log = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 4.85, 8), logMat);
          log.rotation.x = Math.PI / 2;
          log.position.set(-(count - 1) * 0.3 + c * 0.6, 1.38 + row * 0.46, -1.58);
          log.castShadow = true;
          bodyGroup.add(log);
        }
      }
    } else {
      const tarpMat = new THREE.MeshStandardMaterial({ color: 0xe6e0d2, roughness: 0.78 });
      const box = new THREE.Mesh(new THREE.BoxGeometry(2.44, 2.15, 4.85), tarpMat);
      box.position.set(0, 2.15, -1.55);
      box.castShadow = true;
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.48, 0.36, 4.86), new THREE.MeshStandardMaterial({ color: 0x14478e, roughness: 0.5 }));
      stripe.position.set(0, 2.05, -1.55);
      bodyGroup.add(box, stripe);
    }

    addDashboardGauges(bodyGroup, 0.62, 2.22, 2.86, trimBlackMat);
    steeringWheel.position.set(0.62, 2.18, 2.55);
    steeringWheel.rotation.x = -0.65;
    steeringWheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.026, 8, 20), trimBlackMat));
    steeringWheel.add(new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.036, 0.024), chromeMat));
    steeringWheel.add(makeHandsOnWheel(0.22));
    bodyGroup.add(steeringWheel);

    // 6 massive truck wheels (front axle + dual rear bogie axles!)
    for (const [wx, wz] of [
      [1.18, 2.25], [-1.18, 2.25],
      [1.18, -1.15], [-1.18, -1.15],
      [1.18, -2.55], [-1.18, -2.55],
    ]) {
      const w = makeDetailedWheel(0.56, 0.36, tireMat, rimMat, trimBlackMat, chromeMat);
      w.steer.position.set(wx, 0.56, wz);
      root.add(w.steer);
      wheels.push(w);
    }

    spotLeft = new THREE.SpotLight(0xfff0c8, 0, 74, Math.PI / 4.8, 0.55, 1.25);
    spotLeft.position.set(0.9, 1.2, 3.3);
    spotLeft.target.position.set(0.5, 0.1, 28);
    spotRight = new THREE.SpotLight(0xfff0c8, 0, 74, Math.PI / 4.8, 0.55, 1.25);
    spotRight.position.set(-0.9, 1.2, 3.3);
    spotRight.target.position.set(-0.5, 0.1, 28);
    bodyGroup.add(spotLeft, spotLeft.target, spotRight, spotRight.target);
  } else if (kind === 'f1') {
    // ---- ULTRA-FAST SECRET FORMULA 1 OPEN-WHEEL CAR (FORMULA K-94 V10) ----
    cockpitEye = new THREE.Vector3(0, 0.92, -0.18);
    radius = 2.3;
    maxSpeedMs = 74; // ~266 km/h!!
    accel = 31.0;

    const sPlane = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 5.6), shadowMat);
    sPlane.rotation.x = -Math.PI / 2;
    sPlane.position.y = 0.03;
    root.add(sPlane);

    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf4f2ee, roughness: 0.22, metalness: 0.2 });
    const carbonMat = new THREE.MeshStandardMaterial({ color: 0x181a1d, roughness: 0.42, metalness: 0.45 });

    // Low sculpted monocoque + sleek tapered nose cone
    const floorPan = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.08, 3.95), carbonMat);
    floorPan.position.set(0, 0.14, -0.1);
    const tub = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.34, 2.75), mainPaint);
    tub.position.set(0, 0.36, 0.05);
    tub.castShadow = true;
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.2, 1.48), mainPaint);
    nose.position.set(0, 0.29, 1.98);
    nose.rotation.x = 0.09;
    const engineCover = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.46, 1.45), mainPaint);
    engineCover.position.set(0, 0.6, -1.12);
    const airbox = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.32, 0.44), whiteMat);
    airbox.position.set(0, 0.88, -0.58);
    bodyGroup.add(floorPan, tub, nose, engineCover, airbox);

    // Sculpted sidepods + radiator inlets
    for (const s of [-1, 1]) {
      const pod = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.28, 1.72), mainPaint);
      pod.position.set(s * 0.6, 0.32, -0.45);
      const podStripe = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.09, 1.38), whiteMat);
      podStripe.position.set(s * 0.6, 0.34, -0.45);
      const inlet = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.2, 0.08), carbonMat);
      inlet.position.set(s * 0.6, 0.32, 0.42);
      bodyGroup.add(pod, podStripe, inlet);
    }

    // Wide multi-element Front Wing + Tall Rear Aero Wing + Diffuser + Cockpit Halo/Roll Hoop
    const fWing = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.06, 0.44), whiteMat);
    fWing.position.set(0, 0.14, 2.52);
    for (const s of [-1.02, 1.02]) {
      const endp = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.26, 0.56), mainPaint);
      endp.position.set(s, 0.24, 2.48);
      bodyGroup.add(endp);
    }
    const rWingLow = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.05, 0.38), carbonMat);
    rWingLow.position.set(0, 0.62, -2.28);
    const rWingTop = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.08, 0.42), whiteMat);
    rWingTop.position.set(0, 0.94, -2.35);
    for (const s of [-0.58, 0.58]) {
      const rEnd = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.58, 0.52), mainPaint);
      rEnd.position.set(s, 0.78, -2.32);
      bodyGroup.add(rEnd);
    }
    const rainLight = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.09, 0.05), brakeMat);
    rainLight.position.set(0, 0.28, -2.12);
    bodyGroup.add(fWing, rWingLow, rWingTop, rainLight);

    // Formula butterfly steering wheel + driver hands
    steeringWheel.position.set(0, 0.64, 0.28);
    steeringWheel.rotation.x = -0.25;
    steeringWheel.add(new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.03), carbonMat));
    steeringWheel.add(makeHandsOnWheel(0.14, 0));
    bodyGroup.add(steeringWheel);

    // Exposed suspension wishbones + wide F1 racing slicks!
    const goldRim = new THREE.MeshStandardMaterial({ color: 0xd8b44e, metalness: 0.85, roughness: 0.2 });
    for (const [wx, wz, rad, wdt] of [
      [0.98, 1.56, 0.34, 0.36],
      [-0.98, 1.56, 0.34, 0.36],
      [1.02, -1.52, 0.37, 0.46],
      [-1.02, -1.52, 0.37, 0.46],
    ] as const) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.04, 0.08), carbonMat);
      arm.position.set(wx > 0 ? 0.52 : -0.52, 0.32, wz);
      bodyGroup.add(arm);
      const w = makeDetailedWheel(rad, wdt, tireMat, goldRim, trimBlackMat, chromeMat);
      w.steer.position.set(wx, rad, wz);
      root.add(w.steer);
      wheels.push(w);
    }

    spotLeft = new THREE.SpotLight(0xfff4d8, 0, 78, Math.PI / 5, 0.5, 1.2);
    spotLeft.position.set(0, 0.45, 2.5);
    spotLeft.target.position.set(0, 0.1, 28);
    bodyGroup.add(spotLeft, spotLeft.target);
  } else if (kind === 'tractor') {
    // ---- CLASSIC VALMET 502 FINNISH FARM TRACTOR ----
    cockpitEye = new THREE.Vector3(0, 2.28, -0.45);
    radius = 2.0;
    maxSpeedMs = 15;
    accel = 8.2;

    const sPlane = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 4.2), shadowMat);
    sPlane.rotation.x = -Math.PI / 2;
    sPlane.position.y = 0.04;
    root.add(sPlane);

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.48, 3.05), trimBlackMat);
    chassis.position.set(0, 0.88, 0.05);
    chassis.castShadow = true;
    const hood = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.72, 1.75), mainPaint);
    hood.position.set(0, 1.38, 0.78);
    hood.castShadow = true;
    const grille = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.62, 0.12), chromeMat);
    grille.position.set(0, 1.36, 1.66);
    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.45, 10), trimBlackMat);
    exhaust.position.set(0.32, 2.1, 1.15);
    const stackCap = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.05, 0.08, 10), chromeMat);
    stackCap.position.set(0.32, 2.86, 1.15);

    // Tall bright orange-framed glass farm cab!
    const cabBase = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.56, 1.35), mainPaint);
    cabBase.position.set(0, 1.35, -0.78);
    const cabRoof = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.12, 1.42), mainPaint);
    cabRoof.position.set(0, 2.66, -0.78);
    const cabGlass = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.96, 1.28), glassMat);
    cabGlass.position.set(0, 2.12, -0.78);
    for (const sx of [-0.66, 0.66]) {
      for (const sz of [-1.4, -0.16]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.08, 0.08), trimBlackMat);
        post.position.set(sx, 2.12, sz);
        bodyGroup.add(post);
      }
      const fender = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.18, 1.42), mainPaint);
      fender.position.set(sx * 1.38, 1.48, -0.82);
      addRoundHeadlight(bodyGroup, sx * 0.85, 1.38, 1.72, 0.11, chromeMat, headlightMat);
      bodyGroup.add(fender);
    }
    steeringWheel.position.set(0, 1.76, -0.35);
    steeringWheel.rotation.x = -0.75;
    steeringWheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.024, 8, 16), trimBlackMat));
    steeringWheel.add(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.03, 0.02), chromeMat));

    const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.18, 10), new THREE.MeshStandardMaterial({ color: 0xffa500, emissive: 0xff8800, emissiveIntensity: 1.0 }));
    beacon.position.set(0, 2.82, -0.78);
    bodyGroup.add(chassis, hood, grille, exhaust, stackCap, cabBase, cabRoof, cabGlass, steeringWheel, beacon);

    // Huge lugged rear wheels & small steering front wheels!
    const yellowRim = new THREE.MeshStandardMaterial({ color: 0xe5c470, metalness: 0.45, roughness: 0.35 });
    for (const [wx, wz, rad, wdt] of [
      [0.72, 1.32, 0.42, 0.24], [-0.72, 1.32, 0.42, 0.24],
      [0.92, -0.82, 0.78, 0.44], [-0.92, -0.82, 0.78, 0.44],
    ] as const) {
      const w = makeDetailedWheel(rad, wdt, tireMat, yellowRim, trimBlackMat, chromeMat);
      w.steer.position.set(wx, rad, wz);
      root.add(w.steer);
      wheels.push(w);
    }
  } else {
    // ---- SUPER-DETAILED CLASSIC, RALLY, PICKUP, CABRIO, GTI HATCH, SATSUMA, RUSCKO & SVOBODA ----
    const isWagon = kind === 'ruscko';
    const isSvoboda = kind === 'svoboda';
    const isPickup = kind === 'pickup';
    const isCabrio = kind === 'cabrio';
    const isManta = kind === 'manta';
    const isHatch = kind === 'hatch';
    const isCorris = kind === 'corris';
    cockpitEye = new THREE.Vector3(0.36, isWagon ? 1.36 : isPickup ? 1.48 : 1.32, -0.02);
    radius = isWagon || isPickup ? 2.28 : 2.15;
    maxSpeedMs =
      kind === 'rusty' ? 24
      : isWagon ? 28
      : isSvoboda ? 30
      : isCorris ? 32
      : isPickup ? 31
      : isCabrio ? 36
      : isHatch ? 37
      : isManta ? 41
      : kind === 'satsuma' ? 35
      : 33;
    accel =
      kind === 'rusty' ? 9.5
      : isWagon ? 10.6
      : isSvoboda ? 11.4
      : isCorris ? 12.2
      : isPickup ? 12.4
      : isCabrio ? 14.2
      : isHatch ? 14.8
      : isManta ? 16.5
      : kind === 'satsuma' ? 13.5
      : 12.8;

    const sPlane = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 4.9), shadowMat);
    sPlane.rotation.x = -Math.PI / 2;
    sPlane.position.y = 0.04;
    root.add(sPlane);

    const chassisBase = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.22, 3.84), trimBlackMat);
    chassisBase.position.set(0, 0.42, 0);
    chassisBase.castShadow = true;
    const lowerBodyMat: THREE.Material | THREE.Material[] = satsumaPanelMats
      ? [
          satsumaPanelMats.left,
          satsumaPanelMats.right,
          mainPaint,
          mainPaint,
          satsumaPanelMats.front,
          satsumaPanelMats.rear,
        ]
      : mainPaint;
    const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.54, 3.88), lowerBodyMat);
    lowerBody.position.set(0, isPickup ? 0.84 : 0.72, 0);
    lowerBody.castShadow = true;
    lowerBody.receiveShadow = true;
    const roofMat: THREE.Material | THREE.Material[] = satsumaPanelMats
      ? [mainPaint, mainPaint, satsumaPanelMats.roof, mainPaint, mainPaint, mainPaint]
      : mainPaint;
    const roofLen = isWagon ? 2.68 : isPickup ? 1.15 : isHatch ? 2.25 : 2.02;
    const roofZ = isWagon ? -0.66 : isPickup ? 0.12 : isHatch ? -0.45 : -0.34;
    const cabinRoof = new THREE.Mesh(
      new THREE.BoxGeometry(1.52, 0.095, roofLen),
      roofMat
    );
    cabinRoof.position.set(0, isPickup ? 1.68 : 1.54, roofZ);
    cabinRoof.castShadow = true;
    cabinRoof.visible = !isCabrio;
    bodyGroup.add(chassisBase, lowerBody, cabinRoof);
    // Retro roof cargo box & wood paneling accent on Ruscko 1962 Wagon
    if (kind === 'ruscko') {
      const woodMat = new THREE.MeshStandardMaterial({ color: 0x7c5332, roughness: 0.72 });
      for (const sx of [-0.88, 0.88]) {
        const panel = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.34, 2.6), woodMat);
        panel.position.set(sx, 0.74, -0.35);
        bodyGroup.add(panel);
      }
      const rearDoor = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.56, 0.06), mainPaint);
      rearDoor.position.set(0, 1.24, -1.94);
      bodyGroup.add(rearDoor);
    }
    if (kind === 'svoboda') {
      const tealBand = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.14, 3.92), new THREE.MeshStandardMaterial({ color: 0x2f7d86, roughness: 0.35 }));
      tealBand.position.set(0, 0.68, 0);
      bodyGroup.add(tealBand);
    }
    if (isCorris) {
      const redTrim = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.09, 3.92), new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.38 }));
      redTrim.position.set(0, 0.68, 0);
      bodyGroup.add(redTrim);
    }
    if (isManta) {
      const rallyYellow = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.28, metalness: 0.2 });
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.03, 3.8), rallyYellow);
      stripe.position.set(0, 1.59, -0.34);
      const wing = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.06, 0.28), trimBlackMat);
      wing.position.set(0, 1.18, -1.84);
      const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, 0.18), trimBlackMat);
      wingL.position.set(-0.56, 1.06, -1.84);
      const wingR = wingL.clone();
      wingR.position.x = 0.56;
      bodyGroup.add(stripe, wing, wingL, wingR);
    }
    if (isPickup) {
      const bedMat = new THREE.MeshStandardMaterial({ color: 0x5c3e24, roughness: 0.85 });
      const bed = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.08, 1.48), bedMat);
      bed.position.set(0, 1.12, -1.16);
      const rollBar = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.55, 0.08), chromeMat);
      rollBar.position.set(0, 1.4, -0.52);
      const bullBar = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.38, 0.09), trimBlackMat);
      bullBar.position.set(0, 0.78, 2.08);
      bodyGroup.add(bed, rollBar, bullBar);
    }
    if (isHatch) {
      const redLine = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.045, 0.06), new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.35 }));
      redLine.position.set(0, 0.74, 1.98);
      const rearSpoiler = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.07, 0.2), trimBlackMat);
      rearSpoiler.position.set(0, 1.56, -1.56);
      bodyGroup.add(redLine, rearSpoiler);
    }
    if (isCabrio) {
      const wsTop = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.06, 0.09), chromeMat);
      wsTop.position.set(0, 1.52, 0.52);
      const foldTop = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.16, 0.42), trimBlackMat);
      foldTop.position.set(0, 1.06, -1.48);
      bodyGroup.add(wsTop, foldTop);
    }

    // Interior contoured seats with headrests, dashboard with round dials, console, shifter, rear-view mirror
    const dash = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.26, 0.38), interiorMat);
    dash.position.set(0, 1.02, 0.54);
    bodyGroup.add(dash);
    addDashboardGauges(bodyGroup, 0.36, 1.04, 0.34, trimBlackMat);
    addShifterAndHandbrake(bodyGroup, 0.58, 0.14, trimBlackMat, chromeMat);

    const rvMirror = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.055, 0.03), trimBlackMat);
    rvMirror.position.set(0, 1.43, 0.5);
    bodyGroup.add(rvMirror);

    for (const sx of [-0.36, 0.36]) {
      const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.48), seatMat);
      cushion.position.set(sx, 0.65, -0.05);
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.5, 0.12), seatMat);
      back.position.set(sx, 0.94, -0.24);
      back.rotation.x = -0.14;
      const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.09), seatMat);
      headrest.position.set(sx, 1.25, -0.28);
      bodyGroup.add(cushion, back, headrest);
    }
    const rearBench = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.42, 0.44), seatMat);
    rearBench.position.set(0, 0.85, -1.0);
    bodyGroup.add(rearBench);

    // Steering wheel + column + 3D HANDS
    steeringWheel.position.set(0.36, 1.11, 0.3);
    steeringWheel.rotation.x = -0.35;
    steeringWheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.021, 8, 20), trimBlackMat));
    steeringWheel.add(new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.03, 0.022), chromeMat));
    steeringWheel.add(new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.15, 0.02), chromeMat));
    steeringWheel.add(makeHandsOnWheel(0.165));
    bodyGroup.add(steeringWheel);

    // Windows, pillars, chrome drip rails, wing mirrors, handles, wipers, mudflaps & fuel cap
    const ws = new THREE.Mesh(new THREE.PlaneGeometry(1.44, 0.66), glassMat);
    ws.position.set(0, 1.26, 0.68);
    ws.rotation.x = -0.58;
    const rg = new THREE.Mesh(new THREE.PlaneGeometry(1.42, 0.6), glassMat);
    rg.position.set(0, 1.28, -1.46);
    rg.rotation.y = Math.PI;
    rg.rotation.x = -0.45;
    bodyGroup.add(ws, rg);
    for (const wx of [-0.34, 0.28]) {
      const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.022, 0.02), trimBlackMat);
      wiper.position.set(wx, 1.0, 0.84);
      wiper.rotation.z = 0.12;
      bodyGroup.add(wiper);
    }
    const fuelCap = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.02, 12), chromeMat);
    fuelCap.rotation.z = Math.PI / 2;
    fuelCap.position.set(-0.875, 0.82, -1.32);
    bodyGroup.add(fuelCap);

    for (const s of [-1, 1]) {
      const sg = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.52), glassMat);
      sg.position.set(s * 0.75, 1.28, -0.34);
      sg.rotation.y = s > 0 ? Math.PI / 2 : -Math.PI / 2;
      const aP = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.62, 0.09), mainPaint);
      aP.position.set(s * 0.72, 1.27, 0.62);
      aP.rotation.x = -0.52;
      const bP = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.54, 0.08), trimBlackMat);
      bP.position.set(s * 0.74, 1.27, -0.32);
      const cP = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.6, 0.14), mainPaint);
      cP.position.set(s * 0.71, 1.27, -1.36);
      cP.rotation.x = 0.42;
      const sideStrip = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.045, 3.82), chromeMat);
      sideStrip.position.set(s * 0.875, 0.74, 0);
      const mudflap = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.03), trimBlackMat);
      mudflap.position.set(s * 0.78, 0.24, -1.62);
      bodyGroup.add(sg, aP, bP, cP, sideStrip, mudflap);
      addWingMirror(bodyGroup, s as -1 | 1, s * 0.76, 1.07, 0.46, chromeMat, glassMat);
      addDoorHandle(bodyGroup, s * 0.885, 0.88, -0.18, chromeMat);
    }

    // Rich detailed engine bay visible when opening the hood (O)!
    const engineMat = new THREE.MeshStandardMaterial({ color: 0x5c6268, metalness: 0.7, roughness: 0.42 });
    const bay = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.14, 1.15), trimBlackMat);
    bay.position.set(0, 0.85, 1.25);
    const block = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.24, 0.62), engineMat);
    block.position.set(0, 0.94, 1.26);
    const valve = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.1, 0.54),
      new THREE.MeshStandardMaterial({ color: kind === 'rusty' ? 0x6e4b38 : 0x1f5f8f, roughness: 0.42 })
    );
    valve.position.set(0, 1.08, 1.26);
    const airCleaner = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.18, 0.08, 16),
      new THREE.MeshStandardMaterial({ color: kind === 'rusty' ? 0x70513b : 0xd9731a, roughness: 0.4 })
    );
    airCleaner.position.set(-0.14, 1.15, 1.22);
    const radiator = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.34, 0.09), trimBlackMat);
    radiator.position.set(0, 0.96, 1.72);
    const battery = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.18), trimBlackMat);
    battery.position.set(0.46, 0.98, 1.48);
    const batCap = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.04, 8), new THREE.MeshStandardMaterial({ color: 0xcc2222 }));
    batCap.position.set(0.4, 1.1, 1.48);
    const washerBottle = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.2, 10), new THREE.MeshStandardMaterial({ color: 0xe6eef2, roughness: 0.3 }));
    washerBottle.position.set(-0.48, 0.98, 1.54);
    const altMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.14, 12), chromeMat);
    altMesh.rotation.z = Math.PI / 2;
    altMesh.position.set(-0.28, 0.98, 1.44);
    const turboMesh = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.04, 8, 14), new THREE.MeshStandardMaterial({ color: 0xc43e2d, metalness: 0.65, roughness: 0.3 }));
    turboMesh.position.set(0.28, 1.04, 1.34);
    const plugsBar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, 0.44), new THREE.MeshStandardMaterial({ color: 0xeeeeee }));
    plugsBar.position.set(0.14, 1.14, 1.26);
    bodyGroup.add(bay, block, valve, airCleaner, radiator, battery, batCap, washerBottle, altMesh, turboMesh, plugsBar);
    if (kind === 'satsuma') {
      satsumaPartMeshes.radiator = radiator;
      satsumaPartMeshes.battery = battery;
      satsumaPartMeshes.carburetor = airCleaner;
      satsumaPartMeshes.alternator = altMesh;
      satsumaPartMeshes.turbo_charger = turboMesh;
      satsumaPartMeshes.spark_plugs = plugsBar;
      turboMesh.visible = false;
    } else {
      turboMesh.visible = false;
    }

    hoodPivot = new THREE.Group();
    hoodPivot.position.set(0, 1.0, 0.72);
    const hoodMat: THREE.Material | THREE.Material[] = satsumaPanelMats
      ? [mainPaint, mainPaint, satsumaPanelMats.hood, mainPaint, mainPaint, mainPaint]
      : mainPaint;
    const hoodPanel = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.06, 1.2), hoodMat);
    hoodPanel.position.set(0, 0, 0.6);
    hoodPanel.castShadow = true;
    const hoodLine = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.015, 1.12), chromeMat);
    hoodLine.position.set(0, 0.036, 0.6);
    hoodPivot.add(hoodPanel, hoodLine);
    bodyGroup.add(hoodPivot);

    // Slatted radiator grille, recessed round headlights + chrome bezels + amber blinkers + rear reverse lights
    const grille = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.29, 0.08), trimBlackMat);
    grille.position.set(0, 0.74, 1.94);
    bodyGroup.add(grille);
    for (let gy = -0.09; gy <= 0.09; gy += 0.06) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.018, 0.1), chromeMat);
      slat.position.set(0, 0.74 + gy, 1.95);
      bodyGroup.add(slat);
    }
    for (const s of [-0.6, 0.6]) {
      addRoundHeadlight(bodyGroup, s, 0.76, 1.97, 0.12, chromeMat, headlightMat);
      const blk = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.075, 0.06), blinkerMat);
      blk.position.set(s * 0.96, 0.57, 1.95);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.06), brakeMat);
      tl.position.set(s, 0.78, -1.94);
      const rv = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.13, 0.065), reverseMat);
      rv.position.set(s * 0.64, 0.78, -1.94);
      bodyGroup.add(blk, tl, rv);
    }
    addBumperWithOverriders(bodyGroup, 1.82, 0.48, 2.02, chromeMat, trimBlackMat);
    addBumperWithOverriders(bodyGroup, 1.82, 0.48, -2.02, chromeMat, trimBlackMat);

    const plateMat = new THREE.MeshStandardMaterial({ map: texPack.licensePlate, roughness: 0.45 });
    const pf = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.13, 0.02), plateMat);
    pf.position.set(0, 0.44, 2.11);
    const pr = pf.clone();
    pr.position.set(0, 0.62, -1.96);
    bodyGroup.add(pf, pr);

    if (kind === 'kallio') {
      stockExhaustMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.42, 10), engineMat);
      stockExhaustMesh.rotation.x = Math.PI / 2;
      stockExhaustMesh.position.set(-0.48, 0.32, -2.02);
      bodyGroup.add(stockExhaustMesh);

      sportExhaustMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.064, 0.52, 14), chromeMat);
      sportExhaustMesh.rotation.x = Math.PI / 2;
      sportExhaustMesh.position.set(-0.48, 0.32, -2.06);
      sportExhaustMesh.visible = false;
      bodyGroup.add(sportExhaustMesh);

      roofRackGroup = new THREE.Group();
      roofRackGroup.visible = false;
      const woodMat = new THREE.MeshStandardMaterial({ color: 0xa67442, roughness: 0.72 });
      for (const sx of [-0.56, 0.56]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 1.56), chromeMat);
        rail.position.set(sx, 1.66, -0.34);
        roofRackGroup.add(rail);
      }
      for (let i = 0; i < 6; i++) {
        const slat = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.03, 0.1), woodMat);
        slat.position.set(0, 1.68, -0.95 + i * 0.24);
        roofRackGroup.add(slat);
      }
      bodyGroup.add(roofRackGroup);

      rallyLightsGroup = new THREE.Group();
      rallyLightsGroup.visible = false;
      const amberMat = new THREE.MeshStandardMaterial({ color: 0xffc845, emissive: 0xffaa18, emissiveIntensity: 0.55 });
      for (const sx of [-0.26, 0.26]) {
        const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.105, 0.1, 14), trimBlackMat);
        pod.rotation.x = Math.PI / 2;
        pod.position.set(sx, 0.62, 2.04);
        const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.04, 14), amberMat);
        lens.rotation.x = Math.PI / 2;
        lens.position.set(sx, 0.62, 2.095);
        rallyLightsGroup.add(pod, lens);
      }
      bodyGroup.add(rallyLightsGroup);
    }

    for (const [wx, wz] of [
      [0.84, 1.24], [-0.84, 1.24], [0.84, -1.24], [-0.84, -1.24],
    ]) {
      const w = makeDetailedWheel(0.35, 0.25, tireMat, rimMat, trimBlackMat, chromeMat);
      w.steer.position.set(wx, 0.35, wz);
      root.add(w.steer);
      wheels.push(w);
    }

    spotLeft = new THREE.SpotLight(0xfff0c8, 0, 58, Math.PI / 5.2, 0.55, 1.3);
    spotLeft.position.set(0.58, 0.8, 1.95);
    spotLeft.target.position.set(0.4, 0.1, 22);
    spotRight = new THREE.SpotLight(0xfff0c8, 0, 58, Math.PI / 5.2, 0.55, 1.3);
    spotRight.position.set(-0.58, 0.8, 1.95);
    spotRight.target.position.set(-0.4, 0.1, 22);
    bodyGroup.add(spotLeft, spotLeft.target, spotRight, spotRight.target);
  }

  // ---- UNIVERSAL W12 TWIN-TURBO ENGINE (~400 HP, fits EVERY car in the game!) ----
  const w12Group = new THREE.Group();
  const w12BlockMat = new THREE.MeshStandardMaterial({ color: 0xbac2cb, metalness: 0.82, roughness: 0.24 });
  const w12RedMat = new THREE.MeshStandardMaterial({ color: 0xc82626, metalness: 0.45, roughness: 0.3 });
  const w12ChromeMat = new THREE.MeshStandardMaterial({ color: 0xe6ebf0, metalness: 0.94, roughness: 0.14 });
  const w12Base = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.36, 0.86), w12BlockMat);
  w12Base.position.set(0, 0, 0);
  w12Group.add(w12Base);
  for (const bank of [-1, 1]) {
    const valve = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.82), w12RedMat);
    valve.position.set(bank * 0.24, 0.22, 0);
    valve.rotation.z = -bank * 0.26;
    w12Group.add(valve);
    for (let k = 0; k < 6; k++) {
      const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.032, 0.16, 8), w12ChromeMat);
      stack.position.set(bank * 0.14, 0.31, -0.32 + k * 0.128);
      w12Group.add(stack);
    }
  }
  const w12Z = kind === 'truck' ? 2.6 : kind === 'hayosiko' ? 1.5 : kind === 'f1' ? -0.45 : kind === 'moped' ? 0.0 : 1.25;
  const w12Y = kind === 'truck' ? 1.45 : kind === 'hayosiko' ? 0.92 : kind === 'f1' ? 0.48 : kind === 'moped' ? 0.46 : 0.78;
  w12Group.position.set(0, w12Y, w12Z);
  if (kind === 'moped') w12Group.scale.setScalar(0.55);
  w12Group.visible = false;
  bodyGroup.add(w12Group);

  // ---- UNIVERSAL SPECIAL RACING PATTERN (Flush painted decals — ZERO floating sticks!) ----
  const liveryGroup = new THREE.Group();
  const stripeW = new THREE.MeshStandardMaterial({ color: 0xf7f5ef, roughness: 0.28, metalness: 0.15, polygonOffset: true, polygonOffsetFactor: -1 });
  const stripeG = new THREE.MeshStandardMaterial({ color: 0xf0b92b, roughness: 0.3, metalness: 0.45, polygonOffset: true, polygonOffsetFactor: -1 });
  const roundelMat = new THREE.MeshStandardMaterial({
    map: (() => {
      const c = document.createElement('canvas');
      c.width = 128;
      c.height = 128;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#f5f2ea';
      ctx.beginPath();
      ctx.arc(64, 64, 60, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 8;
      ctx.strokeStyle = '#c82424';
      ctx.stroke();
      ctx.fillStyle = '#181a1f';
      ctx.font = 'bold 58px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('74', 64, 68);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      return t;
    })(),
    roughness: 0.32,
  });

  if (kind !== 'moped' && kind !== 'tractor') {
    const sideX = kind === 'truck' ? 1.24 : kind === 'hayosiko' ? 0.99 : kind === 'f1' ? 0.46 : 0.89;
    const sideY = kind === 'truck' ? 1.65 : kind === 'hayosiko' ? 1.05 : kind === 'f1' ? 0.42 : 0.72;
    const lenZ = kind === 'truck' ? 4.4 : kind === 'hayosiko' ? 4.1 : kind === 'ferndale' ? 4.2 : 3.82;
    const accentBand = new THREE.Mesh(new THREE.BoxGeometry(sideX * 2 + 0.015, 0.11, lenZ * 0.96), stripeG);
    accentBand.position.set(0, sideY - 0.12, 0);
    liveryGroup.add(accentBand);
    // Flush roof stripes seated right ON top of the roof panel (never hovering in the air!)
    if (kind !== 'f1' && kind !== 'truck' && kind !== 'hayosiko') {
      for (const ox of [-0.15, 0.15]) {
        const roofSt = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.008, kind === 'ruscko' ? 2.6 : 1.94), stripeW);
        roofSt.position.set(ox, 1.592, kind === 'ruscko' ? -0.66 : -0.34);
        liveryGroup.add(roofSt);
      }
      if (hoodPivot) {
        for (const ox of [-0.15, 0.15]) {
          const hoodSt = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.008, 1.14), stripeW);
          hoodSt.position.set(ox, 0.036, 0.6);
          liveryGroup.add(hoodSt);
        }
      }
    }
    for (const sx of [-1, 1]) {
      const disc = new THREE.Mesh(new THREE.CircleGeometry(0.29, 18), roundelMat);
      disc.position.set(sx * (sideX + 0.018), sideY + 0.04, -0.08);
      disc.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
      liveryGroup.add(disc);
    }
  }
  liveryGroup.visible = false;
  bodyGroup.add(liveryGroup);

  // ---- UNIVERSAL HIGH-GRIP TIRE RED RACING RINGS (50 mk!) ----
  const gripRingMeshes: THREE.Mesh[] = [];
  const gripRingMat = new THREE.MeshStandardMaterial({ color: 0xe62b2b, emissive: 0x550808, emissiveIntensity: 0.25, roughness: 0.35 });
  const rTire = kind === 'truck' ? 0.48 : kind === 'moped' ? 0.25 : kind === 'f1' ? 0.28 : kind === 'tractor' ? 0.36 : 0.31;
  wheels.forEach((w) => {
    for (const side of [-1, 1]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(rTire, 0.018, 6, 20), gripRingMat);
      ring.rotation.y = Math.PI / 2;
      ring.position.x = side * (kind === 'truck' ? 0.22 : 0.13);
      ring.visible = false;
      w.spin.add(ring);
      gripRingMeshes.push(ring);
    }
  });

  // ---- UNIVERSAL GT WHEELS (forged gold 5-spoke deep-dish rims + low-profile red stripe!) ----
  const gtWheelMeshes: THREE.Object3D[] = [];
  const gtGoldMat = new THREE.MeshStandardMaterial({ color: 0xd9a73a, metalness: 0.88, roughness: 0.18 });
  const gtDishMat = new THREE.MeshStandardMaterial({ color: 0xe6ecf2, metalness: 0.94, roughness: 0.12 });
  wheels.forEach((w, idx) => {
    const rw = kind === 'tractor' && idx >= 2 ? 0.48 : kind === 'truck' ? 0.32 : 0.22;
    const xOff = kind === 'truck' ? 0.23 : kind === 'tractor' && idx >= 2 ? 0.23 : 0.135;
    const face = new THREE.Group();
    const outerLip = new THREE.Mesh(new THREE.TorusGeometry(rw, 0.022, 8, 20), gtDishMat);
    outerLip.rotation.y = Math.PI / 2;
    outerLip.position.x = idx % 2 === 0 ? xOff : -xOff;
    face.add(outerLip);
    for (let sp = 0; sp < 5; sp++) {
      const a = (sp / 5) * Math.PI * 2;
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.026, rw * 1.0, 0.042), gtGoldMat);
      spoke.position.set(idx % 2 === 0 ? xOff - 0.015 : -xOff + 0.015, Math.sin(a) * rw * 0.44, Math.cos(a) * rw * 0.44);
      spoke.rotation.x = a;
      face.add(spoke);
    }
    face.visible = false;
    w.spin.add(face);
    gtWheelMeshes.push(face);
  });

  // ---- UNIVERSAL GT STEERING WHEEL (sport suede rim, brushed aluminum spokes & red 12 o'clock marker!) ----
  const gtSteeringGroup = new THREE.Group();
  const gtRedMat = new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.45 });
  const gtRim = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.026, 10, 22), new THREE.MeshStandardMaterial({ color: 0x16181c, roughness: 0.92 }));
  const gtTopMarker = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.055, 0.06), gtRedMat);
  gtTopMarker.position.set(0, 0.165, 0);
  const gtSpoke = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.036, 0.02), gtDishMat);
  const gtHorn = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 12), gtRedMat);
  gtHorn.rotation.x = Math.PI / 2;
  gtSteeringGroup.add(gtRim, gtTopMarker, gtSpoke, gtHorn);
  gtSteeringGroup.visible = false;
  steeringWheel.add(gtSteeringGroup);

  // ---- UNIVERSAL GT SKIN (aggressive rear GT wing spoiler + metallic crimson/gold GT stripes!) ----
  const gtSkinGroup = new THREE.Group();
  const gtSkinMat = new THREE.MeshPhysicalMaterial({ color: 0x11151a, metalness: 0.65, roughness: 0.22, clearcoat: 1.0 });
  if (kind !== 'moped' && kind !== 'tractor' && kind !== 'f1') {
    const wingY = kind === 'truck' ? 2.55 : kind === 'hayosiko' ? 2.25 : 1.08;
    const wingZ = kind === 'truck' ? -3.4 : kind === 'hayosiko' ? -2.18 : -1.86;
    const wingW = kind === 'truck' ? 2.2 : kind === 'hayosiko' ? 1.78 : 1.66;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(wingW, 0.05, 0.28), gtSkinMat);
    blade.position.set(0, wingY + 0.18, wingZ);
    blade.rotation.x = 0.14;
    for (const sx of [-wingW * 0.3, wingW * 0.3]) {
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.2, 0.16), gtSkinMat);
      pylon.position.set(sx, wingY + 0.08, wingZ + 0.02);
      gtSkinGroup.add(pylon);
    }
    const gtSideStripe = new THREE.Mesh(new THREE.BoxGeometry(kind === 'truck' ? 2.48 : kind === 'hayosiko' ? 1.98 : 1.8, 0.075, kind === 'truck' ? 4.8 : 3.72), gtRedMat);
    gtSideStripe.position.set(0, kind === 'truck' ? 1.38 : 0.62, 0);
    gtSkinGroup.add(blade, gtSideStripe);
  }
  gtSkinGroup.visible = false;
  bodyGroup.add(gtSkinGroup);

  if (spotLeft) spotLeft.visible = false;
  if (spotRight) spotRight.visible = false;

  return {
    id,
    name,
    kind,
    root,
    bodyGroup,
    paintMaterials,
    steeringWheel,
    hoodPivot,
    wheels,
    spotLeft,
    spotRight,
    headlightMat,
    brakeMat,
    roofRackGroup,
    rallyLightsGroup,
    sportExhaustMesh,
    stockExhaustMesh,
    cockpitEye,
    radius,
    maxSpeedMs,
    accel,
    setPaint: (paintId: string) => {
      const sw = PAINT_SWATCHES.find((p) => p.id === paintId) ?? PAINT_SWATCHES[0];
      satsumaCurrentColorHex = sw.hex;
      if (satsumaPanelMats && satsumaSkinEnabled && satsumaUsingCustomSkin) {
        mainPaint.color.set(sw.hex);
        Object.values(satsumaPanelMats).forEach((m) => m.color.set('#ffffff'));
      } else {
        paintMaterials.forEach((m) => m.color.set(sw.hex));
      }
    },
    setSkinEnabled: (enabled: boolean) => {
      if (!isSatsuma) return;
      satsumaSkinEnabled = enabled;
      applySatsumaSkinMaps();
    },
    setSkinUrl: (url: string | null) => {
      if (!isSatsuma) return;
      loadSkinForSatsuma(url);
    },
    setInstalledParts: (parts: PartId[]) => {
      if (roofRackGroup) roofRackGroup.visible = parts.includes('roof_rack');
      if (rallyLightsGroup) rallyLightsGroup.visible = parts.includes('rally_lights');
      if (sportExhaustMesh && stockExhaustMesh) {
        const hs = parts.includes('sport_exhaust');
        sportExhaustMesh.visible = hs;
        stockExhaustMesh.visible = !hs;
      }
    },
    setSatsumaParts: (parts: SatsumaPartId[]) => {
      if (kind !== 'satsuma') return;
      (Object.keys(satsumaPartMeshes) as SatsumaPartId[]).forEach((pid) => {
        const m = satsumaPartMeshes[pid];
        if (m) m.visible = parts.includes(pid);
      });
    },
    setW12: (enabled: boolean) => {
      w12Group.visible = enabled;
    },
    setGripTires: (enabled: boolean) => {
      gripRingMeshes.forEach((m) => {
        m.visible = enabled;
      });
    },
    setRaceLivery: (enabled: boolean) => {
      liveryGroup.visible = enabled;
    },
    setGtWheels: (enabled: boolean) => {
      gtWheelMeshes.forEach((m) => {
        m.visible = enabled;
      });
    },
    setGtSteering: (enabled: boolean) => {
      gtSteeringGroup.visible = enabled;
    },
    setGtSkin: (enabled: boolean) => {
      gtSkinGroup.visible = enabled;
    },
    setHeadlights: (on: boolean) => {
      headlightMat.emissiveIntensity = on ? 2.8 : 0.2;
      if (spotLeft) {
        spotLeft.visible = on;
        spotLeft.intensity = on ? 7.2 : 0;
      }
      if (spotRight) {
        spotRight.visible = on;
        spotRight.intensity = on ? 7.2 : 0;
      }
    },
    setBraking: (on: boolean) => {
      brakeMat.emissiveIntensity = on ? 2.4 : 0.12;
    },
    updateVisuals: (dt, steerAngle, wheelSpin, pitch, roll, hoodOpen) => {
      if (kind === 'moped') {
        wheels[0].steer.rotation.y = steerAngle;
        wheels[0].spin.rotation.x = wheelSpin;
        wheels[1].spin.rotation.x = wheelSpin;
        steeringWheel.rotation.y = steerAngle;
        bodyGroup.rotation.z = -steerAngle * 0.42;
        bodyGroup.rotation.x = pitch * 0.8;
      } else {
        wheels[0].steer.rotation.y = steerAngle;
        wheels[1].steer.rotation.y = steerAngle;
        for (let i = 0; i < wheels.length; i++) wheels[i].spin.rotation.x = wheelSpin;
        steeringWheel.rotation.z = -steerAngle * 2.5;
        bodyGroup.rotation.x = pitch;
        bodyGroup.rotation.z = roll;
        if (hoodPivot) {
          currentHoodAngle = THREE.MathUtils.damp(currentHoodAngle, hoodOpen ? -0.92 : 0, 7, dt);
          hoodPivot.rotation.x = currentHoodAngle;
        }
      }
    },
  };
}

// Detailed Classic Finnish Outboard Motor Boat ("Terhi 410")!
export function createMotorBoat(): MotorBoatRig {
  const root = new THREE.Group();
  const hull = new THREE.Group();
  root.add(hull);

  const whiteMat = new THREE.MeshPhysicalMaterial({ color: 0xf2eee4, roughness: 0.28, clearcoat: 0.65 });
  const redStripeMat = new THREE.MeshStandardMaterial({ color: 0xa83226, roughness: 0.35 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x9b6b3e, roughness: 0.72 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x1e2226, roughness: 0.7 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0xd0d4da, metalness: 0.85, roughness: 0.22 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x6ea6c4, transparent: true, opacity: 0.48, roughness: 0.08 });
  const motorMat = new THREE.MeshStandardMaterial({ color: 0x224c7a, roughness: 0.32, metalness: 0.4 });

  // Outer boat shell + pointed bow
  const deck = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.52, 3.6), whiteMat);
  deck.position.set(0, 0.26, -0.35);
  deck.castShadow = true;
  const bow = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 1.32, 1.45, 4), whiteMat);
  bow.rotation.y = Math.PI / 4;
  bow.rotation.x = Math.PI / 2;
  bow.scale.set(1.0, 0.42, 1.0);
  bow.position.set(0, 0.32, 2.05);
  const gunwaleStripe = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.12, 3.62), redStripeMat);
  gunwaleStripe.position.set(0, 0.46, -0.35);
  // Dark recessed interior cockpit
  const floor = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.12, 3.1), woodMat);
  floor.position.set(0, 0.22, -0.32);
  // Side gunwales framing cockpit
  for (const sx of [-0.88, 0.88]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.28, 3.6), whiteMat);
    rail.position.set(sx, 0.56, -0.35);
    hull.add(rail);
  }
  const benchMid = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.09, 0.46), woodMat);
  benchMid.position.set(0, 0.42, 0.1);
  const benchRear = benchMid.clone();
  benchRear.position.z = -1.25;
  const consoleBox = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.62, 0.42), whiteMat);
  consoleBox.position.set(0.32, 0.62, 0.62);
  const ws = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.4, 0.04), glassMat);
  ws.position.set(0, 0.94, 0.84);
  ws.rotation.x = -0.38;
  const wsFrame = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.04, 0.06), metalMat);
  wsFrame.position.set(0, 1.12, 0.76);
  const bowCleat = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.08), metalMat);
  bowCleat.position.set(0, 0.62, 2.38);
  hull.add(deck, bow, gunwaleStripe, floor, benchMid, benchRear, consoleBox, ws, wsFrame, bowCleat);

  // Steering wheel + skipper hands
  const steeringWheel = new THREE.Group();
  steeringWheel.position.set(0.32, 0.84, 0.36);
  steeringWheel.rotation.x = -0.32;
  steeringWheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.02, 8, 16), trimMat));
  steeringWheel.add(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.025, 0.02), metalMat));
  steeringWheel.add(makeHandsOnWheel(0.16));
  hull.add(steeringWheel);

  // Outboard motor pivoting at stern + spinning propeller
  const outboard = new THREE.Group();
  outboard.position.set(0, 0.54, -2.2);
  const cowl = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.36, 0.48), motorMat);
  cowl.position.set(0, 0.28, -0.06);
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.68, 0.14), metalMat);
  shaft.position.set(0, -0.2, -0.06);
  const propeller = new THREE.Group();
  propeller.position.set(0, -0.48, -0.18);
  for (let i = 0; i < 3; i++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.16, 0.02), metalMat);
    blade.rotation.z = (i / 3) * Math.PI * 2;
    blade.position.set(Math.sin((i / 3) * Math.PI * 2) * 0.06, Math.cos((i / 3) * Math.PI * 2) * 0.06, 0);
    propeller.add(blade);
  }
  outboard.add(cowl, shaft, propeller);
  hull.add(outboard);

  return {
    root,
    hull,
    propeller,
    outboard,
    steeringWheel,
    cockpitEye: new THREE.Vector3(0.32, 1.38, -0.15),
    update: (dt, steerAngle, throttle, elapsed) => {
      outboard.rotation.y = -steerAngle * 0.7;
      steeringWheel.rotation.z = -steerAngle * 2.1;
      propeller.rotation.z += dt * (4 + Math.abs(throttle) * 24);
      hull.rotation.z = Math.sin(elapsed * 1.45) * 0.035 - steerAngle * 0.08 * Math.abs(throttle);
      hull.rotation.x = Math.sin(elapsed * 1.1) * 0.025 - throttle * 0.06;
    },
  };
}

// Detailed green boxy FITTAN (cousin's drunk-driving dirt road menace!)
export function createFittanCar(): THREE.Group {
  const g = new THREE.Group();
  const greenMat = new THREE.MeshStandardMaterial({ color: '#3f7d40', roughness: 0.4, metalness: 0.25 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1b1e20, roughness: 0.88 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x26353d, roughness: 0.15 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd0d4da, metalness: 0.88, roughness: 0.2 });
  const hlMat = new THREE.MeshStandardMaterial({ color: 0xfff3b8, emissive: 0xffd24d, emissiveIntensity: 1.6 });
  const tlMat = new THREE.MeshStandardMaterial({ color: 0xcc2222, emissive: 0xcc1111, emissiveIntensity: 0.9 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.56, 3.15), greenMat);
  body.position.y = 0.62;
  body.castShadow = true;
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.56, 1.8), greenMat);
  cab.position.set(0, 1.15, -0.1);
  cab.castShadow = true;
  const glass = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.38, 1.62), glassMat);
  glass.position.set(0, 1.14, -0.1);
  const rack = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.08, 1.1), chromeMat);
  rack.position.set(0, 1.48, -0.15);
  addBumperWithOverriders(g, 1.6, 0.42, 1.62, chromeMat, darkMat);
  addBumperWithOverriders(g, 1.6, 0.42, -1.62, chromeMat, darkMat);
  g.add(body, cab, glass, rack);

  for (const s of [-0.52, 0.52]) {
    addRoundHeadlight(g, s, 0.66, 1.59, 0.11, chromeMat, hlMat);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.06), tlMat);
    tl.position.set(s, 0.66, -1.59);
    g.add(tl);
  }
  for (const [wx, wz] of [
    [-0.74, 1.0], [0.74, 1.0], [-0.74, -1.0], [0.74, -1.0],
  ]) {
    const w = makeDetailedWheel(0.31, 0.22, darkMat, chromeMat, darkMat, chromeMat);
    w.steer.position.set(wx, 0.31, wz);
    g.add(w.steer);
  }
  return g;
}

export function createAiTrafficCar(colorHex: string): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.32, metalness: 0.38 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1c1e22, roughness: 0.85 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x2a3b47, roughness: 0.14, metalness: 0.4 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd0d4da, metalness: 0.85, roughness: 0.22 });
  const lightMat = new THREE.MeshStandardMaterial({ color: 0xfff0c2, emissive: 0xffe4a0, emissiveIntensity: 1.2 });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0xc92a2a, emissive: 0xcc2222, emissiveIntensity: 0.7 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.58, 4.1), bodyMat);
  base.position.y = 0.68;
  base.castShadow = true;
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.56, 2.15), bodyMat);
  cabin.position.set(0, 1.24, -0.2);
  cabin.castShadow = true;
  const glassBand = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.36, 1.98), glassMat);
  glassBand.position.set(0, 1.22, -0.2);
  addBumperWithOverriders(g, 1.84, 0.44, 2.1, chromeMat, darkMat);
  addBumperWithOverriders(g, 1.84, 0.44, -2.1, chromeMat, darkMat);
  g.add(base, cabin, glassBand);

  for (const s of [-0.6, 0.6]) {
    addRoundHeadlight(g, s, 0.72, 2.06, 0.11, chromeMat, lightMat);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.08), tailMat);
    tl.position.set(s, 0.72, -2.06);
    g.add(tl);
  }
  for (const [wx, wz] of [
    [-0.86, 1.28], [0.86, 1.28], [-0.86, -1.28], [0.86, -1.28],
  ]) {
    const w = makeDetailedWheel(0.35, 0.24, darkMat, chromeMat, darkMat, chromeMat);
    w.steer.position.set(wx, 0.35, wz);
    g.add(w.steer);
  }
  return g;
}

// Yellow Finnish Taxi Sedan with illuminated rooftop TAKSI sign!
export function createTaxiCar(texPack: ProceduralTexturePack): THREE.Group {
  const g = createAiTrafficCar('#f0bf2a');
  const signMat = new THREE.MeshStandardMaterial({
    map: texPack.taxiSign,
    emissive: new THREE.Color('#ffda62'),
    emissiveIntensity: 0.75,
    roughness: 0.25,
  });
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.18, 0.22), signMat);
  base.position.set(0, 1.61, 0.05);
  g.add(base);
  return g;
}

// Big cruising Highway Cargo Truck (AI traffic menace!)
export function createHighwayTruck(): THREE.Group {
  const g = new THREE.Group();
  const cabMat = new THREE.MeshStandardMaterial({ color: '#c4452b', roughness: 0.38, metalness: 0.28 });
  const boxMat = new THREE.MeshStandardMaterial({ color: '#e6e0d2', roughness: 0.78 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#1b1d20', roughness: 0.85 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: '#cfd4da', metalness: 0.88, roughness: 0.22 });
  const glassMat = new THREE.MeshStandardMaterial({ color: '#283945', roughness: 0.15 });
  const hlMat = new THREE.MeshStandardMaterial({ color: 0xfff3c8, emissive: 0xffe096, emissiveIntensity: 1.4 });
  const tlMat = new THREE.MeshStandardMaterial({ color: 0xc92a2a, emissive: 0xcc2222, emissiveIntensity: 0.85 });

  const frame = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.35, 7.6), darkMat);
  frame.position.set(0, 0.72, 0);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.2, 2.15), cabMat);
  cab.position.set(0, 1.98, 2.35);
  cab.castShadow = true;
  const ws = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 0.78), glassMat);
  ws.position.set(0, 2.48, 3.44);
  const trailer = new THREE.Mesh(new THREE.BoxGeometry(2.48, 2.35, 5.2), boxMat);
  trailer.position.set(0, 2.18, -1.6);
  trailer.castShadow = true;
  g.add(frame, cab, ws, trailer);

  for (const s of [-0.88, 0.88]) {
    addRoundHeadlight(g, s, 1.04, 3.46, 0.13, chromeMat, hlMat);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.2, 0.08), tlMat);
    tl.position.set(s * 0.95, 0.86, -4.22);
    g.add(tl);
  }
  for (const [wx, wz] of [
    [-1.18, 2.4], [1.18, 2.4], [-1.18, -1.3], [1.18, -1.3], [-1.18, -2.7], [1.18, -2.7],
  ]) {
    const w = makeDetailedWheel(0.55, 0.34, darkMat, chromeMat, darkMat, chromeMat);
    w.steer.position.set(wx, 0.55, wz);
    g.add(w.steer);
  }
  return g;
}

// Detailed Finnish POLIISI patrol cruiser with flashing red + blue rooftop LED lightbar!
export function createPoliceCar(): {
  group: THREE.Group;
  redMat: THREE.MeshStandardMaterial;
  blueMat: THREE.MeshStandardMaterial;
} {
  const g = createAiTrafficCar('#f4f6f9');
  const blueStripeMat = new THREE.MeshStandardMaterial({ color: '#1d4ed8', roughness: 0.3, metalness: 0.25 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.7 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xff3b30, emissive: 0xff2218, emissiveIntensity: 0.4 });
  const blueMat = new THREE.MeshStandardMaterial({ color: 0x3b82f6, emissive: 0x2563eb, emissiveIntensity: 2.2 });

  // Bold royal-blue Finnish police side & hood stripes
  for (const sx of [-0.905, 0.905]) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.22, 4.02), blueStripeMat);
    s.position.set(sx, 0.68, 0);
    g.add(s);
  }
  const hoodBand = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.04, 1.05), blueStripeMat);
  hoodBand.position.set(0, 0.985, 1.38);
  g.add(hoodBand);

  // Rooftop flashing LED lightbar
  const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.08, 0.26), darkMat);
  barBase.position.set(0, 1.56, -0.05);
  const redLens = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.22), redMat);
  redLens.position.set(-0.34, 1.65, -0.05);
  const blueLens = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.22), blueMat);
  blueLens.position.set(0.34, 1.65, -0.05);
  g.add(barBase, redLens, blueLens);

  return { group: g, redMat, blueMat };
}

