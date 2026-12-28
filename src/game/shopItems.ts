import * as THREE from 'three';
import { SHOP_ITEMS, ShopItemId, ShopItemSpec } from './types';
import { PSK_INTERIOR, SHOP_INTERIOR, getTerrainHeight } from './worldLayout';

// Build a recognizable tactile 3D prop for all 8 shop items (used inside the open shelves AND in player's hand!)
export function createShopItemMesh(spec: ShopItemSpec): THREE.Group {
  const g = new THREE.Group();
  const mainMat = new THREE.MeshStandardMaterial({ color: spec.color, roughness: 0.42, metalness: 0.08 });
  const accentMat = new THREE.MeshStandardMaterial({ color: spec.accent, roughness: 0.35, metalness: 0.2 });

  if (spec.id === 'coffee') {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.065, 0.19, 14), mainMat);
    cup.position.y = 0.095;
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.072, 0.075, 14), accentMat);
    sleeve.position.y = 0.09;
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.092, 0.025, 14), new THREE.MeshStandardMaterial({ color: 0x262626, roughness: 0.5 }));
    lid.position.y = 0.2;
    g.add(cup, sleeve, lid);
  } else if (spec.id === 'milk') {
    const carton = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 0.14), mainMat);
    carton.position.y = 0.12;
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.144, 0.08, 0.144), accentMat);
    band.position.y = 0.11;
    const topL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.07, 0.1), mainMat);
    topL.position.set(0, 0.255, 0);
    topL.rotation.x = 0.45;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.03, 10), accentMat);
    cap.position.set(0.03, 0.29, 0.02);
    g.add(carton, band, topL, cap);
  } else if (spec.id === 'bread') {
    const loaf = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.16, 6, 12), mainMat);
    loaf.rotation.z = Math.PI / 2;
    loaf.scale.set(0.75, 1, 1.05);
    loaf.position.y = 0.068;
    const wrap = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.14, 0.19), accentMat);
    wrap.position.y = 0.07;
    g.add(loaf, wrap);
  } else if (spec.id === 'chips') {
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.26, 0.085), mainMat);
    bag.position.y = 0.13;
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.186, 0.095, 0.09), accentMat);
    band.position.y = 0.14;
    g.add(bag, band);
  } else if (spec.id === 'sausage') {
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.09, 0.18), mainMat);
    pack.position.y = 0.045;
    const label = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.096, 0.12), accentMat);
    label.position.y = 0.045;
    const linkL = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.12, 6, 8), new THREE.MeshStandardMaterial({ color: 0x8f3a2e, roughness: 0.55 }));
    linkL.rotation.z = Math.PI / 2;
    linkL.position.set(0, 0.075, -0.04);
    const linkR = linkL.clone();
    linkR.position.z = 0.04;
    g.add(pack, label, linkL, linkR);
  } else if (spec.id === 'motor_oil') {
    const jug = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.3, 0.13), mainMat);
    jug.position.y = 0.15;
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.018, 8, 12, Math.PI * 1.1), mainMat);
    handle.position.set(0.085, 0.21, 0);
    handle.rotation.z = -Math.PI * 0.5;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.055, 10), accentMat);
    cap.position.set(-0.04, 0.32, 0);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.11, 0.136), accentMat);
    stripe.position.y = 0.14;
    g.add(jug, handle, cap, stripe);
  } else if (spec.id === 'coolant') {
    const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.105, 0.32, 12), mainMat);
    bottle.position.y = 0.16;
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.068, 0.065, 12), mainMat);
    neck.position.y = 0.34;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.04, 10), new THREE.MeshStandardMaterial({ color: 0xf2c94c, roughness: 0.4 }));
    cap.position.y = 0.385;
    const label = new THREE.Mesh(new THREE.CylinderGeometry(0.102, 0.104, 0.12, 12), accentMat);
    label.position.y = 0.16;
    g.add(bottle, neck, cap, label);
  } else if (spec.id === 'cigarettes') {
    // Classic red/cream hard flip-top pack of Finnish Koskenpoika cigarettes
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.16, 0.045), mainMat);
    pack.position.y = 0.08;
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.114, 0.06, 0.049), accentMat);
    band.position.y = 0.10;
    const topCap = new THREE.Mesh(new THREE.BoxGeometry(0.112, 0.045, 0.047), accentMat);
    topCap.position.y = 0.145;
    const gold = new THREE.Mesh(new THREE.BoxGeometry(0.114, 0.012, 0.049), new THREE.MeshStandardMaterial({ color: 0xe6c15a, metalness: 0.7, roughness: 0.25 }));
    gold.position.y = 0.068;
    g.add(pack, band, topCap, gold);
  } else if (spec.id === 'sparkling_water') {
    const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.072, 0.27, 12), mainMat);
    bottle.position.y = 0.135;
    const label = new THREE.Mesh(new THREE.CylinderGeometry(0.073, 0.074, 0.09, 12), accentMat);
    label.position.y = 0.125;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.045, 10), accentMat);
    cap.position.y = 0.29;
    g.add(bottle, label, cap);
  } else if (spec.id === 'energy_drink') {
    const can = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.21, 12), mainMat);
    can.position.y = 0.105;
    const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.055, 12), accentMat);
    stripe.position.y = 0.11;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.054, 0.014, 12), new THREE.MeshStandardMaterial({ color: 0xc8ced4, metalness: 0.85, roughness: 0.2 }));
    rim.position.y = 0.21;
    g.add(can, stripe, rim);
  } else if (spec.id === 'pulla') {
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.1, 0.2), mainMat);
    box.position.y = 0.05;
    const bun1 = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.028, 8, 12), accentMat);
    bun1.rotation.x = Math.PI * 0.5;
    bun1.position.set(-0.06, 0.11, 0);
    const bun2 = bun1.clone();
    bun2.position.x = 0.06;
    g.add(box, bun1, bun2);
  } else if (spec.id === 'pea_soup' || spec.id === 'salmon_can') {
    const h = spec.id === 'pea_soup' ? 0.18 : 0.085;
    const r = spec.id === 'pea_soup' ? 0.078 : 0.11;
    const can = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 14), mainMat);
    can.position.y = h * 0.5;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.003, r + 0.003, h * 0.52, 14), accentMat);
    band.position.y = h * 0.5;
    g.add(can, band);
  } else if (spec.id === 'chocolate') {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.042, 0.11), mainMat);
    bar.position.y = 0.025;
    const foil = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.046, 0.114), accentMat);
    foil.position.set(-0.01, 0.025, 0);
    g.add(bar, foil);
  } else if (spec.id === 'brake_fluid' || spec.id === 'wax_bottle') {
    const btl = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.088, 0.25, 12), mainMat);
    btl.position.y = 0.125;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.084, 0.086, 0.09, 12), accentMat);
    band.position.y = 0.12;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.045, 10), accentMat);
    cap.position.y = 0.27;
    g.add(btl, band, cap);
  } else if (spec.id === 'spark_cleaner') {
    const spray = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.28, 12), mainMat);
    spray.position.y = 0.14;
    const label = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.12, 12), accentMat);
    label.position.y = 0.13;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.055, 12), new THREE.MeshStandardMaterial({ color: 0x22262a, roughness: 0.4 }));
    cap.position.y = 0.305;
    g.add(spray, label, cap);
  } else if (spec.id === 'washer_fluid') {
    const jug = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.31, 0.15), mainMat);
    jug.position.y = 0.155;
    const lbl = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.155), accentMat);
    lbl.position.y = 0.15;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.05, 10), new THREE.MeshStandardMaterial({ color: 0x1e4a8c, roughness: 0.4 }));
    cap.position.set(0.05, 0.33, 0);
    g.add(jug, lbl, cap);
  } else if (spec.id === 'jerry_can') {
    // Classic red steel 5L gasoline jerry can with triple handle & yellow spout cap!
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.36, 0.16), mainMat);
    body.position.y = 0.18;
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.05, 0.06), mainMat);
    handle.position.set(0, 0.38, 0);
    const crossX = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.168), new THREE.MeshStandardMaterial({ color: 0x8f221a, roughness: 0.48 }));
    crossX.position.set(0, 0.17, 0);
    const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.11, 10), accentMat);
    spout.rotation.z = -0.5;
    spout.position.set(0.11, 0.39, 0);
    g.add(body, handle, crossX, spout);
  } else if (spec.id === 'beer') {
    // Classic Finnish amber glass beer bottle with neck, gold collar & white label
    const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x6b3e19, roughness: 0.16, metalness: 0.08, clearcoat: 0.8 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.046, 0.16, 12), glassMat);
    body.position.y = 0.08;
    const shoulder = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.044, 0.055, 12), glassMat);
    shoulder.position.y = 0.185;
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.02, 0.07, 10), glassMat);
    neck.position.y = 0.245;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.018, 10), accentMat);
    cap.position.y = 0.285;
    const label = new THREE.Mesh(new THREE.CylinderGeometry(0.0465, 0.047, 0.07, 12), new THREE.MeshStandardMaterial({ color: 0xf4eee0, roughness: 0.45 }));
    label.position.y = 0.08;
    const goldBand = new THREE.Mesh(new THREE.CylinderGeometry(0.0472, 0.0475, 0.018, 12), accentMat);
    goldBand.position.y = 0.11;
    g.add(body, shoulder, neck, cap, label, goldBand);
  } else if (spec.id === 'beer_box') {
    // Iconic Finnish 24-pack cardboard Beer Box with handle slot & stripes!
    const crate = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.26, 0.28), mainMat);
    crate.position.y = 0.13;
    const goldStripe = new THREE.Mesh(new THREE.BoxGeometry(0.426, 0.068, 0.286), accentMat);
    goldStripe.position.y = 0.145;
    const whiteBand = new THREE.Mesh(new THREE.BoxGeometry(0.424, 0.04, 0.284), new THREE.MeshStandardMaterial({ color: 0xf4f0e6, roughness: 0.5 }));
    whiteBand.position.y = 0.088;
    const redSeal = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.29), new THREE.MeshStandardMaterial({ color: 0xc22727, roughness: 0.4 }));
    redSeal.position.set(0, 0.145, 0);
    const handleSlot = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.032, 0.292), new THREE.MeshStandardMaterial({ color: 0x10141c, roughness: 0.9 }));
    handleSlot.position.set(0, 0.225, 0);
    g.add(crate, goldStripe, whiteBand, redSeal, handleSlot);
  } else {
    // soda_pack (six-pack of cans in carrier)
    const carton = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.13, 0.19), mainMat);
    carton.position.y = 0.065;
    for (const cx of [-0.085, 0, 0.085]) {
      for (const cz of [-0.045, 0.045]) {
        const can = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.14, 10), accentMat);
        can.position.set(cx, 0.11, cz);
        g.add(can);
      }
    }
    g.add(carton);
  }

  return g;
}

