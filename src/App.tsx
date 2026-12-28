import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Clock,
  CloudRain,
  Compass,
  Fuel,
  Lightbulb,
  Map as MapIcon,
  Music,
  Pause,
  Plane,
  Play,
  Radio,
  ShieldAlert,
  Snowflake,
  Sun,
  ThumbsUp,
  Trophy,
  Volume2,
  VolumeX,
  Wind,
  Wrench,
  X,
} from 'lucide-react';
import { SummerCarEngine } from './game/engine';
import {
  ActiveModal,
  CAR_PARTS,
  CameraMode,
  DELIVERY_JOBS,
  GraphicsPreset,
  HudSnapshot,
  MusicTrackId,
  PAINT_SWATCHES,
  SHOP_ITEMS,
  TimeOfDay,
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
  const [dockOpen, setDockOpen] = useState(true);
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

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#18221e]">
      <div ref={mountRef} className="w-full h-full" />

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
          <div className="w-2 h-2 rounded-full bg-white/85 border border-black/50" />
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

      {/* LANDING OVERLAY */}
      {!snap.started && (
        <div className="absolute inset-0 z-30 flex flex-col justify-between p-8 md:p-12 pointer-events-none">
          <div className="max-w-lg space-y-3 pointer-events-auto">
            <h1 className="font-display text-6xl md:text-7xl font-bold tracking-tight leading-none text-[#f6f1e6] drop-shadow-[0_2px_18px_rgba(0,0,0,0.45)]">
              Kesäjärvi
            </h1>
            <p className="text-sm md:text-base text-[#f0eadc]/90 leading-relaxed drop-shadow-[0_1px_10px_rgba(0,0,0,0.55)]">
              Expansive 12 km × 9 km Finnish countryside featuring two regional airports, 5 flyable hangar planes with full inside-cockpit dashboards, air tickets to Mecca &amp; Dubai, Sisu Boxing Studio betting, Poliisi patrols, enterable apartments &amp; PSK Supermarket, Ruscko, Svoboda, Tractor, soundtracks, and the secret F1 car.
            </p>
            <div className="pt-2 flex items-center gap-3">
              <button
                onClick={() => engineRef.current?.startGame()}
                className="px-6 py-3 rounded-md bg-[#e5a93c] text-[#141a17] font-semibold text-sm tracking-wide hover:bg-[#f0b952] transition-colors cursor-pointer whitespace-nowrap"
              >
                Start Driving
              </button>
              <button
                onClick={() => {
                  engineRef.current?.startGame();
                  openModal('map');
                }}
                className="px-4 py-3 rounded-md bg-[#121916]/80 border border-white/20 text-[#f3efe6] font-medium text-sm hover:border-white/40 transition-colors cursor-pointer whitespace-nowrap"
              >
                Open World Map
              </button>
            </div>
          </div>

          <div className="text-xs text-[#ebe5d8]/85 flex flex-wrap items-center gap-x-4 gap-y-1 drop-shadow-[0_1px_6px_rgba(0,0,0,0.65)]">
            <span>WASD Drive / Pitch &amp; Roll</span>
            <span aria-hidden="true">·</span>
            <span>Shift / Ctrl Plane Throttle</span>
            <span aria-hidden="true">·</span>
            <span>X Flaps · G Gear</span>
            <span aria-hidden="true">·</span>
            <span>J Swear</span>
            <span aria-hidden="true">·</span>
            <span>Q Push · V Hit</span>
            <span aria-hidden="true">·</span>
            <span>E Enter / Exit</span>
            <span aria-hidden="true">·</span>
            <span>F Interact</span>
            <span aria-hidden="true">·</span>
            <span>M Map</span>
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
            {/* Hunger / Thirst / Stress Bars */}
            <div className={`px-2.5 py-2 rounded-md space-y-1.5 text-[10px] ${panelBg}`}>
              {[
                { label: 'Hunger', value: snap.hunger, color: '#d98a2b' },
                { label: 'Thirst', value: snap.thirst, color: '#38bdf8' },
                { label: 'Stress', value: snap.stress, color: snap.stress > 65 ? '#e05548' : '#a78bfa' },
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

          {/* Collapsible Bottom Control Dock */}
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center max-w-[94vw]">
            <button
              onClick={() => setDockOpen((v) => !v)}
              className={`px-3 py-1 rounded-t-md text-[11px] font-medium flex items-center gap-1.5 cursor-pointer border-b-0 ${panelBg}`}
            >
              {dockOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
              <span>{dockOpen ? 'Hide' : 'Controls'}</span>
            </button>

            {dockOpen && (
              <div className={`px-2.5 py-2 rounded-lg flex items-center gap-2 overflow-x-auto max-w-[92vw] ${panelBg}`}>
                <div className="flex items-center gap-0.5 bg-black/25 p-0.5 rounded-md shrink-0">
                  {(['morning', 'noon', 'golden', 'night'] as TimeOfDay[]).map((tod) => (
                    <button
                      key={tod}
                      onClick={() => engineRef.current?.setTimeOfDay(tod)}
                      className={`px-2.5 py-1 text-[11px] font-medium rounded capitalize cursor-pointer whitespace-nowrap transition-colors ${
                        snap.timeOfDay === tod ? 'bg-[#e5a93c] text-[#141a17]' : 'text-[#d4cfc3] hover:text-white'
                      }`}
                    >
                      {tod}
                    </button>
                  ))}
                </div>

                <button
                  onClick={() => engineRef.current?.toggleSeason()}
                  className={`px-2.5 py-1.5 rounded-md text-[11px] font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                    snap.season === 'winter' ? 'bg-[#bae6fd]/25 border border-[#7dd3fc]/50 text-[#e0f2fe]' : 'bg-white/8 hover:bg-white/15 text-[#f3efe6]'
                  }`}
                  title="Switch between Finnish Summer and Winter (snow & ice)"
                >
                  {snap.season === 'winter' ? <Snowflake className="w-3.5 h-3.5 text-[#7dd3fc]" /> : <Sun className="w-3.5 h-3.5 text-[#e5a93c]" />}
                  <span>{snap.season === 'winter' ? 'Winter' : 'Summer'}</span>
                </button>

                <button
                  onClick={() => engineRef.current?.cycleWeather()}
                  className={`px-2.5 py-1.5 rounded-md text-[11px] font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                    snap.weather !== 'clear' ? 'bg-[#3b82f6]/35 border border-[#60a5fa]/40 text-[#f3efe6]' : 'bg-white/8 hover:bg-white/15 text-[#f3efe6]'
                  }`}
                  title="Cycle weather (Clear / Rain / Fog Rain / Storm / Windstorm / Snow)"
                >
                  {snap.weather === 'windstorm' ? <Wind className="w-3.5 h-3.5" /> : snap.weather === 'snow' ? <Snowflake className="w-3.5 h-3.5" /> : <CloudRain className="w-3.5 h-3.5" />}
                  <span>{weatherLabel(snap.weather)}</span>
                </button>

                <button
                  onClick={() => engineRef.current?.toggleHitchhike()}
                  className={`px-2.5 py-1.5 rounded-md text-[11px] font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                    snap.hitchhiking ? 'bg-[#e5a93c] text-[#141a17]' : 'bg-white/8 hover:bg-white/15 text-[#f3efe6]'
                  }`}
                  title="Thumbs-up hitchhike (T) — Taxi rarely stops, Fittan always stops!"
                >
                  <ThumbsUp className="w-3.5 h-3.5" />
                  <span>{snap.hitchhiking ? 'Waving' : 'Like (T)'}</span>
                </button>

                <button
                  onClick={() => engineRef.current?.smokeCigarette()}
                  className="px-2.5 py-1.5 rounded-md bg-white/8 hover:bg-white/15 text-[11px] font-medium flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                  title="Smoke cigarette to reduce stress (K)"
                >
                  <span>Smoke ({snap.cigaretteCount})</span>
                </button>

                <button
                  onClick={() => engineRef.current?.swearAction()}
                  className="px-2.5 py-1.5 rounded-md bg-white/8 hover:bg-[#dc2626]/40 text-[11px] font-medium cursor-pointer whitespace-nowrap shrink-0"
                  title="Swear out loud to vent stress (J)"
                >
                  Swear (J)
                </button>

                {snap.inCar && (
                  <button
                    onClick={() => engineRef.current?.toggleCarRadio()}
                    className={`px-2.5 py-1.5 rounded-md text-[11px] font-medium flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 ${
                      snap.carRadioOn ? 'bg-[#e5a93c] text-[#141a17]' : 'bg-white/8 hover:bg-white/15 text-[#f3efe6]'
                    }`}
                    title="Toggle car radio (B)"
                  >
                    <Radio className="w-3.5 h-3.5" />
                    <span>Radio</span>
                  </button>
                )}

                <button
                  onClick={() => {
                    const order: CameraMode[] = ['chase', 'cockpit', 'orbit'];
                    engineRef.current?.setCameraMode(order[(order.indexOf(snap.cameraMode) + 1) % order.length]);
                  }}
                  className="px-2.5 py-1.5 rounded-md bg-white/8 hover:bg-white/15 text-[11px] font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 capitalize"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>{snap.cameraMode}</span>
                </button>

                <button
                  onClick={() => engineRef.current?.toggleHeadlights()}
                  className={`px-2.5 py-1.5 rounded-md text-[11px] font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                    snap.headlights ? 'bg-[#e5a93c] text-[#141a17]' : 'bg-white/8 hover:bg-white/15 text-[#f3efe6]'
                  }`}
                >
                  <Lightbulb className="w-3.5 h-3.5" />
                  <span>Lights</span>
                </button>

                <button
                  onClick={() => engineRef.current?.toggleHood()}
                  className={`px-2.5 py-1.5 rounded-md text-[11px] font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                    snap.hoodOpen ? 'bg-[#e5a93c] text-[#141a17]' : 'bg-white/8 hover:bg-white/15 text-[#f3efe6]'
                  }`}
                >
                  <Wrench className="w-3.5 h-3.5" />
                  <span>Hood</span>
                </button>

                <button
                  onClick={() => openModal('satsuma')}
                  className="px-2.5 py-1.5 rounded-md bg-white/8 hover:bg-white/15 text-[11px] font-medium cursor-pointer whitespace-nowrap shrink-0"
                  title="Satsuma build & upgrade checklist"
                >
                  Satsuma {snap.satsumaParts.length}/8
                </button>

                <button
                  onClick={() => openModal('ticket')}
                  className="px-2.5 py-1.5 rounded-md bg-white/8 hover:bg-[#e5a93c] hover:text-[#141a17] text-[11px] font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                  title="Buy plane ticket to Mecca or Dubai"
                >
                  <Plane className="w-3.5 h-3.5" />
                  <span>Flights</span>
                </button>

                <button
                  onClick={() => engineRef.current?.cycleMusicTrack()}
                  className={`px-2.5 py-1.5 rounded-md text-[11px] font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                    snap.musicTrack !== 'off' ? 'bg-[#e5a93c]/25 border border-[#e5a93c]/50 text-[#f3efe6]' : 'bg-white/8 hover:bg-white/15 text-[#f3efe6]'
                  }`}
                  title="Cycle procedural soundtrack (Off / Folk / Synth / Chill / Oud)"
                >
                  <Music className="w-3.5 h-3.5 text-[#e5a93c]" />
                  <span>{musicLabel(snap.musicTrack)}</span>
                </button>

                <button
                  onClick={() => openModal('map')}
                  className="px-2.5 py-1.5 rounded-md bg-white/8 hover:bg-white/15 text-[11px] font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <MapIcon className="w-3.5 h-3.5" />
                  <span>Map</span>
                </button>

                <button
                  onClick={() => {
                    const order: GraphicsPreset[] = ['low', 'balanced', 'ultra'];
                    const next = order[(order.indexOf(snap.graphicsPreset) + 1) % order.length];
                    engineRef.current?.setGraphicsPreset(next);
                  }}
                  className="px-2.5 py-1.5 rounded-md bg-white/8 hover:bg-white/15 text-[11px] font-medium cursor-pointer whitespace-nowrap shrink-0 capitalize"
                  title="Cycle graphics quality (Low for max FPS)"
                >
                  {snap.graphicsPreset}
                </button>

                <button
                  onClick={() => engineRef.current?.toggleMute()}
                  className="p-1.5 rounded-md bg-white/8 hover:bg-white/15 cursor-pointer shrink-0"
                  aria-label={snap.muted ? 'Unmute audio' : 'Mute audio'}
                >
                  {snap.muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                </button>
              </div>
            )}
          </div>
        </>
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
    </div>
  );
}

export default App;
