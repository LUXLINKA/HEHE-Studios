import * as THREE from 'three';

function configureTex(tex: THREE.CanvasTexture, repeatX = 1, repeatY = 1, srgb = true, maxAniso = 8): THREE.CanvasTexture {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

export interface ProceduralTexturePack {
  asphalt: THREE.CanvasTexture;
  asphaltBump: THREE.CanvasTexture;
  gravel: THREE.CanvasTexture;
  grass: THREE.CanvasTexture;
  rock: THREE.CanvasTexture;
  sand: THREE.CanvasTexture;
  woodRed: THREE.CanvasTexture;
  woodYellow: THREE.CanvasTexture;
  woodCream: THREE.CanvasTexture;
  woodMint: THREE.CanvasTexture;
  woodBlue: THREE.CanvasTexture;
  woodLog: THREE.CanvasTexture;
  roofTin: THREE.CanvasTexture;
  concrete: THREE.CanvasTexture;
  aptFacade: THREE.CanvasTexture;
  aptFacadeEmissive: THREE.CanvasTexture;
  shopTile: THREE.CanvasTexture;
  shelfItems: THREE.CanvasTexture;
  barkPine: THREE.CanvasTexture;
  barkBirch: THREE.CanvasTexture;
  pineBoughAlpha: THREE.CanvasTexture;
  birchLeafAlpha: THREE.CanvasTexture;
  grassBladeAlpha: THREE.CanvasTexture;
  rustPatina: THREE.CanvasTexture;
  shopSign: THREE.CanvasTexture;
  pskSign: THREE.CanvasTexture;
  repairSign: THREE.CanvasTexture;
  gasSign: THREE.CanvasTexture;
  lighthouseStripe: THREE.CanvasTexture;
  taxiSign: THREE.CanvasTexture;
  woodPlank: THREE.CanvasTexture;
  wallpaper: THREE.CanvasTexture;
  storePoster: THREE.CanvasTexture;
  licensePlate: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(maxAniso = 8): ProceduralTexturePack {
  const all: THREE.Texture[] = [];
  const track = (t: THREE.CanvasTexture) => {
    all.push(t);
    return t;
  };

  // Asphalt
  const [ac, actx] = makeCanvas(512, 512);
  actx.fillStyle = '#36393d';
  actx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 16000; i++) {
    const v = 42 + Math.floor(Math.random() * 44);
    actx.fillStyle = `rgb(${v},${v + 2},${v + 4})`;
    actx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  actx.fillStyle = 'rgba(20,22,25,0.22)';
  actx.fillRect(108, 0, 58, 512);
  actx.fillRect(346, 0, 58, 512);
  actx.fillStyle = 'rgba(235,232,222,0.88)';
  actx.fillRect(20, 0, 9, 512);
  actx.fillRect(483, 0, 9, 512);
  actx.fillStyle = 'rgba(238,200,72,0.92)';
  actx.fillRect(250, 26, 12, 168);
  actx.fillRect(250, 286, 12, 168);
  const asphalt = track(configureTex(new THREE.CanvasTexture(ac), 1, 1, true, maxAniso));

  // Asphalt bump
  const [ab, abctx] = makeCanvas(256, 256);
  abctx.fillStyle = '#808080';
  abctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 7000; i++) {
    const v = 88 + Math.floor(Math.random() * 90);
    abctx.fillStyle = `rgb(${v},${v},${v})`;
    abctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  const asphaltBump = track(configureTex(new THREE.CanvasTexture(ab), 1, 1, false, maxAniso));

  // Warm gravel
  const [gc, gctx] = makeCanvas(512, 512);
  gctx.fillStyle = '#9a7e5a';
  gctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 18000; i++) {
    const r = 128 + Math.floor(Math.random() * 54);
    const g = r - 24 + Math.floor(Math.random() * 10);
    gctx.fillStyle = `rgba(${r},${g},${g - 28},0.65)`;
    gctx.fillRect(Math.random() * 512, Math.random() * 512, 2 + Math.random() * 2, 2 + Math.random() * 2);
  }
  gctx.fillStyle = 'rgba(72,55,38,0.24)';
  gctx.fillRect(115, 0, 62, 512);
  gctx.fillRect(335, 0, 62, 512);
  const gravel = track(configureTex(new THREE.CanvasTexture(gc), 1, 1, true, maxAniso));

  // Detailed grass ground
  const [grc, grctx] = makeCanvas(512, 512);
  grctx.fillStyle = '#486832';
  grctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 16000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const lum = Math.random();
    grctx.strokeStyle = `rgb(${Math.floor(54 + lum * 42)},${Math.floor(84 + lum * 56)},${Math.floor(34 + lum * 28)})`;
    grctx.lineWidth = 1.4;
    grctx.beginPath();
    grctx.moveTo(x, y);
    grctx.lineTo(x + (Math.random() - 0.5) * 6, y - 5 - Math.random() * 6);
    grctx.stroke();
  }
  const grass = track(configureTex(new THREE.CanvasTexture(grc), 1, 1, true, maxAniso));

  // Granite rock
  const [rc, rctx] = makeCanvas(256, 256);
  rctx.fillStyle = '#6f716c';
  rctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 5500; i++) {
    const v = 84 + Math.floor(Math.random() * 62);
    rctx.fillStyle = `rgba(${v},${v + 1},${v - 2},0.55)`;
    rctx.fillRect(Math.random() * 256, Math.random() * 256, 3 + Math.random() * 4, 2 + Math.random() * 3);
  }
  const rock = track(configureTex(new THREE.CanvasTexture(rc), 1, 1, true, maxAniso));

  // Sand
  const [sc, sctx] = makeCanvas(256, 256);
  sctx.fillStyle = '#c5ae80';
  sctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 6000; i++) {
    const v = Math.floor(Math.random() * 36);
    sctx.fillStyle = `rgba(${180 + v},${156 + v},${112 + v},0.5)`;
    sctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  const sand = track(configureTex(new THREE.CanvasTexture(sc), 1, 1, true, maxAniso));

  // Wood board-and-batten helper
  const makeSiding = (baseHex: string, darkHex: string) => {
    const [wc, wctx] = makeCanvas(256, 256);
    wctx.fillStyle = baseHex;
    wctx.fillRect(0, 0, 256, 256);
    const bw = 32;
    for (let i = 0; i < 8; i++) {
      wctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.035)';
      wctx.fillRect(i * bw, 0, bw, 256);
      wctx.fillStyle = darkHex;
      wctx.fillRect(i * bw, 0, 3, 256);
    }
    return track(configureTex(new THREE.CanvasTexture(wc), 2, 1.5, true, maxAniso));
  };

  const woodRed = makeSiding('#8c3328', '#561c16');
  const woodYellow = makeSiding('#c99d45', '#8c6927');
  const woodCream = makeSiding('#d9d1be', '#9f9682');
  const woodMint = makeSiding('#7b9e84', '#506c57');
  const woodBlue = makeSiding('#587991', '#385164');

  // Horizontal logs
  const [lc, lctx] = makeCanvas(256, 256);
  for (let i = 0; i < 8; i++) {
    const y = i * 32;
    const g = lctx.createLinearGradient(0, y, 0, y + 32);
    g.addColorStop(0, '#5a3a1e');
    g.addColorStop(0.28, '#9f6c3d');
    g.addColorStop(0.65, '#86582f');
    g.addColorStop(1, '#4a2e16');
    lctx.fillStyle = g;
    lctx.fillRect(0, y, 256, 32);
  }
  const woodLog = track(configureTex(new THREE.CanvasTexture(lc), 2, 1.5, true, maxAniso));

  // Corrugated roof tin
  const [tc, tctx] = makeCanvas(256, 256);
  for (let x = 0; x < 256; x += 16) {
    const g = tctx.createLinearGradient(x, 0, x + 16, 0);
    g.addColorStop(0, '#23272b');
    g.addColorStop(0.5, '#525960');
    g.addColorStop(1, '#23272b');
    tctx.fillStyle = g;
    tctx.fillRect(x, 0, 16, 256);
  }
  const roofTin = track(configureTex(new THREE.CanvasTexture(tc), 3, 2, true, maxAniso));

  // Concrete
  const [cc, cctx] = makeCanvas(256, 256);
  cctx.fillStyle = '#8f8d86';
  cctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4500; i++) {
    const v = 120 + Math.floor(Math.random() * 44);
    cctx.fillStyle = `rgba(${v},${v - 1},${v - 4},0.45)`;
    cctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  cctx.strokeStyle = 'rgba(55,53,48,0.45)';
  cctx.lineWidth = 2;
  cctx.strokeRect(0, 0, 256, 256);
  const concrete = track(configureTex(new THREE.CanvasTexture(cc), 3, 3, true, maxAniso));

  // 1970s Nordic Concrete Apartment Block Facade + Night Lit Window Emissive Map!
  const [fc, fctx] = makeCanvas(512, 512);
  const [fec, fectx] = makeCanvas(512, 512);
  fctx.fillStyle = '#b9b3a3';
  fctx.fillRect(0, 0, 512, 512);
  fectx.fillStyle = '#000000';
  fectx.fillRect(0, 0, 512, 512);
  // Concrete panel seams
  fctx.strokeStyle = '#8f897c';
  fctx.lineWidth = 3;
  for (let row = 0; row < 5; row++) {
    const y = row * 102;
    fctx.beginPath();
    fctx.moveTo(0, y);
    fctx.lineTo(512, y);
    fctx.stroke();
    for (let col = 0; col < 5; col++) {
      const x = col * 102;
      fctx.strokeRect(x, y, 102, 102);
      // Window recess
      fctx.fillStyle = '#dfd9c8';
      fctx.fillRect(x + 18, y + 20, 66, 52);
      fctx.fillStyle = '#2d404f';
      fctx.fillRect(x + 22, y + 24, 58, 44);
      // Mullion cross
      fctx.fillStyle = '#e5e0d4';
      fctx.fillRect(x + 50, y + 24, 4, 44);
      // Random warm apartment lights at night
      if (Math.random() > 0.42) {
        fectx.fillStyle = Math.random() > 0.3 ? '#ffcf7d' : '#ffeed0';
        fectx.fillRect(x + 23, y + 25, 26, 42);
        fectx.fillRect(x + 54, y + 25, 26, 42);
      }
    }
  }
  const aptFacade = track(configureTex(new THREE.CanvasTexture(fc), 2, 1, true, maxAniso));
  const aptFacadeEmissive = track(configureTex(new THREE.CanvasTexture(fec), 2, 1, true, maxAniso));

  // Teimo's Shop retro checkerboard linoleum floor tile
  const [stc, stctx] = makeCanvas(256, 256);
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      stctx.fillStyle = (x + y) % 2 === 0 ? '#dcd4be' : '#9b937e';
      stctx.fillRect(x * 64, y * 64, 64, 64);
    }
  }
  const shopTile = track(configureTex(new THREE.CanvasTexture(stc), 5, 4, true, maxAniso));

  // Stocked shop grocery shelf texture (colorful 1970s Finnish cartons, oil jugs, coffee bags)
  const [shc, shctx] = makeCanvas(512, 256);
  shctx.fillStyle = '#4e3f30';
  shctx.fillRect(0, 0, 512, 256);
  const itemColors = ['#c93b2b', '#226597', '#e5b23a', '#357a49', '#d8d0bc', '#c46c2a', '#6b4585'];
  for (let row = 0; row < 4; row++) {
    const sy = 10 + row * 62;
    shctx.fillStyle = '#d1c8b2';
    shctx.fillRect(0, sy + 46, 512, 8);
    let x = 8;
    while (x < 488) {
      const w = 16 + Math.floor(Math.random() * 22);
      const h = 28 + Math.floor(Math.random() * 18);
      shctx.fillStyle = itemColors[Math.floor(Math.random() * itemColors.length)];
      shctx.fillRect(x, sy + 46 - h, w, h);
      shctx.fillStyle = 'rgba(255,255,255,0.45)';
      shctx.fillRect(x + 3, sy + 46 - h + 6, w - 6, 6);
      x += w + 6;
    }
  }
  const shelfItems = track(configureTex(new THREE.CanvasTexture(shc), 2, 1, true, maxAniso));

  // Scots Pine bark
  const [pbc, pbctx] = makeCanvas(256, 256);
  pbctx.fillStyle = '#5a3b27';
  pbctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 420; i++) {
    pbctx.fillStyle = Math.random() > 0.45 ? '#3f2819' : '#7b4f32';
    pbctx.fillRect(Math.random() * 256, Math.random() * 256, 4 + Math.random() * 8, 18 + Math.random() * 34);
  }
  const barkPine = track(configureTex(new THREE.CanvasTexture(pbc), 1, 3, true, maxAniso));

  // Silver Birch bark
  const [bbc, bbctx] = makeCanvas(256, 256);
  bbctx.fillStyle = '#e5e0d4';
  bbctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 240; i++) {
    bbctx.fillStyle = Math.random() > 0.25 ? '#2d2b28' : '#7c7568';
    bbctx.fillRect(Math.random() * 256, Math.random() * 256, 14 + Math.random() * 38, 2 + Math.random() * 4.5);
  }
  const barkBirch = track(configureTex(new THREE.CanvasTexture(bbc), 1, 3, true, maxAniso));

  // ---- LUSH MULTI-TIER BOTANICAL ALPHA-CUTOUT PINE BOUGH SPRAY ----
  const [pnc, pnctx] = makeCanvas(256, 256);
  pnctx.clearRect(0, 0, 256, 256);
  pnctx.strokeStyle = '#3c2514';
  pnctx.lineWidth = 7;
  pnctx.beginPath();
  pnctx.moveTo(128, 252);
  pnctx.lineTo(128, 26);
  pnctx.stroke();
  for (let i = 0; i < 19; i++) {
    const t = i / 18;
    const by = 232 - t * 194;
    const span = (1 - t * 0.64) * 108;
    for (const side of [-1, 1]) {
      pnctx.strokeStyle = '#472e19';
      pnctx.lineWidth = 3.2;
      pnctx.beginPath();
      pnctx.moveTo(128, by);
      pnctx.lineTo(128 + side * span, by - 26);
      pnctx.stroke();
      for (let k = 0; k < 36; k++) {
        const f = k / 35;
        const nx = 128 + side * span * f;
        const ny = by - 26 * f;
        const ang = (side > 0 ? -0.45 : Math.PI + 0.45) + (Math.random() - 0.5) * 1.8;
        const len = 18 + Math.random() * 17;
        const g = 62 + Math.floor(Math.random() * 62 + t * 28);
        const rC = Math.floor(g * (0.44 + t * 0.1));
        const bC = Math.floor(g * 0.42);
        pnctx.strokeStyle = `rgb(${rC},${g},${bC})`;
        pnctx.lineWidth = 3.1;
        pnctx.beginPath();
        pnctx.moveTo(nx, ny);
        pnctx.lineTo(nx + Math.cos(ang) * len, ny + Math.sin(ang) * len);
        pnctx.stroke();
      }
    }
  }
  const pineBoughAlpha = track(configureTex(new THREE.CanvasTexture(pnctx.canvas), 1, 1, true, maxAniso));
  pineBoughAlpha.wrapS = THREE.ClampToEdgeWrapping;
  pineBoughAlpha.wrapT = THREE.ClampToEdgeWrapping;

  // ---- FULLER BOTANICAL ALPHA-CUTOUT BIRCH LEAF SPRAY ----
  const [blc, blctx] = makeCanvas(256, 256);
  blctx.clearRect(0, 0, 256, 256);
  blctx.strokeStyle = '#5c4b37';
  blctx.lineWidth = 3.5;
  blctx.beginPath();
  blctx.moveTo(128, 252);
  blctx.quadraticCurveTo(120, 140, 128, 24);
  blctx.stroke();
  for (let i = 0; i < 175; i++) {
    const r = Math.sqrt(Math.random()) * 108;
    const a = Math.random() * Math.PI * 2;
    const lx = 128 + Math.cos(a) * r;
    const ly = 122 + Math.sin(a) * r * 0.94;
    const rot = Math.random() * Math.PI * 2;
    const sz = 11 + Math.random() * 12;
    const g = 112 + Math.floor(Math.random() * 78);
    const warm = Math.random() > 0.78 ? 0.85 : 0.65;
    blctx.save();
    blctx.translate(lx, ly);
    blctx.rotate(rot);
    blctx.fillStyle = `rgb(${Math.floor(g * warm)},${g},${Math.floor(g * 0.32)})`;
    blctx.beginPath();
    blctx.moveTo(0, -sz);
    blctx.quadraticCurveTo(sz * 0.92, 0, 0, sz);
    blctx.quadraticCurveTo(-sz * 0.92, 0, 0, -sz);
    blctx.fill();
    blctx.restore();
  }
  const birchLeafAlpha = track(configureTex(new THREE.CanvasTexture(blc), 1, 1, true, maxAniso));
  birchLeafAlpha.wrapS = THREE.ClampToEdgeWrapping;
  birchLeafAlpha.wrapT = THREE.ClampToEdgeWrapping;

  // ---- DETAILED MULTI-BLADE GRASS CLUSTER ALPHA TEXTURE ----
  const [gbc, gbctx] = makeCanvas(256, 256);
  gbctx.clearRect(0, 0, 256, 256);
  for (let i = 0; i < 18; i++) {
    const bx = 26 + (i / 17) * 204 + (Math.random() - 0.5) * 14;
    const h = 115 + Math.random() * 125;
    const sway = (Math.random() - 0.5) * 56;
    const w = 9 + Math.random() * 6;
    const grad = gbctx.createLinearGradient(bx, 256, bx + sway, 256 - h);
    grad.addColorStop(0, '#2a3f1a');
    grad.addColorStop(0.55, '#547c32');
    grad.addColorStop(1, '#9ab84e');
    gbctx.fillStyle = grad;
    gbctx.beginPath();
    gbctx.moveTo(bx - w * 0.5, 256);
    gbctx.quadraticCurveTo(bx + sway * 0.35 - w * 0.25, 256 - h * 0.6, bx + sway, 256 - h);
    gbctx.quadraticCurveTo(bx + sway * 0.35 + w * 0.25, 256 - h * 0.6, bx + w * 0.5, 256);
    gbctx.closePath();
    gbctx.fill();
  }
  const grassBladeAlpha = track(configureTex(new THREE.CanvasTexture(gbc), 1, 1, true, maxAniso));
  grassBladeAlpha.wrapS = THREE.ClampToEdgeWrapping;
  grassBladeAlpha.wrapT = THREE.ClampToEdgeWrapping;

  // Oxidized Rust Patina texture for abandoned cars
  const [ruc, ructx] = makeCanvas(256, 256);
  ructx.fillStyle = '#734a36';
  ructx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3500; i++) {
    ructx.fillStyle = Math.random() > 0.45 ? 'rgba(138,68,32,0.55)' : 'rgba(66,54,48,0.45)';
    ructx.fillRect(Math.random() * 256, Math.random() * 256, 3 + Math.random() * 9, 3 + Math.random() * 8);
  }
  const rustPatina = track(configureTex(new THREE.CanvasTexture(ruc), 2, 2, true, maxAniso));

  // Signs
  const makeSign = (bg: string, fg: string, accent: string, title: string, sub: string) => {
    const [cv, cx] = makeCanvas(512, 128);
    cx.fillStyle = bg;
    cx.fillRect(0, 0, 512, 128);
    cx.strokeStyle = fg;
    cx.lineWidth = 8;
    cx.strokeRect(8, 8, 496, 112);
    cx.fillStyle = accent;
    cx.font = 'bold 54px sans-serif';
    cx.textAlign = 'center';
    cx.textBaseline = 'middle';
    cx.fillText(title, 256, 54);
    cx.fillStyle = fg;
    cx.font = '600 18px sans-serif';
    cx.fillText(sub, 256, 94);
    const t = track(configureTex(new THREE.CanvasTexture(cv), 1, 1, true, maxAniso));
    t.wrapS = THREE.ClampToEdgeWrapping;
    t.wrapT = THREE.ClampToEdgeWrapping;
    return t;
  };

  const shopSign = makeSign('#1b4f82', '#f2ede2', '#f7e17c', 'KYLÄKAUPPA', "TEIMO'S · OPEN · FUEL · COFFEE");
  const pskSign = makeSign('#14478e', '#ffd42a', '#ffd42a', 'PSK MARKET', '24H · GROCERIES · SATSUMA PARTS · FUEL');
  const repairSign = makeSign('#2d3134', '#f2ede2', '#e5a93c', 'MÄKELÄ AUTO', 'REPAIR · TUNE · PAINT · V8');
  const gasSign = makeSign('#b93829', '#f2ede2', '#f2ede2', 'KESÄ-BENSA', '95 · 98 · DIESEL');

  // Red & white striped Lighthouse exterior texture
  const [lhc, lhctx] = makeCanvas(256, 512);
  for (let b = 0; b < 6; b++) {
    lhctx.fillStyle = b % 2 === 0 ? '#f0ede6' : '#ba3128';
    lhctx.fillRect(0, b * (512 / 6), 256, 512 / 6 + 1);
  }
  for (let i = 0; i < 2400; i++) {
    lhctx.fillStyle = Math.random() > 0.5 ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.05)';
    lhctx.fillRect(Math.random() * 256, Math.random() * 512, 4, 4);
  }
  const lighthouseStripe = track(configureTex(new THREE.CanvasTexture(lhc), 1, 1, true, maxAniso));

  // Rooftop yellow TAKSI sign
  const [txc, txctx] = makeCanvas(256, 64);
  txctx.fillStyle = '#f2c12e';
  txctx.fillRect(0, 0, 256, 64);
  txctx.strokeStyle = '#1d1f21';
  txctx.lineWidth = 6;
  txctx.strokeRect(3, 3, 250, 58);
  txctx.fillStyle = '#17191c';
  txctx.font = 'bold 40px sans-serif';
  txctx.textAlign = 'center';
  txctx.textBaseline = 'middle';
  txctx.fillText('TAKSI', 128, 34);
  const taxiSign = track(configureTex(new THREE.CanvasTexture(txc), 1, 1, true, maxAniso));

  // Interior warm pine floor planks
  const [wpc, wpctx] = makeCanvas(256, 256);
  wpctx.fillStyle = '#8d653e';
  wpctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 8; y++) {
    const shade = (y % 3 === 0 ? 12 : y % 2 === 0 ? -8 : 0);
    wpctx.fillStyle = `rgb(${142 + shade},${101 + Math.floor(shade * 0.7)},${62 + Math.floor(shade * 0.45)})`;
    wpctx.fillRect(0, y * 32, 256, 30);
    wpctx.fillStyle = '#4f351d';
    wpctx.fillRect(0, y * 32 + 30, 256, 2);
  }
  const woodPlank = track(configureTex(new THREE.CanvasTexture(wpc), 4, 4, true, maxAniso));

  // Cozy retro Finnish cottage striped wallpaper
  const [wlc, wlctx] = makeCanvas(256, 256);
  wlctx.fillStyle = '#dfd6bf';
  wlctx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 24) {
    wlctx.fillStyle = x % 48 === 0 ? 'rgba(130,118,92,0.16)' : 'rgba(160,148,118,0.08)';
    wlctx.fillRect(x, 0, 12, 256);
  }
  const wallpaper = track(configureTex(new THREE.CanvasTexture(wlc), 3, 2, true, maxAniso));

  // Store window sale poster
  const [psc, psctx] = makeCanvas(128, 180);
  psctx.fillStyle = '#f2da4e';
  psctx.fillRect(0, 0, 128, 180);
  psctx.fillStyle = '#bd2d24';
  psctx.fillRect(8, 8, 112, 46);
  psctx.fillStyle = '#ffffff';
  psctx.font = 'bold 26px sans-serif';
  psctx.textAlign = 'center';
  psctx.fillText('ALE!', 64, 40);
  psctx.fillStyle = '#1b222c';
  psctx.font = 'bold 18px sans-serif';
  psctx.fillText('KAHVI', 64, 86);
  psctx.fillText('25 mk', 64, 114);
  psctx.fillStyle = '#1e5a96';
  psctx.fillRect(18, 132, 92, 30);
  psctx.fillStyle = '#fff';
  psctx.font = 'bold 14px sans-serif';
  psctx.fillText('MAKKARA', 64, 152);
  const storePoster = track(configureTex(new THREE.CanvasTexture(psc), 1, 1, true, maxAniso));

  // Finnish license plate
  const [lpc, lpctx] = makeCanvas(256, 64);
  lpctx.fillStyle = '#f3f1ea';
  lpctx.fillRect(0, 0, 256, 64);
  lpctx.strokeStyle = '#1f2328';
  lpctx.lineWidth = 6;
  lpctx.strokeRect(3, 3, 250, 58);
  lpctx.fillStyle = '#164587';
  lpctx.fillRect(6, 6, 32, 52);
  lpctx.fillStyle = '#ffffff';
  lpctx.font = 'bold 16px sans-serif';
  lpctx.fillText('FI', 14, 42);
  lpctx.fillStyle = '#181a1d';
  lpctx.font = 'bold 36px monospace';
  lpctx.textAlign = 'center';
  lpctx.textBaseline = 'middle';
  lpctx.fillText('KSJ-74', 146, 34);
  const licensePlate = track(configureTex(new THREE.CanvasTexture(lpc), 1, 1, true, maxAniso));
  licensePlate.wrapS = THREE.ClampToEdgeWrapping;
  licensePlate.wrapT = THREE.ClampToEdgeWrapping;

  // Soft contact shadow
  const [csc, csctx] = makeCanvas(128, 128);
  const rg = csctx.createRadialGradient(64, 64, 12, 64, 64, 60);
  rg.addColorStop(0, 'rgba(0,0,0,0.65)');
  rg.addColorStop(0.55, 'rgba(0,0,0,0.28)');
  rg.addColorStop(1, 'rgba(0,0,0,0)');
  csctx.fillStyle = rg;
  csctx.fillRect(0, 0, 128, 128);
  const contactShadow = track(configureTex(new THREE.CanvasTexture(csc), 1, 1, true, 1));
  contactShadow.wrapS = THREE.ClampToEdgeWrapping;
  contactShadow.wrapT = THREE.ClampToEdgeWrapping;

  return {
    asphalt,
    asphaltBump,
    gravel,
    grass,
    rock,
    sand,
    woodRed,
    woodYellow,
    woodCream,
    woodMint,
    woodBlue,
    woodLog,
    roofTin,
    concrete,
    aptFacade,
    aptFacadeEmissive,
    shopTile,
    shelfItems,
    barkPine,
    barkBirch,
    pineBoughAlpha,
    birchLeafAlpha,
    grassBladeAlpha,
    rustPatina,
    shopSign,
    pskSign,
    repairSign,
    gasSign,
    lighthouseStripe,
    taxiSign,
    woodPlank,
    wallpaper,
    storePoster,
    licensePlate,
    contactShadow,
    dispose: () => all.forEach((t) => t.dispose()),
  };
}