// Create a tactile vintage wooden clipboard + lined paper service sheet with ink lines & pen
export function createPaperClipboard(): THREE.Group {
  const g = new THREE.Group();
  const boardMat = new THREE.MeshStandardMaterial({ color: 0x6e4c2e, roughness: 0.8 });
  const paperMat = new THREE.MeshStandardMaterial({ color: 0xf3ebd6, roughness: 0.92 });
  const clipMat = new THREE.MeshStandardMaterial({ color: 0xaab0b6, metalness: 0.72, roughness: 0.28 });
  const inkMat = new THREE.MeshStandardMaterial({ color: 0x2a2f36, roughness: 0.9 });

  const board = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.025, 0.74), boardMat);
  const paper = new THREE.Mesh(new THREE.BoxGeometry(0.49, 0.014, 0.66), paperMat);
  paper.position.set(0, 0.018, 0.015);
  const clip = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.045, 0.08), clipMat);
  clip.position.set(0, 0.032, -0.3);

  for (let i = 0; i < 6; i++) {
    const line = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.004, 0.018), inkMat);
    line.position.set(0.02, 0.027, -0.18 + i * 0.075);
    g.add(line);
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.005, 0.035), inkMat);
    box.position.set(-0.19, 0.027, -0.18 + i * 0.075);
    g.add(box);
  }
  const pen = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.008, 0.28, 8), new THREE.MeshStandardMaterial({ color: 0x1d4f8a, roughness: 0.35 }));
  pen.rotation.z = Math.PI / 2;
  pen.rotation.y = 0.45;
  pen.position.set(0.2, 0.032, 0.14);

  g.add(board, paper, clip, pen);
  return g;
}

