import * as THREE from 'three';
import { ProceduralTexturePack } from './textures';
import { VehicleKind } from './types';
import { VehicleRig } from './vehicles';

export interface PlaneAerodynamics {
  wingArea: number; // m²
  massKg: number;
  maxThrustN: number;
  stallSpeedMs: number;
  cruiseSpeedMs: number;
  maxSpeedMs: number;
  pitchRate: number;
  rollRate: number;
  yawRate: number;
  hasRetractableGear: boolean;
  isJet: boolean;
  wingSpan: number;
  gearHeight: number;
  liftSlope: number; // Cl per radian
  dragCoeffBase: number;
}

export const PLANE_SPECS: Record<'cessna' | 'cub' | 'extra' | 'biplane' | 'jet', PlaneAerodynamics> = {
  cessna: {
    wingArea: 16.2,
    massKg: 1050,
    maxThrustN: 5200,
    stallSpeedMs: 22,
    cruiseSpeedMs: 56,
    maxSpeedMs: 74,
    pitchRate: 1.05,
    rollRate: 1.55,
    yawRate: 0.72,
    hasRetractableGear: false,
    isJet: false,
    wingSpan: 11.0,
    gearHeight: 1.25,
    liftSlope: 4.8,
    dragCoeffBase: 0.036,
  },
  cub: {
    wingArea: 16.6,
    massKg: 760,
    maxThrustN: 4200,
    stallSpeedMs: 16.5,
    cruiseSpeedMs: 46,
    maxSpeedMs: 62,
    pitchRate: 1.15,
    rollRate: 1.45,
    yawRate: 0.85,
    hasRetractableGear: false,
    isJet: false,
    wingSpan: 10.7,
    gearHeight: 1.15,
    liftSlope: 5.2,
    dragCoeffBase: 0.044,
  },
  extra: {
    wingArea: 10.4,
    massKg: 820,
    maxThrustN: 7600,
    stallSpeedMs: 26,
    cruiseSpeedMs: 82,
    maxSpeedMs: 112,
    pitchRate: 1.85,
    rollRate: 2.9,
    yawRate: 1.15,
    hasRetractableGear: true,
    isJet: false,
    wingSpan: 8.2,
    gearHeight: 1.12,
    liftSlope: 4.5,
    dragCoeffBase: 0.032,
  },
  biplane: {
    wingArea: 28.0,
    massKg: 3200,
    maxThrustN: 16800,
    stallSpeedMs: 15.5,
    cruiseSpeedMs: 54,
    maxSpeedMs: 72,
    pitchRate: 0.85,
    rollRate: 1.1,
    yawRate: 0.68,
    hasRetractableGear: false,
    isJet: false,
    wingSpan: 14.2,
    gearHeight: 1.68,
    liftSlope: 5.4,
    dragCoeffBase: 0.056,
  },
  jet: {
    wingArea: 26.5,
    massKg: 6800,
    maxThrustN: 46000,
    stallSpeedMs: 42,
    cruiseSpeedMs: 148,
    maxSpeedMs: 205,
    pitchRate: 1.2,
    rollRate: 2.1,
    yawRate: 0.78,
    hasRetractableGear: true,
    isJet: true,
    wingSpan: 14.6,
    gearHeight: 1.48,
    liftSlope: 4.3,
    dragCoeffBase: 0.022,
  },
};

export interface PlaneRig extends VehicleRig {
  aero: PlaneAerodynamics;
  propGroup?: THREE.Group;
  gearGroup: THREE.Group;
  jetGlowMats: THREE.MeshStandardMaterial[];
  strobeMat: THREE.MeshStandardMaterial;
  setGearVisual: (downProgress: number) => void; // 1 = down, 0 = retracted
  updatePlaneVisuals: (dt: number, throttle: number, airspeed: number, elapsed: number) => void;
  updateCockpitInstruments: (
    pitchRad: number,
    rollRad: number,
    headingRad: number,
    iasKnots: number,
    altM: number,
    vsiMs: number,
    throttle: number,
    flaps: 0 | 1 | 2,
    gearDown: boolean,
    stalling: boolean,
    pitchIn: number,
    rollIn: number
  ) => void;
}

