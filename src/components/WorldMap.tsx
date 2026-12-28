import { useEffect, useRef } from 'react';
import {
  AIRPORTS,
  DIRT_ROADS,
  HIGHWAY_POINTS,
  JUMP_RAMPS,
  LANDMARKS,
  RACE_TRACK,
  SUN_RAY_HIGHWAYS,
  WORLD_HALF_X,
  WORLD_HALF_Z,
  getLakeDepthFactor,
  noise2D,
} from '../game/worldLayout';
import { DeliveryJob, VehicleMapInfo, isPlaneKind } from '../game/types';

interface WorldMapProps {
  playerX: number;
  playerZ: number;
  playerHeading: number;
  vehicles: VehicleMapInfo[];
  boatPos?: { x: number; z: number; heading: number };
  fittanPos: { x: number; z: number; heading: number };
  taxiPos?: { x: number; z: number; heading: number };
  highwayTruckPos?: { x: number; z: number; heading: number };
  grandmaPos?: { x: number; z: number };
  aiCars: Array<{ x: number; z: number; heading: number }>;
  raceNpcPos?: Array<{ x: number; z: number; heading: number }>;
  droppedItemsPos?: Array<{ x: number; z: number }>;
  activeJob: DeliveryJob | null;
  width: number;
  height: number;
  expanded?: boolean;
  onClick?: () => void;
}

const bgCache = new Map<string, HTMLCanvasElement>();