export interface ShopStockSlot {
  slotId: string;
  spec: ShopItemSpec;
  x: number;
  y: number;
  z: number;
  mesh: THREE.Group;
  available: boolean;
}

export interface ShopWorldItems {
  group: THREE.Group;
  slots: ShopStockSlot[];
  setSlotAvailable: (slotId: string, avail: boolean) => void;
  update: (elapsed: number) => void;
  dispose: () => void;
}

// World-anchored coordinates EXACTLY aligned INSIDE the open multi-tier metal gondola shelves in buildings.ts!
// Shop root is (42, shopY, -42.5)
//   Left gondola:        world x = 35.6, z = -46.1 .. -40.5, deck tops yOff = 0.52, 1.10, 1.68
//   Center-left gondola: world x = 39.2, z = -42.8 .. -39.0, deck tops yOff = 0.52, 1.10, 1.68
//   Right gondola:       world x = 48.2, z = -46.1 .. -40.5, deck tops yOff = 0.52, 1.10, 1.68
//   Counter top:         world x = 42.0, z = -45.7, deck top yOff = 1.28
interface SlotPlacement {
  id: ShopItemId;
  x: number;
  z: number;
  yOff: number;
  rotY?: number;
}

const SHELF_STOCK_PLACEMENTS: SlotPlacement[] = [
  // Counter: 2 Hot Coffee cups beside the steel urn + Cigarette packs!
  { id: 'coffee', x: 40.05, z: -45.55, yOff: 1.28 },
  { id: 'coffee', x: 40.5, z: -45.8, yOff: 1.28 },
  { id: 'cigarettes', x: 41.25, z: -45.5, yOff: 1.28 },
  { id: 'cigarettes', x: 41.55, z: -45.5, yOff: 1.28 },
  { id: 'cigarettes', x: 41.85, z: -45.5, yOff: 1.28 },

  // Left open metal gondola (food & snacks) — sitting INSIDE the 3 open shelf decks!
  { id: 'bread', x: 35.6, z: -45.5, yOff: 1.10, rotY: 1.57 },
  { id: 'bread', x: 35.6, z: -44.6, yOff: 1.10, rotY: 1.57 },
  { id: 'bread', x: 35.6, z: -43.7, yOff: 1.10, rotY: 1.57 },
  { id: 'chips', x: 35.6, z: -45.4, yOff: 1.68, rotY: 1.57 },
  { id: 'chips', x: 35.6, z: -44.4, yOff: 1.68, rotY: 1.57 },
  { id: 'chips', x: 35.6, z: -43.4, yOff: 1.68, rotY: 1.57 },
  { id: 'sausage', x: 35.6, z: -42.2, yOff: 0.52, rotY: 1.57 },
  { id: 'sausage', x: 35.6, z: -41.2, yOff: 0.52, rotY: 1.57 },

  // Center-left open metal gondola (sausages, chips & bread)
  { id: 'sausage', x: 39.2, z: -42.2, yOff: 1.10, rotY: 1.57 },
  { id: 'sausage', x: 39.2, z: -41.2, yOff: 1.10, rotY: 1.57 },
  { id: 'chips', x: 39.2, z: -42.0, yOff: 1.68, rotY: 1.57 },
  { id: 'chips', x: 39.2, z: -40.9, yOff: 1.68, rotY: 1.57 },
  { id: 'bread', x: 39.2, z: -40.1, yOff: 0.52, rotY: 1.57 },

  // Right open metal gondola (cold drinks & motor goods!)
  { id: 'milk', x: 48.2, z: -45.6, yOff: 1.68, rotY: -1.57 },
  { id: 'milk', x: 48.2, z: -44.7, yOff: 1.68, rotY: -1.57 },
  { id: 'milk', x: 48.2, z: -43.8, yOff: 1.68, rotY: -1.57 },
  { id: 'soda_pack', x: 48.2, z: -45.4, yOff: 1.10, rotY: -1.57 },
  { id: 'soda_pack', x: 48.2, z: -44.2, yOff: 1.10, rotY: -1.57 },
  { id: 'soda_pack', x: 48.2, z: -43.0, yOff: 1.10, rotY: -1.57 },
  { id: 'beer', x: 48.2, z: -41.9, yOff: 1.68, rotY: -1.57 },
  { id: 'beer', x: 48.2, z: -41.1, yOff: 1.68, rotY: -1.57 },
  { id: 'beer_box', x: 48.2, z: -42.0, yOff: 1.10, rotY: -1.57 },
  { id: 'beer_box', x: 48.2, z: -40.7, yOff: 0.52, rotY: -1.57 },
  { id: 'motor_oil', x: 48.2, z: -42.2, yOff: 0.52, rotY: -1.57 },
  { id: 'motor_oil', x: 48.2, z: -41.2, yOff: 0.52, rotY: -1.57 },
  { id: 'coolant', x: 48.2, z: -45.4, yOff: 0.52, rotY: -1.57 },
  { id: 'coolant', x: 48.2, z: -44.2, yOff: 0.52, rotY: -1.57 },
  { id: 'coolant', x: 48.2, z: -43.1, yOff: 0.52, rotY: -1.57 },
];