function makeDialFaceTex(title: string, ticks: number, unit: string, colorHex = '#0c1116'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 160;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = colorHex;
  ctx.beginPath();
  ctx.arc(80, 80, 78, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#6b7280';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.strokeStyle = '#e5e7eb';
  for (let i = 0; i < ticks; i++) {
    const a = (i / ticks) * Math.PI * 1.65 - Math.PI * 1.325;
    const major = i % 2 === 0;
    ctx.lineWidth = major ? 3 : 1.5;
    ctx.beginPath();
    ctx.moveTo(80 + Math.cos(a) * (major ? 56 : 62), 80 + Math.sin(a) * (major ? 56 : 62));
    ctx.lineTo(80 + Math.cos(a) * 70, 80 + Math.sin(a) * 70);
    ctx.stroke();
  }
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 80, 56);
  ctx.fillStyle = '#9ca3af';
  ctx.font = '600 15px sans-serif';
  ctx.fillText(unit, 80, 114);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeHorizonTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#1d6ed8';
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = '#6e4726';
  ctx.fillRect(0, 128, 256, 128);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 128);
  ctx.lineTo(256, 128);
  ctx.stroke();
  // Pitch ladder ticks
  ctx.lineWidth = 2.5;
  for (const dy of [-48, -24, 24, 48]) {
    ctx.beginPath();
    ctx.moveTo(86, 128 + dy);
    ctx.lineTo(170, 128 + dy);
    ctx.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makePlacardTex(text: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 48;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#11161c';
  ctx.fillRect(0, 0, 256, 48);
  ctx.fillStyle = '#f2c12e';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 25);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function createDiegeticCockpit(hasGear: boolean): {
  group: THREE.Group;
  update: PlaneRig['updateCockpitInstruments'];
} {
  const g = new THREE.Group();
  const panelMat = new THREE.MeshStandardMaterial({ color: 0x161a1f, roughness: 0.78, metalness: 0.28 });
  const bezelMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, metalness: 0.85, roughness: 0.26 });
  const needleMat = new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xf97316, emissiveIntensity: 0.55 });
  const yellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xfacc15, emissiveIntensity: 0.4 });
  const stallMat = new THREE.MeshStandardMaterial({ color: 0x4a1212, emissive: 0xef4444, emissiveIntensity: 0.05 });
  const gearLedMats: THREE.MeshStandardMaterial[] = [];

  // Glareshield main console slab facing pilot (-Z)
  const board = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.34, 0.08), panelMat);
  g.add(board);
  const hoodTop = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.04, 0.2), panelMat);
  hoodTop.position.set(0, 0.18, 0.06);
  g.add(hoodTop);

  // Key placard along glareshield top lip so player reads controls directly inside plane!
  const plac = new THREE.Mesh(
    new THREE.PlaneGeometry(0.92, 0.075),
    new THREE.MeshStandardMaterial({ map: makePlacardTex('SHIFT/CTRL THR · X FLAP · G GEAR · SPC BRK') })
  );
  plac.rotation.y = Math.PI;
  plac.position.set(0, 0.195, -0.045);
  g.add(plac);

  // Helper to place a beveled dial facing pilot (-Z)
  const addGauge = (x: number, y: number, radius: number, tex: THREE.Texture) => {
    const bez = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.008, 6, 20), bezelMat);
    bez.position.set(x, y, -0.044);
    const face = new THREE.Mesh(new THREE.CircleGeometry(radius, 20), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.3 }));
    face.rotation.y = Math.PI;
    face.position.set(x, y, -0.043);
    const needlePivot = new THREE.Group();
    needlePivot.position.set(x, y, -0.048);
    const needle = new THREE.Mesh(new THREE.BoxGeometry(0.006, radius * 0.72, 0.004), needleMat);
    needle.position.y = radius * 0.26;
    needlePivot.add(needle);
    g.add(bez, face, needlePivot);
    return needlePivot;
  };

  // 1. Airspeed Indicator (Left)
  const iasPivot = addGauge(-0.34, 0.04, 0.078, makeDialFaceTex('IAS', 12, 'KT'));

  // 2. 3D Attitude GYROSCOPE / Artificial Horizon (Center Hero!)
  const gyroBez = new THREE.Mesh(new THREE.TorusGeometry(0.098, 0.011, 8, 24), bezelMat);
  gyroBez.position.set(0, 0.045, -0.046);
  const gyroClip = new THREE.Group();
  gyroClip.position.set(0, 0.045, -0.042);
  const gyroBall = new THREE.Mesh(
    new THREE.CircleGeometry(0.093, 24),
    new THREE.MeshStandardMaterial({ map: makeHorizonTex(), emissive: 0x111827, emissiveIntensity: 0.25, roughness: 0.25 })
  );
  gyroBall.rotation.y = Math.PI;
  gyroClip.add(gyroBall);
  // Fixed yellow aircraft reference wings in front of horizon card!
  const refL = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.007, 0.006), yellowMat);
  refL.position.set(-0.045, 0.045, -0.052);
  const refR = refL.clone();
  refR.position.x = 0.045;
  const refC = new THREE.Mesh(new THREE.SphereGeometry(0.009, 6, 6), yellowMat);
  refC.position.set(0, 0.045, -0.052);
  g.add(gyroBez, gyroClip, refL, refR, refC);

  // 3. Altimeter (Right)
  const altPivot = addGauge(0.34, 0.04, 0.078, makeDialFaceTex('ALT', 10, 'M'));

  // 4. Heading Compass (Bottom-Left)
  const hdgPivot = addGauge(-0.18, -0.095, 0.058, makeDialFaceTex('HDG', 8, 'DEG', '#101b27'));

  // 5. VSI Climb Indicator (Bottom-Right)
  const vsiPivot = addGauge(0.18, -0.095, 0.058, makeDialFaceTex('VSI', 8, 'M/S'));

  // 6. Glowing STALL Warning Lamp above Gyroscope!
  const stallLamp = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.032, 0.015), stallMat);
  stallLamp.position.set(-0.18, 0.125, -0.046);
  g.add(stallLamp);

  // 7. 3D Landing Gear Status LEDs (3 Green/Red bulbs!)
  for (let i = 0; i < 3; i++) {
    const lm = new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 1.6 });
    gearLedMats.push(lm);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 8), lm);
    bulb.position.set(0.30 + i * 0.032, -0.105, -0.048);
    g.add(bulb);
  }

  // 8. 3D Sliding Throttle Quadrant Lever (right of center)
  const thrSlot = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.08, 0.06), new THREE.MeshStandardMaterial({ color: 0x090b0d }));
  thrSlot.position.set(0.0, -0.11, -0.05);
  const thrArm = new THREE.Group();
  thrArm.position.set(0.0, -0.11, -0.05);
  const thrStick = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.11, 6), bezelMat);
  thrStick.position.y = 0.05;
  const thrKnob = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.026, 0.028), new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.4 }));
  thrKnob.position.y = 0.105;
  thrArm.add(thrStick, thrKnob);
  g.add(thrSlot, thrArm);

  // 9. 3D Flaps Lever (far-left lower edge)
  const flapArm = new THREE.Group();
  flapArm.position.set(-0.38, -0.105, -0.05);
  const flapStick = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.085, 0.014), yellowMat);
  flapStick.position.y = 0.04;
  flapArm.add(flapStick);
  g.add(flapArm);

  // 10. 3D Moving Control Yoke directly below Gyroscope!
  const yoke = new THREE.Group();
  yoke.position.set(0, -0.22, -0.14);
  const yokeBar = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.024, 0.024), bezelMat);
  const gripL = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.13, 0.032), panelMat);
  gripL.position.set(-0.14, 0.05, 0);
  const gripR = gripL.clone();
  gripR.position.x = 0.14;
  yoke.add(yokeBar, gripL, gripR);
  g.add(yoke);

  return {
    group: g,
    update: (pitchRad, rollRad, headingRad, iasKnots, altM, vsiMs, throttle, flaps, gearDown, stalling, pitchIn, rollIn) => {
      // Attitude gyroscope rotates opposite roll and shifts vertically with pitch!
      gyroClip.rotation.z = rollRad;
      gyroBall.position.y = THREE.MathUtils.clamp(-pitchRad * 0.12, -0.045, 0.045);

      iasPivot.rotation.z = -(Math.min(360, iasKnots) / 360) * Math.PI * 1.65 + Math.PI * 0.825;
      altPivot.rotation.z = -((altM % 1000) / 1000) * Math.PI * 2;
      hdgPivot.rotation.z = headingRad;
      vsiPivot.rotation.z = THREE.MathUtils.clamp(-vsiMs * 0.11, -1.35, 1.35);

      stallMat.emissiveIntensity = stalling ? 3.2 : 0.05;
      const gColor = !hasGear || gearDown ? 0x22c55e : 0xf59e0b;
      gearLedMats.forEach((m) => {
        m.color.setHex(gColor);
        m.emissive.setHex(gColor);
        m.emissiveIntensity = gearDown || !hasGear ? 1.8 : 0.6;
      });

      thrArm.rotation.x = -0.55 + throttle * 1.05;
      flapArm.rotation.z = -0.3 + flaps * 0.42;

      yoke.rotation.z = -rollIn * 0.58;
      yoke.position.z = -0.14 + pitchIn * 0.06;
    },
  };
}