function getStaticMapBg(w: number, h: number): HTMLCanvasElement {
  const key = `${w}x${h}`;
  const hit = bgCache.get(key);
  if (hit) return hit;

  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  const toX = (wx: number) => ((wx + WORLD_HALF_X) / (WORLD_HALF_X * 2)) * w;
  const toY = (wz: number) => ((wz + WORLD_HALF_Z) / (WORLD_HALF_Z * 2)) * h;

  // Lush colorful Finnish countryside meadow green base!
  ctx.fillStyle = '#4e8a42';
  ctx.fillRect(0, 0, w, h);

  // Topographic color bands: bright sunlit meadows, lush pine forests, golden shores, azure lakes, mountain peaks
  const stepX = Math.max(2, Math.floor(w / 140));
  const stepY = Math.max(2, Math.floor(h / 105));
  for (let py = 0; py < h; py += stepY) {
    for (let px = 0; px < w; px += stepX) {
      const wx = (px / w) * WORLD_HALF_X * 2 - WORLD_HALF_X;
      const wz = (py / h) * WORLD_HALF_Z * 2 - WORLD_HALF_Z;
      const lake = getLakeDepthFactor(wx, wz);
      const vuori = Math.hypot((wx - 1380) / 360, (wz + 1020) / 320);

      if (lake > 0.20) {
        ctx.fillStyle = lake > 0.52 ? '#1f70a6' : '#3594c7';
        ctx.fillRect(px, py, stepX, stepY);
      } else if (lake > 0.06) {
        ctx.fillStyle = '#d4bf7e';
        ctx.fillRect(px, py, stepX, stepY);
      } else if (vuori < 0.72) {
        ctx.fillStyle = vuori < 0.34 ? '#dbe4ea' : '#7b878c';
        ctx.fillRect(px, py, stepX, stepY);
      } else if (Math.abs(wx) > 2360 && Math.abs(wx) < 2620) {
        ctx.fillStyle = '#5f7356';
        ctx.fillRect(px, py, stepX, stepY);
      } else if (Math.abs(wz) > 1640 && Math.abs(wz) < 1860) {
        ctx.fillStyle = '#5f7356';
        ctx.fillRect(px, py, stepX, stepY);
      } else {
        const forest = noise2D(wx * 0.0014 + 3.1, wz * 0.0014 - 2.2);
        if (forest > 0.56) {
          ctx.fillStyle = '#2f6b2e';
          ctx.fillRect(px, py, stepX, stepY);
        } else if (forest > 0.44) {
          ctx.fillStyle = '#407e37';
          ctx.fillRect(px, py, stepX, stepY);
        } else {
          ctx.fillStyle = '#62a04a';
          ctx.fillRect(px, py, stepX, stepY);
        }
      }
    }
  }

  // Tiny stylized green pine tree dots across forest regions so the map clearly shows trees!
  const treeCount = w >= 420 ? 520 : 140;
  for (let i = 0; i < treeCount; i++) {
    const s1 = Math.sin(i * 12.9898) * 43758.5453;
    const s2 = Math.sin(i * 78.233 + 1.7) * 24634.6345;
    const u = s1 - Math.floor(s1);
    const v = s2 - Math.floor(s2);
    const wx = (u * 2 - 1) * WORLD_HALF_X * 0.94;
    const wz = (v * 2 - 1) * WORLD_HALF_Z * 0.94;
    if (getLakeDepthFactor(wx, wz) > 0.08) continue;
    const nearAp = AIRPORTS.some((ap) => Math.abs(wx - ap.cx) < ap.padHalfX + 90 && Math.abs(wz - ap.cz) < ap.padHalfZ + 90);
    if (nearAp) continue;
    const forest = noise2D(wx * 0.0014 + 3.1, wz * 0.0014 - 2.2);
    if (forest < 0.46) continue;
    const tx = toX(wx);
    const ty = toY(wz);
    const r = w >= 420 ? 2.4 : 1.3;
    ctx.fillStyle = '#1e4e20';
    ctx.beginPath();
    ctx.arc(tx, ty, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2d7531';
    ctx.beginPath();
    ctx.arc(tx - r * 0.25, ty - r * 0.25, r * 0.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Inner & backcountry roads (warm sandy dirt vs crisp gray asphalt!)
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  DIRT_ROADS.forEach((road) => {
    ctx.beginPath();
    road.points.forEach((pt, idx) => {
      if (idx === 0) ctx.moveTo(toX(pt.x), toY(pt.z));
      else ctx.lineTo(toX(pt.x), toY(pt.z));
    });
    if (road.type === 'asphalt') {
      ctx.strokeStyle = '#d4dae0';
      ctx.lineWidth = Math.max(2.0, w * 0.0082);
      ctx.stroke();
      ctx.strokeStyle = '#3b4147';
      ctx.lineWidth = Math.max(1.2, w * 0.0052);
      ctx.stroke();
    } else {
      ctx.strokeStyle = '#bfa06d';
      ctx.lineWidth = Math.max(1.4, w * 0.0055);
      ctx.stroke();
    }
  });

  // 8 Radial SUN-RAY HIGHWAYS radiating outward from the Ring Highway!
  SUN_RAY_HIGHWAYS.forEach((ray) => {
    ctx.beginPath();
    ctx.moveTo(toX(ray.start.x), toY(ray.start.z));
    ctx.lineTo(toX(ray.end.x), toY(ray.end.z));
    ctx.strokeStyle = '#e0e4e8';
    ctx.lineWidth = Math.max(2.0, w * 0.0088);
    ctx.stroke();
    ctx.strokeStyle = '#363b40';
    ctx.lineWidth = Math.max(1.2, w * 0.0058);
    ctx.stroke();
    if (w >= 420) {
      ctx.save();
      ctx.setLineDash([4, 5]);
      ctx.strokeStyle = 'rgba(246, 206, 68, 0.85)';
      ctx.lineWidth = 0.9;
      ctx.stroke();
      ctx.restore();
    }
  });

  // Ring Highway oval loop
  ctx.beginPath();
  HIGHWAY_POINTS.forEach((pt, idx) => {
    if (idx === 0) ctx.moveTo(toX(pt.x), toY(pt.z));
    else ctx.lineTo(toX(pt.x), toY(pt.z));
  });
  ctx.closePath();
  ctx.strokeStyle = '#e0e4e8';
  ctx.lineWidth = Math.max(2.6, w * 0.0115);
  ctx.stroke();
  ctx.strokeStyle = '#34393f';
  ctx.lineWidth = Math.max(1.6, w * 0.0078);
  ctx.stroke();
  if (w >= 420) {
    ctx.save();
    ctx.setLineDash([4, 5]);
    ctx.strokeStyle = 'rgba(246, 206, 68, 0.85)';
    ctx.lineWidth = 1.0;
    ctx.stroke();
    ctx.restore();
  }

  // Kesäjärvi Speedway racing oval
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(
    toX(RACE_TRACK.cx),
    toY(RACE_TRACK.cz),
    (RACE_TRACK.rx / (WORLD_HALF_X * 2)) * w,
    (RACE_TRACK.rz / (WORLD_HALF_Z * 2)) * h,
    0,
    0,
    Math.PI * 2
  );
  ctx.strokeStyle = '#ef4444';
  ctx.lineWidth = Math.max(3.0, w * 0.013);
  ctx.stroke();
  ctx.strokeStyle = '#25292e';
  ctx.lineWidth = Math.max(1.8, w * 0.0085);
  ctx.stroke();
  ctx.restore();

  // BOTH AIRPORTS (concrete apron pad + dark tarmac runway + crisp dashed centerline + ICAO label!)
  AIRPORTS.forEach((ap) => {
    const px = toX(ap.cx);
    const py = toY(ap.cz);
    const pw = ((ap.padHalfX * 2) / (WORLD_HALF_X * 2)) * w;
    const ph = ((ap.padHalfZ * 2) / (WORLD_HALF_Z * 2)) * h;
    ctx.fillStyle = '#9aa1a8';
    ctx.fillRect(px - pw / 2, py - ph / 2, pw, ph);
    ctx.strokeStyle = '#4f555c';
    ctx.lineWidth = 1;
    ctx.strokeRect(px - pw / 2, py - ph / 2, pw, ph);

    const rw = (ap.runwayLen / (WORLD_HALF_X * 2)) * w;
    const rh = Math.max(2.5, (ap.runwayWidth / (WORLD_HALF_Z * 2)) * h);
    ctx.fillStyle = '#1e2226';
    ctx.fillRect(px - rw / 2, py - rh / 2, rw, rh);
    ctx.save();
    ctx.setLineDash([3, 3]);
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = Math.max(0.7, w >= 420 ? 1.2 : 0.8);
    ctx.beginPath();
    ctx.moveTo(px - rw / 2 + 2, py);
    ctx.lineTo(px + rw / 2 - 2, py);
    ctx.stroke();
    ctx.restore();

    if (w >= 420) {
      ctx.font = 'bold 10px "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = '#fef08a';
      ctx.textAlign = 'center';
      ctx.strokeStyle = '#111827';
      ctx.lineWidth = 2.5;
      ctx.strokeText(`✈ ${ap.code}`, px, py - ph / 2 - 4);
      ctx.fillText(`✈ ${ap.code}`, px, py - ph / 2 - 4);
    }
  });

  // Jump ramp amber chevron dots
  JUMP_RAMPS.forEach((r) => {
    ctx.fillStyle = '#fb923c';
    ctx.fillRect(toX(r.x) - (w >= 420 ? 3 : 1.5), toY(r.z) - (w >= 420 ? 3 : 1.5), w >= 420 ? 6 : 3, w >= 420 ? 6 : 3);
  });

  // Named landmark dots with dark text halo for high legibility on green terrain
  LANDMARKS.forEach((lm) => {
    if (lm.kind === 'gas' || lm.kind === 'garage' || lm.kind === 'bus_stop' || lm.kind === 'airport') return;
    const px = toX(lm.x);
    const py = toY(lm.z);
    ctx.fillStyle =
      lm.kind === 'shop' ? '#38bdf8' :
      lm.kind === 'psk' ? '#facc15' :
      lm.kind === 'mosque' ? '#14b8a6' :
      lm.kind === 'lighthouse' ? '#f87171' :
      lm.kind === 'grandma' ? '#f472b6' :
      lm.kind === 'repair' ? '#fb923c' :
      lm.kind === 'speedway' ? '#f43f5e' :
      lm.kind === 'apartments' ? '#e5e7eb' :
      lm.kind === 'homestead' ? '#f59e0b' : '#f3efe6';
    ctx.strokeStyle = '#142014';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(px, py, w >= 420 ? 4.2 : 2.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (w >= 420) {
      ctx.font = '600 9.5px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(15, 28, 16, 0.85)';
      ctx.lineWidth = 2.6;
      ctx.strokeText(lm.name, px, py - 7);
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(lm.name, px, py - 7);
    }
  });

  bgCache.set(key, c);
  return c;
}

export function WorldMap({
  playerX,
  playerZ,
  playerHeading,
  vehicles,
  boatPos,
  fittanPos,
  taxiPos,
  highwayTruckPos,
  grandmaPos,
  aiCars,
  raceNpcPos,
  droppedItemsPos,
  activeJob,
  width,
  height,
  expanded = false,
  onClick,
}: WorldMapProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const bg = getStaticMapBg(width, height);
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(bg, 0, 0);

    const toX = (wx: number) => ((wx + WORLD_HALF_X) / (WORLD_HALF_X * 2)) * width;
    const toY = (wz: number) => ((wz + WORLD_HALF_Z) / (WORLD_HALF_Z * 2)) * height;

    // Gold dashed destination route line!
    if (activeJob) {
      ctx.save();
      ctx.setLineDash([5, 4]);
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = expanded ? 2.4 : 1.7;
      ctx.beginPath();
      ctx.moveTo(toX(playerX), toY(playerZ));
      ctx.lineTo(toX(activeJob.x), toY(activeJob.z));
      ctx.stroke();
      ctx.restore();
    }

    // AI traffic cruisers
    ctx.fillStyle = '#cbd5e1';
    aiCars.forEach((c) => {
      ctx.beginPath();
      ctx.arc(toX(c.x), toY(c.z), expanded ? 2.5 : 1.3, 0, Math.PI * 2);
      ctx.fill();
    });

    // All drivable vehicles & 5 flyable planes!
    vehicles.forEach((v) => {
      if (v.isCurrent) return;
      const vx = toX(v.x);
      const vy = toY(v.z);
      if (isPlaneKind(v.kind)) {
        ctx.save();
        ctx.translate(vx, vy);
        ctx.rotate(-v.heading + Math.PI);
        const s = expanded ? 5.5 : 3.2;
        ctx.fillStyle = v.kind === 'jet' ? '#38bdf8' : v.kind === 'extra' ? '#f43f5e' : '#fef08a';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(0, -s);
        ctx.lineTo(s * 0.25, -s * 0.15);
        ctx.lineTo(s * 1.15, s * 0.2);
        ctx.lineTo(s * 0.22, s * 0.35);
        ctx.lineTo(0, s * 0.85);
        ctx.lineTo(-s * 0.22, s * 0.35);
        ctx.lineTo(-s * 1.15, s * 0.2);
        ctx.lineTo(-s * 0.25, -s * 0.15);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else {
        ctx.fillStyle =
          v.kind === 'hayosiko' ? '#3b82f6' :
          v.kind === 'ferndale' ? '#f59e0b' :
          v.kind === 'moped' ? '#ef4444' :
          v.kind === 'satsuma' ? '#facc15' :
          v.kind === 'ruscko' ? '#a3e635' :
          v.kind === 'svoboda' ? '#f1f5f9' :
          v.kind === 'tractor' ? '#fb923c' :
          v.kind === 'truck' ? '#84cc16' :
          v.kind === 'f1' ? '#ff2a2a' :
          v.kind === 'rusty' ? '#b45309' : '#e5a93c';
        ctx.fillRect(vx - 2.3, vy - 2.3, expanded ? 5.6 : 3.6, expanded ? 5.6 : 3.6);
      }
    });

    // Motor Boat dot
    if (boatPos) {
      ctx.fillStyle = '#38bdf8';
      ctx.strokeStyle = '#082f49';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(toX(boatPos.x), toY(boatPos.z), expanded ? 4.2 : 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Grandma dot
    if (grandmaPos) {
      ctx.fillStyle = '#f472b6';
      ctx.beginPath();
      ctx.arc(toX(grandmaPos.x), toY(grandmaPos.z), expanded ? 3.8 : 2.1, 0, Math.PI * 2);
      ctx.fill();
    }

    // Drunk green Fittan dot
    ctx.fillStyle = '#4ade80';
    ctx.strokeStyle = '#052e16';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(toX(fittanPos.x), toY(fittanPos.z), expanded ? 4.5 : 2.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Taxi dot
    if (taxiPos) {
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(toX(taxiPos.x), toY(taxiPos.z), expanded ? 4.2 : 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Highway cargo truck dot
    if (highwayTruckPos) {
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(toX(highwayTruckPos.x) - (expanded ? 4 : 2.2), toY(highwayTruckPos.z) - (expanded ? 4 : 2.2), expanded ? 8 : 4.4, expanded ? 8 : 4.4);
    }

    // Live NPC Speedway Racers
    if (raceNpcPos && raceNpcPos.length > 0) {
      const racerColors = ['#e11d48', '#2563eb', '#eab308'];
      raceNpcPos.forEach((r, idx) => {
        ctx.fillStyle = racerColors[idx % racerColors.length];
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = expanded ? 1.2 : 0.8;
        ctx.beginPath();
        ctx.arc(toX(r.x), toY(r.z), expanded ? 4.0 : 2.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });
    }

    // Dropped world items
    if (droppedItemsPos && droppedItemsPos.length > 0) {
      ctx.fillStyle = '#fb923c';
      droppedItemsPos.forEach((d) => {
        ctx.fillRect(toX(d.x) - (expanded ? 2.5 : 1.4), toY(d.z) - (expanded ? 2.5 : 1.4), expanded ? 5 : 2.8, expanded ? 5 : 2.8);
      });
    }

    // Active destination pin
    if (activeJob) {
      const jpX = toX(activeJob.x);
      const jpY = toY(activeJob.z);
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = expanded ? 2.4 : 1.7;
      ctx.beginPath();
      ctx.arc(jpX, jpY, expanded ? 10 : 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(jpX, jpY, expanded ? 3.5 : 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Player directional chevron
    ctx.save();
    ctx.translate(toX(playerX), toY(playerZ));
    ctx.rotate(-playerHeading + Math.PI);
    const sz = expanded ? 8.5 : 5.4;
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -sz);
    ctx.lineTo(sz * 0.72, sz * 0.8);
    ctx.lineTo(0, sz * 0.35);
    ctx.lineTo(-sz * 0.72, sz * 0.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }, [playerX, playerZ, playerHeading, vehicles, boatPos, fittanPos, taxiPos, highwayTruckPos, grandmaPos, aiCars, raceNpcPos, droppedItemsPos, activeJob, width, height, expanded]);

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      onClick={onClick}
      className={`block rounded-sm border border-[#e5a93c]/55 ${onClick ? 'cursor-pointer hover:border-[#f0b952] transition-colors' : ''}`}
      style={{ width, height }}
    />
  );
}