export function buildShopWorldItems(): ShopWorldItems {
  const group = new THREE.Group();
  const baseY = getTerrainHeight(SHOP_INTERIOR.counterX, SHOP_INTERIOR.counterZ);
  const slots: ShopStockSlot[] = [];

  // Subtle shelf coaster ring under pickable goods so they sit visibly grounded inside each deck
  const ringGeo = new THREE.RingGeometry(0.14, 0.175, 16);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xf2b84b, transparent: true, opacity: 0.35, side: THREE.DoubleSide });

  SHELF_STOCK_PLACEMENTS.forEach((pl, i) => {
    const spec = SHOP_ITEMS.find((s) => s.id === pl.id)!;
    const holder = new THREE.Group();
    const mesh = createShopItemMesh(spec);
    mesh.scale.setScalar(1.22);
    mesh.rotation.y = pl.rotY ?? 0;
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.y = 0.008;
    holder.add(mesh, ring);
    const wy = baseY + pl.yOff;
    holder.position.set(pl.x, wy, pl.z);
    group.add(holder);
    slots.push({
      slotId: `${pl.id}_${i}`,
      spec,
      x: pl.x,
      y: wy,
      z: pl.z,
      mesh: holder,
      available: true,
    });
  });

  // Visible Paper Service Order Sheet resting on Teimo's Counter
  const counterPaper = createPaperClipboard();
  counterPaper.position.set(SHOP_INTERIOR.counterX - 0.1, baseY + 1.3, SHOP_INTERIOR.counterZ - 0.1);
  counterPaper.rotation.y = 0.18;
  group.add(counterPaper);

  return {
    group,
    slots,
    setSlotAvailable: (slotId, avail) => {
      const slot = slots.find((s) => s.slotId === slotId);
      if (slot) {
        slot.available = avail;
        slot.mesh.visible = avail;
      }
    },
    update: (_elapsed) => {
      // Shelf items stay neatly seated inside the metal gondola decks without spinning!
    },
    dispose: () => {
      group.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) (obj as THREE.Mesh).geometry.dispose();
      });
      ringMat.dispose();
    },
  };
}

