import { useEffect, useRef, useState } from 'react';
import {
  Beer,
  Clock,
  Compass,
  Fuel,
  Maximize2,
  Minimize2,
  Pause,
  Plane,
  Play,
  Settings,
  ShieldAlert,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { SummerCarEngine } from './game/engine';
import {
  ActiveModal,
  CAR_PARTS,
  DELIVERY_JOBS,
  GraphicsPreset,
  HudSnapshot,
  MaxFpsOption,
  MusicTrackId,
  PAINT_SWATCHES,
  SHOP_ITEMS,
  WeatherMode,
} from './game/types';
import { WorldMap } from './components/WorldMap';
import { ServicePaperModal } from './components/ServicePaperModal';

function formatClock(hours: number): string {
  const h = Math.floor(hours) % 24;
  const m = Math.floor((hours - Math.floor(hours)) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function weatherLabel(w: WeatherMode): string {
  if (w === 'normal_rain') return 'Rain';
  if (w === 'foggy_rain') return 'Fog Rain';
  if (w === 'heavy_rain') return 'Storm';
  if (w === 'windstorm') return 'Windstorm';
  if (w === 'snow') return 'Snow';
  return 'Clear';
}

function musicLabel(track: MusicTrackId): string {
  if (track === 'folk') return 'Folk';
  if (track === 'synth') return 'Synth';
  if (track === 'chill') return 'Chill';
  if (track === 'desert') return 'Oud';
  return 'Off';
}

const INITIAL_SNAPSHOT: HudSnapshot = {
  started: false,
  inCar: true,
  inBoat: false,
  ridingWith: null,
  hitchhiking: false,
  isDead: false,
  deathCause: '',
  currentVehicleId: 'kallio',
  currentVehicleName: 'Kallio 1200',
  currentVehicleKind: 'kallio',
  speedKmh: 0,
  rpmNorm: 0.14,
  gear: 'N',
  fuel: 88,
  engineTemp: 68,
  engineHealth: 100,
  thirst: 92,
  hunger: 88,
  stress: 12,
  cigaretteCount: 5,
  money: 3000,
  headlights: false,
  hoodOpen: false,
  surface: 'gravel',
  locationName: 'Homestead',
  odometerKm: 0,
  timeHours: 17.8,
  dayCycleRunning: true,
  timeOfDay: 'golden',
  weather: 'clear',
  season: 'summer',
  weatherAuto: true,
  cameraMode: 'chase',
  graphicsPreset: 'balanced',
  muted: false,
  prompt: null,
  activeJob: null,
  distanceToJob: null,
  ownedParts: [],
  installedParts: [],
  satsumaParts: [],
  inventoryParts: [],
  satsumaSkinEnabled: true,
  satsumaSkinUrl: '/assets/aistudio/template_80b49b6a.png',
  satsumaSkinName: 'template_80b49b6a.png',
  paintId: 'ochre',
  completedJobs: [],
  notification: null,
  teimoLine: null,
  subtitle: null,
  playerX: 534,
  playerZ: -26,
  playerHeading: -Math.PI * 0.5,
  vehicles: [],
  boatPos: { x: -348, z: -182, heading: -Math.PI * 0.5 },
  fittanPos: { x: 0, z: 0, heading: 0 },
  taxiPos: { x: 0, z: 0, heading: 0 },
  highwayTruckPos: { x: 0, z: 0, heading: 0 },
  grandmaPos: { x: 840, z: -422.4 },
  aiCars: [],
  damageFlash: 0,
  insideShop: false,
  insidePSK: false,
  radioActive: false,
  carRadioOn: false,
  discoveredF1: false,
  heldItem: null,
  heldItemPaid: false,
  vehicleW12: false,
  vehicleGripTires: false,
  vehicleRaceLivery: false,
  vehicleGtWheels: false,
  vehicleGtSteering: false,
  vehicleGtSkin: false,
  trunkItems: [],
  race: {
    active: false,
    countdown: 0,
    lap: 1,
    totalLaps: 2,
    position: 1,
    totalRacers: 4,
    elapsed: 0,
    lastResult: null,
  },
  flight: {
    isPlane: false,
    iasKnots: 0,
    altM: 0,
    aglM: 0,
    vsiMs: 0,
    headingDeg: 0,
    throttle: 0,
    pitchDeg: 0,
    rollDeg: 0,
    flaps: 0,
    gearDown: true,
    hasRetractableGear: false,
    onGround: true,
    stalling: false,
    brakes: false,
    lastLanding: null,
  },
  boxing: {
    active: false,
    betSide: 'red',
    betAmount: 0,
    timer: 0,
    duration: 14,
    redHp: 100,
    blueHp: 100,
    lastResult: null,
  },
  police: {
    wanted: false,
    fineAmount: 120,
    distanceM: 999,
    reason: '',
  },
  zone: 'finland',
  musicTrack: 'off',
  inBoxingStudio: false,
  inApartment: false,
  inPubNappo: false,
  fatigue: 10,
  sleeping: false,
  fps: 60,
  fpsMode: 'vsync',
  hasSave: false,
  saveSummary: '3000 mk · 0.0 km',
  settings: {
    vsyncEnabled: true,
    maxFps: 120,
    graphicsPreset: 'balanced',
    resolutionScale: 1.0,
    shadowsEnabled: true,
    mouseSensitivity: 1.0,
  },
  pointerLocked: false,
  isFullscreen: false,
  raceNpcPos: [],
  droppedItemsPos: [],
  airborne: false,
  webglLost: false,
};

export function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<SummerCarEngine | null>(null);
  const [snap, setSnap] = useState<HudSnapshot>(INITIAL_SNAPSHOT);
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [betSide, setBetSide] = useState<'red' | 'blue'>('red');
  const [betAmount, setBetAmount] = useState<number>(150);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    const engine = new SummerCarEngine(
      el,
      (next) => setSnap(next),
      (modal) => setActiveModal(modal)
    );
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const closeModal = () => {
    setActiveModal(null);
    engineRef.current?.setModalOpen(null);
  };

  const openModal = (modal: ActiveModal) => {
    setActiveModal(modal);
    engineRef.current?.setModalOpen(modal);
  };

  const panelBg = 'bg-[#121916]/88 border border-white/12 text-[#f3efe6]';

  const hideCursor = snap.started && !activeModal && !snap.isDead;
  const maxFpsOptions: Array<{ value: MaxFpsOption; label: string }> = [
    { value: 30, label: '30' },
    { value: 45, label: '45' },
    { value: 60, label: '60' },
    { value: 90, label: '90' },
    { value: 120, label: '120' },
    { value: 0, label: 'Unlimited' },
  ];
  const resOptions = [0.65, 0.85, 1.0, 1.25];

  return (
    <div className={`relative w-screen h-screen overflow-hidden bg-[#18221e] ${hideCursor ? 'cursor-none' : 'cursor-default'}`}>
      <div ref={mountRef} className={`w-full h-full ${hideCursor ? 'cursor-none' : 'cursor-default'}`} />

      {/* Crash impact subtle red flash */}
      {snap.damageFlash > 0.02 && (
        <div
          className="absolute inset-0 z-10 pointer-events-none"
          style={{ backgroundColor: `rgba(190, 42, 34, ${snap.damageFlash * 0.35})` }}
        />
      )}

      {/* Subtle First-Person On-Foot Crosshair */}
      {snap.started && !snap.inCar && !snap.inBoat && !activeModal && (
        <div className="absolute inset-0 z-15 flex items-center justify-center pointer-events-none">
          <div className="w-1.5 h-1.5 rounded-full bg-white/85 border border-black/50" />
        </div>
      )}

      {snap.webglLost && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-[#18221e]">
          <div className="text-center space-y-2">
            <h2 className="font-display text-3xl font-semibold">Graphics Context Paused</h2>
            <p className="text-sm text-[#c8c3b8]">Waiting for WebGL to restore the 3D scene.</p>
          </div>
        </div>
      )}

      {/* PC GAME MAIN MENU (Cursor visible until Load Game / New Game) */}
      {!snap.started && activeModal !== 'settings' && (
        <div className="absolute inset-0 z-30 flex items-center px-8 md:px-16 bg-gradient-to-r from-[#0e1411]/88 via-[#0e1411]/45 to-transparent">
          <div className="w-full max-w-sm space-y-7">
            <div className="space-y-2">
              <div className="text-[11px] uppercase tracking-[0.28em] text-[#e5a93c] font-semibold">
                Finnish Countryside Sim
              </div>
              <h1 className="font-display text-6xl md:text-7xl font-bold tracking-tight leading-none text-[#f6f1e6] drop-shadow-[0_3px_22px_rgba(0,0,0,0.55)]">
                Kesäjärvi
              </h1>
            </div>

            <div className="flex flex-col gap-2.5">
              <button
                disabled={!snap.hasSave}
                onClick={() => engineRef.current?.loadGame()}
                className={`group w-full px-5 py-3.5 rounded-md text-left flex items-center justify-between transition-colors ${
                  snap.hasSave
                    ? 'bg-[#e5a93c] text-[#141a17] hover:bg-[#f0b952] cursor-pointer font-semibold'
                    : 'bg-[#121916]/65 border border-white/10 text-[#7e807b] cursor-not-allowed'
                }`}
              >
                <span className="text-base tracking-wide">Load Game</span>
                <span className={`text-[11px] font-mono-num ${snap.hasSave ? 'text-[#141a17]/75' : 'text-[#6c6e69]'}`}>
                  {snap.hasSave ? snap.saveSummary : 'No save yet'}
                </span>
              </button>

              <button
                onClick={() => engineRef.current?.newGame()}
                className="w-full px-5 py-3.5 rounded-md bg-[#121916]/85 border border-white/18 text-[#f3efe6] hover:bg-[#1a241f] hover:border-[#e5a93c]/65 text-left text-base font-semibold tracking-wide transition-colors cursor-pointer"
              >
                New Game
              </button>

              <button
                onClick={() => openModal('settings')}
                className="w-full px-5 py-3 rounded-md bg-[#121916]/70 border border-white/12 text-[#d8d3c8] hover:bg-[#1a241f] hover:text-white text-left text-sm font-medium flex items-center gap-2.5 transition-colors cursor-pointer"
              >
                <Settings className="w-4 h-4 text-[#e5a93c]" />
                <span>Settings</span>
              </button>
            </div>

            <div className="text-[11px] text-[#d6d0c3]/75 tracking-wide">
              Press <span className="font-mono-num text-[#f3efe6]">ESC</span> during gameplay to pause and open settings.
            </div>
          </div>
        </div>
      )}

      {/* IN-GAME MINIMAL HUD */}
      {snap.started && (
        <>
          {/* Top-Left Bordered Minimap */}
          <div className="absolute top-4 left-4 z-20 flex flex-col gap-1.5">
            <div className={`relative p-1.5 rounded-lg border-2 border-[#e5a93c]/75 ring-1 ring-black/60 shadow-xl ${panelBg}`}>
              <div className="absolute top-2.5 right-2.5 z-10 px-1 py-0.25 rounded bg-[#121916]/85 border border-[#e5a93c]/50 text-[9px] font-bold tracking-wider text-[#e5a93c] pointer-events-none">
                N
              </div>
              <WorldMap
                playerX={snap.playerX}
                playerZ={snap.playerZ}
                playerHeading={snap.playerHeading}
                vehicles={snap.vehicles}
                boatPos={snap.boatPos}
                fittanPos={snap.fittanPos}
                taxiPos={snap.taxiPos}
                highwayTruckPos={snap.highwayTruckPos}
                grandmaPos={snap.grandmaPos}
                aiCars={snap.aiCars}
                raceNpcPos={snap.raceNpcPos}
                droppedItemsPos={snap.droppedItemsPos}
                activeJob={snap.activeJob}
                width={158}
                height={118}
                onClick={() => openModal('map')}
              />
            </div>
            {/* Hunger / Thirst / Stress / Fatigue Bars */}
            <div className={`px-2.5 py-2 rounded-md space-y-1.5 text-[10px] ${panelBg}`}>
              {[
                { label: 'Hunger', value: snap.hunger, color: '#d98a2b' },
                { label: 'Thirst', value: snap.thirst, color: '#38bdf8' },
                { label: 'Stress', value: snap.stress, color: snap.stress > 65 ? '#e05548' : '#a78bfa' },
                { label: 'Fatigue', value: snap.fatigue, color: snap.fatigue > 75 ? '#e05548' : '#94a3b8' },
              ].map((bar) => (
                <div key={bar.label} className="flex items-center gap-2">
                  <span className="w-10 text-[#d4cfc3] font-medium">{bar.label}</span>
                  <div className="flex-1 h-1.5 rounded bg-white/12 overflow-hidden">
                    <div
                      className="h-full transition-all duration-200"
                      style={{ width: `${Math.max(0, Math.min(100, bar.value))}%`, backgroundColor: bar.color }}
                    />
                  </div>
                  <span className="w-6 text-right font-mono-num text-[#e6e0d2]">{bar.value}</span>
                </div>
              ))}
            </div>
            {snap.activeJob && snap.distanceToJob !== null && (
              <div className={`px-2.5 py-1 rounded-md text-xs flex items-center justify-between gap-2 ${panelBg}`}>
                <span className="truncate max-w-[105px] text-[#f2b84b] font-medium">{snap.activeJob.destinationName}</span>
                <span className="font-mono-num text-[#e6e0d2]">{snap.distanceToJob} m</span>
              </div>
            )}
          </div>

          {/* Top-Right Quiet Unboxed Status Line + 24h Day-Night Clock */}
          <div className={`absolute top-4 right-4 z-20 px-3.5 py-2 rounded-lg flex items-center gap-3 text-xs ${panelBg}`}>
            <span className="font-medium text-[#f6f1e6] whitespace-nowrap">{snap.locationName}</span>
            <span aria-hidden="true" className="text-white/30">·</span>
            <button
              onClick={() => engineRef.current?.toggleDayCycle()}
              className="flex items-center gap-1 font-mono-num text-[#e6e0d2] hover:text-white cursor-pointer whitespace-nowrap"
              title="Toggle 24h day-night cycle"
            >
              <Clock className="w-3.5 h-3.5 text-[#e5a93c]" />
              <span>{formatClock(snap.timeHours)}</span>
              {snap.dayCycleRunning ? <Pause className="w-3 h-3 opacity-65" /> : <Play className="w-3 h-3 opacity-65" />}
            </button>
            <span aria-hidden="true" className="text-white/30">·</span>
            <span className="font-mono-num text-[#e5a93c] font-semibold whitespace-nowrap">{snap.money} mk</span>
            <span aria-hidden="true" className="text-white/30">·</span>
            <span className="font-mono-num text-[#c8c3b8] whitespace-nowrap">{snap.odometerKm.toFixed(1)} km</span>
            <span aria-hidden="true" className="text-white/30">·</span>
            <span className={`font-mono-num font-semibold whitespace-nowrap ${snap.fps >= 55 ? 'text-[#4ade80]' : snap.fps >= 30 ? 'text-[#facc15]' : 'text-[#f87171]'}`}>
              {snap.fps} FPS
            </span>
          </div>

          {/* Notification Toast */}
          {snap.notification && (
            <div className={`absolute top-4 left-1/2 -translate-x-1/2 z-20 px-4 py-2 rounded-md text-xs font-medium ${panelBg}`}>
              {snap.notification}
            </div>
          )}

          {/* Live Speedway Race Banner */}
          {snap.race.active && (
            <div className={`absolute ${snap.notification ? 'top-14' : 'top-4'} left-1/2 -translate-x-1/2 z-20 px-5 py-2.5 rounded-lg border-2 border-[#e5a93c]/80 flex items-center gap-4 text-xs shadow-xl ${panelBg}`}>
              {snap.race.countdown > 0 ? (
                <span className="font-display text-2xl font-bold text-[#e5a93c] tracking-wide">
                  {Math.ceil(snap.race.countdown)}
                </span>
              ) : (
                <>
                  <span className="font-display text-lg font-bold text-[#e5a93c]">
                    P{snap.race.position}/{snap.race.totalRacers}
                  </span>
                  <span className="text-white/30">·</span>
                  <span className="font-mono-num font-semibold">
                    LAP {snap.race.lap}/{snap.race.totalLaps}
                  </span>
                  <span className="text-white/30">·</span>
                  <span className="font-mono-num text-[#d4cfc3]">
                    {snap.race.elapsed.toFixed(1)}s
                  </span>
                  <span className="text-white/30">·</span>
                  <span className="text-[#4ade80] font-medium">Win 450 mk</span>
                </>
              )}
            </div>
          )}

          {/* Police Wanted Banner */}
          {snap.police.wanted && (
            <div className={`absolute ${snap.race.active || snap.notification ? 'top-24' : 'top-14'} right-4 z-20 px-3.5 py-2 rounded-lg border-2 border-[#ef4444]/85 flex items-center gap-2.5 text-xs shadow-xl bg-[#1f1215]/92 text-[#fef2f2]`}>
              <ShieldAlert className="w-4 h-4 text-[#f87171] shrink-0" />
              <div className="leading-tight">
                <div className="font-bold tracking-wide text-[#fca5a5]">POLIISI WANTED</div>
                <div className="text-[11px] text-[#fecaca]/90">
                  {snap.police.reason || 'Traffic violation'} · Fine {snap.police.fineAmount} mk
                  {snap.police.distanceM < 250 ? ` · ${Math.round(snap.police.distanceM)}m` : ''}
                </div>
              </div>
              {snap.police.distanceM < 22 && (
                <button
                  onClick={() => engineRef.current?.payPoliceFine()}
                  className="ml-1 px-2.5 py-1 rounded bg-[#e5a93c] text-[#141a17] font-semibold text-[11px] cursor-pointer hover:bg-[#f0b952] whitespace-nowrap"
                >
                  Pay {snap.police.fineAmount} mk
                </button>
              )}
            </div>
          )}

          {/* Live Boxing Studio Bout Banner */}
          {snap.boxing.active && (
            <div className={`absolute ${snap.notification ? 'top-16' : 'top-4'} left-1/2 -translate-x-1/2 z-20 px-4 py-2.5 rounded-lg border-2 border-[#e5a93c]/80 min-w-[290px] space-y-1.5 text-xs shadow-xl ${panelBg}`}>
              <div className="flex items-center justify-between gap-4">
                <span className="font-semibold text-[#fca5a5]">RED {Math.round(snap.boxing.redHp)}%</span>
                <span className="font-mono-num font-bold text-[#e5a93c]">
                  {Math.max(0, Math.ceil(snap.boxing.duration - snap.boxing.timer))}s
                </span>
                <span className="font-semibold text-[#93c5fd]">BLUE {Math.round(snap.boxing.blueHp)}%</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="h-2 rounded bg-white/12 overflow-hidden flex justify-end">
                  <div
                    className="h-full bg-[#ef4444] transition-all duration-100"
                    style={{ width: `${Math.max(0, Math.min(100, snap.boxing.redHp))}%` }}
                  />
                </div>
                <div className="h-2 rounded bg-white/12 overflow-hidden">
                  <div
                    className="h-full bg-[#3b82f6] transition-all duration-100"
                    style={{ width: `${Math.max(0, Math.min(100, snap.boxing.blueHp))}%` }}
                  />
                </div>
              </div>
              <div className="text-[10px] text-center text-[#d4cfc3]">
                Your bet: <span className="font-semibold uppercase text-[#e5a93c]">{snap.boxing.betSide}</span> ({snap.boxing.betAmount} mk → win {snap.boxing.betAmount * 2} mk)
              </div>
            </div>
          )}

          {/* Unified Subtitles Banner for Grandma, Teimo, Fittan, Taxi & Lighthouse Radio */}
          {(snap.subtitle || snap.teimoLine) && !snap.isDead && (
            <div className={`absolute bottom-36 left-1/2 -translate-x-1/2 z-20 px-4 py-2.5 rounded-lg max-w-lg text-center text-xs ${panelBg}`}>
              <span className="font-semibold text-[#e5a93c]">
                {snap.subtitle ? snap.subtitle.speaker : 'Teimo'}:{' '}
              </span>
              <span>&ldquo;{snap.subtitle ? snap.subtitle.text : snap.teimoLine}&rdquo;</span>
            </div>
          )}

          {/* Held Item Indicator (shop item or carried owned item) */}
          {snap.heldItem && !activeModal && (
            <div className={`absolute bottom-36 left-1/2 -translate-x-1/2 z-20 px-4 py-2 rounded-md text-xs flex items-center gap-2.5 ${panelBg}`}>
              <span className="font-semibold text-[#e5a93c]">Carrying: {snap.heldItem.name}</span>
              {!snap.heldItemPaid && (
                <span className="text-[#c8c3b8]">({snap.heldItem.price} mk)</span>
              )}
              {snap.heldItemPaid && (
                <button
                  onClick={() => engineRef.current?.useHeldItem()}
                  className="px-2 py-0.5 rounded bg-[#e5a93c] text-[#141a17] font-semibold text-[11px] cursor-pointer hover:bg-[#f0b952]"
                >
                  U · Use
                </button>
              )}
              <button
                onClick={() =>
                  snap.heldItemPaid
                    ? engineRef.current?.dropHeldItem()
                    : engineRef.current?.putBackHeldItem()
                }
                className="px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 text-[11px] cursor-pointer"
              >
                {snap.heldItemPaid ? 'G · Drop' : 'G · Put back'}
              </button>
            </div>
          )}

          {/* Contextual Action Prompt */}
          {snap.prompt && !activeModal && (
            <button
              onClick={() => engineRef.current?.triggerInteract()}
              className="absolute bottom-24 left-1/2 -translate-x-1/2 z-20 px-4 py-2 rounded-md bg-[#e5a93c] text-[#141a17] font-semibold text-xs flex items-center gap-2 hover:bg-[#f0b952] transition-colors cursor-pointer whitespace-nowrap"
            >
              <span className="font-mono-num px-1.5 py-0.5 rounded bg-[#141a17]/15 text-[11px]">{snap.prompt.key}</span>
              <span>{snap.prompt.label}</span>
            </button>
          )}

          {/* Airborne Jump Badge */}
          {snap.airborne && (
            <div className="absolute top-20 left-1/2 -translate-x-1/2 z-20 px-4 py-1.5 rounded-md bg-[#f59e0b] text-[#111827] font-display text-lg font-bold tracking-wider uppercase shadow-lg">
              Airborne!
            </div>
          )}

          {/* Plane flight instruments & gyroscope are mounted directly inside the 3D cockpit dashboard */}

          {/* Bottom-Right Vehicle / Boat Gauge Cluster */}
          {(snap.inCar || snap.inBoat) && !snap.flight.isPlane && (
            <div className={`absolute bottom-5 right-4 z-20 px-4 py-3 rounded-lg min-w-[186px] ${panelBg}`}>
              <div className="text-[11px] text-[#c8c3b8] truncate mb-1">{snap.currentVehicleName}</div>
              <div className="flex items-end justify-between gap-4">
                <div className="leading-none">
                  <div className="font-display text-5xl font-bold tracking-tight font-mono-num text-[#f6f1e6]">
                    {snap.speedKmh}
                  </div>
                  <div className="text-[11px] text-[#b9b4a8] mt-0.5">km/h · {snap.surface}</div>
                </div>
                <div className="text-right">
                  <div className="text-[11px] text-[#b9b4a8]">Gear</div>
                  <div className="font-display text-3xl font-bold leading-none text-[#e5a93c]">{snap.gear}</div>
                </div>
              </div>
              <div className="mt-2.5 h-1.5 w-full rounded bg-white/10 overflow-hidden">
                <div
                  className="h-full transition-all duration-75"
                  style={{
                    width: `${Math.round(snap.rpmNorm * 100)}%`,
                    backgroundColor: snap.rpmNorm > 0.86 ? '#d9534f' : '#e5a93c',
                  }}
                />
              </div>
              <div className="mt-2 flex items-center justify-between text-[11px] font-mono-num text-[#d4cfc3]">
                <span className="flex items-center gap-1">
                  <Fuel className="w-3 h-3 text-[#e5a93c]" />
                  {snap.fuel}%
                </span>
                <span className={snap.engineHealth < 70 ? 'text-[#e06055] font-semibold' : ''}>
                  HP {snap.engineHealth}%{snap.engineHealth < 70 ? ' ⚠' : ''}
                </span>
                <span>{snap.engineTemp}°C</span>
              </div>
            </div>
          )}

          {/* Subtle bottom-left keybind whisper instead of an emulator toolbar */}
          {!activeModal && (
            <div className="absolute bottom-4 left-4 z-20 text-[10px] text-[#e6e0d2]/65 tracking-wide drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)] pointer-events-none select-none">
              ESC Menu · M Map · E Enter/Exit · F Interact · C Camera · L Lights · N Music
            </div>
          )}
        </>
      )}

      {/* SMOOTH SLEEPING FADE OVERLAY */}
      {snap.sleeping && (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-black/92 pointer-events-none transition-opacity duration-300">
          <div className="font-display text-4xl font-bold tracking-wide text-[#f3efe6]">Sleeping…</div>
          <div className="text-xs text-[#c8c3b8] mt-1">Resting for 7 hours · Fatigue cleared</div>
        </div>
      )}

      {/* YOU DIED OVERLAY WHEN HIT BY A MOVING VEHICLE */}
      {snap.isDead && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="max-w-sm w-full rounded-xl bg-[#1c1212] border border-[#e05548]/60 p-6 text-center space-y-4">
            <h2 className="font-display text-4xl font-bold tracking-tight text-[#f05c4f]">YOU DIED</h2>
            <p className="text-sm text-[#e8dfd5]">{snap.deathCause || 'Struck on the road.'}</p>
            <button
              onClick={() => engineRef.current?.respawn()}
              className="px-6 py-2.5 rounded-md bg-[#e5a93c] text-[#141a17] font-semibold text-sm hover:bg-[#f0b952] transition-colors cursor-pointer"
            >
              Respawn at Homestead
            </button>
          </div>
        </div>
      )}

      {/* FULL STRETCHED WORLD MAP MODAL */}
      {activeModal === 'map' && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/60 p-4" onClick={closeModal}>
          <div className={`p-5 rounded-xl max-w-[660px] w-full space-y-4 ${panelBg}`} onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-2xl font-bold leading-none">Kesäjärvi Valley Map (12 km × 9 km)</h2>
                <p className="text-xs text-[#b9b4a8] mt-1">
                  Airports: EFKJ &amp; EFVA (5 planes in hangars) · Orange sq: Jump Ramps · Red oval: Speedway · Gold dash: Route
                </p>
              </div>
              <button onClick={closeModal} className="p-1.5 rounded hover:bg-white/10 cursor-pointer" aria-label="Close map">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex justify-center">
              <WorldMap
                playerX={snap.playerX}
                playerZ={snap.playerZ}
                playerHeading={snap.playerHeading}
                vehicles={snap.vehicles}
                boatPos={snap.boatPos}
                fittanPos={snap.fittanPos}
                taxiPos={snap.taxiPos}
                highwayTruckPos={snap.highwayTruckPos}
                grandmaPos={snap.grandmaPos}
                aiCars={snap.aiCars}
                raceNpcPos={snap.raceNpcPos}
                droppedItemsPos={snap.droppedItemsPos}
                activeJob={snap.activeJob}
                width={560}
                height={420}
                expanded
              />
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-xs text-[#b9b4a8] mr-1">Travel:</span>
              {([
                ['home', 'Homestead'],
                ['efkj', 'Airport EFKJ'],
                ['efva', 'Airport EFVA'],
                ['boxing', 'Boxing Studio'],
                ['lookout', 'Pinewood Lookout'],
                ['speedway', 'Speedway'],
                ['shop', "Teimo's Shop"],
                ['pub', 'Pub Nappo'],
                ['psk', 'PSK Supermarket'],
                ['mosque', 'Mountain Mosque'],
                ['lighthouse', 'Lighthouse'],
                ['grandma', 'Grandma'],
                ['repair', 'Repair Shop'],
                ['sauna', 'Sauna & Boat'],
                ['apartments', 'Apartments'],
                ['quarry', 'East Quarry'],
                ['highway', 'Ring Highway'],
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => {
                    engineRef.current?.warpTo(key);
                    closeModal();
                  }}
                  className="px-2.5 py-1.5 rounded-md bg-white/10 hover:bg-[#e5a93c] hover:text-[#141a17] text-xs font-medium cursor-pointer transition-colors"
                >
                  {label}
                </button>
              ))}
              <button
                onClick={() => openModal('ticket')}
                className="px-2.5 py-1.5 rounded-md bg-[#e5a93c] text-[#141a17] hover:bg-[#f0b952] text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors"
              >
                <Plane className="w-3.5 h-3.5" />
                <span>Air Tickets (Mecca / Dubai)</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TEIMO'S SHOP, PSK SUPERMARKET, SATSUMA BUILD & MÄKELÄ REPAIR PAPER SHEETS */}
      {(activeModal === 'shop' || activeModal === 'repair' || activeModal === 'psk' || activeModal === 'satsuma') && (
        <ServicePaperModal
          mode={activeModal}
          money={snap.money}
          fuel={snap.fuel}
          engineHealth={snap.engineHealth}
          ownedParts={snap.ownedParts}
          installedParts={snap.installedParts}
          satsumaParts={snap.satsumaParts}
          inventoryParts={snap.inventoryParts}
          satsumaSkinEnabled={snap.satsumaSkinEnabled}
          satsumaSkinUrl={snap.satsumaSkinUrl}
          satsumaSkinName={snap.satsumaSkinName}
          paintId={snap.paintId}
          vehicleW12={snap.vehicleW12}
          vehicleGripTires={snap.vehicleGripTires}
          vehicleRaceLivery={snap.vehicleRaceLivery}
          vehicleGtWheels={snap.vehicleGtWheels}
          vehicleGtSteering={snap.vehicleGtSteering}
          vehicleGtSkin={snap.vehicleGtSkin}
          onClose={closeModal}
          onSubmitOrder={(opts) => engineRef.current?.submitPaperOrder(opts)}
          onToggleInstallPart={(id) => engineRef.current?.toggleInstallPart(id)}
          onBuySatsumaPart={(id) => engineRef.current?.buySatsumaPart(id)}
          onInstallSatsumaPart={(id) => engineRef.current?.installSatsumaPart(id)}
          onToggleSatsumaSkin={() => engineRef.current?.toggleSatsumaSkin()}
          onUploadSatsumaSkin={(url, name) => engineRef.current?.uploadSatsumaSkin(url, name)}
          onResetSatsumaSkin={() => engineRef.current?.resetSatsumaSkin()}
          onBuyPaint={(id) => engineRef.current?.buyPaint(id)}
          onBuyW12={() => engineRef.current?.buyW12Engine()}
          onBuyGripTires={() => engineRef.current?.buyGripTires()}
          onBuyRaceLivery={() => engineRef.current?.buyRaceLivery()}
          onBuyGtWheels={() => engineRef.current?.buyGtWheels()}
          onBuyGtSteering={() => engineRef.current?.buyGtSteering()}
          onBuyGtSkin={() => engineRef.current?.buyGtSkin()}
        />
      )}

      {/* CAR HOOD STORAGE MODAL */}
      {activeModal === 'hood' && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/55 p-4" onClick={closeModal}>
          <div className={`p-5 rounded-xl max-w-md w-full space-y-4 ${panelBg}`} onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-2xl font-bold leading-none">Car Hood Storage</h2>
                <p className="text-xs text-[#b9b4a8] mt-1">
                  {snap.currentVehicleName} · {snap.trunkItems.length} item{snap.trunkItems.length === 1 ? '' : 's'} stored
                </p>
              </div>
              <button onClick={closeModal} className="p-1.5 rounded hover:bg-white/10 cursor-pointer" aria-label="Close storage">
                <X className="w-4 h-4" />
              </button>
            </div>

            {snap.heldItem && snap.heldItemPaid && (
              <button
                onClick={() => engineRef.current?.stashHeldInHood()}
                className="w-full py-2.5 px-4 rounded-md bg-[#e5a93c] text-[#141a17] font-semibold text-xs hover:bg-[#f0b952] transition-colors cursor-pointer"
              >
                Stash {snap.heldItem.name} in Hood
              </button>
            )}

            <div className="space-y-2 max-h-64 overflow-y-auto">
              {snap.trunkItems.length === 0 ? (
                <div className="text-xs text-[#b9b4a8] py-4 text-center border border-dashed border-white/15 rounded-lg">
                  Hood storage is empty. Carry an item and stash it here.
                </div>
              ) : (
                snap.trunkItems.map((itemId, idx) => {
                  const spec = SHOP_ITEMS.find((s) => s.id === itemId);
                  return (
                    <div
                      key={`${itemId}-${idx}`}
                      className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-white/6"
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className="w-3 h-3 rounded-sm border border-white/20 shrink-0"
                          style={{ backgroundColor: spec?.color ?? '#d98a2b' }}
                        />
                        <span className="text-sm font-medium">{spec?.name ?? itemId}</span>
                      </div>
                      <button
                        onClick={() => engineRef.current?.takeFromHood(idx)}
                        className="px-3 py-1 rounded bg-white/12 hover:bg-[#e5a93c] hover:text-[#141a17] text-xs font-semibold cursor-pointer transition-colors"
                      >
                        Take Out
                      </button>
                    </div>
                  );
                })
              )}
            </div>

            <div className="flex justify-end">
              <button
                onClick={closeModal}
                className="px-4 py-1.5 rounded-md bg-white/10 hover:bg-white/20 text-xs font-medium cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* HOME GARAGE WORKBENCH MODAL */}
      {activeModal === 'garage' && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/55 p-4" onClick={closeModal}>
          <div className={`p-5 rounded-xl max-w-lg w-full space-y-4 max-h-[85vh] overflow-y-auto ${panelBg}`} onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-2xl font-bold leading-none">Home Garage Workbench</h2>
                <p className="text-xs text-[#b9b4a8] mt-1">
                  {snap.currentVehicleName} · Condition {snap.engineHealth}% · <span className="font-mono-num text-[#e5a93c]">{snap.money} mk</span>
                </p>
              </div>
              <button onClick={closeModal} className="p-1.5 rounded hover:bg-white/10 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>

            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-[#c8c3b8]">Paint Finishes</h3>
              <div className="grid grid-cols-3 gap-2">
                {PAINT_SWATCHES.map((sw) => (
                  <button
                    key={sw.id}
                    onClick={() => engineRef.current?.buyPaint(sw.id)}
                    className={`p-2 rounded-lg text-left border cursor-pointer ${
                      snap.paintId === sw.id ? 'border-[#e5a93c] bg-white/10' : 'border-white/10 bg-white/5 hover:bg-white/10'
                    }`}
                  >
                    <div className="w-full h-5 rounded mb-1" style={{ backgroundColor: sw.hex }} />
                    <div className="text-xs font-medium truncate">{sw.name}</div>
                    <div className="text-[11px] text-[#b9b4a8]">{sw.price === 0 ? 'Free' : `${sw.price} mk`}</div>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-white/10">
              <h3 className="text-xs font-semibold text-[#c8c3b8]">Kallio 1200 Upgrades</h3>
              {CAR_PARTS.map((part) => {
                const owned = snap.ownedParts.includes(part.id);
                const installed = snap.installedParts.includes(part.id);
                return (
                  <div key={part.id} className="flex items-center justify-between gap-3 py-1.5 border-b border-white/8 last:border-b-0">
                    <div>
                      <div className="text-sm font-medium">{part.name}</div>
                      <div className="text-xs text-[#b9b4a8]">{part.summary}</div>
                    </div>
                    {owned ? (
                      <button
                        onClick={() => engineRef.current?.toggleInstallPart(part.id)}
                        className={`px-3 py-1 rounded text-xs font-semibold cursor-pointer ${
                          installed ? 'bg-[#e5a93c] text-[#141a17]' : 'bg-white/12 text-[#f3efe6]'
                        }`}
                      >
                        {installed ? 'Installed' : 'Install'}
                      </button>
                    ) : (
                      <button
                        onClick={() => engineRef.current?.buyPart(part.id)}
                        className="px-3 py-1 rounded text-xs font-medium bg-white/8 hover:bg-white/15 cursor-pointer"
                      >
                        Buy {part.price} mk
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* MAILBOX DELIVERIES MODAL */}
      {activeModal === 'mailbox' && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/55 p-4" onClick={closeModal}>
          <div className={`p-5 rounded-xl max-w-md w-full space-y-3 ${panelBg}`} onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Compass className="w-5 h-5 text-[#e5a93c]" />
                <h2 className="font-display text-2xl font-bold leading-none">Local Deliveries</h2>
              </div>
              <button onClick={closeModal} className="p-1.5 rounded hover:bg-white/10 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div className="space-y-2">
              {DELIVERY_JOBS.map((job) => {
                const isActive = snap.activeJob?.id === job.id;
                const done = snap.completedJobs.includes(job.id);
                return (
                  <div key={job.id} className="p-3 rounded-lg bg-white/6 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-semibold">{job.title}</div>
                      <div className="text-xs text-[#b9b4a8]">{job.description}</div>
                    </div>
                    <button
                      onClick={() => engineRef.current?.acceptJob(job.id)}
                      className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                        isActive ? 'bg-white/15 text-[#e5a93c]' : 'bg-[#e5a93c] text-[#141a17] hover:bg-[#f0b952]'
                      }`}
                    >
                      {isActive ? 'Active' : done ? `Repeat +${job.reward}` : `+${job.reward} mk`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* AIR KESÄJÄRVI TICKET COUNTER MODAL */}
      {activeModal === 'ticket' && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/60 p-4" onClick={closeModal}>
          <div className={`p-5 rounded-xl max-w-lg w-full space-y-4 ${panelBg}`} onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Plane className="w-5 h-5 text-[#e5a93c]" />
                <div>
                  <h2 className="font-display text-2xl font-bold leading-none">Air Kesäjärvi Tickets</h2>
                  <p className="text-xs text-[#b9b4a8] mt-1">
                    Instant air travel to unreachable international destinations · <span className="font-mono-num text-[#e5a93c]">{snap.money} mk</span>
                  </p>
                </div>
              </div>
              <button onClick={closeModal} className="p-1.5 rounded hover:bg-white/10 cursor-pointer" aria-label="Close tickets">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {([
                {
                  id: 'mecca' as const,
                  title: 'Mecca Al-Haram',
                  price: 450,
                  desc: 'Sacred sanctuary with hundreds of worshippers performing Tawaf & Salah. Peaceful zone; greet pilgrims with Salam.',
                  active: snap.zone === 'mecca',
                },
                {
                  id: 'dubai' as const,
                  title: 'Dubai Marina',
                  price: 620,
                  desc: 'Glass skyscraper skyline, Burj tower, animated fountain pool & palm-lined boulevard.',
                  active: snap.zone === 'dubai',
                },
                {
                  id: 'efkj' as const,
                  title: 'Kesäjärvi EFKJ',
                  price: 180,
                  desc: 'Return flight to Finland — main regional airport with hangar planes near Kesäjärvi village.',
                  active: snap.zone === 'finland',
                },
                {
                  id: 'efva' as const,
                  title: 'Vuori EFVA',
                  price: 180,
                  desc: 'Return flight to Finland — northern highland runway and hangars.',
                  active: false,
                },
              ]).map((dest) => {
                const canAfford = snap.money >= dest.price;
                return (
                  <div
                    key={dest.id}
                    className={`p-3.5 rounded-lg border flex flex-col justify-between gap-3 ${
                      dest.active ? 'border-[#e5a93c] bg-[#e5a93c]/10' : 'border-white/12 bg-white/5'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-sm text-[#f6f1e6]">{dest.title}</span>
                        <span className="font-mono-num text-xs font-bold text-[#e5a93c]">{dest.price} mk</span>
                      </div>
                      <p className="text-[11px] text-[#c8c3b8] leading-snug">{dest.desc}</p>
                    </div>
                    <button
                      disabled={!canAfford || dest.active}
                      onClick={() => {
                        engineRef.current?.buyPlaneTicket(dest.id);
                        closeModal();
                      }}
                      className={`w-full py-2 rounded-md text-xs font-semibold transition-colors ${
                        dest.active
                          ? 'bg-white/10 text-[#d4cfc3] cursor-default'
                          : canAfford
                            ? 'bg-[#e5a93c] text-[#141a17] hover:bg-[#f0b952] cursor-pointer'
                            : 'bg-white/10 text-[#888] cursor-not-allowed'
                      }`}
                    >
                      {dest.active ? 'Current Zone' : canAfford ? `Buy Ticket (${dest.price} mk)` : 'Not enough mk'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* SISU BOXING STUDIO BETTING MODAL */}
      {activeModal === 'boxing' && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/60 p-4" onClick={closeModal}>
          <div className={`p-5 rounded-xl max-w-md w-full space-y-4 ${panelBg}`} onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Trophy className="w-5 h-5 text-[#e5a93c]" />
                <div>
                  <h2 className="font-display text-2xl font-bold leading-none">Sisu Boxing Bets</h2>
                  <p className="text-xs text-[#b9b4a8] mt-1">
                    Pick a corner &amp; watch the live ring bout · <span className="font-mono-num text-[#e5a93c]">{snap.money} mk</span>
                  </p>
                </div>
              </div>
              <button onClick={closeModal} className="p-1.5 rounded hover:bg-white/10 cursor-pointer" aria-label="Close boxing bets">
                <X className="w-4 h-4" />
              </button>
            </div>

            {snap.boxing.lastResult && (
              <div className="px-3 py-2 rounded-md bg-white/8 border border-white/12 text-xs text-[#f3efe6]">
                Last bout: <span className="font-semibold text-[#e5a93c]">{snap.boxing.lastResult}</span>
              </div>
            )}

            <div className="space-y-2">
              <div className="text-xs font-semibold text-[#c8c3b8]">Choose Corner (2× Payout)</div>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  onClick={() => setBetSide('red')}
                  className={`py-2.5 px-3 rounded-lg border text-xs font-bold cursor-pointer transition-colors ${
                    betSide === 'red'
                      ? 'border-[#ef4444] bg-[#ef4444]/25 text-[#fef2f2]'
                      : 'border-white/12 bg-white/5 text-[#d4cfc3] hover:bg-white/10'
                  }`}
                >
                  RED CORNER
                </button>
                <button
                  onClick={() => setBetSide('blue')}
                  className={`py-2.5 px-3 rounded-lg border text-xs font-bold cursor-pointer transition-colors ${
                    betSide === 'blue'
                      ? 'border-[#3b82f6] bg-[#3b82f6]/25 text-[#eff6ff]'
                      : 'border-white/12 bg-white/5 text-[#d4cfc3] hover:bg-white/10'
                  }`}
                >
                  BLUE CORNER
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold text-[#c8c3b8]">Stake Amount</div>
              <div className="grid grid-cols-4 gap-2">
                {[50, 150, 300, 500].map((amt) => (
                  <button
                    key={amt}
                    onClick={() => setBetAmount(amt)}
                    className={`py-2 rounded-md font-mono-num text-xs font-semibold cursor-pointer border transition-colors ${
                      betAmount === amt
                        ? 'border-[#e5a93c] bg-[#e5a93c] text-[#141a17]'
                        : 'border-white/12 bg-white/6 text-[#f3efe6] hover:bg-white/12'
                    }`}
                  >
                    {amt}
                  </button>
                ))}
              </div>
            </div>

            <button
              disabled={snap.boxing.active || snap.money < betAmount}
              onClick={() => {
                engineRef.current?.startBoxingBet(betSide, betAmount);
                closeModal();
              }}
              className={`w-full py-2.5 rounded-md text-xs font-bold transition-colors ${
                snap.boxing.active
                  ? 'bg-white/10 text-[#d4cfc3] cursor-default'
                  : snap.money >= betAmount
                    ? 'bg-[#e5a93c] text-[#141a17] hover:bg-[#f0b952] cursor-pointer'
                    : 'bg-white/10 text-[#888] cursor-not-allowed'
              }`}
            >
              {snap.boxing.active
                ? 'Bout in progress...'
                : snap.money >= betAmount
                  ? `Place ${betAmount} mk on ${betSide.toUpperCase()} (Win ${betAmount * 2} mk)`
                  : 'Not enough mk'}
            </button>
          </div>
        </div>
      )}
      {/* PUB NAPPO BAR MODAL */}
      {activeModal === 'pub' && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/60 p-4" onClick={closeModal}>
          <div className={`p-5 rounded-xl max-w-lg w-full space-y-4 ${panelBg}`} onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Beer className="w-5 h-5 text-[#e5a93c]" />
                <div>
                  <h2 className="font-display text-2xl font-bold leading-none">Pub Nappo</h2>
                  <p className="text-xs text-[#b9b4a8] mt-1">
                    Cold beer, 24-pack beer boxes, milk &amp; pub snacks · <span className="font-mono-num text-[#e5a93c]">{snap.money} mk</span>
                  </p>
                </div>
              </div>
              <button onClick={closeModal} className="p-1.5 rounded hover:bg-white/10 cursor-pointer" aria-label="Close pub">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 max-h-[60vh] overflow-y-auto">
              {SHOP_ITEMS.filter((it) =>
                ['beer', 'beer_box', 'milk', 'coffee', 'sausage', 'chips', 'cigarettes'].includes(it.id)
              ).map((item) => {
                const canAfford = snap.money >= item.price;
                return (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 p-3 rounded-lg bg-white/6 border border-white/10"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="w-4 h-4 rounded-sm border border-white/25 shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[#f6f1e6] truncate">
                          {item.name} <span className="font-mono-num text-xs text-[#e5a93c] ml-1">{item.price} mk</span>
                        </div>
                        <div className="text-[11px] text-[#b9b4a8]">{item.effect}</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        disabled={!canAfford}
                        onClick={() => engineRef.current?.buyPubItem(item.id, true)}
                        className={`px-2.5 py-1.5 rounded text-[11px] font-semibold whitespace-nowrap ${
                          canAfford
                            ? 'bg-[#e5a93c] text-[#141a17] hover:bg-[#f0b952] cursor-pointer'
                            : 'bg-white/10 text-[#888] cursor-not-allowed'
                        }`}
                      >
                        Use Now
                      </button>
                      <button
                        disabled={!canAfford}
                        onClick={() => {
                          engineRef.current?.buyPubItem(item.id, false);
                          closeModal();
                        }}
                        className={`px-2.5 py-1.5 rounded text-[11px] font-semibold whitespace-nowrap ${
                          canAfford
                            ? 'bg-white/12 text-[#f3efe6] hover:bg-white/22 cursor-pointer'
                            : 'bg-white/8 text-[#888] cursor-not-allowed'
                        }`}
                      >
                        Carry
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* PAUSE MENU (ESC during gameplay) */}
      {activeModal === 'pause' && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/65 p-4">
          <div className={`p-6 rounded-xl max-w-md w-full space-y-5 ${panelBg}`}>
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-3xl font-bold leading-none text-[#f6f1e6]">Paused</h2>
                <p className="text-xs text-[#b9b4a8] mt-1">{snap.locationName} · {snap.money} mk · {snap.fps} FPS</p>
              </div>
              <button
                onClick={() => engineRef.current?.resumeGame()}
                className="p-1.5 rounded hover:bg-white/10 cursor-pointer"
                aria-label="Resume game"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid gap-2">
              <button
                onClick={() => engineRef.current?.resumeGame()}
                className="w-full px-4 py-2.5 rounded-md bg-[#e5a93c] text-[#141a17] font-semibold text-sm hover:bg-[#f0b952] transition-colors cursor-pointer"
              >
                Resume Game
              </button>
              <button
                onClick={() => openModal('settings')}
                className="w-full px-4 py-2.5 rounded-md bg-white/10 hover:bg-white/18 text-sm font-medium flex items-center justify-center gap-2 cursor-pointer"
              >
                <Settings className="w-4 h-4 text-[#e5a93c]" />
                <span>Settings</span>
              </button>
              <div className="grid grid-cols-3 gap-2 pt-1">
                <button
                  onClick={() => openModal('map')}
                  className="px-3 py-2 rounded-md bg-white/8 hover:bg-white/16 text-xs font-medium cursor-pointer"
                >
                  World Map
                </button>
                <button
                  onClick={() => openModal('ticket')}
                  className="px-3 py-2 rounded-md bg-white/8 hover:bg-white/16 text-xs font-medium cursor-pointer"
                >
                  Air Tickets
                </button>
                <button
                  onClick={() => openModal('satsuma')}
                  className="px-3 py-2 rounded-md bg-white/8 hover:bg-white/16 text-xs font-medium cursor-pointer"
                >
                  Satsuma {snap.satsumaParts.length}/8
                </button>
              </div>
              <button
                onClick={() => engineRef.current?.returnToMainMenu()}
                className="w-full px-4 py-2 rounded-md border border-white/12 hover:border-[#e05548]/60 hover:bg-[#e05548]/15 text-xs text-[#d4cfc3] hover:text-white transition-colors cursor-pointer mt-1"
              >
                Save &amp; Return to Main Menu
              </button>
            </div>

            <div className="border-t border-white/10 pt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-[11px] text-[#c8c3b8]">
              <span><strong className="text-[#f3efe6] font-mono-num">WASD</strong> Move / Drive / Pitch</span>
              <span><strong className="text-[#f3efe6] font-mono-num">Mouse</strong> Look around</span>
              <span><strong className="text-[#f3efe6] font-mono-num">E / F</strong> Enter / Interact</span>
              <span><strong className="text-[#f3efe6] font-mono-num">C / L / O</strong> Cam / Lights / Hood</span>
              <span><strong className="text-[#f3efe6] font-mono-num">B / N</strong> Radio / Soundtrack</span>
              <span><strong className="text-[#f3efe6] font-mono-num">Q / V</strong> Push / Hit</span>
              <span><strong className="text-[#f3efe6] font-mono-num">T / K / J</strong> Hitch / Smoke / Swear</span>
              <span><strong className="text-[#f3efe6] font-mono-num">U / G / R</strong> Use / Drop / Road</span>
              <span><strong className="text-[#f3efe6] font-mono-num">Shift/Ctrl</strong> Plane Throttle</span>
              <span><strong className="text-[#f3efe6] font-mono-num">X / G</strong> Flaps / Landing Gear</span>
            </div>
          </div>
        </div>
      )}

      {/* SETTINGS MENU (accessible from Main Menu and Pause Menu) */}
      {activeModal === 'settings' && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/70 p-4">
          <div className={`p-6 rounded-xl max-w-lg w-full max-h-[88vh] overflow-y-auto space-y-5 ${panelBg}`}>
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-3xl font-bold leading-none text-[#f6f1e6]">Settings</h2>
                <p className="text-xs text-[#b9b4a8] mt-1">Display, frame pacing, graphics &amp; world preferences</p>
              </div>
              <button
                onClick={() => (snap.started ? openModal('pause') : closeModal())}
                className="p-1.5 rounded hover:bg-white/10 cursor-pointer"
                aria-label="Close settings"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Display & Frame Rate */}
            <div className="space-y-3 border-t border-white/10 pt-4">
              <div className="text-[11px] uppercase tracking-wider text-[#e5a93c] font-semibold">Display &amp; Performance</div>

              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-medium">VSync</div>
                  <div className="text-[11px] text-[#b9b4a8]">Sync frames to monitor refresh rate</div>
                </div>
                <button
                  onClick={() => engineRef.current?.updateSettings({ vsyncEnabled: !snap.settings.vsyncEnabled })}
                  className={`px-4 py-1.5 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                    snap.settings.vsyncEnabled ? 'bg-[#e5a93c] text-[#141a17]' : 'bg-white/10 text-[#d4cfc3] hover:bg-white/18'
                  }`}
                >
                  {snap.settings.vsyncEnabled ? 'ON' : 'OFF'}
                </button>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium">Maximum FPS</span>
                  <span className="font-mono-num text-xs text-[#e5a93c]">
                    {snap.settings.maxFps === 0 ? 'Unlimited' : `${snap.settings.maxFps} FPS`} · Live {snap.fps}
                  </span>
                </div>
                <div className="grid grid-cols-6 gap-1.5">
                  {maxFpsOptions.map((opt) => (
                    <button
                      key={opt.value}
                      onClick={() => engineRef.current?.updateSettings({ maxFps: opt.value })}
                      className={`py-1.5 rounded text-xs font-medium cursor-pointer transition-colors ${
                        snap.settings.maxFps === opt.value
                          ? 'bg-[#e5a93c] text-[#141a17] font-semibold'
                          : 'bg-white/8 text-[#d4cfc3] hover:bg-white/16'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-medium">Fullscreen Mode</div>
                  <div className="text-[11px] text-[#b9b4a8]">Toggle borderless fullscreen display</div>
                </div>
                <button
                  onClick={() => engineRef.current?.toggleFullscreen()}
                  className="px-3.5 py-1.5 rounded-md bg-white/10 hover:bg-white/18 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                >
                  {snap.isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                  <span>{snap.isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}</span>
                </button>
              </div>

              <div className="space-y-1.5">
                <div className="text-sm font-medium">Graphics Quality</div>
                <div className="grid grid-cols-3 gap-2">
                  {(['low', 'balanced', 'ultra'] as GraphicsPreset[]).map((preset) => (
                    <button
                      key={preset}
                      onClick={() => engineRef.current?.updateSettings({ graphicsPreset: preset })}
                      className={`py-2 rounded text-xs font-medium capitalize cursor-pointer transition-colors ${
                        snap.settings.graphicsPreset === preset
                          ? 'bg-[#e5a93c] text-[#141a17] font-semibold'
                          : 'bg-white/8 text-[#d4cfc3] hover:bg-white/16'
                      }`}
                    >
                      {preset === 'low' ? 'Low (Max FPS)' : preset}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium">Resolution Scale</span>
                  <span className="font-mono-num text-xs text-[#c8c3b8]">{snap.settings.resolutionScale.toFixed(2)}×</span>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {resOptions.map((scale) => (
                    <button
                      key={scale}
                      onClick={() => engineRef.current?.updateSettings({ resolutionScale: scale })}
                      className={`py-1.5 rounded text-xs font-medium font-mono-num cursor-pointer transition-colors ${
                        Math.abs(snap.settings.resolutionScale - scale) < 0.01
                          ? 'bg-[#e5a93c] text-[#141a17] font-semibold'
                          : 'bg-white/8 text-[#d4cfc3] hover:bg-white/16'
                      }`}
                    >
                      {scale.toFixed(2)}×
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-medium">Dynamic Shadows</div>
                  <div className="text-[11px] text-[#b9b4a8]">Turn off for extra FPS on older GPUs</div>
                </div>
                <button
                  onClick={() => engineRef.current?.updateSettings({ shadowsEnabled: !snap.settings.shadowsEnabled })}
                  className={`px-4 py-1.5 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                    snap.settings.shadowsEnabled ? 'bg-[#e5a93c] text-[#141a17]' : 'bg-white/10 text-[#d4cfc3] hover:bg-white/18'
                  }`}
                >
                  {snap.settings.shadowsEnabled ? 'ON' : 'OFF'}
                </button>
              </div>
            </div>

            {/* Controls & Audio */}
            <div className="space-y-3 border-t border-white/10 pt-4">
              <div className="text-[11px] uppercase tracking-wider text-[#e5a93c] font-semibold">Controls &amp; Audio</div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium">Mouse Sensitivity</span>
                  <span className="font-mono-num text-xs text-[#c8c3b8]">{snap.settings.mouseSensitivity.toFixed(1)}×</span>
                </div>
                <input
                  type="range"
                  min={0.4}
                  max={2.0}
                  step={0.1}
                  value={snap.settings.mouseSensitivity}
                  onChange={(e) => engineRef.current?.updateSettings({ mouseSensitivity: Number(e.target.value) })}
                  className="w-full accent-[#e5a93c] cursor-pointer"
                />
              </div>

              <div className="flex items-center justify-between gap-4">
                <span className="text-sm font-medium">Master Audio</span>
                <button
                  onClick={() => engineRef.current?.toggleMute()}
                  className="px-3.5 py-1.5 rounded-md bg-white/10 hover:bg-white/18 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                >
                  {snap.muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                  <span>{snap.muted ? 'Muted' : 'Active'}</span>
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-1">
                <button
                  onClick={() => engineRef.current?.toggleSeason()}
                  className="py-2 rounded bg-white/8 hover:bg-white/16 text-xs font-medium cursor-pointer"
                >
                  Season: {snap.season === 'winter' ? 'Winter' : 'Summer'}
                </button>
                <button
                  onClick={() => engineRef.current?.cycleWeather()}
                  className="py-2 rounded bg-white/8 hover:bg-white/16 text-xs font-medium cursor-pointer"
                >
                  Sky: {weatherLabel(snap.weather)}
                </button>
                <button
                  onClick={() => engineRef.current?.cycleMusicTrack()}
                  className="py-2 rounded bg-white/8 hover:bg-white/16 text-xs font-medium cursor-pointer"
                >
                  Music: {musicLabel(snap.musicTrack)}
                </button>
              </div>
            </div>

            <div className="pt-1 flex justify-end">
              <button
                onClick={() => (snap.started ? openModal('pause') : closeModal())}
                className="px-5 py-2 rounded-md bg-[#e5a93c] text-[#141a17] font-semibold text-sm hover:bg-[#f0b952] transition-colors cursor-pointer"
              >
                {snap.started ? 'Back to Pause' : 'Back to Menu'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