function makeGearLeg(
  tireMat: THREE.Material,
  strutMat: THREE.Material,
  wheelR: number,
  wheelW: number,
  legH: number
): THREE.Group {
  const g = new THREE.Group();
  const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, legH, 8), strutMat);
  strut.position.y = -legH * 0.5;
  const wheelGeo = new THREE.CylinderGeometry(wheelR, wheelR, wheelW, 14);
  wheelGeo.rotateZ(Math.PI / 2);
  const wheel = new THREE.Mesh(wheelGeo, tireMat);
  wheel.position.y = -legH;
  g.add(strut, wheel);
  return g;
}

function makePropeller(blades: number, radius: number, hubMat: THREE.Material, bladeMat: THREE.Material): THREE.Group {
  const p = new THREE.Group();
  const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.58, 14), hubMat);
  spinner.rotation.x = Math.PI / 2;
  spinner.position.z = 0.22;
  p.add(spinner);
  for (let i = 0; i < blades; i++) {
    const a = (i / blades) * Math.PI * 2;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.16, radius, 0.045), bladeMat);
    blade.position.set(Math.cos(a) * (radius * 0.48), Math.sin(a) * (radius * 0.48), 0);
    blade.rotation.z = a + Math.PI / 2;
    blade.rotation.x = 0.22;
    p.add(blade);
  }
  return p;
}