// Huge PSK Supermarket shelf stock + order clipboard!
export function buildPskWorldItems(): ShopWorldItems {
  const group = new THREE.Group();
  const baseY = getTerrainHeight(PSK_INTERIOR.counterX, PSK_INTERIOR.counterZ);
  const slots: ShopStockSlot[] = [];

  const ringGeo = new THREE.RingGeometry(0.14, 0.175, 16);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xffd42a, transparent: true, opacity: 0.4, side: THREE.DoubleSide });

  const pskPlacements: SlotPlacement[] = [
    // Back wall rack 1 (x ≈ -28..-16, z = -1262.7): Drinks, Water & Energy Cans
    { id: 'soda_pack', x: -27.5, z: -1262.7, yOff: 1.10 },
    { id: 'soda_pack', x: -25.5, z: -1262.7, yOff: 1.10 },
    { id: 'sparkling_water', x: -23.5, z: -1262.7, yOff: 1.10 },
    { id: 'energy_drink', x: -21.5, z: -1262.7, yOff: 1.10 },
    { id: 'energy_drink', x: -19.5, z: -1262.7, yOff: 1.10 },
    { id: 'milk', x: -26.5, z: -1262.7, yOff: 1.68 },
    { id: 'milk', x: -24.5, z: -1262.7, yOff: 1.68 },
    { id: 'sparkling_water', x: -22.5, z: -1262.7, yOff: 1.68 },
    { id: 'coffee', x: -18.0, z: -1262.7, yOff: 1.10 },
    { id: 'coffee', x: -16.5, z: -1262.7, yOff: 1.10 },

    // Back wall rack 2 (x ≈ -6..8, z = -1262.7): Bakery, Soups, Salmon, Pulla & Chocolate
    { id: 'bread', x: -5.5, z: -1262.7, yOff: 1.10 },
    { id: 'bread', x: -3.5, z: -1262.7, yOff: 1.10 },
    { id: 'pulla', x: -1.5, z: -1262.7, yOff: 1.10 },
    { id: 'pulla', x: 0.5, z: -1262.7, yOff: 1.10 },
    { id: 'sausage', x: 2.5, z: -1262.7, yOff: 1.10 },
    { id: 'sausage', x: 4.5, z: -1262.7, yOff: 1.10 },
    { id: 'salmon_can', x: 6.5, z: -1262.7, yOff: 1.10 },
    { id: 'chips', x: -4.5, z: -1262.7, yOff: 1.68 },
    { id: 'chips', x: -2.0, z: -1262.7, yOff: 1.68 },
    { id: 'chocolate', x: 0.5, z: -1262.7, yOff: 1.68 },
    { id: 'chocolate', x: 2.5, z: -1262.7, yOff: 1.68 },
    { id: 'pea_soup', x: 4.5, z: -1262.7, yOff: 0.52 },
    { id: 'pea_soup', x: 6.5, z: -1262.7, yOff: 0.52 },
    { id: 'pea_soup', x: -1.5, z: -1262.7, yOff: 0.52 },

    // Back wall rack 3 (x ≈ 13..27, z = -1262.7): Auto Oils, Fluids, Wax, Sprays & Jerry Cans!
    { id: 'motor_oil', x: 13.5, z: -1262.7, yOff: 0.52 },
    { id: 'motor_oil', x: 15.5, z: -1262.7, yOff: 0.52 },
    { id: 'coolant', x: 17.5, z: -1262.7, yOff: 0.52 },
    { id: 'washer_fluid', x: 19.5, z: -1262.7, yOff: 0.52 },
    { id: 'jerry_can', x: 22.0, z: -1262.7, yOff: 0.52 },
    { id: 'jerry_can', x: 24.5, z: -1262.7, yOff: 0.52 },
    { id: 'brake_fluid', x: 14.5, z: -1262.7, yOff: 1.10 },
    { id: 'spark_cleaner', x: 16.5, z: -1262.7, yOff: 1.10 },
    { id: 'wax_bottle', x: 18.5, z: -1262.7, yOff: 1.10 },
    { id: 'cigarettes', x: 21.0, z: -1262.7, yOff: 1.10 },
    { id: 'cigarettes', x: 23.0, z: -1262.7, yOff: 1.10 },
    { id: 'spark_cleaner', x: 15.5, z: -1262.7, yOff: 1.68 },
    { id: 'brake_fluid', x: 18.0, z: -1262.7, yOff: 1.68 },
    { id: 'wax_bottle', x: 20.5, z: -1262.7, yOff: 1.68 },

    // Left perimeter wall rack (x = -30.7, z ≈ -1260..-1244)
    { id: 'milk', x: -30.7, z: -1259, yOff: 1.68, rotY: 1.57 },
    { id: 'sparkling_water', x: -30.7, z: -1256.5, yOff: 1.68, rotY: 1.57 },
    { id: 'energy_drink', x: -30.7, z: -1254, yOff: 1.10, rotY: 1.57 },
    { id: 'soda_pack', x: -30.7, z: -1251.5, yOff: 1.10, rotY: 1.57 },
    { id: 'coffee', x: -30.7, z: -1249, yOff: 1.10, rotY: 1.57 },
    { id: 'pulla', x: -30.7, z: -1246.5, yOff: 1.10, rotY: 1.57 },
    { id: 'chocolate', x: -30.7, z: -1244.5, yOff: 1.68, rotY: 1.57 },

    // Front-left interior wall rack (x ≈ -27..-10, z = -1241.3)
    { id: 'sausage', x: -26, z: -1241.3, yOff: 1.10, rotY: Math.PI },
    { id: 'salmon_can', x: -23.5, z: -1241.3, yOff: 1.10, rotY: Math.PI },
    { id: 'bread', x: -21, z: -1241.3, yOff: 1.10, rotY: Math.PI },
    { id: 'pea_soup', x: -18.5, z: -1241.3, yOff: 0.52, rotY: Math.PI },
    { id: 'chips', x: -16, z: -1241.3, yOff: 1.68, rotY: Math.PI },
    { id: 'chocolate', x: -13.5, z: -1241.3, yOff: 1.68, rotY: Math.PI },
    { id: 'cigarettes', x: -11.5, z: -1241.3, yOff: 1.10, rotY: Math.PI },

    // Right perimeter wall rack (main hall + front-right annex wing, x = 30.7!)
    { id: 'jerry_can', x: 30.7, z: -1258, yOff: 0.52, rotY: -1.57 },
    { id: 'motor_oil', x: 30.7, z: -1255, yOff: 0.52, rotY: -1.57 },
    { id: 'coolant', x: 30.7, z: -1252, yOff: 0.52, rotY: -1.57 },
    { id: 'washer_fluid', x: 30.7, z: -1249, yOff: 0.52, rotY: -1.57 },
    { id: 'brake_fluid', x: 30.7, z: -1246, yOff: 1.10, rotY: -1.57 },
    { id: 'spark_cleaner', x: 30.7, z: -1243, yOff: 1.10, rotY: -1.57 },
    { id: 'milk', x: 30.7, z: -1238, yOff: 1.68, rotY: -1.57 },
    { id: 'pulla', x: 30.7, z: -1235, yOff: 1.10, rotY: -1.57 },
    { id: 'sausage', x: 30.7, z: -1232, yOff: 1.10, rotY: -1.57 },
    { id: 'salmon_can', x: 30.7, z: -1229, yOff: 1.10, rotY: -1.57 },
    { id: 'bread', x: 30.7, z: -1226, yOff: 1.10, rotY: -1.57 },
    { id: 'pea_soup', x: 30.7, z: -1223.5, yOff: 0.52, rotY: -1.57 },

    // Wing inner-left wall rack (x = 9.3) & Wing front wall (z = -1221.3)
    { id: 'chips', x: 9.3, z: -1236.5, yOff: 1.68, rotY: 1.57 },
    { id: 'energy_drink', x: 9.3, z: -1233.5, yOff: 1.10, rotY: 1.57 },
    { id: 'soda_pack', x: 9.3, z: -1230.5, yOff: 1.10, rotY: 1.57 },
    { id: 'sparkling_water', x: 9.3, z: -1227.5, yOff: 1.68, rotY: 1.57 },
    { id: 'coffee', x: 9.3, z: -1225, yOff: 1.10, rotY: 1.57 },
    { id: 'cigarettes', x: 13, z: -1221.3, yOff: 1.10, rotY: Math.PI },
    { id: 'wax_bottle', x: 16, z: -1221.3, yOff: 1.10, rotY: Math.PI },
    { id: 'motor_oil', x: 19, z: -1221.3, yOff: 0.52, rotY: Math.PI },
    { id: 'coolant', x: 22, z: -1221.3, yOff: 0.52, rotY: Math.PI },
    { id: 'jerry_can', x: 25, z: -1221.3, yOff: 0.52, rotY: Math.PI },

    // Checkout desk smokes, chocolate, energy drink & coffee (back-left at x = -12, z = -1255)
    { id: 'cigarettes', x: -14.8, z: -1255.0, yOff: 1.28 },
    { id: 'cigarettes', x: -14.2, z: -1255.0, yOff: 1.28 },
    { id: 'chocolate', x: -13.4, z: -1255.0, yOff: 1.28 },
    { id: 'energy_drink', x: -10.4, z: -1255.0, yOff: 1.28 },
    { id: 'coffee', x: -9.8, z: -1255.0, yOff: 1.28 },
    // PSK Beer Boxes, Cold Beer & Extra Dairy Milk!
    { id: 'beer_box', x: -27.5, z: -1262.7, yOff: 0.52 },
    { id: 'beer_box', x: -25.2, z: -1262.7, yOff: 0.52 },
    { id: 'beer_box', x: -22.9, z: -1262.7, yOff: 0.52 },
    { id: 'beer_box', x: -20.6, z: -1262.7, yOff: 0.52 },
    { id: 'beer', x: -28.0, z: -1262.7, yOff: 1.68 },
    { id: 'beer', x: -27.1, z: -1262.7, yOff: 1.68 },
    { id: 'beer', x: -30.7, z: -1260.4, yOff: 1.10, rotY: 1.57 },
    { id: 'beer_box', x: -30.7, z: -1257.6, yOff: 0.52, rotY: 1.57 },
    { id: 'beer_box', x: -30.7, z: -1255.0, yOff: 0.52, rotY: 1.57 },
    { id: 'milk', x: -30.7, z: -1253.0, yOff: 1.68, rotY: 1.57 },
    { id: 'milk', x: -30.7, z: -1250.2, yOff: 1.68, rotY: 1.57 },
    { id: 'beer_box', x: 9.3, z: -1238.0, yOff: 0.52, rotY: 1.57 },
    { id: 'beer', x: 9.3, z: -1235.0, yOff: 1.68, rotY: 1.57 },
    { id: 'beer_box', x: 30.7, z: -1239.4, yOff: 0.52, rotY: -1.57 },
  ];

  pskPlacements.forEach((pl, i) => {
    const spec = SHOP_ITEMS.find((s) => s.id === pl.id)!;
    const holder = new THREE.Group();
    const mesh = createShopItemMesh(spec);
    mesh.scale.setScalar(1.26);
    mesh.rotation.y = pl.rotY ?? 0;
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.y = 0.008;
    holder.add(mesh, ring);
    const wy = baseY + pl.yOff;
    holder.position.set(pl.x, wy, pl.z);
    group.add(holder);
    slots.push({
      slotId: `psk_${pl.id}_${i}`,
      spec,
      x: pl.x,
      y: wy,
      z: pl.z,
      mesh: holder,
      available: true,
    });
  });

  // PSK Service & Satsuma Parts Clipboard on checkout desk
  const counterPaper = createPaperClipboard();
  counterPaper.position.set(PSK_INTERIOR.counterX, baseY + 1.3, PSK_INTERIOR.counterZ);
  group.add(counterPaper);

  return {
    group,
    slots,
    setSlotAvailable: (slotId, avail) => {
      const slot = slots.find((s) => s.slotId === slotId);
      if (slot) {
        slot.available = avail;
        slot.mesh.visible = avail;
      }
    },
    update: (_elapsed) => {},
    dispose: () => {
      group.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) (obj as THREE.Mesh).geometry.dispose();
      });
      ringMat.dispose();
    },
  };
}