export function createPlaneRig(
  id: string,
  name: string,
  kind: 'cessna' | 'cub' | 'extra' | 'biplane' | 'jet',
  colorHex: string,
  texPack: ProceduralTexturePack
): PlaneRig {
  const aero = PLANE_SPECS[kind];
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const mainPaint = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(colorHex),
    metalness: kind === 'jet' ? 0.35 : 0.18,
    roughness: kind === 'biplane' ? 0.62 : 0.24,
    clearcoat: kind === 'biplane' ? 0.2 : 0.9,
  });
  const accentColor =
    kind === 'cessna' ? '#1d4ed8' :
    kind === 'cub' ? '#1f2428' :
    kind === 'extra' ? '#f5f4f0' :
    kind === 'biplane' ? '#e5d6aa' : '#d4a130';
  const accentMat = new THREE.MeshPhysicalMaterial({ color: accentColor, roughness: 0.28, metalness: 0.25, clearcoat: 0.7 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.92, roughness: 0.16 });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x262b30, metalness: 0.6, roughness: 0.42 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x16181a, roughness: 0.92 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x3b657d, roughness: 0.06, metalness: 0.35, transparent: true, opacity: 0.56 });
  const headlightMat = new THREE.MeshStandardMaterial({ color: 0xfff8e2, emissive: 0xffe4a0, emissiveIntensity: 0.35 });
  const brakeMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, emissive: 0xef4444, emissiveIntensity: 0.2 });
  const navGreenMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 1.8 });
  const navRedMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.8 });
  const strobeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.2 });
  const shadowMat = new THREE.MeshBasicMaterial({ map: texPack.contactShadow, transparent: true, depthWrite: false, opacity: 0.52 });
  const jetGlowMats: THREE.MeshStandardMaterial[] = [];

  const steeringWheel = new THREE.Group();
  const gearGroup = new THREE.Group();
  bodyGroup.add(gearGroup);

  const sPlane = new THREE.Mesh(new THREE.PlaneGeometry(aero.wingSpan * 0.9, 8.8), shadowMat);
  sPlane.rotation.x = -Math.PI / 2;
  sPlane.position.y = 0.06;
  root.add(sPlane);

  let propGroup: THREE.Group | undefined;
  let cockpitEye = new THREE.Vector3(0, aero.gearHeight + 1.05, 0.45);
  const paintMaterials = [mainPaint];

  if (kind === 'cessna' || kind === 'cub') {
    const isCub = kind === 'cub';
    const fuseY = aero.gearHeight + 0.35;
    cockpitEye = new THREE.Vector3(0, fuseY + 0.62, 0.2);

    // Tapered fuselage body + cowling + rear tailcone
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.32, 1.24, 3.0), mainPaint);
    cabin.position.set(0, fuseY + 0.15, 0.35);
    cabin.castShadow = true;
    const cowl = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.66, 1.45, 14), isCub ? mainPaint : accentMat);
    cowl.rotation.x = Math.PI / 2;
    cowl.position.set(0, fuseY + 0.02, 2.38);
    const tailCone = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.62, 3.8, 12), mainPaint);
    tailCone.rotation.x = Math.PI / 2;
    tailCone.position.set(0, fuseY + 0.14, -2.95);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.2, 6.4), accentMat);
    stripe.position.set(0, fuseY + 0.02, -0.5);
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.68, 0.95), glassMat);
    windshield.position.set(0, fuseY + 0.62, 1.32);
    windshield.rotation.x = -0.46;

    // High mounted wing + twin struts
    const wing = new THREE.Mesh(new THREE.BoxGeometry(aero.wingSpan, 0.2, 1.72), mainPaint);
    wing.position.set(0, fuseY + 0.88, 0.35);
    wing.castShadow = true;
    for (const sx of [-1, 1]) {
      const tip = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.22, 1.6), accentMat);
      tip.position.set(sx * (aero.wingSpan * 0.5 - 0.45), fuseY + 0.88, 0.35);
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.95, 6), darkMetalMat);
      strut.position.set(sx * 1.9, fuseY + 0.34, 0.35);
      strut.rotation.z = sx * 1.1;
      const nav = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), sx > 0 ? navGreenMat : navRedMat);
      nav.position.set(sx * aero.wingSpan * 0.5, fuseY + 0.92, 0.45);
      bodyGroup.add(tip, strut, nav);
    }

    // Tail surfaces
    const hStab = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.12, 0.95), mainPaint);
    hStab.position.set(0, fuseY + 0.28, -4.45);
    const vStab = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.75, 1.25), accentMat);
    vStab.position.set(0, fuseY + 1.0, -4.4);
    const strobe = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), strobeMat);
    strobe.position.set(0, fuseY + 1.92, -4.4);

    // Landing gear (oversized tundra bush tires on Super Cub!)
    const mainR = isCub ? 0.46 : 0.28;
    const gL = makeGearLeg(tireMat, chromeMat, mainR, isCub ? 0.34 : 0.2, aero.gearHeight - mainR + 0.2);
    gL.position.set(-1.15, fuseY - 0.3, 0.75);
    const gR = makeGearLeg(tireMat, chromeMat, mainR, isCub ? 0.34 : 0.2, aero.gearHeight - mainR + 0.2);
    gR.position.set(1.15, fuseY - 0.3, 0.75);
    gearGroup.add(gL, gR);
    if (isCub) {
      const tailW = makeGearLeg(tireMat, chromeMat, 0.15, 0.12, 0.65);
      tailW.position.set(0, fuseY - 0.1, -4.4);
      gearGroup.add(tailW);
    } else {
      const noseW = makeGearLeg(tireMat, chromeMat, 0.24, 0.18, aero.gearHeight - 0.2 + 0.18);
      noseW.position.set(0, fuseY - 0.32, 2.55);
      gearGroup.add(noseW);
    }

    propGroup = makePropeller(2, 1.95, chromeMat, darkMetalMat);
    propGroup.position.set(0, fuseY + 0.02, 3.16);
    bodyGroup.add(cabin, cowl, tailCone, stripe, windshield, wing, hStab, vStab, strobe, propGroup);
  } else if (kind === 'extra') {
    // ---- EXTRA 300 AEROBATIC LOW-WING MONOPLANE ----
    const fuseY = aero.gearHeight + 0.15;
    cockpitEye = new THREE.Vector3(0, fuseY + 0.72, -0.15);

    const fuse = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.64, 5.2, 14), mainPaint);
    fuse.rotation.x = -Math.PI / 2;
    fuse.position.set(0, fuseY + 0.12, 0.0);
    fuse.castShadow = true;
    const cowl = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.66, 1.35, 14), accentMat);
    cowl.rotation.x = Math.PI / 2;
    cowl.position.set(0, fuseY + 0.1, 2.65);
    const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.56, 14, 10), glassMat);
    canopy.scale.set(0.95, 0.9, 2.15);
    canopy.position.set(0, fuseY + 0.54, -0.25);

    const wing = new THREE.Mesh(new THREE.BoxGeometry(aero.wingSpan, 0.16, 1.55), mainPaint);
    wing.position.set(0, fuseY - 0.06, 0.55);
    wing.castShadow = true;
    for (const sx of [-1, 1]) {
      const st = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.18, 1.52), accentMat);
      st.position.set(sx * 2.4, fuseY - 0.06, 0.55);
      const nav = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), sx > 0 ? navGreenMat : navRedMat);
      nav.position.set(sx * aero.wingSpan * 0.5, fuseY - 0.02, 0.65);
      bodyGroup.add(st, nav);
    }

    const hStab = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.11, 0.85), accentMat);
    hStab.position.set(0, fuseY + 0.18, -3.15);
    const vStab = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.5, 1.15), mainPaint);
    vStab.position.set(0, fuseY + 0.82, -3.1);
    const strobe = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), strobeMat);
    strobe.position.set(0, fuseY + 1.62, -3.1);

    for (const sx of [-0.95, 0.95]) {
      const leg = makeGearLeg(tireMat, chromeMat, 0.24, 0.18, aero.gearHeight - 0.1);
      leg.position.set(sx, fuseY - 0.1, 0.72);
      gearGroup.add(leg);
    }

    propGroup = makePropeller(3, 2.05, chromeMat, darkMetalMat);
    propGroup.position.set(0, fuseY + 0.1, 3.38);
    bodyGroup.add(fuse, cowl, canopy, wing, hStab, vStab, strobe, propGroup);
  } else if (kind === 'biplane') {
    // ---- ANTONOV AN-2 CLASSIC TWIN-WING UTILITY BIPLANE ----
    const fuseY = aero.gearHeight + 0.4;
    cockpitEye = new THREE.Vector3(0, fuseY + 0.82, 0.75);

    const fuse = new THREE.Mesh(new THREE.BoxGeometry(1.78, 1.82, 6.2), mainPaint);
    fuse.position.set(0, fuseY + 0.2, 0.2);
    fuse.castShadow = true;
    const cowl = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.96, 1.2, 16), accentMat);
    cowl.rotation.x = Math.PI / 2;
    cowl.position.set(0, fuseY + 0.15, 3.55);
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.95, 4.4, 12), mainPaint);
    tail.rotation.x = Math.PI / 2;
    tail.position.set(0, fuseY + 0.28, -4.6);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.72, 1.2), glassMat);
    glass.position.set(0, fuseY + 0.95, 1.5);
    glass.rotation.x = -0.35;

    // Upper & Lower biplane wings with interplane struts!
    const topWing = new THREE.Mesh(new THREE.BoxGeometry(aero.wingSpan, 0.24, 1.95), mainPaint);
    topWing.position.set(0, fuseY + 1.48, 0.8);
    topWing.castShadow = true;
    const botWing = new THREE.Mesh(new THREE.BoxGeometry(aero.wingSpan * 0.78, 0.22, 1.65), accentMat);
    botWing.position.set(0, fuseY - 0.35, 0.65);
    botWing.castShadow = true;
    for (const sx of [-1, 1]) {
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.85, 6), darkMetalMat);
      strut.position.set(sx * 3.6, fuseY + 0.56, 0.75);
      const nav = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), sx > 0 ? navGreenMat : navRedMat);
      nav.position.set(sx * aero.wingSpan * 0.5, fuseY + 1.52, 0.85);
      bodyGroup.add(strut, nav);
    }

    const hStab = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.16, 1.25), accentMat);
    hStab.position.set(0, fuseY + 0.55, -6.2);
    const vStab = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.55, 1.8), mainPaint);
    vStab.position.set(0, fuseY + 1.5, -6.1);
    const strobe = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), strobeMat);
    strobe.position.set(0, fuseY + 2.86, -6.1);

    for (const sx of [-1.65, 1.65]) {
      const leg = makeGearLeg(tireMat, darkMetalMat, 0.44, 0.3, aero.gearHeight - 0.1);
      leg.position.set(sx, fuseY - 0.4, 1.3);
      gearGroup.add(leg);
    }

    propGroup = makePropeller(4, 2.85, chromeMat, darkMetalMat);
    propGroup.position.set(0, fuseY + 0.15, 4.22);
    bodyGroup.add(fuse, cowl, tail, glass, topWing, botWing, hStab, vStab, strobe, propGroup);
  } else {
    // ---- LEARJET 45 SWEPT-WING TWIN-ENGINE BUSINESS JET ----
    const fuseY = aero.gearHeight + 0.45;
    cockpitEye = new THREE.Vector3(0, fuseY + 0.42, 3.6);

    const fuse = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 9.2, 18), mainPaint);
    fuse.rotation.x = Math.PI / 2;
    fuse.position.set(0, fuseY, 0.2);
    fuse.castShadow = true;
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.95, 3.1, 18), mainPaint);
    nose.rotation.x = Math.PI / 2;
    nose.position.set(0, fuseY - 0.08, 6.3);
    const tailCone = new THREE.Mesh(new THREE.ConeGeometry(0.95, 3.6, 18), mainPaint);
    tailCone.rotation.x = -Math.PI / 2;
    tailCone.position.set(0, fuseY + 0.12, -6.15);
    const goldBand = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.16, 10.6), accentMat);
    goldBand.position.set(0, fuseY - 0.12, 0.2);
    const cockpitGlass = new THREE.Mesh(new THREE.SphereGeometry(0.84, 14, 10), glassMat);
    cockpitGlass.scale.set(1.02, 0.65, 1.85);
    cockpitGlass.position.set(0, fuseY + 0.42, 4.4);

    // Swept wings + upturned winglets!
    for (const sx of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.24, 2.35), mainPaint);
      wing.position.set(sx * 3.85, fuseY - 0.35, -0.35);
      wing.rotation.y = sx * -0.32;
      wing.rotation.z = sx * 0.05;
      wing.castShadow = true;
      const winglet = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.45, 0.95), accentMat);
      winglet.position.set(sx * 7.25, fuseY + 0.55, -1.5);
      winglet.rotation.z = -sx * 0.16;
      const nav = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), sx > 0 ? navGreenMat : navRedMat);
      nav.position.set(sx * 7.3, fuseY + 1.25, -1.5);
      bodyGroup.add(wing, winglet, nav);

      // Rear fuselage-mounted twin turbofan engines + glowing exhaust core!
      const nacelle = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.52, 2.75, 16), chromeMat);
      nacelle.rotation.x = Math.PI / 2;
      nacelle.position.set(sx * 1.48, fuseY + 0.22, -3.5);
      const glowMat = new THREE.MeshStandardMaterial({ color: 0xffaa44, emissive: 0xff5500, emissiveIntensity: 0.4 });
      jetGlowMats.push(glowMat);
      const core = new THREE.Mesh(new THREE.CircleGeometry(0.38, 12), glowMat);
      core.rotation.y = Math.PI;
      core.position.set(sx * 1.48, fuseY + 0.22, -4.9);
      bodyGroup.add(nacelle, core);
    }

    // Swept T-Tail!
    const vStab = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.3, 2.5), mainPaint);
    vStab.position.set(0, fuseY + 1.7, -5.6);
    vStab.rotation.x = -0.34;
    const hStab = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.18, 1.35), mainPaint);
    hStab.position.set(0, fuseY + 3.25, -6.5);
    const strobe = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 8), strobeMat);
    strobe.position.set(0, fuseY + 3.45, -6.5);

    const noseGear = makeGearLeg(tireMat, chromeMat, 0.28, 0.22, aero.gearHeight - 0.15);
    noseGear.position.set(0, fuseY - 0.55, 4.2);
    const mainL = makeGearLeg(tireMat, chromeMat, 0.36, 0.3, aero.gearHeight - 0.15);
    mainL.position.set(-1.75, fuseY - 0.55, -0.5);
    const mainR = makeGearLeg(tireMat, chromeMat, 0.36, 0.3, aero.gearHeight - 0.15);
    mainR.position.set(1.75, fuseY - 0.55, -0.5);
    gearGroup.add(noseGear, mainL, mainR);

    bodyGroup.add(fuse, nose, tailCone, goldBand, cockpitGlass, vStab, hStab, strobe);
  }

  // Mount diegetic 3D Cockpit Dashboard directly in front of pilot's eyes inside EVERY plane!
  const cockpitDash = createDiegeticCockpit(aero.hasRetractableGear);
  cockpitDash.group.position.set(cockpitEye.x, cockpitEye.y - 0.25, cockpitEye.z + 0.72);
  bodyGroup.add(cockpitDash.group);

  return {
    id,
    name,
    kind: kind as VehicleKind,
    root,
    bodyGroup,
    paintMaterials,
    steeringWheel,
    wheels: [],
    headlightMat,
    brakeMat,
    cockpitEye,
    radius: aero.wingSpan * 0.42,
    maxSpeedMs: aero.maxSpeedMs,
    accel: 18,
    aero,
    propGroup,
    gearGroup,
    jetGlowMats,
    strobeMat,
    setHeadlights: (on: boolean) => {
      headlightMat.emissiveIntensity = on ? 2.5 : 0.25;
    },
    setBraking: (on: boolean) => {
      brakeMat.emissiveIntensity = on ? 2.2 : 0.2;
    },
    setGearVisual: (downProgress: number) => {
      gearGroup.scale.y = Math.max(0.01, downProgress);
      gearGroup.visible = downProgress > 0.08;
    },
    updateVisuals: () => {},
    updatePlaneVisuals: (dt: number, throttle: number, airspeed: number, elapsed: number) => {
      if (propGroup) {
        propGroup.rotation.z += dt * (8 + throttle * 48 + airspeed * 0.4);
      }
      jetGlowMats.forEach((gm) => {
        gm.emissiveIntensity = 0.25 + throttle * 2.6;
      });
      // Rhythmic aviation anti-collision white strobe flash!
      const pulse = (elapsed * 1.15) % 1.0;
      strobeMat.emissiveIntensity = pulse < 0.08 || (pulse > 0.15 && pulse < 0.21) ? 3.5 : 0.1;
    },
    updateCockpitInstruments: cockpitDash.update,
  };
}
