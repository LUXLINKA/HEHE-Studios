import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ActiveModal,
  BoxingState,
  CAR_PARTS,
  CameraMode,
  DELIVERY_JOBS,
  DeliveryJob,
  DestinationZone,
  FlightState,
  FpsMode,
  GameSettings,
  GraphicsPreset,
  HudSnapshot,
  InteractPrompt,
  MusicTrackId,
  PAINT_SWATCHES,
  PartId,
  PersistedProgress,
  PoliceState,
  RaceState,
  SATSUMA_PARTS,
  SHOP_ITEMS,
  SeasonMode,
  SatsumaPartId,
  ShopItemId,
  ShopItemSpec,
  SubtitleLine,
  TimeOfDay,
  WeatherMode,
  isPlaneKind,
} from './types';
import { SATSUMA_TEMPLATE_URL, loadSavedSatsumaSkin, saveSatsumaSkin } from './satsumaSkin';
import {
  AIRPORTS,
  APARTMENT_INTERIOR,
  BOAT_SPAWN,
  BOXING_STUDIO,
  BUILDING_BOX_COLLIDERS,
  DUBAI_SPEC,
  FITTAN_LOOP_POINTS,
  GRANDMA_POS,
  GRID_RES_X,
  GRID_RES_Z,
  HIGHWAY_POINTS,
  HIGHWAY_RX,
  HIGHWAY_RZ,
  LIGHTHOUSE_SPEC,
  MECCA_SPEC,
  MOSQUE_SPEC,
  PSK_INTERIOR,
  PUB_NAPPO,
  RACE_TRACK,
  SHOP_INTERIOR,
  SLEEP_BEDS,
  VEHICLE_SPAWNS,
  WATER_LEVEL,
  WORLD_SIZE_X,
  WORLD_SIZE_Z,
  buildTerrainSplatData,
  findNearestRoadPoint,
  getDriveableSurfaceY,
  getEnterableHouseAt,
  getHighwayHeight,
  getJumpRampHeightAt,
  getNearestLocationName,
  getRaceTrackPoint,
  getSurfaceAt,
  getTerrainHeight,
  getTerrainNormal,
  isInsideApartment,
  isInsideBoxingStudio,
  isInsideMosque,
  isInsidePSK,
  isInsidePubNappo,
  isInsideShop,
  isOnAirportPad,
  isOnAirportRunway,
} from './worldLayout';
import { createProceduralTextures } from './textures';
import { createLakeWater, createSkyDome, createTerrainMaterial, SeasonUniformRef, WetnessUniformRef, WindUniformRef } from './shaders';
import { buildRingHighwayMesh, buildWorldBuildings } from './buildings';
import { buildAirportsAndRamps } from './airports';
import { buildDestinations } from './destinations';
import { buildFoliage } from './foliage';
import {
  MotorBoatRig,
  VehicleRig,
  createAiTrafficCar,
  createFittanCar,
  createHighwayTruck,
  createMotorBoat,
  createPoliceCar,
  createTaxiCar,
  createVehicle,
} from './vehicles';
import { PlaneRig, createPlaneRig } from './planes';
import { buildWorldNpcs } from './npcs';
import {
  ShopStockSlot,
  ShopWorldItems,
  buildPskWorldItems,
  buildShopWorldItems,
  createShopItemMesh,
} from './shopItems';
import { SoundEngine } from './audio';

const STORAGE_KEY = 'kesajarvi_progress_v2';
const SETTINGS_STORAGE_KEY = 'kesajarvi_settings_v1';

const DEFAULT_SETTINGS: GameSettings = {
  vsyncEnabled: true,
  maxFps: 120,
  graphicsPreset: 'balanced',
  resolutionScale: 1.0,
  shadowsEnabled: true,
  mouseSensitivity: 1.0,
};

function loadGameSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const p = JSON.parse(raw) as Partial<GameSettings>;
    const validFps = [0, 30, 45, 60, 90, 120] as const;
    const validPresets: GraphicsPreset[] = ['low', 'balanced', 'ultra'];
    return {
      vsyncEnabled: typeof p.vsyncEnabled === 'boolean' ? p.vsyncEnabled : DEFAULT_SETTINGS.vsyncEnabled,
      maxFps: validFps.includes(p.maxFps as (typeof validFps)[number]) ? (p.maxFps as GameSettings['maxFps']) : DEFAULT_SETTINGS.maxFps,
      graphicsPreset: validPresets.includes(p.graphicsPreset as GraphicsPreset) ? (p.graphicsPreset as GraphicsPreset) : DEFAULT_SETTINGS.graphicsPreset,
      resolutionScale: typeof p.resolutionScale === 'number' ? Math.max(0.5, Math.min(1.5, p.resolutionScale)) : DEFAULT_SETTINGS.resolutionScale,
      shadowsEnabled: typeof p.shadowsEnabled === 'boolean' ? p.shadowsEnabled : DEFAULT_SETTINGS.shadowsEnabled,
      mouseSensitivity: typeof p.mouseSensitivity === 'number' ? Math.max(0.3, Math.min(2.5, p.mouseSensitivity)) : DEFAULT_SETTINGS.mouseSensitivity,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

function saveGameSettings(s: GameSettings): void {
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(s));
  } catch {
    // ignore
  }
}

function hasSavedGame(): boolean {
  try {
    return Boolean(localStorage.getItem(STORAGE_KEY));
  } catch {
    return false;
  }
}

const DEFAULT_VEHICLE_FUELS: Record<string, number> = {
  kallio: 88,
  satsuma: 42,
  hayosiko: 76,
  moped: 92,
  ferndale: 64,
  truck_sawmill: 84,
  truck_psk: 80,
  rust_forest: 34,
  rust_city: 41,
  rust_ridge: 28,
  rust_north: 36,
  ruscko: 58,
  svoboda: 72,
  tractor: 66,
  corris: 82,
  manta: 90,
  pickup: 86,
  cabrio: 78,
  hatch: 84,
  plane_cessna: 100,
  plane_cub: 100,
  plane_extra: 100,
  plane_biplane: 100,
  plane_jet: 100,
  f1_secret: 100,
};

const DEFAULT_PROGRESS: PersistedProgress = {
  money: 3000,
  fuel: 88,
  vehicleFuels: { ...DEFAULT_VEHICLE_FUELS },
  vehicleW12: {},
  vehicleGripTires: {},
  vehicleRaceLivery: {},
  vehicleGtWheels: {},
  vehicleGtSteering: {},
  vehicleGtSkin: {},
  vehicleTrunk: {},
  season: 'summer',
  engineHealth: 100,
  thirst: 92,
  hunger: 88,
  stress: 12,
  ownedParts: [],
  installedParts: [],
  satsumaParts: [],
  inventoryParts: [],
  cigaretteCount: 5,
  collectedLootIds: [],
  discoveredF1: false,
  paintId: 'ochre',
  completedJobs: [],
  odometerKm: 0,
};

const SWEAR_PLAYER_LINES = [
  'F*ck you! Perkele!',
  'Haista paska! Move out of the way!',
  'Vittu saatana, what a mess!',
  'Kiss my Finnish exhaust pipe!',
  'F*cking gravel road!',
];

const SWEAR_CRASH_LINES = [
  'Vittu! My bumper!',
  'What the f*ck, watch the road!',
  'PERKELE! That sounded expensive!',
  'F*ck sake, the radiator is smoking!',
  'Saatana! Right in the fender!',
];

const TEIMO_LINES = [
  'Moi! Fuel outside, coffee and food on the open shelves inside!',
  'Watch out for the green Fittan on the dirt road — he drives like he drank three bottles of kilju!',
  'Try hitchhiking with T — yellow taxi rarely stops, but Fittan always gives a ride!',
  'Need Satsuma parts? Check my order paper or drive north to the giant PSK Supermarket!',
  'Heard there is a secret red race car hidden far beyond the northeast mountains with no roads.',
];

const GRANDMA_LINES = [
  'Oh, my dear! Come inside, the coffee pot is always warm on the stove.',
  'Here, take a little pocket money for fuel and stay safe on that highway.',
  'The old lighthouse keeper still keeps his coastal radio crackling on the top deck.',
  'You look tired — grab a rye loaf inside the cottage and watch out for the trucks!',
];

const LIGHTHOUSE_RADIO_LINES = [
  'This is Kesäjärvi coastal beacon radio. Light winds over the lake, watch for sudden windstorms.',
  'Traffic alert: a red Sisu cargo truck is cruising fast on the Ring Highway today.',
  'Summer festival reminder: Grandma Mummo is baking fresh rye bread east of the village.',
  'Rumor from the forestry camp: an unmarked red formula car rests beyond the northeast ridge.',
];

const CAR_RADIO_LINES = [
  'Radio Kesäjärvi: sunny Finnish afternoon, keep both hands on the wheel!',
  'Next up: vintage polka straight from the Peräjärvi dance hall.',
  'Caution: green Fittan sighted swerving near the sawmill turn.',
  'PSK Supermarket special: Satsuma turbos and dual-barrel carbs in stock today.',
];

const WEATHER_ORDER: WeatherMode[] = ['clear', 'normal_rain', 'foggy_rain', 'heavy_rain', 'windstorm', 'snow'];

function pickWeightedWeather(season: SeasonMode = 'summer'): WeatherMode {
  const r = Math.random();
  if (season === 'winter') {
    if (r < 0.45) return 'snow';
    if (r < 0.80) return 'clear';
    if (r < 0.90) return 'foggy_rain';
    return 'windstorm';
  }
  if (r < 0.62) return 'clear';
  if (r < 0.76) return 'normal_rain';
  if (r < 0.85) return 'foggy_rain';
  if (r < 0.93) return 'heavy_rain';
  return 'windstorm';
}

interface VehicleState {
  rig: VehicleRig;
  planeRig?: PlaneRig;
  x: number;
  y: number;
  z: number;
  heading: number;
  vx: number;
  vy: number;
  vz: number;
  steerAngle: number;
  wheelSpin: number;
  pitch: number;
  roll: number;
  airborne: boolean;
  airborneTime: number;
  // Aircraft flight controls & state
  throttle: number;
  actualThrottle: number;
  flaps: 0 | 1 | 2;
  gearDown: boolean;
  gearAnim: number;
  onGround: boolean;
  stalling: boolean;
  brakes: boolean;
  flightSpeedMs: number;
  lastLanding: string | null;
}

interface DustParticle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
}

interface AiCruiser {
  mesh: THREE.Group;
  t: number;
  speed: number;
  laneOffset: number;
  dir: number;
  x: number;
  z: number;
  heading: number;
}

function loadProgress(): PersistedProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PROGRESS, vehicleFuels: { ...DEFAULT_VEHICLE_FUELS } };
    const parsed = JSON.parse(raw) as Partial<PersistedProgress>;
    return {
      ...DEFAULT_PROGRESS,
      ...parsed,
      vehicleFuels: {
        ...DEFAULT_VEHICLE_FUELS,
        ...(parsed.vehicleFuels ?? {}),
      },
      vehicleW12: parsed.vehicleW12 ?? {},
      vehicleGripTires: parsed.vehicleGripTires ?? {},
      vehicleRaceLivery: parsed.vehicleRaceLivery ?? {},
      vehicleGtWheels: parsed.vehicleGtWheels ?? {},
      vehicleGtSteering: parsed.vehicleGtSteering ?? {},
      vehicleGtSkin: parsed.vehicleGtSkin ?? {},
      vehicleTrunk: parsed.vehicleTrunk ?? {},
      season: parsed.season === 'winter' ? 'winter' : 'summer',
    };
  } catch {
    return {
      ...DEFAULT_PROGRESS,
      vehicleFuels: { ...DEFAULT_VEHICLE_FUELS },
      vehicleW12: {},
      vehicleGripTires: {},
      vehicleRaceLivery: {},
      vehicleGtWheels: {},
      vehicleGtSteering: {},
      vehicleGtSkin: {},
      vehicleTrunk: {},
    };
  }
}

function saveProgress(p: PersistedProgress): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(p));
  } catch {
    // ignore
  }
}

const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _upAxis = new THREE.Vector3(0, 1, 0);
const _q1 = new THREE.Quaternion();
const _slopeQ = new THREE.Quaternion();
const _dummy = new THREE.Object3D();
const _tmpCol = new THREE.Color();
const _cLerpB = new THREE.Color();
const _topCol = new THREE.Color();
const _midCol = new THREE.Color();
const _horCol = new THREE.Color();
const _goldenMid = new THREE.Color('#9e88a6');
const _goldenHor = new THREE.Color('#f0a868');
const _goldenSun = new THREE.Color('#ffc478');
const _stormTint = new THREE.Color('#5b6875');
const _fogStormTint = new THREE.Color('#7f8d96');

function lerpColorHex(a: string, b: string, t: number, out: THREE.Color): THREE.Color {
  out.set(a).lerp(_cLerpB.set(b), Math.max(0, Math.min(1, t)));
  return out;
}

export class SummerCarEngine {
  private container: HTMLElement;
  private onSnapshot: (snap: HudSnapshot) => void;
  private onOpenModal: (modal: ActiveModal) => void;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private fog: THREE.FogExp2;
  private sky: ReturnType<typeof createSkyDome>;
  private water: ReturnType<typeof createLakeWater>;
  private windRef: WindUniformRef = { uTime: { value: 0 }, uStrength: { value: 1 } };
  private seasonRef: SeasonUniformRef = { uSeason: { value: 0 } };
  private wetnessRef: WetnessUniformRef = { uWetness: { value: 0 } };
  private lightingAccum = 0;
  private season: SeasonMode = 'summer';
  private texPack: ReturnType<typeof createProceduralTextures>;
  private buildings: ReturnType<typeof buildWorldBuildings>;
  private airports: ReturnType<typeof buildAirportsAndRamps>;
  private highway: ReturnType<typeof buildRingHighwayMesh>;
  private foliage: ReturnType<typeof buildFoliage>;
  private destinations: ReturnType<typeof buildDestinations>;
  private npcs: ReturnType<typeof buildWorldNpcs>;
  private shopItems: ShopWorldItems;
  private pskItems: ShopWorldItems;
  private sound = new SoundEngine();
  private smokeEmitTimer = 0;

  // Destination realm ('finland' | 'mecca' | 'dubai') + Soundtrack Jukebox
  private zone: DestinationZone = 'finland';
  private musicTrack: MusicTrackId = 'off';
  private lastLodCamX = 99999;
  private lastLodCamZ = 99999;

  // Satsuma UV body skin template state (defaults to attached template_80b49b6a.png)
  private satsumaSkinEnabled = true;
  private satsumaSkinUrl: string = loadSavedSatsumaSkin().dataUrl || SATSUMA_TEMPLATE_URL;
  private satsumaSkinName: string = loadSavedSatsumaSkin().fileName || 'template_80b49b6a.png';
  private satsumaHasCustomSkin = Boolean(loadSavedSatsumaSkin().dataUrl);

  // Fatigue, Sleeping & Beer buzz + VSync / FPS Counter state
  private fatigue = 10;
  private sleeping = false;
  private sleepTimer = 0;
  private beerBuzzTimer = 0;
  private settings: GameSettings = loadGameSettings();
  private fpsMode: FpsMode = this.settings.vsyncEnabled ? 'vsync' : this.settings.maxFps === 60 ? '60' : this.settings.maxFps === 120 ? '120' : 'max';
  private currentFps = 60;
  private fpsFrames = 0;
  private fpsAccum = 0;
  private lastRenderMs = 0;
  private shadowFrameCount = 0;
  private cullableLights: THREE.PointLight[] = [];
  private lightCullTimer = 0;
  private pointerLocked = false;
  private isFullscreen = false;
  private envTexture: THREE.Texture | null = null;

  // Sisu Boxing Studio live bout betting state
  private boxingState: BoxingState = {
    active: false,
    betSide: 'red',
    betAmount: 100,
    timer: 0,
    duration: 12,
    redHp: 100,
    blueHp: 100,
    lastResult: null,
  };

  // Finnish Poliisi patrol cruiser + wanted/chase system!
  private policeUnit: {
    group: THREE.Group;
    redMat: THREE.MeshStandardMaterial;
    blueMat: THREE.MeshStandardMaterial;
    angle: number;
    x: number;
    z: number;
    heading: number;
    wanted: boolean;
    fineAmount: number;
    reason: string;
    stopTimer: number;
  };

  // First-person on-foot reaching hand + carried 3D item slot + eat/drink/smoke/hit/push animations!
  private fpHand: THREE.Group;
  private fpHeldSlot: THREE.Group;
  private fpConsumeSlot: THREE.Group;
  private heldItemSpec: ShopItemSpec | null = null;
  private heldSlotId: string | null = null;
  private heldFromPsk = false;
  private heldItemPaid = false;
  private droppedItems: Array<{
    id: string;
    spec: ShopItemSpec;
    x: number;
    y: number;
    z: number;
    mesh: THREE.Group;
  }> = [];
  private droppedGroup = new THREE.Group();
  private droppedSeq = 0;

  // Smooth getting-in-the-car animation state
  private enterCarAnimTimer = 0;
  private enterCarStartPos = new THREE.Vector3();

  // Kesäjärvi Speedway live NPC racers & 2-lap race state!
  private raceNpcs: Array<{
    mesh: THREE.Group;
    angle: number;
    speedRad: number;
    laneOffset: number;
    x: number;
    z: number;
    heading: number;
    progressRad: number;
    spinTimer: number;
    spinAngle: number;
    smokeTimer: number;
  }> = [];
  private raceState: RaceState = {
    active: false,
    countdown: 0,
    lap: 1,
    totalLaps: 2,
    position: 1,
    totalRacers: 4,
    elapsed: 0,
    lastResult: null,
  };
  private racePlayerAngle = -Math.PI * 0.5;
  private racePlayerProgress = 0;

  private handReach = 0;
  private punchAnim = 0;
  private pushAnim = 0;
  private consumeAnimTimer = 0;
  private consumeKind: 'drink' | 'eat' | 'smoke' | null = null;
  private smokePuffTimer = 0;
  private actionCooldown = 0;

  // Hinged swinging storefront doors
  private storeDoorOpen = false;
  private storeDoorAngle = 0;

  // All drivable vehicles
  private vehicles: VehicleState[] = [];
  private activeVehicleIdx = 0;

  // Drivable Finnish Terhi 410 Motor Boat at Lakeside Sauna pier!
  private boat: MotorBoatRig;
  private inBoat = false;
  private boatX = BOAT_SPAWN.x;
  private boatZ = BOAT_SPAWN.z;
  private boatY = WATER_LEVEL + 0.08;
  private boatHeading = BOAT_SPAWN.heading;
  private boatVx = 0;
  private boatVz = 0;
  private boatSteer = 0;

  // Weather Cycle & Instanced Rain + Flying Windstorm Leaves
  private weather: WeatherMode = 'clear';
  private weatherAuto = true;
  private weatherTimer = 155;
  private thunderCooldown = 9;
  private lightningFlash = 0;
  private rainMesh: THREE.InstancedMesh;
  private rainOffsets: Float32Array;
  private rainCount = 360;
  private leafMesh: THREE.InstancedMesh;
  private leafOffsets: Float32Array;
  private leafCount = 70;
  private snowMesh: THREE.InstancedMesh;
  private snowOffsets: Float32Array;
  private snowCount = 280;

  // Cousin's drunk green Fittan
  private fittanMesh: THREE.Group;
  private fittanT = 22;
  private fittanX = 0;
  private fittanZ = 0;
  private fittanHeading = 0;
  private fittanHornCd = 0;
  private fittanStoppedForPlayer = false;

  // Yellow Taxi sedan cruising Ring Highway & inner road (low stop chance ~22%)
  private taxiMesh: THREE.Group;
  private taxiT = 18;
  private taxiX = 0;
  private taxiZ = 0;
  private taxiHeading = 0;
  private taxiStoppedForPlayer = false;
  private taxiPassCooldown = 0;
  private taxiDecidedPass = false;

  // Big Highway Cargo Truck cruising Ring Highway!
  private highwayTruckMesh: THREE.Group;
  private truckT = 95;
  private truckX = 0;
  private truckZ = 0;
  private truckHeading = 0;

  // Hitchhiking & Death state
  private hitchhiking = false;
  private ridingWith: null | 'taxi' | 'fittan' = null;
  private rideStopPromptTarget: null | 'taxi' | 'fittan' = null;
  private isDead = false;
  private deathCause = '';
  private deathAnim = 0;

  // Lighthouse Radio & Car Radio + Subtitles + Grandma gift cooldown
  private radioActive = false;
  private radioLineTimer = 0;
  private radioLineIdx = 0;
  private carRadioOn = false;
  private carRadioTimer = 8;
  private grandmaGiftDone = false;
  private subtitle: SubtitleLine | null = null;
  private subtitleTimer = 0;

  // AI highway cruisers
  private aiCars: AiCruiser[] = [];

  // Particle pool (gravel dust, smoke & boat wake spray)
  private dustMesh: THREE.InstancedMesh;
  private dustPool: DustParticle[] = [];
  private dustCursor = 0;

  // Delivery beacon
  private beaconGroup: THREE.Group;

  // Loop & input state
  private keys = new Set<string>();
  private frameId = 0;
  private lastTime = 0;
  private snapshotAccum = 0;
  private elapsed = 0;
  private orbitYaw = 0.72;
  private orbitPitch = 0.24;
  private draggingLook = false;
  private ptrDownX = 0;
  private ptrDownY = 0;
  private ptrMoved = 0;
  private lastPtrX = 0;
  private lastPtrY = 0;
  private disposed = false;

  // Simulation state
  private started = false;
  private inCar = true;
  private modalOpen: ActiveModal = null;
  private timeHours = 17.8;
  private dayCycleRunning = true;
  private cameraMode: CameraMode = 'chase';
  private graphicsPreset: GraphicsPreset = 'balanced';
  private muted = false;
  private headlights = false;
  private hoodOpen = false;
  private webglLost = false;
  private dustDirty = false;
  private engineTemp = 68;
  private rpmNorm = 0.14;
  private gear = 'N';
  private camShake = 0;
  private damageFlash = 0;

  // On-foot first-person player state
  private footX = 532;
  private footZ = -22;
  private footY = 4.5;
  private footVy = 0;
  private footYaw = -Math.PI * 0.5;
  private footPitch = -0.05;
  private footBob = 0;

  // Camera smoothing
  private camPos = new THREE.Vector3();
  private camLook = new THREE.Vector3();
  private shadowTarget = new THREE.Vector3(534, 4.5, -26);

  // Progression
  private progress: PersistedProgress = loadProgress();
  private activeJob: DeliveryJob | null = null;
  private notification: string | null = null;
  private notificationTimer = 0;
  private teimoLine: string | null = null;
  private teimoTimer = 0;

  // Listeners
  private onKeyDownBound: (e: KeyboardEvent) => void;
  private onKeyUpBound: (e: KeyboardEvent) => void;
  private onResizeBound: () => void;
  private onPointerDownBound: (e: PointerEvent) => void;
  private onPointerMoveBound: (e: PointerEvent) => void;
  private onPointerUpBound: () => void;
  private onContextLostBound: (e: Event) => void;
  private onContextRestoredBound: () => void;
  private onPointerLockChangeBound: () => void;
  private onFullscreenChangeBound: () => void;

  constructor(
    container: HTMLElement,
    onSnapshot: (snap: HudSnapshot) => void,
    onOpenModal: (modal: ActiveModal) => void
  ) {
    this.container = container;
    this.onSnapshot = onSnapshot;
    this.onOpenModal = onOpenModal;

    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && this.settings.graphicsPreset === 'ultra',
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.graphicsPreset = this.settings.graphicsPreset;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : this.settings.resolutionScale);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && this.settings.shadowsEnabled && this.graphicsPreset !== 'low';
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.fog = new THREE.FogExp2('#dcb58f', 0.00032);
    this.scene.fog = this.fog;

    this.camera = new THREE.PerspectiveCamera(
      64,
      (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight),
      0.15,
      5200
    );
    this.scene.add(this.camera);

    // First-person hand + carried item slot + eating/drinking animation slot
    this.fpHand = new THREE.Group();
    const hSkin = new THREE.MeshStandardMaterial({ color: '#dfbaa0', roughness: 0.62 });
    const hSleeve = new THREE.MeshStandardMaterial({ color: '#2b4a6e', roughness: 0.82 });
    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), hSkin);
    palm.scale.set(0.92, 0.85, 1.25);
    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.05, 4, 6), hSkin);
    thumb.position.set(-0.055, 0.015, -0.025);
    thumb.rotation.set(0.4, 0.2, 0.65);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.068, 0.36, 12), hSleeve);
    arm.rotation.x = Math.PI / 2;
    arm.position.set(0.02, -0.02, 0.2);
    this.fpHeldSlot = new THREE.Group();
    this.fpHeldSlot.position.set(-0.02, 0.05, -0.14);
    this.fpConsumeSlot = new THREE.Group();
    this.fpConsumeSlot.position.set(-0.02, 0.06, -0.14);
    this.fpHand.add(palm, thumb, arm, this.fpHeldSlot, this.fpConsumeSlot);
    this.fpHand.position.set(0.32, -0.28, -0.52);
    this.fpHand.visible = false;
    this.camera.add(this.fpHand);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    // Skip expensive PMREM cubemap lookup on every PBR pixel for Low/Balanced (enabled on Ultra!)
    this.scene.environment = this.graphicsPreset === 'ultra' ? this.envTexture : null;

    this.hemiLight = new THREE.HemisphereLight('#7d98c4', '#5c4b2e', 0.92);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#ffc578', 2.9);
    this.sunLight.castShadow = !this.isSoftwareGl && this.settings.shadowsEnabled && this.graphicsPreset !== 'low';
    const initShadowRes = this.graphicsPreset === 'ultra' ? 2048 : this.graphicsPreset === 'low' ? 512 : 1024;
    this.sunLight.shadow.mapSize.set(initShadowRes, initShadowRes);
    const sd = 72;
    this.sunLight.shadow.camera.left = -sd;
    this.sunLight.shadow.camera.right = sd;
    this.sunLight.shadow.camera.top = sd;
    this.sunLight.shadow.camera.bottom = -sd;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 320;
    this.sunLight.shadow.bias = -0.0006;
    this.sunLight.shadow.normalBias = 0.04;
    this.scene.add(this.sunLight, this.sunLight.target);

    const maxAniso = this.graphicsPreset === 'low' ? 1 : this.graphicsPreset === 'ultra' ? Math.min(4, this.renderer.capabilities.getMaxAnisotropy()) : Math.min(2, this.renderer.capabilities.getMaxAnisotropy());
    this.texPack = createProceduralTextures(maxAniso);

    this.sky = createSkyDome();
    this.scene.add(this.sky.mesh);

    // EXACT 1:1 terrain mesh resolution matching heightGrid in worldLayout.ts — fixes legs sinking completely!
    const terrainGeo = new THREE.PlaneGeometry(WORLD_SIZE_X, WORLD_SIZE_Z, GRID_RES_X - 1, GRID_RES_Z - 1);
    terrainGeo.rotateX(-Math.PI / 2);
    const pos = terrainGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      pos.setY(i, getTerrainHeight(pos.getX(i), pos.getZ(i)));
    }
    terrainGeo.computeVertexNormals();

    const splatBytes = buildTerrainSplatData(512);
    const splatTex = new THREE.DataTexture(splatBytes, 512, 512, THREE.RGBAFormat);
    splatTex.magFilter = THREE.LinearFilter;
    splatTex.minFilter = THREE.LinearFilter;
    splatTex.flipY = false;
    splatTex.needsUpdate = true;

    this.season = this.progress.season === 'winter' ? 'winter' : 'summer';
    this.seasonRef.uSeason.value = this.season === 'winter' ? 1 : 0;

    const terrainMesh = new THREE.Mesh(
      terrainGeo,
      createTerrainMaterial(splatTex, this.texPack, this.seasonRef, this.wetnessRef)
    );
    terrainMesh.receiveShadow = true;
    terrainMesh.matrixAutoUpdate = false;
    terrainMesh.updateMatrix();
    this.scene.add(terrainMesh);

    this.water = createLakeWater(this.seasonRef);
    this.scene.add(this.water.group);

    this.highway = buildRingHighwayMesh(this.texPack, this.seasonRef, this.wetnessRef);
    this.scene.add(this.highway.group);

    this.buildings = buildWorldBuildings(this.texPack);
    this.scene.add(this.buildings.group);

    this.airports = buildAirportsAndRamps(this.texPack, this.seasonRef, this.wetnessRef);
    this.scene.add(this.airports.group);

    this.destinations = buildDestinations();
    this.scene.add(this.destinations.group);

    const pol = createPoliceCar();
    this.policeUnit = {
      group: pol.group,
      redMat: pol.redMat,
      blueMat: pol.blueMat,
      angle: 0.45,
      x: 78,
      z: -14,
      heading: -Math.PI * 0.5,
      wanted: false,
      fineAmount: 120,
      reason: '',
      stopTimer: 0,
    };
    this.scene.add(pol.group);

    this.foliage = buildFoliage(this.texPack, this.windRef, this.seasonRef);
    this.foliage.setSeasonWinter(this.season === 'winter');
    this.scene.add(this.foliage.group);
    this.scene.add(this.droppedGroup);

    // Spawn 4 loose carry/drop/hood-storage starter items right beside Homestead garage!
    this.spawnWorldDroppedItem('jerry_can', 540, -34);
    this.spawnWorldDroppedItem('motor_oil', 542.2, -33.5);
    this.spawnWorldDroppedItem('coffee', 536.4, -36.2);
    this.spawnWorldDroppedItem('bread', 537.5, -36.4);

    // Spawn 3 live colorful NPC racers orbiting Kesäjärvi Speedway!
    const racerColors = ['#e11d48', '#2563eb', '#eab308'];
    racerColors.forEach((hex, idx) => {
      const m = createAiTrafficCar(hex);
      this.scene.add(m);
      this.raceNpcs.push({
        mesh: m,
        angle: -Math.PI * 0.5 + idx * 0.25,
        speedRad: 0.23 + idx * 0.018,
        laneOffset: -4.2 + idx * 4.2,
        x: RACE_TRACK.cx,
        z: RACE_TRACK.cz - RACE_TRACK.rz,
        heading: 0,
        progressRad: 0,
        spinTimer: 0,
        spinAngle: 0,
        smokeTimer: 0,
      });
    });

    this.npcs = buildWorldNpcs();
    this.scene.add(this.npcs.group);

    this.shopItems = buildShopWorldItems();
    this.scene.add(this.shopItems.group);

    this.pskItems = buildPskWorldItems();
    this.scene.add(this.pskItems.group);

    // Hide any house loot already collected in persisted save
    for (const hl of this.buildings.houseLoot) {
      if (this.progress.collectedLootIds.includes(hl.id)) {
        hl.mesh.visible = false;
      }
    }

    // Drivable Terhi 410 Motor Boat moored by the Lakeside Sauna pier!
    this.boat = createMotorBoat();
    this.boat.root.position.set(this.boatX, this.boatY, this.boatZ);
    this.boat.root.rotation.y = this.boatHeading;
    this.scene.add(this.boat.root);

    // Rain streak instanced system around player/camera
    const rainGeo = new THREE.BoxGeometry(0.032, 1.45, 0.032);
    const rainMat = new THREE.MeshBasicMaterial({ color: 0xc8dce8, transparent: true, opacity: 0.45, depthWrite: false });
    this.rainMesh = new THREE.InstancedMesh(rainGeo, rainMat, this.rainCount);
    this.rainMesh.frustumCulled = false;
    this.rainMesh.visible = false;
    this.rainOffsets = new Float32Array(this.rainCount * 3);
    for (let i = 0; i < this.rainCount; i++) {
      this.rainOffsets[i * 3] = (Math.random() - 0.5) * 48;
      this.rainOffsets[i * 3 + 1] = Math.random() * 26;
      this.rainOffsets[i * 3 + 2] = (Math.random() - 0.5) * 48;
    }
    this.scene.add(this.rainMesh);

    // Instanced swirling leaves during windstorms!
    const leafGeo = new THREE.PlaneGeometry(0.28, 0.16);
    const leafMat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
    this.leafMesh = new THREE.InstancedMesh(leafGeo, leafMat, this.leafCount);
    this.leafMesh.frustumCulled = false;
    this.leafMesh.visible = false;
    this.leafOffsets = new Float32Array(this.leafCount * 4);
    const leafColors = [0x4c7c32, 0x6b9138, 0xc7922e, 0xa86028, 0x3b612a];
    for (let i = 0; i < this.leafCount; i++) {
      this.leafOffsets[i * 4] = (Math.random() - 0.5) * 44;
      this.leafOffsets[i * 4 + 1] = Math.random() * 14;
      this.leafOffsets[i * 4 + 2] = (Math.random() - 0.5) * 44;
      this.leafOffsets[i * 4 + 3] = Math.random() * Math.PI * 2;
      _tmpCol.setHex(leafColors[i % leafColors.length]);
      this.leafMesh.setColorAt(i, _tmpCol);
    }
    if (this.leafMesh.instanceColor) this.leafMesh.instanceColor.needsUpdate = true;
    this.scene.add(this.leafMesh);

    // Instanced gentle Nordic snowfall (active during Winter season or Snow weather!)
    const snowGeo = new THREE.OctahedronGeometry(0.085, 0);
    const snowMat = new THREE.MeshBasicMaterial({ color: 0xf4f8ff, transparent: true, opacity: 0.85, depthWrite: false });
    this.snowMesh = new THREE.InstancedMesh(snowGeo, snowMat, this.snowCount);
    this.snowMesh.frustumCulled = false;
    this.snowMesh.visible = false;
    this.snowOffsets = new Float32Array(this.snowCount * 4);
    for (let i = 0; i < this.snowCount; i++) {
      this.snowOffsets[i * 4] = (Math.random() - 0.5) * 48;
      this.snowOffsets[i * 4 + 1] = Math.random() * 24;
      this.snowOffsets[i * 4 + 2] = (Math.random() - 0.5) * 48;
      this.snowOffsets[i * 4 + 3] = Math.random() * Math.PI * 2;
    }
    this.scene.add(this.snowMesh);

    // Spawn ALL drivable vehicles, classic Finnish cars, tractor, Sisu Trucks, secret F1 & 5 hangar planes!
    VEHICLE_SPAWNS.forEach((sp) => {
      const plane = isPlaneKind(sp.kind);
      const planeRig = plane
        ? createPlaneRig(sp.id, sp.name, sp.kind as 'cessna' | 'cub' | 'extra' | 'biplane' | 'jet', sp.color, this.texPack)
        : undefined;
      const rig: VehicleRig = planeRig ?? createVehicle(sp.id, sp.name, sp.kind, sp.color, this.texPack);
      if (sp.id === 'kallio') {
        rig.setPaint?.(this.progress.paintId);
        rig.setInstalledParts?.(this.progress.installedParts);
      }
      if (sp.id === 'satsuma') {
        rig.setSatsumaParts?.(this.progress.satsumaParts);
        rig.setSkinEnabled?.(this.satsumaSkinEnabled);
        if (this.satsumaHasCustomSkin) {
          rig.setSkinUrl?.(this.satsumaSkinUrl);
        }
      }
      if (!plane) {
        rig.setW12?.(Boolean(this.progress.vehicleW12?.[sp.id]));
        rig.setGripTires?.(Boolean(this.progress.vehicleGripTires?.[sp.id]));
        rig.setRaceLivery?.(Boolean(this.progress.vehicleRaceLivery?.[sp.id]));
        rig.setGtWheels?.(Boolean(this.progress.vehicleGtWheels?.[sp.id]));
        rig.setGtSteering?.(Boolean(this.progress.vehicleGtSteering?.[sp.id]));
        rig.setGtSkin?.(Boolean(this.progress.vehicleGtSkin?.[sp.id]));
      }
      const y = plane
        ? (isOnAirportPad(sp.x, sp.z, 25)?.baseY ?? getTerrainHeight(sp.x, sp.z))
        : getDriveableSurfaceY(sp.x, sp.z) + 0.04;
      rig.root.position.set(sp.x, y, sp.z);
      rig.root.rotation.y = sp.heading;
      this.scene.add(rig.root);
      this.vehicles.push({
        rig,
        planeRig,
        x: sp.x,
        y,
        z: sp.z,
        heading: sp.heading,
        vx: 0,
        vy: 0,
        vz: 0,
        steerAngle: 0,
        wheelSpin: 0,
        pitch: 0,
        roll: 0,
        airborne: false,
        airborneTime: 0,
        throttle: 0,
        actualThrottle: 0,
        flaps: 0,
        gearDown: true,
        gearAnim: 1,
        onGround: true,
        stalling: false,
        brakes: false,
        flightSpeedMs: 0,
        lastLanding: null,
      });
    });

    this.fittanMesh = createFittanCar();
    this.scene.add(this.fittanMesh);

    this.taxiMesh = createTaxiCar(this.texPack);
    this.scene.add(this.taxiMesh);

    this.highwayTruckMesh = createHighwayTruck();
    this.scene.add(this.highwayTruckMesh);

    const trafficColors = ['#2d5a82', '#9e382e', '#d6d0be', '#3e6e4a', '#c99635', '#4f565e', '#7b3c46', '#336b78'];
    const nPts = HIGHWAY_POINTS.length;
    trafficColors.forEach((hex, idx) => {
      const dir = idx % 2 === 0 ? 1 : -1;
      const mesh = createAiTrafficCar(hex);
      this.scene.add(mesh);
      this.aiCars.push({
        mesh,
        t: (idx / trafficColors.length) * nPts,
        speed: 2.2 + (idx % 3) * 0.55,
        laneOffset: dir * 3.8,
        dir,
        x: 0,
        z: 0,
        heading: 0,
      });
    });

    const maxDust = 100;
    this.dustMesh = new THREE.InstancedMesh(
      new THREE.DodecahedronGeometry(0.32, 0),
      new THREE.MeshBasicMaterial({ color: 0xc2aa84, transparent: true, opacity: 0.42, depthWrite: false }),
      maxDust
    );
    this.dustMesh.frustumCulled = false;
    for (let i = 0; i < maxDust; i++) {
      this.dustPool.push({ x: 0, y: -999, z: 0, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 1, size: 1 });
      _dummy.position.set(0, -999, 0);
      _dummy.scale.setScalar(0.01);
      _dummy.updateMatrix();
      this.dustMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.scene.add(this.dustMesh);

    this.beaconGroup = new THREE.Group();
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(2.8, 3.6, 52, 20, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xf2b84b, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false })
    );
    beam.position.y = 26;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(3.2, 4.1, 32),
      new THREE.MeshBasicMaterial({ color: 0xf2b84b, transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.25;
    this.beaconGroup.add(beam, ring);
    this.beaconGroup.visible = false;
    this.scene.add(this.beaconGroup);

    this.updateDayNightLighting();

    const startCar = this.vehicles[0];
    this.camPos.set(startCar.x - 11, startCar.y + 5.2, startCar.z + 12);
    this.camLook.set(startCar.x, startCar.y + 1.2, startCar.z);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);

    // Collect all interior PointLights for distance culling so distant shaders run fast!
    this.cullableLights = [];
    this.scene.traverse((obj) => {
      if ((obj as THREE.PointLight).isPointLight) {
        this.cullableLights.push(obj as THREE.PointLight);
      }
    });
    this.cullNearbyPointLights(startCar.x, startCar.z, true);
    if (!this.isSoftwareGl) {
      this.foliage.setGrassVisible(this.graphicsPreset !== 'low');
      this.renderer.compile(this.scene, this.camera);
    }

    this.onKeyDownBound = this.handleKeyDown.bind(this);
    this.onKeyUpBound = (e: KeyboardEvent) => this.keys.delete(e.code);
    this.onResizeBound = this.handleResize.bind(this);
    this.onPointerDownBound = this.handlePointerDown.bind(this);
    this.onPointerMoveBound = this.handlePointerMove.bind(this);
    this.onPointerUpBound = () => {
      if (this.draggingLook && this.ptrMoved < 6 && !this.inCar && !this.inBoat && this.started && !this.modalOpen) {
        // Short click on foot = punch / hit!
        this.performHitAction();
      }
      this.draggingLook = false;
    };
    this.onContextLostBound = (e: Event) => {
      e.preventDefault();
      this.webglLost = true;
      this.emitSnapshot();
    };
    this.onContextRestoredBound = () => {
      this.webglLost = false;
      this.emitSnapshot();
    };
    this.onPointerLockChangeBound = () => {
      this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
      this.emitSnapshot();
    };
    this.onFullscreenChangeBound = () => {
      this.isFullscreen = Boolean(document.fullscreenElement);
      this.emitSnapshot();
    };

    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    window.addEventListener('resize', this.onResizeBound);
    const canvas = this.renderer.domElement;
    canvas.addEventListener('pointerdown', this.onPointerDownBound);
    window.addEventListener('pointermove', this.onPointerMoveBound);
    window.addEventListener('pointerup', this.onPointerUpBound);
    canvas.addEventListener('webglcontextlost', this.onContextLostBound);
    canvas.addEventListener('webglcontextrestored', this.onContextRestoredBound);
    document.addEventListener('pointerlockchange', this.onPointerLockChangeBound);
    document.addEventListener('fullscreenchange', this.onFullscreenChangeBound);
    this.isFullscreen = Boolean(document.fullscreenElement);

    this.lastTime = performance.now();
    this.emitSnapshot();
    this.tick();
  }

  private cullNearbyPointLights(px: number, pz: number, force = false): void {
    const _lp = _v1;
    for (let i = 0; i < this.cullableLights.length; i++) {
      const l = this.cullableLights[i];
      l.getWorldPosition(_lp);
      const dx = _lp.x - px;
      const dz = _lp.z - pz;
      const dSq = dx * dx + dz * dz;
      const shouldBeOn = l.visible && !force ? dSq < 135 * 135 : dSq < 110 * 110;
      if (l.visible !== shouldBeOn) l.visible = shouldBeOn;
    }
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(() => this.tick(), 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else if (this.settings.vsyncEnabled || document.hidden) {
      this.frameId = requestAnimationFrame(() => this.tick());
    } else {
      const maxFps = this.settings.maxFps;
      if (maxFps > 0) {
        const targetMs = 1000 / maxFps;
        const spent = performance.now() - this.lastRenderMs;
        const waitMs = Math.max(0, Math.floor(targetMs - spent));
        this.frameId = window.setTimeout(() => this.tick(), waitMs);
      } else {
        this.frameId = window.setTimeout(() => this.tick(), 0);
      }
    }
  }

  private tick(): void {
    if (this.disposed) return;
    const now = performance.now();
    // Respect VSync + Maximum FPS cap cleanly
    if (!this.isSoftwareGl && this.settings.maxFps > 0 && this.settings.vsyncEnabled) {
      const minMs = 1000 / this.settings.maxFps - 1.2;
      if (now - this.lastRenderMs < minMs) {
        this.scheduleNextFrame();
        return;
      }
    }
    this.lastRenderMs = now;
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.elapsed += dt;

    // Rolling FPS meter
    this.fpsFrames++;
    this.fpsAccum += dt;
    if (this.fpsAccum >= 0.4) {
      this.currentFps = Math.round(this.fpsFrames / this.fpsAccum);
      this.fpsFrames = 0;
      this.fpsAccum = 0;
    }

    // Smooth sleeping fade countdown
    if (this.sleeping) {
      this.sleepTimer -= dt;
      if (this.sleepTimer <= 0) {
        this.sleeping = false;
      }
    }
    if (this.beerBuzzTimer > 0) {
      this.beerBuzzTimer = Math.max(0, this.beerBuzzTimer - dt);
    }

    // Continuous 24h Day-Night cycle + gradual fatigue build
    if (this.started && this.dayCycleRunning && !this.modalOpen) {
      this.timeHours = (this.timeHours + dt * 0.04) % 24;
      this.fatigue = Math.min(100, this.fatigue + dt * 0.16);
    }

    // Weighted automatic weather cycle: CLEAR has highest chance (~62%), shifts much more rarely!
    if (this.started && this.weatherAuto && !this.modalOpen) {
      this.weatherTimer -= dt;
      if (this.weatherTimer <= 0) {
        const nextW = pickWeightedWeather(this.season);
        this.weatherTimer = nextW === 'clear' ? 160 + Math.random() * 60 : 95 + Math.random() * 45;
        if (nextW !== this.weather) {
          this.weather = nextW;
          this.showToast(`Weather shifted: ${this.getWeatherLabel(this.weather)}`);
        }
      }
    }

    if (this.weather === 'heavy_rain' && this.started) {
      this.thunderCooldown -= dt;
      if (this.thunderCooldown <= 0) {
        this.thunderCooldown = 10 + Math.random() * 14;
        this.lightningFlash = 1.0;
        this.sound.playThunder();
      }
    }
    this.lightningFlash = THREE.MathUtils.damp(this.lightningFlash, 0, 6, dt);

    const rainLvl =
      this.weather === 'heavy_rain' ? 1.0 :
      this.weather === 'foggy_rain' ? 0.65 :
      this.weather === 'normal_rain' ? 0.45 : 0;
    this.sound.setRainLevel(rainLvl);

    const targetWindStrength =
      this.weather === 'windstorm' ? 3.6 :
      this.weather === 'heavy_rain' ? 2.1 :
      this.weather !== 'clear' ? 1.35 : 0.9;
    this.windRef.uStrength.value = THREE.MathUtils.damp(this.windRef.uStrength.value, targetWindStrength, 1.4, dt);
    this.sound.setWindLevel(this.weather === 'windstorm' ? 1.0 : this.weather === 'heavy_rain' ? 0.55 : 0);

    // Wave Finnish flag at Homestead based on wind speed
    if (this.buildings.finnishFlagMesh) {
      const ws = this.windRef.uStrength.value;
      this.buildings.finnishFlagMesh.rotation.y = Math.sin(this.elapsed * (2.6 + ws * 1.4)) * (0.14 + ws * 0.08);
    }
    // Rotate Lighthouse beacon!
    if (this.buildings.lighthouseBeamGroup) {
      this.buildings.lighthouseBeamGroup.rotation.y += dt * 0.78;
    }
    this.airports.update(this.elapsed, this.windRef.uStrength.value);
    this.destinations.update(dt, this.elapsed, this.boxingState.active, this.boxingState.redHp, this.boxingState.blueHp, this.zone);
    this.updateBoxingMatch(dt);
    this.updatePolice(dt);
    if (this.started) {
      this.sound.updateMusic(dt);
    }

    this.lightingAccum += dt;
    if (this.lightingAccum >= 0.1 || this.lightningFlash > 0.01) {
      this.lightingAccum = 0;
      this.updateDayNightLighting();
    }

    // Smoothly swing Teimo's double storefront doors open/closed
    this.storeDoorAngle = THREE.MathUtils.damp(this.storeDoorAngle, this.storeDoorOpen ? 1.48 : 0, 8, dt);
    this.buildings.doorLeftPivot.rotation.y = this.storeDoorAngle;
    this.buildings.doorRightPivot.rotation.y = -this.storeDoorAngle;

    this.sky.uniforms.uTime.value = this.elapsed;
    this.water.uniforms.uTime.value = this.elapsed;
    this.windRef.uTime.value = this.elapsed;

    // Gentle boat buoyancy bob even when moored
    if (!this.inBoat) {
      this.boatY = WATER_LEVEL + 0.08 + Math.sin(this.elapsed * 1.4) * 0.04;
      this.boat.root.position.set(this.boatX, this.boatY, this.boatZ);
      this.boat.update(dt, 0, 0, this.elapsed);
    }

    if (this.notificationTimer > 0) {
      this.notificationTimer -= dt;
      if (this.notificationTimer <= 0) this.notification = null;
    }
    if (this.teimoTimer > 0) {
      this.teimoTimer -= dt;
      if (this.teimoTimer <= 0) this.teimoLine = null;
    }
    if (this.subtitleTimer > 0) {
      this.subtitleTimer -= dt;
      if (this.subtitleTimer <= 0) this.subtitle = null;
    }
    this.camShake = THREE.MathUtils.damp(this.camShake, 0, 8, dt);
    this.damageFlash = THREE.MathUtils.damp(this.damageFlash, 0, this.isDead ? 0.8 : 5, dt);
    if (this.isDead) {
      this.deathAnim = Math.min(1, this.deathAnim + dt * 2.2);
    }
    this.handReach = THREE.MathUtils.damp(this.handReach, 0, 9, dt);
    this.punchAnim = THREE.MathUtils.damp(this.punchAnim, 0, 10, dt);
    this.pushAnim = THREE.MathUtils.damp(this.pushAnim, 0, 7, dt);
    this.actionCooldown = Math.max(0, this.actionCooldown - dt);

    // Eating / Drinking / Smoking first-person animation timer
    if (this.consumeAnimTimer > 0) {
      this.consumeAnimTimer -= dt;
      if (this.consumeKind === 'smoke') {
        this.smokePuffTimer -= dt;
        if (this.smokePuffTimer <= 0) {
          this.smokePuffTimer = 0.24;
          const fx = Math.sin(this.footYaw);
          const fz = Math.cos(this.footYaw);
          this.spawnDust(this.footX + fx * 0.65, this.footY + 1.56, this.footZ + fz * 0.65, fx * 0.55 + (Math.random() - 0.5) * 0.25, 0.9, fz * 0.55, 0.26);
        }
      }
      if (this.consumeAnimTimer <= 0) {
        this.consumeKind = null;
        this.clearSlot(this.fpConsumeSlot);
      }
    }

    const cur = this.vehicles[this.activeVehicleIdx];
    const px = this.ridingWith === 'taxi' ? this.taxiX : this.ridingWith === 'fittan' ? this.fittanX : this.inBoat ? this.boatX : this.inCar ? cur.x : this.footX;
    const pz = this.ridingWith === 'taxi' ? this.taxiZ : this.ridingWith === 'fittan' ? this.fittanZ : this.inBoat ? this.boatZ : this.inCar ? cur.z : this.footZ;

    // Secret Formula 1 discovery check!
    if (!this.progress.discoveredF1 && Math.hypot(px - 3440, pz + 2140) < 48) {
      this.progress.discoveredF1 = true;
      this.showToast('SECRET FOUND! Formula K-94 V10 unlocked on map!');
      this.sound.playChime();
      saveProgress(this.progress);
    }

    // Lighthouse speaking radio loop
    if (this.radioActive && this.started && !this.isDead) {
      this.radioLineTimer -= dt;
      if (this.radioLineTimer <= 0) {
        this.radioLineTimer = 16;
        const line = LIGHTHOUSE_RADIO_LINES[this.radioLineIdx % LIGHTHOUSE_RADIO_LINES.length];
        this.radioLineIdx++;
        this.setSubtitle('Lighthouse Radio', line, 6.5);
        this.sound.speakRadio(line);
      }
    }

    // Car radio subtitles when driving with radio turned on
    if (this.carRadioOn && this.inCar && this.started && !this.isDead && !this.modalOpen) {
      this.carRadioTimer -= dt;
      if (this.carRadioTimer <= 0) {
        this.carRadioTimer = 18;
        const line = CAR_RADIO_LINES[Math.floor(Math.random() * CAR_RADIO_LINES.length)];
        this.setSubtitle('Car Radio 98.4', line, 5.2);
      }
    }

    // Survival needs tick gently during play
    if (this.started && !this.modalOpen && !this.isDead) {
      this.progress.thirst = Math.max(0, this.progress.thirst - dt * 0.16);
      this.progress.hunger = Math.max(0, this.progress.hunger - dt * 0.11);
      const nearSauna = Math.hypot(px + 360, pz + 195) < 28;
      if (nearSauna) {
        this.progress.stress = Math.max(0, this.progress.stress - dt * 1.4);
      } else {
        const thirstHungerStress = (this.progress.thirst < 25 ? 0.45 : 0) + (this.progress.hunger < 25 ? 0.35 : 0) + (this.weather === 'heavy_rain' || this.weather === 'windstorm' ? 0.14 : 0);
        this.progress.stress = Math.min(100, this.progress.stress + dt * (0.06 + thirstHungerStress));
      }
    }

    this.updateAiTraffic(dt);
    this.updateHighwayTruck(dt);
    this.updateTaxi(dt);
    this.updateDrunkFittan(dt);
    this.updateSpeedwayRacers(dt);
    this.npcs.update(dt, this.elapsed, px, pz);
    this.shopItems.update(this.elapsed);
    this.pskItems.update(this.elapsed);
    if (this.enterCarAnimTimer > 0) this.enterCarAnimTimer = Math.max(0, this.enterCarAnimTimer - dt);
    // Static world-anchored grass: NO continuous updateDynamicGrass call!

    if (this.started && !this.modalOpen && !this.isDead) {
      if (this.ridingWith) {
        // Passenger follows vehicle smoothly!
        this.footX = px;
        this.footZ = pz;
        this.footY = getTerrainHeight(px, pz) + 0.04;
        this.sound.update(dt, true, this.ridingWith === 'fittan' ? 'rusty' : 'kallio', 48, 0.45, 0.35, 'asphalt', false);
      } else if (this.inBoat) {
        this.updateBoatPhysics(dt);
      } else if (this.inCar) {
        if (cur.planeRig) {
          this.updatePlanePhysics(dt, cur);
        } else {
          this.updateVehiclePhysics(dt, cur);
        }
      } else {
        this.updateOnFoot(dt);
      }
      this.updateDeliveryCheck();
    } else if (this.started) {
      cur.vx *= Math.pow(0.08, dt);
      cur.vz *= Math.pow(0.08, dt);
      this.sound.update(dt, false, cur.rig.kind, 0, 0, 0, 'asphalt', false);
    }

    const focusY = this.ridingWith ? getTerrainHeight(px, pz) + 1.0 : this.inBoat ? this.boatY : this.inCar ? cur.y : this.footY;
    // Smoothly transition season shader uniform (0 = summer, 1 = winter)
    const targetSeason = this.season === 'winter' ? 1 : 0;
    this.seasonRef.uSeason.value = THREE.MathUtils.damp(this.seasonRef.uSeason.value, targetSeason, 3.2, dt);

    const targetWet =
      this.weather === 'heavy_rain' ? 1.0 :
      this.weather === 'foggy_rain' ? 0.85 :
      this.weather === 'normal_rain' ? 0.68 : 0.0;
    this.wetnessRef.uWetness.value = THREE.MathUtils.damp(this.wetnessRef.uWetness.value, targetWet, targetWet > this.wetnessRef.uWetness.value ? 1.4 : 0.45, dt);

    this.updateParticles(dt);
    this.updateRain(dt, px, focusY, pz);
    this.updateWindstormLeaves(dt, px, focusY, pz);
    this.updateSnow(dt, px, focusY, pz);
    this.updateCamera(dt, cur);

    // Update chunk LOD only when camera shifts > 12m for silky high FPS!
    if (Math.hypot(this.camera.position.x - this.lastLodCamX, this.camera.position.z - this.lastLodCamZ) > 12.0) {
      this.lastLodCamX = this.camera.position.x;
      this.lastLodCamZ = this.camera.position.z;
      const qScale = this.graphicsPreset === 'low' ? 0.65 : this.graphicsPreset === 'balanced' ? 0.85 : 1.15;
      this.foliage.updateChunkLOD(this.camera.position.x, this.camera.position.z, qScale);
    }

    this.shadowTarget.set(
      THREE.MathUtils.damp(this.shadowTarget.x, px, 5, dt),
      THREE.MathUtils.damp(this.shadowTarget.y, focusY, 5, dt),
      THREE.MathUtils.damp(this.shadowTarget.z, pz, 5, dt)
    );
    const sunDir = this.sky.uniforms.uSunDir.value;
    this.sunLight.position.set(
      this.shadowTarget.x + sunDir.x * 150,
      this.shadowTarget.y + Math.max(0.25, sunDir.y) * 150,
      this.shadowTarget.z + sunDir.z * 150
    );
    this.sunLight.target.position.copy(this.shadowTarget);
    this.sky.mesh.position.copy(this.camera.position);

    if (this.beaconGroup.visible) this.beaconGroup.children[1].rotation.z += dt * 0.6;

    // Distance-cull distant interior PointLights every ~0.35s for a big FPS win
    this.lightCullTimer += dt;
    if (this.lightCullTimer >= 0.35) {
      this.lightCullTimer = 0;
      this.cullNearbyPointLights(this.camera.position.x, this.camera.position.z);
    }

    // Dynamic far plane: tight on ground for higher FPS, full view when flying a plane
    const wantFar = this.inCar && cur.planeRig ? 5200 : this.graphicsPreset === 'low' ? 2400 : this.graphicsPreset === 'balanced' ? 3400 : 4800;
    if (this.camera.far !== wantFar) {
      this.camera.far = wantFar;
      this.camera.updateProjectionMatrix();
    }

    // Throttle shadow map rebuilds on Balanced/Low for noticeably better FPS!
    this.shadowFrameCount++;
    if (this.settings.shadowsEnabled && this.graphicsPreset !== 'low' && !this.isSoftwareGl) {
      if (this.graphicsPreset === 'ultra') {
        this.renderer.shadowMap.needsUpdate = true;
      } else if (this.shadowFrameCount % 4 === 0) {
        this.renderer.shadowMap.needsUpdate = true;
      }
    }

    this.renderer.render(this.scene, this.camera);
    this.snapshotAccum += dt;
    if (this.snapshotAccum >= 0.095) {
      this.snapshotAccum = 0;
      this.emitSnapshot();
    }
    this.scheduleNextFrame();
  }

  private setSubtitle(speaker: string, text: string, duration = 5.5): void {
    this.subtitle = { speaker, text };
    this.subtitleTimer = duration;
  }

  private getWeatherLabel(w: WeatherMode): string {
    if (w === 'normal_rain') return 'Light Rain';
    if (w === 'foggy_rain') return 'Foggy Rain';
    if (w === 'heavy_rain') return 'Heavy Storm';
    if (w === 'windstorm') return 'Windstorm';
    if (w === 'snow') return 'Snowfall';
    return 'Clear Sky';
  }

  private getVehicleFuel(id: string): number {
    const val = this.progress.vehicleFuels?.[id];
    return typeof val === 'number' ? val : (DEFAULT_VEHICLE_FUELS[id] ?? 60);
  }

  private setVehicleFuel(id: string, val: number): void {
    const clamped = Math.max(0, Math.min(100, val));
    if (!this.progress.vehicleFuels) this.progress.vehicleFuels = { ...DEFAULT_VEHICLE_FUELS };
    this.progress.vehicleFuels[id] = clamped;
    this.progress.fuel = clamped;
  }

  private getTimeOfDayBucket(): TimeOfDay {
    if (this.timeHours >= 6 && this.timeHours < 10.5) return 'morning';
    if (this.timeHours >= 10.5 && this.timeHours < 16.5) return 'noon';
    if (this.timeHours >= 16.5 && this.timeHours < 20.5) return 'golden';
    return 'night';
  }

  private updateDayNightLighting(): void {
    const h = this.timeHours;
    const sunAngle = ((h - 6) / 12) * Math.PI;
    const elev = Math.sin(sunAngle);
    const sx = Math.cos(sunAngle) * 0.85;
    const sz = -0.5;
    const sy = Math.max(-0.22, elev * 0.88);
    this.sky.uniforms.uSunDir.value.set(sx, sy, sz).normalize();

    const dayFactor = Math.max(0, Math.min(1, (elev + 0.14) / 0.52));
    const goldenFactor = Math.max(0, 1 - Math.abs(elev - 0.18) / 0.34);
    const stormAmt =
      this.weather === 'heavy_rain' ? 0.72 :
      this.weather === 'windstorm' ? 0.78 :
      this.weather === 'foggy_rain' ? 0.56 :
      this.weather === 'normal_rain' ? 0.38 : 0;

    lerpColorHex('#0d162c', '#2662ad', dayFactor, _topCol).lerp(_stormTint, stormAmt * 0.84);
    lerpColorHex('#263657', '#6da8dc', dayFactor, _midCol).lerp(_goldenMid, goldenFactor * (1 - stormAmt) * 0.5).lerp(this.weather === 'windstorm' ? _fogStormTint : _stormTint, stormAmt * 0.8);
    lerpColorHex('#2c2f45', '#d5e4ee', dayFactor, _horCol).lerp(_goldenHor, goldenFactor * (1 - stormAmt) * 0.82).lerp(_fogStormTint, stormAmt * 0.86);

    // Pale crisp Nordic winter sky shift!
    const wAmt = this.seasonRef.uSeason.value;
    if (wAmt > 0.01) {
      _tmpCol.set('#9ec0dc');
      _topCol.lerp(_tmpCol, wAmt * 0.35 * dayFactor);
      _tmpCol.set('#d8e6f2');
      _midCol.lerp(_tmpCol, wAmt * 0.45 * dayFactor);
      _tmpCol.set('#e8eff5');
      _horCol.lerp(_tmpCol, wAmt * 0.65 * dayFactor);
    }

    this.sky.uniforms.uTopColor.value.copy(_topCol);
    this.sky.uniforms.uMidColor.value.copy(_midCol);
    this.sky.uniforms.uHorizonColor.value.copy(_horCol);
    this.sky.uniforms.uSunColor.value.copy(lerpColorHex('#ff9955', '#fff8e4', Math.max(0, elev), _tmpCol));
    this.sky.uniforms.uStars.value = Math.max(0, (1 - dayFactor * 1.65) * (1 - stormAmt));

    this.water.uniforms.uSunDir.value.copy(this.sky.uniforms.uSunDir.value);
    this.water.uniforms.uSunColor.value.copy(this.sky.uniforms.uSunColor.value);
    this.water.uniforms.uSkyColor.value.copy(_midCol);
    this.water.uniforms.uHorizonColor.value.copy(_horCol);
    this.water.uniforms.uFogColor.value.copy(_horCol);

    const weatherFog =
      this.weather === 'foggy_rain' ? 0.0022 :
      this.weather === 'windstorm' ? 0.00145 :
      this.weather === 'heavy_rain' ? 0.00115 :
      this.weather === 'snow' ? 0.00088 :
      this.weather === 'normal_rain' ? 0.00062 : 0;
    this.fog.color.copy(_horCol);
    const curVeh = this.vehicles[this.activeVehicleIdx];
    const flyingBonus = this.inCar && curVeh?.planeRig && !curVeh.onGround ? 0.58 : 1.0;
    this.fog.density = ((this.graphicsPreset === 'low' ? 0.00038 : 0.00023) + (1 - dayFactor) * 0.00014 + weatherFog + wAmt * 0.0001) * flyingBonus;

    this.sunLight.intensity = Math.max(0.24, dayFactor * 3.1 * (1 - stormAmt * 0.65)) + this.lightningFlash * 3.6;
    this.sunLight.color.copy(lerpColorHex('#7f93c4', '#fff5de', Math.min(1, dayFactor * 1.2), _tmpCol));
    if (goldenFactor > 0.3 && stormAmt < 0.5) this.sunLight.color.lerp(_goldenSun, goldenFactor * 0.72);

    const noEnvBoost = this.scene.environment ? 0.0 : 0.34;
    this.hemiLight.intensity = 0.45 + noEnvBoost + dayFactor * 0.68 - stormAmt * 0.14 + this.lightningFlash * 1.2 + wAmt * 0.18;
    this.hemiLight.color.copy(lerpColorHex('#324269', '#94c0ea', dayFactor, _tmpCol)).lerp(_fogStormTint, stormAmt * 0.5);
    this.renderer.toneMappingExposure = 1.06 + (1 - dayFactor) * 0.25 + this.lightningFlash * 0.22;

    // Sunny warm Arabian sky & golden haze when visiting Mecca or Dubai!
    if (this.zone === 'mecca' || this.zone === 'dubai') {
      _topCol.set(this.zone === 'dubai' ? '#1f70bd' : '#2a79bd');
      _midCol.set(this.zone === 'dubai' ? '#82c5ec' : '#9ad0ec');
      _horCol.set('#efe0c2');
      this.sky.uniforms.uTopColor.value.copy(_topCol);
      this.sky.uniforms.uMidColor.value.copy(_midCol);
      this.sky.uniforms.uHorizonColor.value.copy(_horCol);
      this.sky.uniforms.uStars.value = 0;
      this.fog.color.copy(_horCol);
      this.fog.density = 0.00055;
      this.sunLight.intensity = 3.2;
      this.sunLight.color.set('#fff3d4');
      this.hemiLight.intensity = 0.95;
      this.renderer.toneMappingExposure = 1.1;
    }

    const nightAmt = Math.max(0, 1 - dayFactor * 1.4);
    this.buildings.aptMatEmissive.emissiveIntensity = 0.08 + nightAmt * 1.45;
    this.buildings.warmWindowMat.emissiveIntensity = 0.15 + nightAmt * 1.25;
    this.buildings.shopLight.intensity = 1.2 + nightAmt * 5.0;
    this.buildings.pskLight.intensity = 3.2 + nightAmt * 4.5;
    this.buildings.garageLight.intensity = 1.0 + nightAmt * 4.2;
    this.buildings.repairLight.intensity = 1.2 + nightAmt * 4.8;
    this.highway.lampBulbMat.emissiveIntensity = 0.15 + nightAmt * 1.8;
  }

  private isPlayerIndoors(): boolean {
    if (this.inCar || this.inBoat || this.ridingWith) return false;
    return (
      isInsideShop(this.footX, this.footZ) ||
      isInsidePSK(this.footX, this.footZ) ||
      isInsideMosque(this.footX, this.footZ) ||
      !!getEnterableHouseAt(this.footX, this.footZ)
    );
  }

  private updateRain(dt: number, cx: number, cy: number, cz: number): void {
    const inside = this.isPlayerIndoors();
    if (this.weather === 'clear' || this.weather === 'windstorm' || this.weather === 'snow' || this.season === 'winter' || inside) {
      this.rainMesh.visible = false;
      return;
    }
    this.rainMesh.visible = true;
    const speed = this.weather === 'heavy_rain' ? 32 : 22;
    const activeCount =
      this.weather === 'heavy_rain' ? this.rainCount :
      this.weather === 'foggy_rain' ? Math.round(this.rainCount * 0.72) :
      Math.round(this.rainCount * 0.52);

    for (let i = 0; i < activeCount; i++) {
      let ox = this.rainOffsets[i * 3];
      let oy = this.rainOffsets[i * 3 + 1] - speed * dt;
      let oz = this.rainOffsets[i * 3 + 2];
      if (oy < -2) {
        oy = 22 + Math.random() * 6;
        ox = (Math.random() - 0.5) * 44;
        oz = (Math.random() - 0.5) * 44;
      }
      this.rainOffsets[i * 3] = ox;
      this.rainOffsets[i * 3 + 1] = oy;
      this.rainOffsets[i * 3 + 2] = oz;
      _dummy.position.set(cx + ox, cy + oy, cz + oz);
      _dummy.rotation.set(0, 0, this.weather === 'heavy_rain' ? 0.14 : 0.05);
      _dummy.scale.set(1, this.weather === 'heavy_rain' ? 1.4 : 1.0, 1);
      _dummy.updateMatrix();
      this.rainMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.rainMesh.count = activeCount;
    this.rainMesh.instanceMatrix.needsUpdate = true;
  }

  private updateWindstormLeaves(dt: number, cx: number, cy: number, cz: number): void {
    const inside = this.isPlayerIndoors();
    if (this.weather !== 'windstorm' || inside) {
      this.leafMesh.visible = false;
      return;
    }
    this.leafMesh.visible = true;
    for (let i = 0; i < this.leafCount; i++) {
      let ox = this.leafOffsets[i * 4] + (15 + Math.sin(this.elapsed * 2 + i) * 5) * dt;
      let oy = this.leafOffsets[i * 4 + 1] + Math.sin(this.elapsed * 4.5 + i) * 2.2 * dt - 0.9 * dt;
      let oz = this.leafOffsets[i * 4 + 2] + (6.5 + Math.cos(this.elapsed * 1.8 + i) * 3) * dt;
      const rot = this.leafOffsets[i * 4 + 3] + dt * (4.5 + (i % 5));
      if (ox > 24 || oz > 24 || oy < -1) {
        ox = -22 + Math.random() * 14;
        oy = 1.5 + Math.random() * 11;
        oz = -22 + Math.random() * 34;
      }
      this.leafOffsets[i * 4] = ox;
      this.leafOffsets[i * 4 + 1] = oy;
      this.leafOffsets[i * 4 + 2] = oz;
      this.leafOffsets[i * 4 + 3] = rot;
      _dummy.position.set(cx + ox, cy + oy, cz + oz);
      _dummy.rotation.set(rot, rot * 0.7, rot * 0.5);
      _dummy.scale.setScalar(1.1);
      _dummy.updateMatrix();
      this.leafMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.leafMesh.instanceMatrix.needsUpdate = true;
  }

  private updateSnow(dt: number, cx: number, cy: number, cz: number): void {
    const inside = this.isPlayerIndoors();
    const shouldSnow = this.weather === 'snow' || (this.season === 'winter' && this.weather !== 'clear');
    if (!shouldSnow || inside) {
      this.snowMesh.visible = false;
      return;
    }
    this.snowMesh.visible = true;
    const fallSpeed = this.weather === 'windstorm' ? 4.8 : 2.8;
    const driftSpeed = this.weather === 'windstorm' ? 6.5 : 1.4;
    for (let i = 0; i < this.snowCount; i++) {
      const ph = this.snowOffsets[i * 4 + 3] + dt * 1.3;
      let ox = this.snowOffsets[i * 4] + (Math.sin(ph + i * 0.13) * 1.1 + driftSpeed) * dt;
      let oy = this.snowOffsets[i * 4 + 1] - fallSpeed * dt;
      let oz = this.snowOffsets[i * 4 + 2] + Math.cos(ph * 0.8 + i * 0.21) * 0.85 * dt;
      if (oy < -2) {
        oy = 20 + Math.random() * 6;
        ox = (Math.random() - 0.5) * 48;
        oz = (Math.random() - 0.5) * 48;
      } else if (ox > 26) {
        ox -= 52;
      }
      this.snowOffsets[i * 4] = ox;
      this.snowOffsets[i * 4 + 1] = oy;
      this.snowOffsets[i * 4 + 2] = oz;
      this.snowOffsets[i * 4 + 3] = ph;
      _dummy.position.set(cx + ox, cy + oy, cz + oz);
      _dummy.rotation.set(ph, ph * 0.6, 0);
      _dummy.scale.setScalar(0.8 + (i % 4) * 0.18);
      _dummy.updateMatrix();
      this.snowMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.snowMesh.instanceMatrix.needsUpdate = true;
  }

  private resolveBoxCollisions(x: number, z: number, radius: number): { x: number; z: number; hit: boolean; nx: number; nz: number } {
    let hit = false;
    let nx = 0;
    let nz = 0;
    for (const b of BUILDING_BOX_COLLIDERS) {
      const cx = Math.max(b.x - b.hw, Math.min(b.x + b.hw, x));
      const cz = Math.max(b.z - b.hd, Math.min(b.z + b.hd, z));
      const dx = x - cx;
      const dz = z - cz;
      const d = Math.hypot(dx, dz);
      if (d < radius && d > 0.0001) {
        const push = radius - d;
        nx = dx / d;
        nz = dz / d;
        x += nx * push;
        z += nz * push;
        hit = true;
      }
    }
    // Closed double storefront door blocks entry until opened!
    if (!this.storeDoorOpen) {
      const dx = x - Math.max(39.8, Math.min(44.2, x));
      const dz = z - Math.max(-35.5, Math.min(-34.9, z));
      const d = Math.hypot(dx, dz);
      if (d < radius && d > 0.0001) {
        nx = dx / d;
        nz = dz / d;
        x += nx * (radius - d);
        z += nz * (radius - d);
        hit = true;
      }
    }
    return { x, z, hit, nx, nz };
  }

  private applyCrashFeedback(impactSpeed: number): void {
    if (impactSpeed < 5.5) return;
    const mag = Math.min(1, (impactSpeed - 4) / 20);
    this.camShake = Math.max(this.camShake, mag * 0.65);
    this.damageFlash = Math.max(this.damageFlash, mag * 0.55);
    this.progress.engineHealth = Math.max(12, Math.round(this.progress.engineHealth - mag * 15));
    this.progress.stress = Math.min(100, this.progress.stress + mag * 8);
    this.sound.playCrash(mag);
    if (impactSpeed > 9 && !this.subtitle) {
      const line = SWEAR_CRASH_LINES[Math.floor(Math.random() * SWEAR_CRASH_LINES.length)];
      this.setSubtitle('You', line, 3.2);
    }
  }

  private updateBoatPhysics(dt: number): void {
    const fwd = (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) -
      (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0);
    const steer = (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0) -
      (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0);

    const fx = Math.sin(this.boatHeading);
    const fz = Math.cos(this.boatHeading);
    let speedFwd = this.boatVx * fx + this.boatVz * fz;

    if (fwd > 0) speedFwd += 9.5 * dt;
    else if (fwd < 0) speedFwd -= 5.0 * dt;
    speedFwd *= Math.pow(0.42, dt);
    speedFwd = Math.max(-6, Math.min(20, speedFwd));

    this.boatSteer = THREE.MathUtils.damp(this.boatSteer, steer * 0.72, 6, dt);
    this.boatHeading += this.boatSteer * (0.35 + Math.min(1, Math.abs(speedFwd) / 5.5)) * (speedFwd >= -0.2 ? 1.55 : -1.05) * dt;

    this.boatVx = Math.sin(this.boatHeading) * speedFwd;
    this.boatVz = Math.cos(this.boatHeading) * speedFwd;

    // Smooth shoreline sliding instead of harsh rebound trap!
    const nx = this.boatX + this.boatVx * dt;
    const nz = this.boatZ + this.boatVz * dt;
    if (getTerrainHeight(nx, nz) < WATER_LEVEL - 0.12) {
      this.boatX = nx;
      this.boatZ = nz;
    } else if (getTerrainHeight(nx, this.boatZ) < WATER_LEVEL - 0.12) {
      this.boatX = nx;
      this.boatVz *= 0.25;
    } else if (getTerrainHeight(this.boatX, nz) < WATER_LEVEL - 0.12) {
      this.boatZ = nz;
      this.boatVx *= 0.25;
    } else {
      // Gently push back into deeper water so boat never beaches permanently
      const gradX = getTerrainHeight(this.boatX + 2, this.boatZ) - getTerrainHeight(this.boatX - 2, this.boatZ);
      const gradZ = getTerrainHeight(this.boatX, this.boatZ + 2) - getTerrainHeight(this.boatX, this.boatZ - 2);
      const gl = Math.hypot(gradX, gradZ) || 1;
      this.boatX -= (gradX / gl) * 0.5;
      this.boatZ -= (gradZ / gl) * 0.5;
      this.boatVx *= 0.2;
      this.boatVz *= 0.2;
    }

    const waveBob = Math.sin(this.elapsed * 1.6 + this.boatX * 0.08) * 0.065;
    this.boatY = WATER_LEVEL + 0.1 + waveBob;
    this.boat.root.position.set(this.boatX, this.boatY, this.boatZ);
    this.boat.root.rotation.order = 'YXZ';
    this.boat.root.rotation.y = this.boatHeading;
    this.boat.root.rotation.x = THREE.MathUtils.damp(this.boat.root.rotation.x, -fwd * 0.06 - Math.cos(this.elapsed * 1.4) * 0.025, 5, dt);
    this.boat.root.rotation.z = THREE.MathUtils.damp(this.boat.root.rotation.z, steer * Math.min(1, Math.abs(speedFwd) / 10) * 0.11 + Math.sin(this.elapsed * 1.2) * 0.02, 5, dt);
    this.boat.update(dt, this.boatSteer, fwd, this.elapsed);

    if (Math.abs(speedFwd) > 1.8 && Math.random() < 0.78) {
      this.spawnDust(
        this.boatX - Math.sin(this.boatHeading) * 2.5 + (Math.random() - 0.5) * 0.9,
        WATER_LEVEL + 0.12,
        this.boatZ - Math.cos(this.boatHeading) * 2.5 + (Math.random() - 0.5) * 0.9,
        (Math.random() - 0.5) * 0.85,
        0.55 + Math.random() * 0.5,
        (Math.random() - 0.5) * 0.85,
        0.48 + Math.random() * 0.35
      );
    }

    // Warm low-RPM outboard engine sound (using 'truck'/'hayosiko' instead of shrill moped buzz)
    this.sound.update(dt, true, 'hayosiko', Math.abs(speedFwd) * 3.4, Math.min(0.85, 0.16 + Math.abs(fwd) * 0.52), Math.abs(fwd), 'water', false);
    this.footX = this.boatX + Math.cos(this.boatHeading) * 2.2;
    this.footZ = this.boatZ - Math.sin(this.boatHeading) * 2.2;
    this.footY = Math.max(WATER_LEVEL + 0.3, getTerrainHeight(this.footX, this.footZ));
  }

  private updatePlanePhysics(dt: number, v: VehicleState): void {
    const rig = v.planeRig!;
    const aero = rig.aero;

    const thrUp = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    const thrDown = this.keys.has('ControlLeft') || this.keys.has('ControlRight');
    const pitchIn = (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0) -
      (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0);
    const rollIn = (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) -
      (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0);
    const yawIn = (this.keys.has('KeyQ') ? 1 : 0) - (this.keys.has('KeyZ') ? 1 : 0);
    const brakes = this.keys.has('Space');
    v.brakes = brakes;

    // Gentle auto-throttle helper on ground so pressing W starts taxiing even before Shift!
    if (v.onGround && !thrUp && !thrDown && this.keys.has('KeyW') && v.throttle < 0.02) {
      v.throttle = Math.min(1, v.throttle + dt * 0.55);
    }
    if (thrUp) v.throttle = Math.min(1, v.throttle + dt * 0.72);
    if (thrDown) v.throttle = Math.max(0, v.throttle - dt * 0.78);
    if (brakes && v.onGround && !thrUp) v.throttle = Math.max(0, v.throttle - dt * 0.55);

    const curFuel = this.getVehicleFuel(v.rig.id);
    const effectiveTargetThr = curFuel > 0.1 ? v.throttle : 0;
    const spoolRate = aero.isJet ? 1.35 : 4.2;
    v.actualThrottle = THREE.MathUtils.damp(v.actualThrottle, effectiveTargetThr, spoolRate, dt);
    if (effectiveTargetThr > 0.05) {
      this.setVehicleFuel(v.rig.id, curFuel - dt * (aero.isJet ? 0.24 : 0.11) * v.actualThrottle);
    }

    // Retractable gear animation
    v.gearAnim = THREE.MathUtils.damp(v.gearAnim, v.gearDown ? 1 : 0, 2.5, dt);
    rig.setGearVisual(v.gearAnim);

    const prevX = v.x;
    const prevZ = v.z;
    const groundY = (() => {
      const ap = isOnAirportPad(v.x, v.z, 18);
      if (ap) return ap.baseY;
      return Math.max(WATER_LEVEL + 0.15, getTerrainHeight(v.x, v.z));
    })();
    const agl = Math.max(0, v.y - groundY);

    const airspeed = Math.hypot(v.vx, v.vy, v.vz);
    v.flightSpeedMs = airspeed;
    const rho = Math.max(0.55, 1.225 * Math.exp(-v.y / 8400));

    // Control surfaces effectiveness scales smoothly with airspeed
    const ctrlEff = Math.min(1.0, Math.max(0.2, airspeed / (aero.stallSpeedMs * 0.9)));

    if (v.onGround) {
      // Ground roll / takeoff rotation / steering!
      const fx = Math.sin(v.heading);
      const fz = Math.cos(v.heading);
      let fwdSpeed = v.vx * fx + v.vz * fz;

      const thrustAccel = (aero.maxThrustN * v.actualThrottle) / aero.massKg;
      const rollingDrag = 0.025 + (brakes ? 0.42 : 0) + v.flaps * 0.012;
      const aeroDrag = 0.5 * rho * fwdSpeed * Math.abs(fwdSpeed) * aero.wingArea * (aero.dragCoeffBase + v.flaps * 0.022) / aero.massKg;
      fwdSpeed += (thrustAccel - aeroDrag) * dt;
      fwdSpeed *= Math.max(0, 1 - rollingDrag * dt * (brakes ? 3.5 : 1.0));
      fwdSpeed = Math.max(0, Math.min(aero.maxSpeedMs, fwdSpeed));

      // Nosewheel steering (A/D or Q/Z on ground)
      const groundSteer = -rollIn * 0.9 + yawIn * 0.7;
      v.steerAngle = THREE.MathUtils.damp(v.steerAngle, groundSteer, 8, dt);
      v.heading += v.steerAngle * Math.min(1, fwdSpeed / 12) * 0.95 * dt;

      // Rotate nose up when fast enough!
      const rotSpeed = aero.stallSpeedMs * (v.flaps === 2 ? 0.74 : v.flaps === 1 ? 0.82 : 0.92);
      if (fwdSpeed > rotSpeed * 0.85) {
        const targetPitch = Math.max(-0.02, Math.min(0.32, pitchIn * 0.28));
        v.pitch = THREE.MathUtils.damp(v.pitch, targetPitch, 5, dt);
      } else {
        v.pitch = THREE.MathUtils.damp(v.pitch, 0.01, 6, dt);
      }
      v.roll = THREE.MathUtils.damp(v.roll, 0, 7, dt);

      const nfx = Math.sin(v.heading);
      const nfz = Math.cos(v.heading);
      v.vx = nfx * fwdSpeed;
      v.vz = nfz * fwdSpeed;

      // Lift calculation for natural rotation & liftoff!
      const flapCl = v.flaps === 2 ? 0.72 : v.flaps === 1 ? 0.40 : 0.0;
      const cl = Math.max(0, 0.28 + flapCl + v.pitch * aero.liftSlope);
      const liftN = 0.5 * rho * fwdSpeed * fwdSpeed * aero.wingArea * cl * 1.18; // ground effect bonus!
      const weightN = aero.massKg * 9.81;

      if (liftN > weightN * 1.02 && (v.pitch > 0.05 || fwdSpeed > rotSpeed * 1.24)) {
        v.onGround = false;
        v.vy = Math.max(2.6, (liftN - weightN) / aero.massKg * 0.45);
        v.stalling = false;
        this.showToast(`Airborne! ${v.rig.name} · G Gear · X Flaps · S/W Pitch · A/D Roll`);
      } else {
        v.vy = 0;
        v.y = groundY;
      }
    } else {
      // REALISTIC 6-DOF FLIGHT MODEL (pitch, roll, bank-turn, yaw, lift, induced drag, flaps, gear drag, ground effect & stall!)
      v.pitch = THREE.MathUtils.clamp(v.pitch + pitchIn * aero.pitchRate * ctrlEff * dt, -0.82, 0.85);
      v.roll = THREE.MathUtils.clamp(v.roll + rollIn * aero.rollRate * ctrlEff * dt, -1.22, 1.22);

      // Gentle auto-leveling tendency when no roll input
      if (rollIn === 0) {
        v.roll = THREE.MathUtils.damp(v.roll, 0, 0.85, dt);
      }

      // Banked turn coordination + rudder yaw
      const turnRate = (Math.sin(v.roll) * 9.81) / Math.max(22, airspeed) * 1.45;
      v.heading -= (turnRate - yawIn * aero.yawRate * 0.65) * dt;

      // Stall check
      const stallFactor = v.flaps === 2 ? 0.78 : v.flaps === 1 ? 0.88 : 1.0;
      const effStall = aero.stallSpeedMs * stallFactor;
      const isStalling = airspeed < effStall && agl > 2.5;
      v.stalling = isStalling;
      if (isStalling) {
        v.pitch = THREE.MathUtils.damp(v.pitch, -0.36, 1.4, dt);
        v.roll += Math.sin(this.elapsed * 7) * 0.35 * dt;
      }

      // Compute forward flight vector from heading & pitch
      const cosP = Math.cos(v.pitch);
      const sinP = Math.sin(v.pitch);
      const dirX = Math.sin(v.heading) * cosP;
      const dirY = sinP;
      const dirZ = Math.cos(v.heading) * cosP;

      const flapCl = v.flaps === 2 ? 0.75 : v.flaps === 1 ? 0.42 : 0.0;
      const groundEffect = 1 + Math.max(0, 1 - agl / 12) * 0.25;
      const clBase = Math.max(-0.4, Math.min(2.1, 0.35 + flapCl + v.pitch * aero.liftSlope * 0.52));
      const cl = isStalling ? clBase * 0.55 : clBase;

      const q = 0.5 * rho * airspeed * airspeed;
      const liftN = q * aero.wingArea * cl * groundEffect;
      const weightN = aero.massKg * 9.81;

      const cdFlap = v.flaps * 0.028;
      const cdGear = v.gearDown && aero.hasRetractableGear ? 0.018 : 0.0;
      const cdInduced = (cl * cl) / (Math.PI * 6.8 * 0.82);
      const cd = aero.dragCoeffBase + cdFlap + cdGear + cdInduced;
      const dragN = q * aero.wingArea * cd;
      const thrustN = aero.maxThrustN * v.actualThrottle;

      const accelAlong = (thrustN - dragN - weightN * Math.sin(v.pitch)) / aero.massKg;
      let nextSpeed = Math.max(10, Math.min(aero.maxSpeedMs, airspeed + accelAlong * dt));

      // Vertical lift balance against gravity (scaled cleanly so flying feels awesome & authentic!)
      const targetVy = dirY * nextSpeed + Math.max(-18, Math.min(12, ((liftN * Math.cos(v.roll) - weightN) / aero.massKg) * 0.95));
      v.vx = THREE.MathUtils.damp(v.vx, dirX * nextSpeed, 3.8, dt);
      v.vz = THREE.MathUtils.damp(v.vz, dirZ * nextSpeed, 3.8, dt);
      v.vy = THREE.MathUtils.damp(v.vy, targetVy, 3.2, dt);

      if (isStalling) {
        v.vy -= 5.8 * dt;
      }
    }

    // Move plane & check world bounds
    v.x = Math.max(-5800, Math.min(5800, v.x + v.vx * dt));
    v.z = Math.max(-4300, Math.min(4300, v.z + v.vz * dt));
    v.y = Math.min(920, v.y + v.vy * dt);

    // Ground contact / Hangar collision / Touchdown grading!
    if (v.onGround) {
      const bHit = this.resolveBoxCollisions(v.x, v.z, v.rig.radius * 0.72);
      if (bHit.hit) {
        v.x = bHit.x;
        v.z = bHit.z;
        const vn = v.vx * bHit.nx + v.vz * bHit.nz;
        if (vn < 0) {
          this.applyCrashFeedback(Math.abs(vn));
          v.vx *= 0.2;
          v.vz *= 0.2;
        }
      }
    }

    const curGroundY = (() => {
      const ap = isOnAirportPad(v.x, v.z, 18);
      if (ap) return ap.baseY;
      return Math.max(WATER_LEVEL + 0.15, getTerrainHeight(v.x, v.z));
    })();

    if (!v.onGround && v.y <= curGroundY + 0.08) {
      const sinkRate = Math.abs(v.vy);
      const onRunway = isOnAirportRunway(v.x, v.z, 8);
      const badGear = aero.hasRetractableGear && !v.gearDown;

      if (sinkRate > 12.5 || Math.abs(v.roll) > 0.75 || badGear) {
        // Hard crash -> repair & place cleanly on nearest airport apron!
        const nearest = AIRPORTS.reduce((best, a) =>
          Math.hypot(a.cx - v.x, a.cz - v.z) < Math.hypot(best.cx - v.x, best.cz - v.z) ? a : best
        , AIRPORTS[0]);
        v.x = nearest.cx;
        v.z = nearest.cz;
        v.y = nearest.baseY;
        v.vx = 0; v.vy = 0; v.vz = 0;
        v.pitch = 0; v.roll = 0;
        v.heading = Math.PI * 0.5;
        v.throttle = 0; v.actualThrottle = 0;
        v.gearDown = true; v.gearAnim = 1;
        v.onGround = true; v.stalling = false;
        this.sound.playCrash(1.0);
        this.camShake = 0.85;
        this.damageFlash = 0.8;
        this.setSubtitle('Tower', badGear ? 'Gear up landing! Towed back to runway.' : 'Hard impact! Towed back to airport apron.', 5.0);
        this.showToast(`Crashed! Returned to ${nearest.code}`);
      } else {
        v.y = curGroundY;
        v.vy = 0;
        v.onGround = true;
        v.stalling = false;
        v.roll = 0;
        v.pitch = Math.min(0.08, Math.max(0, v.pitch));
        this.sound.playLandingThud(Math.min(1, sinkRate / 9));
        if (sinkRate < 3.6 && onRunway) {
          this.progress.money += 150;
          v.lastLanding = `Butter Landing at ${onRunway.code} (+150 mk)`;
          this.sound.playChime();
          this.showToast(`Smooth runway landing at ${onRunway.code}! +150 mk`);
          saveProgress(this.progress);
        } else if (sinkRate < 6.0) {
          v.lastLanding = `Touchdown (${sinkRate.toFixed(1)} m/s)`;
          this.showToast(`Touchdown · ${sinkRate.toFixed(1)} m/s sink rate`);
        } else {
          v.lastLanding = `Hard Bump (${sinkRate.toFixed(1)} m/s)`;
          this.camShake = Math.max(this.camShake, 0.35);
          this.showToast(`Hard landing! Flare earlier with S (${sinkRate.toFixed(1)} m/s)`);
        }
      }
    }

    this.progress.odometerKm += Math.hypot(v.x - prevX, v.z - prevZ) / 1000;
    v.rig.root.position.set(v.x, v.y, v.z);
    v.rig.root.rotation.order = 'YXZ';
    v.rig.root.rotation.y = v.heading;
    v.rig.root.rotation.x = -v.pitch;
    v.rig.root.rotation.z = -v.roll;

    rig.updatePlaneVisuals(dt, v.actualThrottle, airspeed, this.elapsed);
    rig.updateCockpitInstruments(
      v.pitch,
      v.roll,
      v.heading,
      airspeed * 1.94384,
      v.y,
      v.vy,
      v.actualThrottle,
      v.flaps,
      v.gearDown,
      v.stalling,
      pitchIn,
      rollIn
    );
    this.sound.updateFlight(dt, aero.isJet, v.actualThrottle, airspeed, v.stalling);

    this.gear = v.onGround ? 'GND' : 'AIR';
    this.rpmNorm = v.actualThrottle;
    this.engineTemp = THREE.MathUtils.damp(this.engineTemp, aero.isJet ? 540 + v.actualThrottle * 240 : 88 + v.actualThrottle * 42, 0.3, dt);

    const nRX = Math.cos(v.heading);
    const nRZ = -Math.sin(v.heading);
    this.footX = v.x + nRX * 3.8;
    this.footZ = v.z + nRZ * 3.8;
    this.footY = curGroundY + 0.04;
    this.footYaw = v.heading;
  }

  private updateVehiclePhysics(dt: number, v: VehicleState): void {
    const fwdInput = (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) -
      (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0);
    const steerInput = (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0) -
      (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0);
    const handbrake = this.keys.has('Space');
    const boost = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');

    const installed = v.rig.kind === 'kallio' ? this.progress.installedParts : [];
    const satsumaInstalled = v.rig.kind === 'satsuma' ? this.progress.satsumaParts : [];
    const hasRallyTires = installed.includes('rally_tires') || satsumaInstalled.includes('rally_wheels');
    const hasTwinCarb = installed.includes('twin_carb') || satsumaInstalled.includes('carburetor');
    const hasSportExhaust = installed.includes('sport_exhaust') || satsumaInstalled.includes('exhaust');
    const hasTurbo = installed.includes('turbo_kit') || satsumaInstalled.includes('turbo_charger');

    const surface = getSurfaceAt(v.x, v.z);
    const fwdX = Math.sin(v.heading);
    const fwdZ = Math.cos(v.heading);
    const rightX = Math.cos(v.heading);
    const rightZ = -Math.sin(v.heading);
    let vFwd = v.vx * fwdX + v.vz * fwdZ;
    let vLat = v.vx * rightX + v.vz * rightZ;

    const hasW12 = Boolean(this.progress.vehicleW12?.[v.rig.id]);
    const hasGripTires = Boolean(this.progress.vehicleGripTires?.[v.rig.id]);

    let maxSpeedMs = v.rig.maxSpeedMs;
    let accelForce = v.rig.accel;
    if (hasTwinCarb) {
      accelForce *= 1.22;
      maxSpeedMs += 4;
    }
    if (hasSportExhaust) maxSpeedMs += 3.8;
    if (hasTurbo) {
      accelForce *= 1.32;
      maxSpeedMs += 8;
    }
    // Universal W12 Twin-Turbo Engine (~400 HP, fits EVERY car in the game!)
    if (hasW12) {
      accelForce *= 2.05;
      maxSpeedMs = Math.max(maxSpeedMs + 22, 68);
    }
    const curFuel = this.getVehicleFuel(v.rig.id);
    if (boost && curFuel > 0) accelForce *= 1.18;
    // Hold car steady during Speedway 3-2-1 race countdown!
    if (this.raceState.active && this.raceState.countdown > 0) {
      v.vx = 0;
      v.vz = 0;
      return;
    }

    const winterFactor = this.season === 'winter' ? 0.76 : 1.0;
    const gripBonus = hasGripTires ? 1.9 : 1.0;
    const wetFactor = (this.weather === 'heavy_rain' ? 0.68 : this.weather === 'windstorm' ? 0.88 : this.weather !== 'clear' ? 0.82 : 1.0) * winterFactor;
    let grip = (v.rig.kind === 'moped' ? 8.5 : v.rig.kind === 'f1' ? 12.5 : v.rig.kind === 'truck' || v.rig.kind === 'tractor' ? 4.8 : 6.4) * wetFactor * gripBonus;
    let drag = 0.22;
    if (surface === 'gravel' || surface === 'sand') {
      grip = (hasRallyTires || v.rig.kind === 'moped' || v.rig.kind === 'tractor' ? 5.9 : 3.4) * wetFactor * gripBonus;
      drag = 0.39;
    } else if (surface === 'grass' || surface === 'forest') {
      grip = (hasRallyTires || v.rig.kind === 'tractor' ? 4.8 : 2.8) * wetFactor * gripBonus;
      drag = 0.65;
    } else if (surface === 'water') {
      grip = 1.5;
      drag = 2.8;
    }
    if (v.airborne) {
      grip = 0.2;
      drag = 0.05;
    }

    const satsumaReady = v.rig.kind !== 'satsuma' || satsumaInstalled.includes('battery');
    const canAccel = curFuel > 0.1 && satsumaReady;
    let throttle = 0;
    let braking = false;

    if (!v.airborne) {
      if (fwdInput > 0 && !satsumaReady) {
        this.showToast('Satsuma needs a 12V Battery! Grab one in Homestead or Teimo/PSK.');
      } else if (fwdInput > 0 && canAccel) {
        throttle = 1;
        vFwd += accelForce * dt;
        this.setVehicleFuel(
          v.rig.id,
          curFuel - dt * (v.rig.kind === 'moped' ? 0.09 : v.rig.kind === 'ferndale' || v.rig.kind === 'truck' ? 0.36 : v.rig.kind === 'f1' ? 0.48 : 0.22)
        );
      } else if (fwdInput < 0) {
        if (vFwd > 1.5) {
          braking = true;
          vFwd = Math.max(0, vFwd - 26 * dt);
        } else if (canAccel) {
          throttle = 0.6;
          vFwd -= 9.8 * dt;
        }
      }
      if (handbrake) {
        braking = true;
        grip *= 0.36;
        vFwd *= Math.pow(0.26, dt);
      }
    }

    vFwd *= Math.pow(Math.max(0.05, 1 - drag * 0.9), dt);
    vFwd = Math.max(-13, Math.min(maxSpeedMs, vFwd));

    const maxSteer = v.rig.kind === 'moped' ? 0.58 : v.rig.kind === 'tractor' ? 0.55 : 0.48;
    v.steerAngle = THREE.MathUtils.damp(v.steerAngle, steerInput * (maxSteer - Math.min(0.2, Math.abs(vFwd) * 0.0055)), 11, dt);
    if (!v.airborne) {
      const speedFactor = Math.min(1, Math.abs(vFwd) / 3.5);
      v.heading += v.steerAngle * speedFactor * (v.rig.kind === 'moped' ? 3.8 : 3.1) * (vFwd >= -0.2 ? 1 : -1) * dt;
    }

    vLat *= Math.exp(-grip * dt);

    const nFX = Math.sin(v.heading);
    const nFZ = Math.cos(v.heading);
    const nRX = Math.cos(v.heading);
    const nRZ = -Math.sin(v.heading);
    v.vx = nFX * vFwd + nRX * vLat;
    v.vz = nFZ * vFwd + nRZ * vLat;

    const prevX = v.x;
    const prevZ = v.z;
    const prevGround = (() => {
      const rp = getJumpRampHeightAt(prevX, prevZ);
      return rp ? rp.height : Math.max(WATER_LEVEL - 0.6, getTerrainHeight(prevX, prevZ));
    })();

    v.x = Math.max(-5800, Math.min(5800, v.x + v.vx * dt));
    v.z = Math.max(-4300, Math.min(4300, v.z + v.vz * dt));

    const bHit = this.resolveBoxCollisions(v.x, v.z, v.rig.radius);
    if (bHit.hit) {
      v.x = bHit.x;
      v.z = bHit.z;
      const vn = v.vx * bHit.nx + v.vz * bHit.nz;
      if (vn < 0) {
        this.applyCrashFeedback(Math.abs(vn));
        v.vx -= 1.45 * vn * bHit.nx;
        v.vz -= 1.45 * vn * bHit.nz;
      }
    }

    // Damp velocity & resolve TRUE impulse car-to-car collisions with parked vehicles!
    for (let i = 0; i < this.vehicles.length; i++) {
      if (i === this.activeVehicleIdx) continue;
      const o = this.vehicles[i];
      if (!o.planeRig && Math.hypot(o.vx, o.vz) > 0.04) {
        o.x += o.vx * dt;
        o.z += o.vz * dt;
        o.vx *= Math.pow(0.18, dt);
        o.vz *= Math.pow(0.18, dt);
        o.y = getTerrainHeight(o.x, o.z);
        o.rig.root.position.set(o.x, o.y, o.z);
      }
      const dx = v.x - o.x;
      const dz = v.z - o.z;
      const d = Math.hypot(dx, dz);
      const minD = v.rig.radius + o.rig.radius * 0.85;
      if (d < minD && d > 0.001) {
        const nx = dx / d;
        const nz = dz / d;
        const overlap = minD - d;
        v.x += nx * overlap * 0.55;
        v.z += nz * overlap * 0.55;
        o.x -= nx * overlap * 0.45;
        o.z -= nz * overlap * 0.45;
        const oy = o.planeRig ? o.y : getTerrainHeight(o.x, o.z);
        o.rig.root.position.set(o.x, oy, o.z);
        const rvx = v.vx - o.vx;
        const rvz = v.vz - o.vz;
        const vn = rvx * nx + rvz * nz;
        if (vn < 0) {
          this.applyCrashFeedback(Math.abs(vn));
          const imp = -1.38 * vn;
          v.vx += nx * imp * 0.55;
          v.vz += nz * imp * 0.55;
          if (!o.planeRig) {
            o.vx -= nx * imp * 0.45;
            o.vz -= nz * imp * 0.45;
          }
          this.spawnDust((v.x + o.x) * 0.5, v.y + 0.9, (v.z + o.z) * 0.5, (Math.random() - 0.5) * 4, 2.2, (Math.random() - 0.5) * 4, 0.55);
        }
      }
    }

    // Drunk green Fittan collision
    {
      const dx = v.x - this.fittanX;
      const dz = v.z - this.fittanZ;
      const d = Math.hypot(dx, dz);
      const minD = v.rig.radius + 1.9;
      if (d < minD && d > 0.001) {
        const nx = dx / d;
        const nz = dz / d;
        v.x += nx * (minD - d);
        v.z += nz * (minD - d);
        v.vx += nx * 13;
        v.vz += nz * 13;
        this.applyCrashFeedback(15);
        this.setSubtitle('Fittan Driver', 'F*ck you! You scratched my green Fittan!', 3.8);
        this.sound.playHorn(1.32);
      }
    }

    // Highway AI traffic collision
    for (const c of this.aiCars) {
      const dx = v.x - c.x;
      const dz = v.z - c.z;
      const d = Math.hypot(dx, dz);
      const minD = v.rig.radius + 2.15;
      if (d < minD && d > 0.001) {
        const nx = dx / d;
        const nz = dz / d;
        v.x += nx * (minD - d);
        v.z += nz * (minD - d);
        const vn = v.vx * nx + v.vz * nz;
        if (vn < 0) {
          this.applyCrashFeedback(Math.abs(vn) + 4);
          v.vx -= 1.45 * vn * nx;
          v.vz -= 1.45 * vn * nz;
        }
      }
    }

    // Speedway NPC racer collisions!
    for (const rn of this.raceNpcs) {
      const dx = v.x - rn.x;
      const dz = v.z - rn.z;
      const d = Math.hypot(dx, dz);
      const minD = v.rig.radius + 2.05;
      if (d < minD && d > 0.001) {
        const nx = dx / d;
        const nz = dz / d;
        v.x += nx * (minD - d) * 0.6;
        v.z += nz * (minD - d) * 0.6;
        rn.spinTimer = Math.max(rn.spinTimer, 2.4);
        this.applyCrashFeedback(10);
        this.setSubtitle('Racer', 'What the f*ck! Watch your lane!', 3.2);
      }
    }

    if (getTerrainHeight(v.x, v.z) < WATER_LEVEL - 1.3 && !v.airborne) {
      const safe = findNearestRoadPoint(v.x, v.z);
      v.x = safe.x;
      v.z = safe.z;
      v.heading = safe.heading;
      v.vx = 0;
      v.vz = 0;
      v.vy = 0;
      this.showToast('Pulled vehicle out of the lake back to road');
    }

    this.progress.odometerKm += Math.hypot(v.x - prevX, v.z - prevZ) / 1000;

    // EXACT WHEEL-GROUNDED PHYSICS: match +0.14m raised asphalt ribbons AND sample all 4 wheel corners so tires NEVER sink!
    const rampHit = getJumpRampHeightAt(v.x, v.z);
    let groundY: number;
    if (rampHit) {
      groundY = rampHit.height;
    } else {
      const cY = getDriveableSurfaceY(v.x, v.z);
      const wb = v.rig.kind === 'truck' ? 2.4 : v.rig.kind === 'moped' ? 0.72 : 1.4;
      const tr = v.rig.kind === 'truck' ? 1.15 : v.rig.kind === 'moped' ? 0.1 : 0.85;
      const yFL = getDriveableSurfaceY(v.x + nFX * wb - nRX * tr, v.z + nFZ * wb - nRZ * tr);
      const yFR = getDriveableSurfaceY(v.x + nFX * wb + nRX * tr, v.z + nFZ * wb + nRZ * tr);
      const yRL = getDriveableSurfaceY(v.x - nFX * wb - nRX * tr, v.z - nFZ * wb - nRZ * tr);
      const yRR = getDriveableSurfaceY(v.x - nFX * wb + nRX * tr, v.z - nFZ * wb + nRZ * tr);
      const avgY = (yFL + yFR + yRL + yRR) * 0.25;
      const maxCorner = Math.max(yFL, yFR, yRL, yRR);
      groundY = Math.max(WATER_LEVEL - 0.6, Math.max(cY, avgY * 0.55 + maxCorner * 0.45) + 0.04);
    }
    const speedMs = Math.hypot(v.vx, v.vz);

    if (!v.airborne) {
      const slopeDelta = groundY - prevGround;
      const upwardSlopeVy = dt > 0 ? Math.max(0, slopeDelta / dt) : 0;
      if (rampHit && speedMs > 8) {
        // Launch skyward straight up the striped jump ramp!
        v.vy = Math.max(v.vy, speedMs * (rampHit.slope + 0.16));
      } else if (slopeDelta < -0.18 && speedMs > 16) {
        // Cresting a steep hill fast launches the car airborne!
        v.airborne = true;
        v.vy = Math.max(v.vy, upwardSlopeVy * 0.72 + speedMs * 0.18);
      }

      if (v.vy > 4.2 && !rampHit) {
        v.airborne = true;
        v.airborneTime = 0;
      } else if (v.vy > 1.0 && rampHit && groundY < prevGround + 0.02) {
        v.airborne = true;
        v.airborneTime = 0;
      } else {
        v.y = groundY;
      }
    }

    if (v.airborne) {
      v.airborneTime += dt;
      v.vy -= 21.5 * dt; // punchy realistic gravity
      v.y += v.vy * dt;
      if (v.y <= groundY) {
        const impactVy = Math.abs(v.vy);
        v.y = groundY;
        v.vy = 0;
        v.airborne = false;
        if (v.airborneTime > 0.35) {
          this.sound.playLandingThud(Math.min(1, impactVy / 18));
          this.camShake = Math.max(this.camShake, Math.min(0.45, impactVy * 0.025));
          this.spawnDust(v.x, v.y + 0.3, v.z, (Math.random() - 0.5) * 3, 1.8, (Math.random() - 0.5) * 3, 0.95);
          if (v.airborneTime > 1.1) {
            this.showToast(`Huge Air! ${v.airborneTime.toFixed(1)}s hangtime!`);
          }
          if (impactVy > 15) this.applyCrashFeedback(impactVy * 0.65);
        }
        v.airborneTime = 0;
      }
    }

    v.rig.root.position.set(v.x, v.y, v.z);

    if (v.airborne) {
      v.rig.root.rotation.order = 'YXZ';
      v.rig.root.rotation.y = v.heading;
      v.rig.root.rotation.x = THREE.MathUtils.clamp(-v.vy * 0.022, -0.45, 0.45);
      v.rig.root.rotation.z = THREE.MathUtils.damp(v.rig.root.rotation.z, 0, 2, dt);
    } else {
      const n = getTerrainNormal(v.x, v.z);
      _slopeQ.setFromUnitVectors(_upAxis, _v1.set(n.nx, n.ny, n.nz));
      _slopeQ.multiply(_q1.setFromAxisAngle(_upAxis, v.heading));
      if (rampHit) {
        _slopeQ.multiply(_q1.setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.atan(rampHit.slope)));
      }
      v.rig.root.quaternion.slerp(_slopeQ, 1 - Math.exp(-10 * dt));
    }

    const speedKmh = Math.abs(vFwd) * 3.6;
    v.pitch = THREE.MathUtils.damp(v.pitch, -throttle * 0.03 + (braking ? 0.04 : 0), 9, dt);
    v.roll = THREE.MathUtils.damp(v.roll, -steerInput * Math.min(1, Math.abs(vFwd) / 18) * 0.055, 9, dt);
    v.wheelSpin += (vFwd / 0.35) * dt;

    if (vFwd < -0.5) {
      this.gear = 'R';
      this.rpmNorm = THREE.MathUtils.clamp(0.18 + speedKmh / 40, 0.16, 0.95);
    } else if (speedKmh < 2.2) {
      this.gear = 'N';
      this.rpmNorm = THREE.MathUtils.damp(this.rpmNorm, 0.12 + throttle * 0.45, 7, dt);
    } else if (speedKmh < 34) {
      this.gear = '1';
      this.rpmNorm = THREE.MathUtils.clamp(0.22 + (speedKmh / 36) * 0.72, 0.2, 0.98);
    } else if (speedKmh < 68) {
      this.gear = '2';
      this.rpmNorm = THREE.MathUtils.clamp(0.3 + ((speedKmh - 28) / 42) * 0.65, 0.25, 0.98);
    } else if (speedKmh < 105) {
      this.gear = '3';
      this.rpmNorm = THREE.MathUtils.clamp(0.36 + ((speedKmh - 60) / 48) * 0.62, 0.28, 0.98);
    } else {
      this.gear = '4';
      this.rpmNorm = THREE.MathUtils.clamp(0.42 + ((speedKmh - 96) / 62) * 0.56, 0.32, 0.99);
    }

    this.engineTemp = THREE.MathUtils.damp(this.engineTemp, 78 + throttle * 16 + (hasTurbo ? 5 : 0) + (this.progress.engineHealth < 50 ? 22 : 0), 0.15, dt);
    v.rig.setBraking(braking);
    v.rig.updateVisuals(dt, v.steerAngle, v.wheelSpin, v.pitch, v.roll, this.hoodOpen);

    // Continuous hood SMOKE when damaged (cleared automatically when repaired at Mäkelä Repair Shop!)
    if (this.progress.engineHealth < 70) {
      this.smokeEmitTimer -= dt;
      const severity = Math.max(0.2, (70 - this.progress.engineHealth) / 58);
      if (this.smokeEmitTimer <= 0) {
        this.smokeEmitTimer = 0.08 + (1 - severity) * 0.14;
        this.spawnDust(
          v.x + nFX * 1.45 + (Math.random() - 0.5) * 0.45,
          v.y + 1.05,
          v.z + nFZ * 1.45 + (Math.random() - 0.5) * 0.45,
          (Math.random() - 0.5) * 0.7 - v.vx * 0.12,
          1.8 + severity * 1.8,
          (Math.random() - 0.5) * 0.7 - v.vz * 0.12,
          0.55 + severity * 0.85
        );
      }
    }

    if (!v.airborne && speedKmh > 12 && (surface === 'gravel' || surface === 'sand' || surface === 'grass' || handbrake) && Math.random() < 0.78) {
      this.spawnDust(v.x - nFX * 1.9 + (Math.random() - 0.5) * 1.1, v.y + 0.35, v.z - nFZ * 1.9 + (Math.random() - 0.5) * 1.1, -v.vx * 0.15, 1.3 + Math.random(), -v.vz * 0.15, 0.72 + Math.random() * 0.45);
    }

    this.sound.update(dt, true, v.rig.kind, speedKmh, this.rpmNorm, throttle, surface, hasSportExhaust);

    this.footX = v.x + nRX * 2.6;
    this.footZ = v.z + nRZ * 2.6;
    this.footY = getTerrainHeight(this.footX, this.footZ) + 0.04;
    this.footYaw = v.heading;
  }

  private updateOnFoot(dt: number): void {
    // Also update any pushed parked vehicles!
    for (const o of this.vehicles) {
      if (Math.hypot(o.vx, o.vz) > 0.04) {
        o.x += o.vx * dt;
        o.z += o.vz * dt;
        o.vx *= Math.pow(0.14, dt);
        o.vz *= Math.pow(0.14, dt);
        o.y = getTerrainHeight(o.x, o.z);
        o.rig.root.position.set(o.x, o.y, o.z);
      }
    }

    const fwd = (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) - (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0);
    const strafe = (this.keys.has('KeyD') ? 1 : 0) - (this.keys.has('KeyA') ? 1 : 0);
    const arrowTurn = (this.keys.has('ArrowLeft') ? 1 : 0) - (this.keys.has('ArrowRight') ? 1 : 0);
    const sprint = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');

    this.footYaw += arrowTurn * 2.4 * dt;
    const speed = sprint ? 9.6 : 5.6;
    const fX = Math.sin(this.footYaw);
    const fZ = Math.cos(this.footYaw);
    const rX = -fZ;
    const rZ = fX;

    let nx = this.footX + (fX * fwd + rX * strafe) * speed * dt;
    let nz = this.footZ + (fZ * fwd + rZ * strafe) * speed * dt;
    const col = this.resolveBoxCollisions(nx, nz, 0.56);
    nx = col.x;
    nz = col.z;

    // Lighthouse hollow cylindrical wall with open +Z doorway & central pole!
    const lh = LIGHTHOUSE_SPEC;
    const ldx = nx - lh.x;
    const ldz = nz - lh.z;
    const lDist = Math.hypot(ldx, ldz);
    const prevLDist = Math.hypot(this.footX - lh.x, this.footZ - lh.z);
    if (lDist < lh.outerR + 0.35 && lDist > lh.innerR - 0.35 && this.footY < lh.topFloorY - 0.5) {
      const cosM = ldz / (lDist || 1);
      const sinM = ldx / (lDist || 1);
      const inDoor = cosM > 0.86 && Math.abs(sinM) < 0.44 && this.footY < lh.baseY + 3.2;
      if (!inDoor) {
        const pushR = prevLDist >= lh.outerR ? lh.outerR + 0.36 : lh.innerR - 0.36;
        nx = lh.x + sinM * pushR;
        nz = lh.z + cosM * pushR;
      }
    }
    // Keep outside central stair pole
    if (Math.hypot(nx - lh.x, nz - lh.z) < 0.85) {
      const a = Math.atan2(nx - lh.x, nz - lh.z);
      nx = lh.x + Math.sin(a) * 0.86;
      nz = lh.z + Math.cos(a) * 0.86;
    }

    const insideAny =
      this.zone !== 'finland' ||
      isInsideShop(nx, nz) ||
      isInsidePubNappo(nx, nz) ||
      isInsidePSK(nx, nz) ||
      isInsideBoxingStudio(nx, nz) ||
      isInsideApartment(nx, nz) ||
      !!getEnterableHouseAt(nx, nz) ||
      Math.hypot(nx - lh.x, nz - lh.z) < lh.outerR + 1.5;

    if (this.zone === 'mecca') {
      const dx = nx - MECCA_SPEC.cx;
      const dz = nz - MECCA_SPEC.cz;
      if (Math.hypot(dx, dz) < MECCA_SPEC.radius - 6) {
        this.footX = nx;
        this.footZ = nz;
      }
    } else if (this.zone === 'dubai') {
      const dx = nx - DUBAI_SPEC.cx;
      const dz = nz - DUBAI_SPEC.cz;
      if (Math.hypot(dx, dz) < DUBAI_SPEC.radius - 10) {
        this.footX = nx;
        this.footZ = nz;
      }
    } else if (getTerrainHeight(nx, nz) > WATER_LEVEL - 0.35 || insideAny) {
      this.footX = nx;
      this.footZ = nz;
    }

    // Exact floor height: Mecca, Dubai, Shop, Pub Nappo, PSK, Boxing Studio, Apartments, Houses, Lighthouse, or exact surface!
    let groundY = getDriveableSurfaceY(this.footX, this.footZ) + 0.04;
    if (this.zone === 'mecca') {
      groundY = MECCA_SPEC.baseY + 0.04;
    } else if (this.zone === 'dubai') {
      groundY = DUBAI_SPEC.baseY + 0.14;
    } else if (isInsideShop(this.footX, this.footZ)) {
      groundY = getTerrainHeight(SHOP_INTERIOR.counterX, SHOP_INTERIOR.counterZ) + 0.24;
    } else if (isInsidePubNappo(this.footX, this.footZ)) {
      groundY = getTerrainHeight(PUB_NAPPO.cx, PUB_NAPPO.cz) + 0.22;
    } else if (isInsidePSK(this.footX, this.footZ)) {
      groundY = getTerrainHeight(PSK_INTERIOR.counterX, PSK_INTERIOR.counterZ) + 0.22;
    } else if (isInsideBoxingStudio(this.footX, this.footZ)) {
      groundY = getTerrainHeight(BOXING_STUDIO.cx, BOXING_STUDIO.cz) + 0.24;
    } else if (isInsideApartment(this.footX, this.footZ)) {
      groundY = getTerrainHeight(APARTMENT_INTERIOR.cx, APARTMENT_INTERIOR.cz) + 0.12;
    } else if (isInsideMosque(this.footX, this.footZ)) {
      groundY = getTerrainHeight(MOSQUE_SPEC.x, MOSQUE_SPEC.z) + 0.3;
    } else if (Math.abs(this.footX - MOSQUE_SPEC.x) < 28 && Math.abs(this.footZ - (MOSQUE_SPEC.z + 2)) < 26) {
      groundY = getTerrainHeight(MOSQUE_SPEC.x, MOSQUE_SPEC.z) + 0.08;
    } else {
      const eh = getEnterableHouseAt(this.footX, this.footZ);
      if (eh) {
        groundY = eh.baseY + 0.16;
      } else {
        const curLDist = Math.hypot(this.footX - lh.x, this.footZ - lh.z);
        if (curLDist < lh.outerR - 0.15) {
          // Smooth helical spiral staircase climb inside Lighthouse!
          const curAngle = Math.atan2(this.footX - lh.x, this.footZ - lh.z);
          const totalRise = lh.topFloorY - lh.baseY;
          const prevFrac = Math.max(0, Math.min(1, (this.footY - lh.baseY) / totalRise));
          const turns = lh.stairTurns;
          const prevTheta = prevFrac * turns * Math.PI * 2;
          let delta = curAngle - ((prevTheta % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2));
          if (delta > Math.PI) delta -= Math.PI * 2;
          if (delta < -Math.PI) delta += Math.PI * 2;
          if (Math.abs(delta) < 1.2 && curLDist > 0.9) {
            const newFrac = Math.max(0, Math.min(1, prevFrac + delta / (turns * Math.PI * 2)));
            groundY = lh.baseY + 0.25 + newFrac * totalRise;
          } else if (this.footY >= lh.topFloorY - 0.9) {
            groundY = lh.topFloorY;
          } else {
            groundY = lh.baseY + 0.22;
          }
        }
      }
    }

    if (this.keys.has('Space') && Math.abs(this.footY - groundY) < 0.22) {
      this.footVy = 5.4;
    }
    this.footVy -= 14.5 * dt;
    this.footY += this.footVy * dt;
    if (this.footY < groundY) {
      this.footY = groundY;
      this.footVy = 0;
    }

    if (Math.abs(fwd) > 0 || Math.abs(strafe) > 0) {
      this.footBob += dt * (sprint ? 12 : 8.5);
    }

    // Check vehicle-hit DEATH when walking in front of moving traffic, Fittan, Taxi, or Highway Truck!
    if (!this.isDead && !this.isPlayerIndoors()) {
      for (const c of this.aiCars) {
        if (Math.hypot(this.footX - c.x, this.footZ - c.z) < 2.25) {
          this.triggerDeath('Hit by speeding highway traffic!');
          return;
        }
      }
      if (Math.hypot(this.footX - this.truckX, this.footZ - this.truckZ) < 3.6) {
        this.triggerDeath('Struck by the Sisu Highway Cargo Truck!');
        return;
      }
      if (!this.fittanStoppedForPlayer && Math.hypot(this.footX - this.fittanX, this.footZ - this.fittanZ) < 2.15) {
        this.triggerDeath('Run over by the drunk green Fittan!');
        return;
      }
      if (!this.taxiStoppedForPlayer && Math.hypot(this.footX - this.taxiX, this.footZ - this.taxiZ) < 2.15) {
        this.triggerDeath('Struck by the yellow Kesäjärvi Taxi!');
        return;
      }
    }

    const cur = this.vehicles[this.activeVehicleIdx];
    this.sound.update(dt, false, cur.rig.kind, 0, 0, 0, 'grass', false);
  }

  private triggerDeath(cause: string): void {
    if (this.isDead) return;
    this.isDead = true;
    this.deathCause = cause;
    this.deathAnim = 0;
    this.damageFlash = 1.0;
    this.camShake = 0.85;
    this.hitchhiking = false;
    this.ridingWith = null;
    this.sound.playDeathThud();
    this.unlockPointer();
    this.emitSnapshot();
  }

  private updateDrunkFittan(dt: number): void {
    const n = FITTAN_LOOP_POINTS.length;
    const distToFoot = Math.hypot(this.fittanX - this.footX, this.fittanZ - this.footZ);

    // Drunk green Fittan ALWAYS stops when you thumb him up (or if you're riding inside)!
    if (this.ridingWith === 'fittan') {
      this.fittanStoppedForPlayer = false;
    } else if (!this.inCar && !this.inBoat && this.hitchhiking && distToFoot < 38) {
      this.fittanStoppedForPlayer = true;
      this.rideStopPromptTarget = 'fittan';
      if (this.fittanHornCd <= 0) {
        this.fittanHornCd = 5;
        this.sound.playHorn(1.38);
        this.setSubtitle('Fittan Driver', 'Hooi! Hop in, friend — always got room for one more!', 4.5);
      }
    } else if (this.fittanStoppedForPlayer && (!this.hitchhiking || distToFoot > 48)) {
      this.fittanStoppedForPlayer = false;
      if (this.rideStopPromptTarget === 'fittan') this.rideStopPromptTarget = null;
    }

    if (!this.fittanStoppedForPlayer) {
      const drunkSurge = (this.ridingWith === 'fittan' ? 2.4 : 1.65) + Math.sin(this.elapsed * 0.9) * 0.65 + Math.sin(this.elapsed * 2.1) * 0.35;
      this.fittanT = (this.fittanT + drunkSurge * dt) % n;
    }
    const idx = Math.floor(this.fittanT);
    const frac = this.fittanT - idx;
    const a = FITTAN_LOOP_POINTS[idx];
    const b = FITTAN_LOOP_POINTS[(idx + 1) % n];
    const tx = b.x - a.x;
    const tz = b.z - a.z;
    const len = Math.hypot(tx, tz) || 1;
    const nx = -tz / len;
    const nz = tx / len;

    const wobble = this.fittanStoppedForPlayer ? 0 : Math.sin(this.elapsed * 2.35) * 3.1 + Math.sin(this.elapsed * 4.7) * 0.9;
    this.fittanX = a.x + tx * frac + nx * wobble;
    this.fittanZ = a.z + tz * frac + nz * wobble;
    const fy = getTerrainHeight(this.fittanX, this.fittanZ);
    this.fittanHeading = Math.atan2(tx, tz) + (this.fittanStoppedForPlayer ? 0 : Math.cos(this.elapsed * 2.35) * 0.28);

    this.fittanMesh.position.set(this.fittanX, fy, this.fittanZ);
    this.fittanMesh.rotation.y = this.fittanHeading;
    this.fittanMesh.rotation.z = this.fittanStoppedForPlayer ? 0 : Math.sin(this.elapsed * 2.35) * 0.08;

    if (!this.fittanStoppedForPlayer && Math.random() < 0.22) {
      this.spawnDust(this.fittanX, fy + 0.5, this.fittanZ, (Math.random() - 0.5) * 0.4, 1.2, (Math.random() - 0.5) * 0.4, 0.38);
    }

    const cur = this.vehicles[this.activeVehicleIdx];
    const px = this.inCar ? cur.x : this.footX;
    const pz = this.inCar ? cur.z : this.footZ;
    this.fittanHornCd = Math.max(0, this.fittanHornCd - dt);
    if (!this.fittanStoppedForPlayer && !this.ridingWith && Math.hypot(this.fittanX - px, this.fittanZ - pz) < 22 && this.fittanHornCd <= 0) {
      this.fittanHornCd = 5.5;
      this.sound.playHorn(1.38);
    }
  }

  private updateTaxi(dt: number): void {
    const n = FITTAN_LOOP_POINTS.length;
    const distToFoot = Math.hypot(this.taxiX - this.footX, this.taxiZ - this.footZ);
    this.taxiPassCooldown = Math.max(0, this.taxiPassCooldown - dt);

    // Yellow Taxi has LOW (~22%) chance to stop when passing a hitchhiking player!
    if (!this.inCar && !this.inBoat && this.hitchhiking && !this.ridingWith && distToFoot < 42 && !this.taxiStoppedForPlayer) {
      if (!this.taxiDecidedPass && this.taxiPassCooldown <= 0) {
        this.taxiDecidedPass = true;
        if (Math.random() < 0.22) {
          this.taxiStoppedForPlayer = true;
          this.rideStopPromptTarget = 'taxi';
          this.sound.playHorn(0.95);
          this.setSubtitle('Taxi Driver', 'Lucky day! I stopped — climb in with F.', 5.0);
        } else {
          this.taxiPassCooldown = 14;
          this.setSubtitle('Taxi Driver', 'Sorry, already booked! Try waving at Fittan.', 3.8);
        }
      }
    } else if (distToFoot > 65) {
      this.taxiDecidedPass = false;
      if (this.taxiStoppedForPlayer) {
        this.taxiStoppedForPlayer = false;
        if (this.rideStopPromptTarget === 'taxi') this.rideStopPromptTarget = null;
      }
    } else if (this.taxiStoppedForPlayer && !this.hitchhiking) {
      this.taxiStoppedForPlayer = false;
      if (this.rideStopPromptTarget === 'taxi') this.rideStopPromptTarget = null;
    }

    if (!this.taxiStoppedForPlayer) {
      this.taxiT = (this.taxiT + (this.ridingWith === 'taxi' ? 3.2 : 2.35) * dt) % n;
    }
    const idx = Math.floor(this.taxiT);
    const frac = this.taxiT - idx;
    const a = FITTAN_LOOP_POINTS[idx];
    const b = FITTAN_LOOP_POINTS[(idx + 1) % n];
    const tx = b.x - a.x;
    const tz = b.z - a.z;
    this.taxiX = a.x + tx * frac;
    this.taxiZ = a.z + tz * frac;
    this.taxiHeading = Math.atan2(tx, tz);
    this.taxiMesh.position.set(this.taxiX, getTerrainHeight(this.taxiX, this.taxiZ), this.taxiZ);
    this.taxiMesh.rotation.y = this.taxiHeading;
  }

  private updateHighwayTruck(dt: number): void {
    const n = HIGHWAY_POINTS.length;
    this.truckT = (this.truckT + 2.85 * dt) % n;
    const idx = Math.floor(this.truckT);
    const frac = this.truckT - idx;
    const a = HIGHWAY_POINTS[idx];
    const b = HIGHWAY_POINTS[(idx + 1) % n];
    const tx = b.x - a.x;
    const tz = b.z - a.z;
    const len = Math.hypot(tx, tz) || 1;
    const nx = -tz / len;
    const nz = tx / len;
    this.truckX = a.x + tx * frac + nx * 4.0;
    this.truckZ = a.z + tz * frac + nz * 4.0;
    this.truckHeading = Math.atan2(tx, tz);
    const y = getHighwayHeight(Math.atan2(this.truckZ / HIGHWAY_RZ, this.truckX / HIGHWAY_RX)) + 0.14;
    this.highwayTruckMesh.position.set(this.truckX, y, this.truckZ);
    this.highwayTruckMesh.rotation.y = this.truckHeading;
  }

  private updateAiTraffic(dt: number): void {
    const n = HIGHWAY_POINTS.length;
    for (const c of this.aiCars) {
      c.t = (c.t + c.speed * c.dir * dt + n) % n;
      const idx = Math.floor(c.t);
      const frac = c.t - idx;
      const a = HIGHWAY_POINTS[idx];
      const b = HIGHWAY_POINTS[(idx + 1) % n];
      const tx = b.x - a.x;
      const tz = b.z - a.z;
      const len = Math.hypot(tx, tz) || 1;
      const nx = -tz / len;
      const nz = tx / len;
      c.x = a.x + tx * frac + nx * c.laneOffset;
      c.z = a.z + tz * frac + nz * c.laneOffset;
      c.heading = Math.atan2(tx * c.dir, tz * c.dir);
      const y = getHighwayHeight(Math.atan2(c.z / HIGHWAY_RZ, c.x / HIGHWAY_RX)) + 0.14;
      c.mesh.position.set(c.x, y, c.z);
      c.mesh.rotation.y = c.heading;
    }
  }

  private spawnDust(x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number): void {
    const p = this.dustPool[this.dustCursor];
    this.dustCursor = (this.dustCursor + 1) % this.dustPool.length;
    p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.life = 0.82; p.maxLife = 0.82; p.size = size;
    this.dustDirty = true;
  }

  private updateParticles(dt: number): void {
    if (!this.dustDirty) return;
    let anyAlive = false;
    for (let i = 0; i < this.dustPool.length; i++) {
      const p = this.dustPool[i];
      if (p.life <= 0) {
        if (p.y > -900) {
          p.y = -999;
          _dummy.position.set(0, -999, 0);
          _dummy.scale.setScalar(0.001);
          _dummy.updateMatrix();
          this.dustMesh.setMatrixAt(i, _dummy.matrix);
        }
        continue;
      }
      anyAlive = true;
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const t = 1 - Math.max(0, p.life / p.maxLife);
      _dummy.position.set(p.x, p.y, p.z);
      _dummy.scale.setScalar(Math.max(0.01, p.size * (0.45 + t * 1.4) * (1 - t * 0.55)));
      _dummy.updateMatrix();
      this.dustMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.dustMesh.instanceMatrix.needsUpdate = true;
    this.dustDirty = anyAlive;
  }

  private updateCamera(dt: number, v: VehicleState): void {
    const shakeX = (Math.random() - 0.5) * this.camShake;
    const shakeY = (Math.random() - 0.5) * this.camShake;

    if (!this.started) {
      this.fpHand.visible = false;
      const ang = this.elapsed * 0.12 + 0.55;
      const tx = v.x + Math.sin(ang) * 18;
      const tz = v.z + Math.cos(ang) * 18;
      const ty = Math.max(getTerrainHeight(tx, tz) + 2.4, v.y + 5.2 + Math.sin(this.elapsed * 0.25) * 0.9);
      this.camPos.lerp(_v1.set(tx, ty, tz), 1 - Math.exp(-3 * dt));
      this.camLook.lerp(_v2.set(v.x - 2, v.y + 1.4, v.z - 1), 1 - Math.exp(-3 * dt));
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);
      return;
    }

    if (this.inBoat) {
      this.fpHand.visible = false;
      if (this.cameraMode === 'cockpit') {
        _v1.copy(this.boat.cockpitEye).applyQuaternion(this.boat.root.quaternion).add(this.boat.root.position);
        const fx = Math.sin(this.boatHeading);
        const fz = Math.cos(this.boatHeading);
        this.camera.position.set(_v1.x, _v1.y, _v1.z);
        this.camera.lookAt(_v1.x + fx * 18, _v1.y - 0.12, _v1.z + fz * 18);
      } else {
        const bx = this.boatX - Math.sin(this.boatHeading) * 9.5;
        const bz = this.boatZ - Math.cos(this.boatHeading) * 9.5;
        const by = this.boatY + 3.8;
        this.camPos.lerp(_v1.set(bx, by, bz), 1 - Math.exp(-6 * dt));
        this.camLook.lerp(_v2.set(this.boatX + Math.sin(this.boatHeading) * 4, this.boatY + 0.9, this.boatZ + Math.cos(this.boatHeading) * 4), 1 - Math.exp(-8 * dt));
        this.camera.position.copy(this.camPos);
        this.camera.lookAt(this.camLook);
      }
      return;
    }

    if (this.ridingWith) {
      this.fpHand.visible = false;
      const rx = this.ridingWith === 'taxi' ? this.taxiX : this.fittanX;
      const rz = this.ridingWith === 'taxi' ? this.taxiZ : this.fittanZ;
      const rh = this.ridingWith === 'taxi' ? this.taxiHeading : this.fittanHeading;
      const ry = getTerrainHeight(rx, rz) + 1.38;
      this.camera.position.set(rx + Math.cos(rh) * 0.35, ry, rz - Math.sin(rh) * 0.35);
      this.camera.lookAt(rx + Math.sin(rh) * 18, ry - 0.15, rz + Math.cos(rh) * 18);
      return;
    }

    if (this.inCar) {
      this.fpHand.visible = false;
      const isPlane = Boolean(v.planeRig);
      const speedKmh = (isPlane ? v.flightSpeedMs : Math.hypot(v.vx, v.vz)) * 3.6;
      const targetFov = THREE.MathUtils.damp(this.camera.fov, (isPlane ? 68 : 64) + Math.min(16, speedKmh * (isPlane ? 0.04 : 0.1)), 6, dt);
      if (Math.abs(targetFov - this.camera.fov) > 0.05) {
        this.camera.fov = targetFov;
        this.camera.updateProjectionMatrix();
      }

      // Smooth getting-in-the-car animation arc from outside driver door into seat!
      if (this.enterCarAnimTimer > 0) {
        const t = 1 - this.enterCarAnimTimer / 0.62;
        const ease = t * t * (3 - 2 * t);
        _v1.copy(v.rig.cockpitEye).applyQuaternion(v.rig.root.quaternion).add(v.rig.root.position);
        const fx = Math.sin(v.heading);
        const fz = Math.cos(v.heading);
        const duck = Math.sin(ease * Math.PI) * -0.28;
        this.camera.position.lerpVectors(this.enterCarStartPos, _v1, ease);
        this.camera.position.y += duck;
        this.camera.lookAt(
          THREE.MathUtils.lerp(v.x, _v1.x + fx * 18, ease),
          THREE.MathUtils.lerp(v.y + 1.1, _v1.y - 0.16, ease),
          THREE.MathUtils.lerp(v.z, _v1.z + fz * 18, ease)
        );
        return;
      }

      if (this.cameraMode === 'cockpit') {
        _v1.copy(v.rig.cockpitEye).applyQuaternion(v.rig.root.quaternion).add(v.rig.root.position);
        this.camera.position.set(_v1.x + shakeX, _v1.y + shakeY, _v1.z);
        if (isPlane) {
          // Frame the diegetic 3D cockpit dashboard (gyroscope, IAS, ALT, throttle, gear) cleanly with runway ahead!
          _v2.set(0, -0.45, 22).applyQuaternion(v.rig.root.quaternion).add(_v1);
          this.camera.lookAt(_v2);
        } else {
          const fx = Math.sin(v.heading);
          const fz = Math.cos(v.heading);
          this.camera.lookAt(_v1.x + fx * 18, _v1.y - 0.16, _v1.z + fz * 18);
        }
      } else if (this.cameraMode === 'orbit') {
        const d = isPlane ? 22 : v.rig.kind === 'moped' ? 6.5 : v.rig.kind === 'truck' ? 14 : 11;
        const cx = v.x + Math.sin(this.orbitYaw) * Math.cos(this.orbitPitch) * d;
        const cz = v.z + Math.cos(this.orbitYaw) * Math.cos(this.orbitPitch) * d;
        const cy = Math.max(getTerrainHeight(cx, cz) + 1.2, v.y + 1.5 + Math.sin(this.orbitPitch) * d);
        this.camPos.lerp(_v1.set(cx, cy, cz), 1 - Math.exp(-8 * dt));
        this.camera.position.copy(this.camPos);
        this.camera.lookAt(v.x, v.y + 1.0, v.z);
      } else if (isPlane) {
        const span = v.planeRig!.aero.wingSpan;
        const backDist = Math.max(16, span * 1.45);
        const bx = v.x - Math.sin(v.heading) * backDist;
        const bz = v.z - Math.cos(v.heading) * backDist;
        const by = Math.max(getTerrainHeight(bx, bz) + 2.4, v.y + span * 0.42 - Math.sin(v.pitch) * 6);
        this.camPos.lerp(_v1.set(bx, by, bz), 1 - Math.exp(-6.5 * dt));
        this.camLook.lerp(_v2.set(v.x + Math.sin(v.heading) * 14, v.y + 1.2 + Math.sin(v.pitch) * 10, v.z + Math.cos(v.heading) * 14), 1 - Math.exp(-9 * dt));
        this.camera.position.set(this.camPos.x + shakeX, this.camPos.y + shakeY, this.camPos.z);
        this.camera.lookAt(this.camLook);
      } else {
        const backDist = v.rig.kind === 'moped' ? 4.8 : v.rig.kind === 'truck' ? 13.8 : v.rig.kind === 'hayosiko' ? 10.2 : 8.6;
        const bx = v.x - Math.sin(v.heading) * (backDist + Math.min(2.2, speedKmh * 0.016));
        const bz = v.z - Math.cos(v.heading) * (backDist + Math.min(2.2, speedKmh * 0.016));
        const by = Math.max(getTerrainHeight(bx, bz) + 1.6, v.y + (v.rig.kind === 'truck' ? 5.8 : v.rig.kind === 'hayosiko' ? 4.4 : 3.5));
        this.camPos.lerp(_v1.set(bx, by, bz), 1 - Math.exp(-7.5 * dt));
        this.camLook.lerp(_v2.set(v.x + Math.sin(v.heading) * 4.5, v.y + 1.3, v.z + Math.cos(v.heading) * 4.5), 1 - Math.exp(-10 * dt));
        this.camera.position.set(this.camPos.x + shakeX, this.camPos.y + shakeY, this.camPos.z);
        this.camera.lookAt(this.camLook);
      }
    } else {
      // First-Person on-foot camera + reach/punch/push/drink/eat/smoke/hitchhike hand animations!
      this.fpHand.visible = !this.isDead;
      const bobY = Math.sin(this.footBob) * 0.042;
      if (this.consumeAnimTimer > 0) {
        const prog = 1 - this.consumeAnimTimer / (this.consumeKind === 'smoke' ? 2.4 : 1.25);
        const wave = Math.sin(prog * Math.PI * 3.0);
        const lift = Math.sin(Math.min(1, prog * 1.4) * Math.PI);
        if (this.consumeKind === 'drink') {
          this.fpHand.position.set(0.32 - lift * 0.24, -0.28 + lift * 0.24, -0.52 + lift * 0.12);
          this.fpHand.rotation.set(lift * 0.95 + wave * 0.08, 0, lift * 0.28);
        } else if (this.consumeKind === 'smoke') {
          this.fpHand.position.set(0.3 - lift * 0.22, -0.28 + lift * 0.22, -0.5 + lift * 0.16);
          this.fpHand.rotation.set(lift * 0.48, -0.22, lift * 0.12);
        } else {
          this.fpHand.position.set(0.32 - lift * 0.25, -0.28 + lift * 0.2 + wave * 0.04, -0.52 + lift * 0.14);
          this.fpHand.rotation.set(lift * 0.35 + wave * 0.16, 0, lift * 0.18);
        }
      } else if (this.hitchhiking) {
        // Raised thumbs-up hitchhiking gesture!
        this.fpHand.position.set(0.28, -0.14 + Math.sin(this.elapsed * 4) * 0.025, -0.58);
        this.fpHand.rotation.set(0.15, -0.35, -0.95);
      } else {
        const reachZ = this.handReach * 0.26 + this.punchAnim * 0.42 + this.pushAnim * 0.35;
        this.fpHand.position.set(
          0.32 - this.punchAnim * 0.18 - this.pushAnim * 0.08,
          -0.28 + bobY * 0.5 + this.punchAnim * 0.09,
          -0.52 - reachZ
        );
        this.fpHand.rotation.set(this.handReach * 0.32 + this.pushAnim * 0.5, this.punchAnim * 0.3, this.punchAnim * 0.22);
      }

      const eyeY = this.footY + 1.72 + bobY - this.deathAnim * 1.45;
      const targetFov = THREE.MathUtils.damp(this.camera.fov, 70, 8, dt);
      if (Math.abs(targetFov - this.camera.fov) > 0.05) {
        this.camera.fov = targetFov;
        this.camera.updateProjectionMatrix();
      }
      this.camera.position.set(this.footX + shakeX * 0.4, eyeY + shakeY * 0.4, this.footZ);
      const lookX = this.footX + Math.sin(this.footYaw) * Math.cos(this.footPitch) * 10;
      const lookY = eyeY + Math.sin(this.footPitch) * 10 - this.deathAnim * 2.5;
      const lookZ = this.footZ + Math.cos(this.footYaw) * Math.cos(this.footPitch) * 10;
      this.camera.lookAt(lookX, lookY, lookZ);
      if (this.isDead) this.camera.rotation.z += this.deathAnim * 0.9;
    }
  }

  private getCurrentPrompt(): InteractPrompt | null {
    if (!this.started || this.isDead) return null;
    if (this.ridingWith) {
      return { key: 'E', label: `Exit ${this.ridingWith === 'fittan' ? 'Fittan' : 'Taxi'} Ride`, action: 'exit_car' };
    }
    const cur = this.vehicles[this.activeVehicleIdx];
    const px = this.inBoat ? this.boatX : this.inCar ? cur.x : this.footX;
    const pz = this.inBoat ? this.boatZ : this.inCar ? cur.z : this.footZ;

    if (this.activeJob && Math.hypot(px - this.activeJob.x, pz - this.activeJob.z) < 18) {
      return { key: 'F', label: `Deliver ${this.activeJob.title} (+${this.activeJob.reward} mk)`, action: 'deliver' };
    }

    // Pull over to pay Finnish Police fine when wanted & near cruiser
    if (this.policeUnit.wanted && Math.hypot(px - this.policeUnit.x, pz - this.policeUnit.z) < 22) {
      return { key: 'F', label: `Pull Over & Pay Police Fine (${this.policeUnit.fineAmount} mk)`, action: 'pull_over' };
    }

    // Remote destinations: Mecca & Dubai greeting NPCs ("Salam!") and Return Flight Gate!
    if (this.zone === 'mecca') {
      for (const g of this.destinations.meccaGreeters) {
        if (Math.hypot(this.footX - g.x, this.footZ - g.z) < 5.5) {
          return { key: 'F', label: `Greet ${g.name} ("Salam!")`, action: 'salam', targetId: g.name };
        }
      }
      const ret = this.destinations.meccaReturnPos;
      if (Math.hypot(this.footX - ret.x, this.footZ - ret.z) < 12) {
        return { key: 'F', label: 'Air Ticket Gate · Return Flight', action: 'return_finland' };
      }
      return null;
    }
    if (this.zone === 'dubai') {
      for (const g of this.destinations.dubaiGreeters) {
        if (Math.hypot(this.footX - g.x, this.footZ - g.z) < 5.5) {
          return { key: 'F', label: `Greet ${g.name} ("Salam!")`, action: 'salam', targetId: g.name };
        }
      }
      const ret = this.destinations.dubaiReturnPos;
      if (Math.hypot(this.footX - ret.x, this.footZ - ret.z) < 12) {
        return { key: 'F', label: 'Air Ticket Gate · Return Flight', action: 'return_finland' };
      }
      return null;
    }

    // Airport Ticket Desk (buy plane tickets to Mecca, Dubai, EFKJ, or EFVA!)
    for (const ap of AIRPORTS) {
      if (Math.hypot(px - ap.terminalX, pz - ap.terminalZ) < 22) {
        return { key: 'F', label: `Air Ticket Desk (${ap.code}) · Fly to Mecca / Dubai`, action: 'air_ticket' };
      }
    }

    // Sisu Boxing Studio Betting Desk!
    if (!this.inCar && !this.inBoat && Math.hypot(this.footX - this.destinations.boxingDeskPos.x, this.footZ - this.destinations.boxingDeskPos.z) < 4.5) {
      return { key: 'F', label: 'Sisu Boxing Bets · Win 2× Money!', action: 'boxing_bet' };
    }

    // Stopped Taxi / Fittan boarding prompt
    if (!this.inCar && !this.inBoat && this.rideStopPromptTarget) {
      const tx = this.rideStopPromptTarget === 'taxi' ? this.taxiX : this.fittanX;
      const tz = this.rideStopPromptTarget === 'taxi' ? this.taxiZ : this.fittanZ;
      if (Math.hypot(this.footX - tx, this.footZ - tz) < 10.5) {
        return {
          key: 'F',
          label: `Board ${this.rideStopPromptTarget === 'fittan' ? 'Drunk Fittan' : 'Kesäjärvi Taxi'}`,
          action: 'board_ride',
          targetId: this.rideStopPromptTarget,
        };
      }
    }

    // Swinging Storefront Door toggle
    if (!this.inCar && !this.inBoat && Math.hypot(this.footX - 42, this.footZ + 35.2) < 3.3) {
      return { key: 'F', label: this.storeDoorOpen ? 'Close Store Door' : 'Open Store Door', action: 'toggle_door' };
    }

    // Inside Teimo's Shop
    if (!this.inCar && !this.inBoat && isInsideShop(this.footX, this.footZ)) {
      const distCounter = Math.hypot(this.footX - SHOP_INTERIOR.counterX, this.footZ - SHOP_INTERIOR.counterZ);
      if (this.heldItemSpec && distCounter < 5.6) {
        return {
          key: 'F',
          label: `Buy ${this.heldItemSpec.name} (${this.heldItemSpec.price} mk)`,
          action: 'pay_item',
          targetId: this.heldItemSpec.id,
        };
      }
      if (!this.heldItemSpec) {
        let bestSlot: ShopStockSlot | null = null;
        let bestD = 3.0;
        for (const sl of this.shopItems.slots) {
          if (!sl.available) continue;
          const d = Math.hypot(this.footX - sl.x, this.footZ - sl.z);
          if (d < bestD) { bestD = d; bestSlot = sl; }
        }
        if (bestSlot) {
          return { key: 'F', label: `Take ${bestSlot.spec.name} (${bestSlot.spec.price} mk)`, action: 'pick_item', targetId: bestSlot.slotId };
        }
      }
      if (distCounter < 5.8) {
        return { key: 'F', label: 'Read Service Order Paper', action: 'shop' };
      }
    }

    // Inside Pub Nappo (Bartender counter!)
    if (!this.inCar && !this.inBoat && isInsidePubNappo(this.footX, this.footZ)) {
      if (Math.hypot(this.footX - PUB_NAPPO.barX, this.footZ - PUB_NAPPO.barZ) < 4.5) {
        return { key: 'F', label: 'Pub Nappo Bar (Beer, Beer Box, Milk)', action: 'open_pub' };
      }
    }

    // Interactable Beds (Homestead, Peräjärvi Apartments, Grandma's Cottage)
    if (!this.inCar && !this.inBoat) {
      for (const bed of SLEEP_BEDS) {
        if (Math.hypot(this.footX - bed.x, this.footZ - bed.z) < 2.8) {
          return { key: 'F', label: `Sleep in ${bed.label}`, action: 'sleep', targetId: bed.id };
        }
      }
    }

    // Inside Giant PSK Supermarket!
    if (!this.inCar && !this.inBoat && isInsidePSK(this.footX, this.footZ)) {
      const distCounter = Math.hypot(this.footX - PSK_INTERIOR.counterX, this.footZ - PSK_INTERIOR.counterZ);
      if (this.heldItemSpec && distCounter < 7.5) {
        return { key: 'F', label: `Buy ${this.heldItemSpec.name} (${this.heldItemSpec.price} mk)`, action: 'pay_item', targetId: this.heldItemSpec.id };
      }
      if (!this.heldItemSpec) {
        let bestSlot: ShopStockSlot | null = null;
        let bestD = 3.4;
        for (const sl of this.pskItems.slots) {
          if (!sl.available) continue;
          const d = Math.hypot(this.footX - sl.x, this.footZ - sl.z);
          if (d < bestD) { bestD = d; bestSlot = sl; }
        }
        if (bestSlot) {
          return { key: 'F', label: `Take ${bestSlot.spec.name} (${bestSlot.spec.price} mk)`, action: 'pick_item', targetId: bestSlot.slotId };
        }
      }
      if (distCounter < 7.5) {
        return { key: 'F', label: 'Open PSK Parts & Service Sheet', action: 'psk' };
      }
    }

    // Lighthouse speaking radio on top deck!
    if (!this.inCar && !this.inBoat) {
      const rp = this.buildings.radioPos;
      if (Math.hypot(this.footX - rp.x, this.footZ - rp.z) < 4.5 && Math.abs(this.footY - rp.y) < 3.5) {
        return { key: 'F', label: this.radioActive ? 'Turn Off Coastal Radio' : 'Turn On Speaking Radio', action: 'toggle_radio' };
      }
    }

    // Grandma (Mummo) interaction on her porch!
    if (!this.inCar && !this.inBoat && Math.hypot(this.footX - GRANDMA_POS.x, this.footZ - GRANDMA_POS.z) < 4.5) {
      return { key: 'F', label: 'Talk to Grandma (Mummo)', action: 'talk_grandma' };
    }

    // Enterable House Loot Pickup!
    if (!this.inCar && !this.inBoat) {
      for (const hl of this.buildings.houseLoot) {
        if (!hl.mesh.visible) continue;
        if (Math.hypot(this.footX - hl.x, this.footZ - hl.z) < 2.8) {
          return { key: 'F', label: `Pick up ${hl.label}`, action: 'pickup_loot', targetId: hl.id };
        }
      }
      // Dropped world items pickup!
      if (!this.heldItemSpec) {
        for (const di of this.droppedItems) {
          if (Math.hypot(this.footX - di.x, this.footZ - di.z) < 2.8) {
            return { key: 'F', label: `Carry ${di.spec.name}`, action: 'pickup_dropped', targetId: di.id };
          }
        }
      }
      // Car Hood Storage (open front hood of any nearby vehicle!)
      for (let i = 0; i < this.vehicles.length; i++) {
        const veh = this.vehicles[i];
        const hx = veh.x + Math.sin(veh.heading) * 1.95;
        const hz = veh.z + Math.cos(veh.heading) * 1.95;
        if (Math.hypot(this.footX - hx, this.footZ - hz) < 2.55) {
          return {
            key: 'F',
            label: this.heldItemSpec ? `Stash ${this.heldItemSpec.name} in ${veh.rig.name} Hood` : `Open ${veh.rig.name} Hood Storage`,
            action: 'hood_storage',
            targetId: veh.rig.id,
          };
        }
      }
    }

    // Join 2-Lap Race at Kesäjärvi Speedway Start/Finish!
    if (this.inCar && !this.raceState.active) {
      const sf = getRaceTrackPoint(-Math.PI * 0.5);
      if (Math.hypot(px - sf.x, pz - sf.z) < 34) {
        return { key: 'F', label: 'Join 2-Lap Race · Win 450 mk!', action: 'join_race' };
      }
    }

    if (Math.hypot(px - this.buildings.fuelInteractPos.x, pz - this.buildings.fuelInteractPos.z) < 13) {
      return { key: 'F', label: 'Refuel at Kesä-Bensa', action: 'refuel' };
    }
    if (Math.hypot(px - this.buildings.repairInteractPos.x, pz - this.buildings.repairInteractPos.z) < 16) {
      return { key: 'F', label: 'Mäkelä Repair & Upgrades', action: 'repair' };
    }
    if (Math.hypot(px - this.buildings.garageInteractPos.x, pz - this.buildings.garageInteractPos.z) < 12) {
      return { key: 'F', label: 'Garage Workbench & Paint', action: 'garage' };
    }
    // Craft Satsuma when near it!
    const sat = this.vehicles.find((vv) => vv.rig.kind === 'satsuma');
    if (sat && Math.hypot(px - sat.x, pz - sat.z) < 6.8 && !this.inCar) {
      return { key: 'F', label: 'Build / Upgrade Satsuma', action: 'open_satsuma' };
    }
    if (Math.hypot(px - this.buildings.mailboxPos.x, pz - this.buildings.mailboxPos.z) < 9.5) {
      return { key: 'F', label: 'Check Mailbox Jobs', action: 'mailbox' };
    }

    // Enter Motor Boat near Lakeside Sauna pier!
    if (!this.inCar && !this.inBoat && Math.hypot(this.footX - this.boatX, this.footZ - this.boatZ) < 10.5) {
      return { key: 'E', label: 'Pilot Terhi 410 Motor Boat', action: 'enter_boat' };
    }

    if (!this.inCar && !this.inBoat) {
      let bestIdx = -1;
      let bestD = 9.0;
      for (let i = 0; i < this.vehicles.length; i++) {
        const d = Math.hypot(this.footX - this.vehicles[i].x, this.footZ - this.vehicles[i].z);
        const reach = this.vehicles[i].planeRig ? 9.0 : 5.8;
        if (d < reach && d < bestD) { bestD = d; bestIdx = i; }
      }
      if (bestIdx >= 0) {
        const v = this.vehicles[bestIdx];
        return { key: 'E', label: v.planeRig ? `Fly ${v.rig.name}` : `Drive ${v.rig.name}`, action: 'enter_car', targetId: v.rig.id };
      }
    }
    return null;
  }

  private updateDeliveryCheck(): void {
    if (!this.activeJob) {
      this.beaconGroup.visible = false;
      return;
    }
    this.beaconGroup.visible = true;
    this.beaconGroup.position.set(this.activeJob.x, getTerrainHeight(this.activeJob.x, this.activeJob.z), this.activeJob.z);
  }

  private handleKeyDown(e: KeyboardEvent): void {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    this.keys.add(e.code);

    // Allow ESC to exit Settings on Main Menu before game starts
    if (!this.started) {
      if (e.code === 'Escape' && this.modalOpen === 'settings') {
        this.setModalOpen(null);
      }
      return;
    }
    if (this.isDead) return;

    if (e.code === 'Escape') {
      if (this.modalOpen === 'settings') {
        this.setModalOpen('pause');
      } else if (this.modalOpen) {
        this.setModalOpen(null);
      } else {
        this.setModalOpen('pause');
      }
      return;
    }
    if (e.code === 'KeyM') {
      const next: ActiveModal = this.modalOpen === 'map' ? null : 'map';
      this.setModalOpen(next);
      return;
    }
    if (this.modalOpen) return;

    if (e.code === 'KeyE') this.toggleEnterCarOrBoat();
    else if (e.code === 'KeyF') this.triggerInteract();
    else if (e.code === 'KeyJ') this.swearAction();
    else if (e.code === 'KeyN') this.cycleMusicTrack();
    else if (e.code === 'KeyX' && this.inCar && this.vehicles[this.activeVehicleIdx]?.planeRig) {
      const p = this.vehicles[this.activeVehicleIdx];
      p.flaps = ((p.flaps + 1) % 3) as 0 | 1 | 2;
      this.sound.playDoorClick();
      this.showToast(`Flaps set to ${p.flaps * 15}°`);
      this.emitSnapshot();
    } else if (e.code === 'KeyG' && this.inCar && this.vehicles[this.activeVehicleIdx]?.planeRig?.aero.hasRetractableGear) {
      const p = this.vehicles[this.activeVehicleIdx];
      p.gearDown = !p.gearDown;
      this.sound.playGearToggle();
      this.showToast(p.gearDown ? 'Landing Gear DOWN' : 'Landing Gear RETRACTED');
      this.emitSnapshot();
    } else if (e.code === 'KeyG' && this.heldItemSpec) {
      if (this.heldItemPaid) this.dropHeldItem();
      else this.putBackHeldItem();
    }
    else if (e.code === 'KeyU' && this.heldItemSpec && this.heldItemPaid) this.useHeldItem();
    else if (e.code === 'KeyT') this.toggleHitchhike();
    else if (e.code === 'KeyK') this.smokeCigarette();
    else if (e.code === 'KeyB' && this.inCar) this.toggleCarRadio();
    else if (e.code === 'KeyQ' && !this.inCar && !this.inBoat) this.performPushAction();
    else if (e.code === 'KeyV' && !this.inCar && !this.inBoat) this.performHitAction();
    else if (e.code === 'KeyC') this.cycleCameraMode();
    else if (e.code === 'KeyL') this.toggleHeadlights();
    else if (e.code === 'KeyH') this.sound.playHorn(this.vehicles[this.activeVehicleIdx].rig.kind === 'moped' ? 1.5 : 1);
    else if (e.code === 'KeyO') this.toggleHood();
    else if (e.code === 'KeyR') this.resetCarToNearestRoad();
  }

  private handleResize(): void {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private handlePointerDown(e: PointerEvent): void {
    if (!this.started || this.modalOpen || this.isDead) return;
    // Lock cursor into gameplay on canvas click if not locked yet
    if (document.pointerLockElement !== this.renderer.domElement) {
      this.lockPointer();
    }
    if (document.pointerLockElement === this.renderer.domElement && !this.inCar && !this.inBoat) {
      this.performHitAction();
      return;
    }
    if (!this.inCar || this.cameraMode === 'orbit') {
      this.draggingLook = true;
      this.ptrDownX = e.clientX;
      this.ptrDownY = e.clientY;
      this.ptrMoved = 0;
      this.lastPtrX = e.clientX;
      this.lastPtrY = e.clientY;
    }
  }

  private handlePointerMove(e: PointerEvent): void {
    if (!this.started || this.modalOpen || this.isDead) return;
    const sens = this.settings.mouseSensitivity;
    const locked = document.pointerLockElement === this.renderer.domElement;
    if (locked) {
      const dx = e.movementX || 0;
      const dy = e.movementY || 0;
      if (!this.inCar && !this.inBoat) {
        this.footYaw -= dx * 0.0028 * sens;
        this.footPitch = Math.max(-0.95, Math.min(0.88, this.footPitch - dy * 0.0024 * sens));
      } else {
        this.orbitYaw -= dx * 0.0034 * sens;
        this.orbitPitch = Math.max(0.06, Math.min(1.05, this.orbitPitch + dy * 0.0028 * sens));
      }
      return;
    }
    if (!this.draggingLook) return;
    const dx = e.clientX - this.lastPtrX;
    const dy = e.clientY - this.lastPtrY;
    this.ptrMoved = Math.hypot(e.clientX - this.ptrDownX, e.clientY - this.ptrDownY);
    this.lastPtrX = e.clientX;
    this.lastPtrY = e.clientY;
    if (!this.inCar && !this.inBoat) {
      this.footYaw -= dx * 0.0055 * sens;
      this.footPitch = Math.max(-0.9, Math.min(0.85, this.footPitch - dy * 0.0045 * sens));
    } else {
      this.orbitYaw -= dx * 0.006 * sens;
      this.orbitPitch = Math.max(0.06, Math.min(1.05, this.orbitPitch + dy * 0.005 * sens));
    }
  }

  // ---- Push & Hit Mechanics ----
  public performPushAction(): void {
    if (this.inCar || this.inBoat || this.actionCooldown > 0) return;
    this.actionCooldown = 0.42;
    this.pushAnim = 1.0;
    const fx = Math.sin(this.footYaw);
    const fz = Math.cos(this.footYaw);
    this.sound.playPush();

    // Try pushing a nearby parked vehicle (like getting a car unstuck in My Summer Car!)
    for (const v of this.vehicles) {
      if (Math.hypot(this.footX - v.x, this.footZ - v.z) < v.rig.radius + 2.6) {
        const mass = v.rig.kind === 'moped' ? 6.5 : v.rig.kind === 'hayosiko' ? 2.6 : 3.8;
        v.vx += fx * mass;
        v.vz += fz * mass;
        this.camShake = Math.max(this.camShake, 0.14);
        this.showToast(`Pushed ${v.rig.name}`);
        return;
      }
    }

    // Try shoving an NPC
    const npcHit = this.npcs.pushOrHit(this.footX + fx * 1.4, this.footZ + fz * 1.4, fx, fz, 5.2, 2.2, 8);
    if (npcHit) {
      this.camShake = Math.max(this.camShake, 0.16);
      if (npcHit.killed) {
        this.progress.stress = Math.min(100, this.progress.stress + 18);
        this.showToast(`You knocked out ${npcHit.name}!`);
        this.setSubtitle(npcHit.name, 'Ugh... saatana...', 3.5);
      } else if (npcHit.name === 'Teimo') {
        this.teimoLine = 'F*ck off! Watch where you push, perkele!';
        this.teimoTimer = 4.0;
        this.progress.stress = Math.min(100, this.progress.stress + 6);
      } else {
        this.showToast(`Shoved ${npcHit.name} (${npcHit.hp} HP)`);
        this.setSubtitle(npcHit.name, 'Hey, f*ck you! Watch it!', 3.2);
      }
    }
  }

  public performHitAction(): void {
    if (this.inCar || this.inBoat || this.actionCooldown > 0) return;
    if (this.zone === 'mecca') {
      this.sound.playSalamChime();
      this.setSubtitle('Pilgrim', 'Salam, brother. This sanctuary is a place of peace and honesty.', 4.5);
      return;
    }
    this.actionCooldown = 0.36;
    this.punchAnim = 1.0;
    const fx = Math.sin(this.footYaw);
    const fz = Math.cos(this.footYaw);

    // Hit NPC? 3 solid punches defeats them!
    const npcHit = this.npcs.pushOrHit(this.footX + fx * 1.35, this.footZ + fz * 1.35, fx, fz, 7.6, 2.2, 34);
    if (npcHit) {
      this.triggerPoliceWanted('Assaulting a citizen');
      this.sound.playHit();
      this.camShake = Math.max(this.camShake, 0.25);
      if (npcHit.killed) {
        this.progress.stress = Math.min(100, this.progress.stress + 22);
        this.showToast(`You beat ${npcHit.name} to death! (Respawns shortly)`);
        this.setSubtitle('You', 'F*ck you! Stay down, perkele!', 4.2);
      } else if (npcHit.name === 'Teimo') {
        this.teimoLine = 'PERKELE! Stop hitting me, you bastard!';
        this.teimoTimer = 4.5;
        this.progress.stress = Math.min(100, this.progress.stress + 12);
      } else {
        this.showToast(`Punched ${npcHit.name}! (${npcHit.hp} HP left)`);
        this.setSubtitle(npcHit.name, 'What the f*ck?! Stop punching me!', 3.2);
      }
      return;
    }

    // Smack a vehicle dent / thud!
    for (const v of this.vehicles) {
      if (Math.hypot(this.footX - v.x, this.footZ - v.z) < v.rig.radius + 2.2) {
        this.sound.playHit();
        v.vx += fx * 2.2;
        v.vz += fz * 2.2;
        this.camShake = Math.max(this.camShake, 0.22);
        this.progress.engineHealth = Math.max(12, this.progress.engineHealth - 1);
        this.showToast(`Smacked ${v.rig.name}`);
        return;
      }
    }

    // Toggle door by hitting it or open air punch
    if (Math.hypot(this.footX - 42, this.footZ + 35.2) < 3.0) {
      this.storeDoorOpen = !this.storeDoorOpen;
      this.sound.playDoorClick();
    } else {
      this.sound.playPush();
    }
  }

  // ---- Public API ----

  public swearAction(): void {
    if (!this.started || this.isDead) return;
    const line = SWEAR_PLAYER_LINES[Math.floor(Math.random() * SWEAR_PLAYER_LINES.length)];
    this.progress.stress = Math.max(0, this.progress.stress - 14);
    this.handReach = 0.9;
    this.setSubtitle('You', line, 3.8);
    this.showToast(`Swore out loud (-14% stress)`);
    this.sound.playHorn(0.75);
    this.emitSnapshot();
  }

  public lockPointer(): void {
    try {
      const req = this.renderer.domElement.requestPointerLock;
      if (req) {
        const res = req.call(this.renderer.domElement) as unknown as Promise<void> | undefined;
        if (res && typeof res.catch === 'function') res.catch(() => {});
      }
    } catch {
      // iframe sandbox may reject pointer lock silently
    }
  }

  public unlockPointer(): void {
    try {
      if (document.pointerLockElement && document.exitPointerLock) {
        document.exitPointerLock();
      }
    } catch {
      // ignore
    }
  }

  public startGame(): void {
    this.started = true;
    this.modalOpen = null;
    this.onOpenModal(null);
    this.sound.unlock();
    this.sound.playDoorClick();
    this.lockPointer();
    this.emitSnapshot();
  }

  public loadGame(): void {
    this.progress = loadProgress();
    this.season = this.progress.season === 'winter' ? 'winter' : 'summer';
    this.foliage.setSeasonWinter(this.season === 'winter');
    this.seasonRef.uSeason.value = this.season === 'winter' ? 1 : 0;
    this.started = true;
    this.isDead = false;
    this.modalOpen = null;
    this.onOpenModal(null);
    this.sound.unlock();
    this.sound.playDoorClick();
    this.lockPointer();
    this.showToast(`Loaded save · ${Math.round(this.progress.money)} mk`);
    this.emitSnapshot();
  }

  public newGame(): void {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
    this.progress = {
      ...DEFAULT_PROGRESS,
      vehicleFuels: { ...DEFAULT_VEHICLE_FUELS },
      vehicleW12: {},
      vehicleGripTires: {},
      vehicleRaceLivery: {},
      vehicleGtWheels: {},
      vehicleGtSteering: {},
      vehicleGtSkin: {},
      vehicleTrunk: {},
    };
    saveProgress(this.progress);
    this.season = 'summer';
    this.foliage.setSeasonWinter(false);
    this.seasonRef.uSeason.value = 0;
    this.weather = 'clear';
    this.timeHours = 17.8;
    this.fatigue = 10;
    this.isDead = false;
    this.deathCause = '';
    this.inCar = true;
    this.inBoat = false;
    this.ridingWith = null;
    this.activeVehicleIdx = 0;
    const startCar = this.vehicles[0];
    startCar.vx = 0;
    startCar.vz = 0;
    startCar.vy = 0;
    startCar.x = 534;
    startCar.z = -26;
    startCar.y = getTerrainHeight(534, -26);
    startCar.heading = -Math.PI * 0.5;
    this.footX = 532;
    this.footZ = -22;
    this.footY = getTerrainHeight(532, -22) + 0.04;
    this.headlights = false;
    this.hoodOpen = false;
    this.heldItemSpec = null;
    this.heldItemPaid = false;
    this.zone = 'finland';
    this.policeUnit.wanted = false;
    this.started = true;
    this.modalOpen = null;
    this.onOpenModal(null);
    this.sound.unlock();
    this.sound.playDoorClick();
    this.lockPointer();
    this.showToast('New game started at Kesäjärvi Homestead');
    this.emitSnapshot();
  }

  public resumeGame(): void {
    this.modalOpen = null;
    this.onOpenModal(null);
    this.lockPointer();
    this.emitSnapshot();
  }

  public returnToMainMenu(): void {
    saveProgress(this.progress);
    this.started = false;
    this.modalOpen = null;
    this.onOpenModal(null);
    this.keys.clear();
    this.draggingLook = false;
    this.unlockPointer();
    this.emitSnapshot();
  }

  public setModalOpen(modal: ActiveModal): void {
    this.modalOpen = modal;
    this.onOpenModal(modal);
    if (modal !== null) {
      this.keys.clear();
      this.draggingLook = false;
      this.unlockPointer();
    } else if (this.started && !this.isDead) {
      this.lockPointer();
    }
    this.emitSnapshot();
  }

  public toggleFullscreen(): void {
    try {
      if (document.fullscreenElement) {
        void document.exitFullscreen?.().catch(() => {});
      } else {
        void document.documentElement.requestFullscreen?.().catch(() => {});
      }
    } catch {
      // ignore if fullscreen blocked by browser/iframe
    }
  }

  public updateSettings(partial: Partial<GameSettings>): void {
    const prevPreset = this.settings.graphicsPreset;
    const prevShadows = this.settings.shadowsEnabled;
    const prevScale = this.settings.resolutionScale;
    this.settings = { ...this.settings, ...partial };
    saveGameSettings(this.settings);
    this.graphicsPreset = this.settings.graphicsPreset;
    this.fpsMode = this.settings.vsyncEnabled ? 'vsync' : this.settings.maxFps === 60 ? '60' : this.settings.maxFps === 120 ? '120' : 'max';

    if (!this.isSoftwareGl && (prevPreset !== this.settings.graphicsPreset || prevShadows !== this.settings.shadowsEnabled || prevScale !== this.settings.resolutionScale)) {
      this.applyGraphicsSettings();
    } else if (prevPreset !== this.settings.graphicsPreset) {
      this.foliage.setGrassVisible(this.settings.graphicsPreset !== 'low');
    }
    this.emitSnapshot();
  }

  private applyGraphicsSettings(): void {
    const preset = this.settings.graphicsPreset;
    const enableShadows = this.settings.shadowsEnabled && preset !== 'low' && !this.isSoftwareGl;
    this.renderer.setPixelRatio(this.settings.resolutionScale);
    this.renderer.shadowMap.enabled = enableShadows;
    this.sunLight.castShadow = enableShadows;
    if (enableShadows) {
      const sz = preset === 'ultra' ? 2048 : 1024;
      this.sunLight.shadow.mapSize.set(sz, sz);
      this.sunLight.shadow.map?.dispose();
      this.sunLight.shadow.map = null;
      this.renderer.shadowMap.needsUpdate = true;
    }
    this.renderer.shadowMap.autoUpdate = false;
    this.scene.environment = preset === 'ultra' ? this.envTexture : null;
    this.foliage.setGrassVisible(preset !== 'low');
    this.lastLodCamX = 99999; // force chunk LOD refresh on preset change
    this.renderer.setSize(this.container.clientWidth || window.innerWidth, Math.max(1, this.container.clientHeight || window.innerHeight));
  }

  public cycleWeather(): void {
    this.weatherAuto = false;
    const nextIdx = (WEATHER_ORDER.indexOf(this.weather) + 1) % WEATHER_ORDER.length;
    this.weather = WEATHER_ORDER[nextIdx];
    this.sound.playDoorClick();
    this.showToast(`Weather: ${this.getWeatherLabel(this.weather)}`);
    this.emitSnapshot();
  }

  public setSeason(next: SeasonMode): void {
    this.season = next;
    this.progress.season = next;
    this.foliage.setSeasonWinter(next === 'winter');
    if (next === 'winter' && this.weather.includes('rain')) {
      this.weather = 'snow';
    } else if (next === 'summer' && this.weather === 'snow') {
      this.weather = 'clear';
    }
    this.sound.playDoorClick();
    this.showToast(next === 'winter' ? 'Season: Finnish Winter (snow & ice, grass cleared!)' : 'Season: Finnish Summer');
    saveProgress(this.progress);
    this.emitSnapshot();
  }

  public toggleSeason(): void {
    this.setSeason(this.season === 'summer' ? 'winter' : 'summer');
  }

  public toggleHitchhike(): void {
    if (!this.started || this.inCar || this.inBoat || this.ridingWith || this.isDead) {
      this.showToast('Step outside on foot to wave down a taxi or Fittan');
      return;
    }
    this.hitchhiking = !this.hitchhiking;
    this.sound.playDoorClick();
    if (this.hitchhiking) {
      this.showToast('Thumbs up! Yellow Taxi rarely stops — green Fittan ALWAYS stops!');
    } else {
      this.taxiStoppedForPlayer = false;
      this.fittanStoppedForPlayer = false;
      this.rideStopPromptTarget = null;
    }
    this.emitSnapshot();
  }

  public smokeCigarette(): void {
    if (!this.started || this.isDead) return;
    if (this.progress.cigaretteCount <= 0) {
      this.showToast('No cigarettes left! Buy a Koskenpoika Pack at Teimo or PSK.');
      return;
    }
    this.progress.cigaretteCount -= 1;
    this.progress.stress = Math.max(0, this.progress.stress - 28);
    this.consumeKind = 'smoke';
    this.consumeAnimTimer = 2.4;
    this.smokePuffTimer = 0.3;
    this.clearSlot(this.fpConsumeSlot);
    // Tiny lit cigarette with glowing orange ember!
    const cig = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.012, 0.14, 8),
      new THREE.MeshStandardMaterial({ color: 0xf4f0e8, roughness: 0.8 })
    );
    body.rotation.x = Math.PI / 2;
    const filter = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0125, 0.0125, 0.036, 8),
      new THREE.MeshStandardMaterial({ color: 0xd99b52, roughness: 0.85 })
    );
    filter.rotation.x = Math.PI / 2;
    filter.position.z = 0.055;
    const ember = new THREE.Mesh(
      new THREE.SphereGeometry(0.013, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xff5a1f })
    );
    ember.position.z = -0.072;
    cig.add(body, filter, ember);
    this.fpConsumeSlot.add(cig);
    this.sound.playSmokeInhale();
    this.showToast(`Smoked a cigarette (-28% stress) · ${this.progress.cigaretteCount} left`);
    saveProgress(this.progress);
    this.emitSnapshot();
  }

  public toggleCarRadio(): void {
    this.carRadioOn = !this.carRadioOn;
    this.sound.playRadioStatic();
    this.showToast(this.carRadioOn ? 'Car radio ON · 98.4 Kesäjärvi' : 'Car radio OFF');
    this.emitSnapshot();
  }

  public respawn(): void {
    this.isDead = false;
    this.deathCause = '';
    this.deathAnim = 0;
    this.damageFlash = 0;
    this.inCar = false;
    this.inBoat = false;
    this.ridingWith = null;
    this.hitchhiking = false;
    this.footX = 532;
    this.footZ = -22;
    this.footY = getTerrainHeight(532, -22) + 0.04;
    this.progress.stress = 20;
    this.progress.hunger = Math.max(40, this.progress.hunger);
    this.progress.thirst = Math.max(40, this.progress.thirst);
    this.showToast('Respawned safely at the Homestead');
    this.lockPointer();
    this.emitSnapshot();
  }

  public toggleEnterCarOrBoat(): void {
    if (!this.started || this.isDead) return;
    if (this.ridingWith) {
      const rx = this.ridingWith === 'taxi' ? this.taxiX : this.fittanX;
      const rz = this.ridingWith === 'taxi' ? this.taxiZ : this.fittanZ;
      const rh = this.ridingWith === 'taxi' ? this.taxiHeading : this.fittanHeading;
      const label = this.ridingWith === 'fittan' ? 'Fittan' : 'Taxi';
      this.ridingWith = null;
      this.hitchhiking = false;
      this.taxiStoppedForPlayer = false;
      this.fittanStoppedForPlayer = false;
      this.rideStopPromptTarget = null;
      this.footX = rx + Math.cos(rh) * 2.5;
      this.footZ = rz - Math.sin(rh) * 2.5;
      this.footY = getTerrainHeight(this.footX, this.footZ) + 0.04;
      this.sound.playDoorClick();
      this.showToast(`Stepped out of ${label}`);
      this.emitSnapshot();
      return;
    }
    if (this.inBoat) {
      this.inBoat = false;
      // Search around boat for nearest dry land; fallback to sauna dock so player never spawns underwater!
      let safeX = -356;
      let safeZ = -188;
      let found = false;
      for (const r of [3.5, 6, 9, 13]) {
        for (let a = 0; a < 8; a++) {
          const tx = this.boatX + Math.cos((a / 8) * Math.PI * 2) * r;
          const tz = this.boatZ + Math.sin((a / 8) * Math.PI * 2) * r;
          if (getTerrainHeight(tx, tz) > WATER_LEVEL + 0.25) {
            safeX = tx;
            safeZ = tz;
            found = true;
            break;
          }
        }
        if (found) break;
      }
      this.footX = safeX;
      this.footZ = safeZ;
      this.footY = Math.max(WATER_LEVEL + 0.3, getTerrainHeight(safeX, safeZ)) + 0.04;
      this.sound.playDoorClick();
      this.showToast(found ? 'Stepped safely onto shore' : 'Returned safely to sauna dock');
      this.emitSnapshot();
      return;
    }

    if (this.inCar) {
      const cur = this.vehicles[this.activeVehicleIdx];
      if (Math.hypot(cur.vx, cur.vz) > 10 || (cur.planeRig && !cur.onGround)) {
        this.showToast(cur.planeRig ? 'Land on the ground before exiting!' : 'Slow down before stepping out');
        return;
      }
      this.inCar = false;
      this.sound.playDoorClick();
      this.showToast('On foot · J Swear · T Hitchhike · K Smoke · Q Push · Click/V Hit');
    } else {
      if (Math.hypot(this.footX - this.boatX, this.footZ - this.boatZ) < 10.5) {
        this.inBoat = true;
        this.sound.playDoorClick();
        this.showToast('Piloting Terhi 410 Motor Boat! (WASD steer, E exit)');
        this.emitSnapshot();
        return;
      }
      let bestIdx = -1;
      let bestD = 9.0;
      for (let i = 0; i < this.vehicles.length; i++) {
        const d = Math.hypot(this.footX - this.vehicles[i].x, this.footZ - this.vehicles[i].z);
        const reach = this.vehicles[i].planeRig ? 9.0 : 6.2;
        if (d < reach && d < bestD) { bestD = d; bestIdx = i; }
      }
      if (bestIdx >= 0) {
        this.activeVehicleIdx = bestIdx;
        this.inCar = true;
        this.hitchhiking = false;
        this.hoodOpen = false;
        this.enterCarAnimTimer = 0.62;
        this.enterCarStartPos.copy(this.camera.position);
        this.vehicles[bestIdx].rig.setHeadlights(this.headlights);
        this.sound.playDoorClick();
        const nm = this.vehicles[bestIdx].rig.name;
        this.showToast(this.vehicles[bestIdx].planeRig ? `Boarded ${nm} · Shift Throttle · S/W Pitch · A/D Roll · X Flaps · G Gear` : `Entered ${nm}`);
      } else {
        this.showToast('Walk closer to any vehicle or the sauna boat');
      }
    }
    this.emitSnapshot();
  }

  public triggerInteract(): void {
    this.handReach = 1.0;
    const p = this.getCurrentPrompt();
    if (!p) return;
    switch (p.action) {
      case 'enter_car':
      case 'exit_car':
      case 'enter_boat':
        this.toggleEnterCarOrBoat();
        break;
      case 'board_ride':
        if (p.targetId === 'taxi' || p.targetId === 'fittan') {
          this.ridingWith = p.targetId;
          this.hitchhiking = false;
          this.taxiStoppedForPlayer = false;
          this.fittanStoppedForPlayer = false;
          this.rideStopPromptTarget = null;
          this.sound.playDoorClick();
          this.setSubtitle(
            p.targetId === 'fittan' ? 'Fittan Driver' : 'Taxi Driver',
            p.targetId === 'fittan'
              ? 'Hold onto your hat! Press E anytime to jump out!'
              : 'Meter is on the house today. Press E whenever you want out.',
            5.0
          );
        }
        break;
      case 'toggle_door':
        this.storeDoorOpen = !this.storeDoorOpen;
        this.sound.playDoorClick();
        break;
      case 'toggle_radio':
        this.radioActive = !this.radioActive;
        this.sound.playRadioStatic();
        if (this.radioActive) {
          this.radioLineTimer = 0.2;
          this.showToast('Coastal Lighthouse Radio ON');
        } else {
          this.subtitle = null;
          this.showToast('Coastal Lighthouse Radio OFF');
        }
        break;
      case 'talk_grandma': {
        const line = GRANDMA_LINES[Math.floor(Math.random() * GRANDMA_LINES.length)];
        this.setSubtitle('Grandma (Mummo)', line, 6.2);
        this.progress.thirst = Math.min(100, this.progress.thirst + 30);
        this.progress.hunger = Math.min(100, this.progress.hunger + 22);
        this.progress.stress = Math.max(0, this.progress.stress - 24);
        if (!this.grandmaGiftDone) {
          this.grandmaGiftDone = true;
          this.progress.money += 60;
          this.showToast('Grandma gave you hot coffee & +60 mk pocket money!');
          this.sound.playChime();
        } else {
          this.showToast('Grandma poured you warm coffee (+thirst, -stress)');
          this.sound.playDrink();
        }
        saveProgress(this.progress);
        break;
      }
      case 'pickup_loot':
        if (p.targetId) this.collectHouseLoot(p.targetId);
        break;
      case 'pickup_dropped':
        if (p.targetId) this.pickupDroppedItem(p.targetId);
        break;
      case 'hood_storage':
        if (p.targetId) {
          const idx = this.vehicles.findIndex((vv) => vv.rig.id === p.targetId);
          if (idx >= 0) this.activeVehicleIdx = idx;
        }
        this.hoodOpen = true;
        this.sound.playDoorClick();
        this.modalOpen = 'hood';
        this.onOpenModal('hood');
        break;
      case 'join_race':
        this.startSpeedwayRace();
        break;
      case 'boxing_bet':
        this.modalOpen = 'boxing';
        this.onOpenModal('boxing');
        break;
      case 'air_ticket':
      case 'return_finland':
        this.modalOpen = 'ticket';
        this.onOpenModal('ticket');
        break;
      case 'salam': {
        this.sound.playSalamChime();
        this.progress.stress = Math.max(0, this.progress.stress - 24);
        const lines = this.zone === 'mecca'
          ? [
              'Wa alaykum as-salam! May peace and blessings be upon you.',
              'Salam! In Makkah every honest heart gathers in peace.',
              'Salam, friend! Welcome to the Sanctuary — honesty is our honor.',
            ]
          : [
              'Wa alaykum as-salam! Welcome to sunny Dubai!',
              'Salam! Enjoy the Marina towers and Arabian hospitality.',
            ];
        this.setSubtitle(p.targetId || 'Greeting', lines[Math.floor(Math.random() * lines.length)], 5.2);
        this.showToast('Greeted with "Salam!" · -24% Stress');
        break;
      }
      case 'pull_over':
        this.payPoliceFine();
        break;
      case 'deliver':
        this.completeActiveJob();
        break;
      case 'refuel':
        this.refuelCar();
        break;
      case 'pick_item':
        if (p.targetId) this.pickupShopSlot(p.targetId);
        break;
      case 'pay_item':
        this.payHeldItem();
        break;
      case 'shop':
        this.teimoLine = TEIMO_LINES[Math.floor(Math.random() * TEIMO_LINES.length)];
        this.teimoTimer = 6.5;
        this.setSubtitle('Teimo', this.teimoLine, 6.5);
        this.modalOpen = 'shop';
        this.onOpenModal('shop');
        break;
      case 'psk':
        this.modalOpen = 'psk';
        this.onOpenModal('psk');
        break;
      case 'open_satsuma':
        this.modalOpen = 'satsuma';
        this.onOpenModal('satsuma');
        break;
      case 'open_pub':
        this.modalOpen = 'pub';
        this.onOpenModal('pub');
        break;
      case 'sleep':
        this.sleepAtBed(p.targetId);
        break;
      case 'repair':
        this.modalOpen = 'repair';
        this.onOpenModal('repair');
        break;
      case 'garage':
        this.modalOpen = 'garage';
        this.onOpenModal('garage');
        break;
      case 'mailbox':
        this.modalOpen = 'mailbox';
        this.onOpenModal('mailbox');
        break;
    }
    this.emitSnapshot();
  }

  private collectHouseLoot(lootId: string): void {
    const hl = this.buildings.houseLoot.find((l) => l.id === lootId);
    if (!hl || !hl.mesh.visible) return;
    hl.mesh.visible = false;
    if (!this.progress.collectedLootIds.includes(lootId)) {
      this.progress.collectedLootIds = [...this.progress.collectedLootIds, lootId];
    }
    if (hl.kind === 'part') {
      const partId = hl.itemId as SatsumaPartId;
      if (!this.progress.inventoryParts.includes(partId) && !this.progress.satsumaParts.includes(partId)) {
        this.progress.inventoryParts = [...this.progress.inventoryParts, partId];
      }
      this.sound.playWrench();
      this.showToast(`Found Satsuma part: ${hl.label}! Install it at the Home Garage.`);
    } else if (hl.kind === 'cigarettes') {
      this.progress.cigaretteCount += 5;
      this.sound.playChime();
      this.showToast(`Found ${hl.label} (+5 cigarettes · press K to smoke)`);
    } else if (hl.kind === 'drink') {
      this.progress.thirst = Math.min(100, this.progress.thirst + 42);
      this.progress.stress = Math.max(0, this.progress.stress - 14);
      this.consumeKind = 'drink';
      this.consumeAnimTimer = 1.25;
      this.sound.playDrink();
      this.showToast(`Drank ${hl.label} (+42% thirst)`);
    } else {
      this.progress.hunger = Math.min(100, this.progress.hunger + 44);
      this.progress.stress = Math.max(0, this.progress.stress - 10);
      this.consumeKind = 'eat';
      this.consumeAnimTimer = 1.25;
      this.sound.playEat();
      this.showToast(`Ate ${hl.label} (+44% hunger)`);
    }
    saveProgress(this.progress);
  }

  public buySatsumaPart(partId: SatsumaPartId): void {
    if (this.progress.inventoryParts.includes(partId) || this.progress.satsumaParts.includes(partId)) return;
    const spec = SATSUMA_PARTS.find((p) => p.id === partId);
    if (!spec) return;
    if (this.progress.money < spec.price) {
      this.showToast(`Need ${spec.price} mk for ${spec.name}`);
      return;
    }
    this.progress.money -= spec.price;
    this.progress.inventoryParts = [...this.progress.inventoryParts, partId];
    this.sound.playChime();
    this.showToast(`Bought ${spec.name}! Install it on Satsuma in your garage.`);
    saveProgress(this.progress);
    this.emitSnapshot();
  }

  public installSatsumaPart(partId: SatsumaPartId): void {
    if (this.progress.satsumaParts.includes(partId)) return;
    if (!this.progress.inventoryParts.includes(partId)) return;
    this.progress.inventoryParts = this.progress.inventoryParts.filter((id) => id !== partId);
    this.progress.satsumaParts = [...this.progress.satsumaParts, partId];
    const sat = this.vehicles.find((vv) => vv.rig.kind === 'satsuma');
    sat?.rig.setSatsumaParts?.(this.progress.satsumaParts);
    this.sound.playWrench();
    this.showToast(`Bolted ${SATSUMA_PARTS.find((p) => p.id === partId)?.name ?? partId} onto Satsuma!`);
    saveProgress(this.progress);
    this.emitSnapshot();
  }

  public toggleSatsumaSkin(): void {
    this.satsumaSkinEnabled = !this.satsumaSkinEnabled;
    const sat = this.vehicles.find((vv) => vv.rig.kind === 'satsuma');
    sat?.rig.setSkinEnabled?.(this.satsumaSkinEnabled);
    this.showToast(this.satsumaSkinEnabled ? 'Satsuma skin template enabled!' : 'Satsuma skin switched to solid paint.');
    this.emitSnapshot();
  }

  public uploadSatsumaSkin(dataUrl: string, fileName: string): void {
    this.satsumaSkinEnabled = true;
    this.satsumaSkinUrl = dataUrl;
    this.satsumaSkinName = fileName;
    this.satsumaHasCustomSkin = true;
    saveSatsumaSkin(dataUrl, fileName);
    const sat = this.vehicles.find((vv) => vv.rig.kind === 'satsuma');
    sat?.rig.setSkinEnabled?.(true);
    sat?.rig.setSkinUrl?.(dataUrl);
    this.sound.playWrench();
    this.showToast(`Applied custom Satsuma skin: ${fileName}`);
    this.emitSnapshot();
  }

  public resetSatsumaSkin(): void {
    this.satsumaSkinEnabled = true;
    this.satsumaSkinUrl = SATSUMA_TEMPLATE_URL;
    this.satsumaSkinName = 'template_80b49b6a.png';
    this.satsumaHasCustomSkin = false;
    saveSatsumaSkin(null, null);
    const sat = this.vehicles.find((vv) => vv.rig.kind === 'satsuma');
    sat?.rig.setSkinEnabled?.(true);
    sat?.rig.setSkinUrl?.(null);
    this.showToast('Reset Satsuma skin to default template.');
    this.emitSnapshot();
  }

  public setTimeOfDay(tod: TimeOfDay): void {
    if (tod === 'morning') this.timeHours = 7.5;
    else if (tod === 'noon') this.timeHours = 12.5;
    else if (tod === 'golden') this.timeHours = 18.2;
    else this.timeHours = 22.8;
    if (tod === 'night' && !this.headlights) {
      this.headlights = true;
      this.vehicles[this.activeVehicleIdx].rig.setHeadlights(true);
    }
    this.updateDayNightLighting();
    this.emitSnapshot();
  }

  public toggleDayCycle(): void {
    this.dayCycleRunning = !this.dayCycleRunning;
    this.emitSnapshot();
  }

  public setCameraMode(mode: CameraMode): void {
    this.cameraMode = mode;
    this.emitSnapshot();
  }

  public cycleCameraMode(): void {
    const order: CameraMode[] = ['chase', 'cockpit', 'orbit'];
    this.cameraMode = order[(order.indexOf(this.cameraMode) + 1) % order.length];
    this.emitSnapshot();
  }

  public toggleHeadlights(): void {
    this.headlights = !this.headlights;
    this.vehicles[this.activeVehicleIdx].rig.setHeadlights(this.headlights);
    this.sound.playDoorClick();
    this.emitSnapshot();
  }

  public toggleHood(): void {
    this.hoodOpen = !this.hoodOpen;
    this.sound.playDoorClick();
    this.emitSnapshot();
  }

  public setGraphicsPreset(preset: GraphicsPreset): void {
    this.updateSettings({ graphicsPreset: preset });
  }

  public cycleFpsMode(): void {
    const order: FpsMode[] = ['vsync', '60', '120', 'max'];
    const next = order[(order.indexOf(this.fpsMode) + 1) % order.length];
    if (next === 'vsync') this.updateSettings({ vsyncEnabled: true, maxFps: 120 });
    else if (next === '60') this.updateSettings({ vsyncEnabled: false, maxFps: 60 });
    else if (next === '120') this.updateSettings({ vsyncEnabled: false, maxFps: 120 });
    else this.updateSettings({ vsyncEnabled: false, maxFps: 0 });
    const labels: Record<FpsMode, string> = {
      vsync: 'VSync ON (Monitor Hz)',
      '60': '60 FPS Cap',
      '120': '120 FPS Cap',
      max: 'Unlimited Max FPS',
    };
    this.showToast(`Frame pacing: ${labels[next]}`);
  }

  public sleepAtBed(bedId?: string): void {
    const bed = SLEEP_BEDS.find((b) => b.id === bedId);
    this.sleeping = true;
    this.sleepTimer = 2.0;
    const isNight = this.timeHours >= 20 || this.timeHours < 5;
    this.timeHours = isNight ? 7.0 : (this.timeHours + 7.0) % 24;
    this.fatigue = 0;
    this.progress.stress = Math.max(0, this.progress.stress - 42);
    this.progress.hunger = Math.max(12, this.progress.hunger - 12);
    this.progress.thirst = Math.max(12, this.progress.thirst - 14);
    this.updateDayNightLighting();
    this.sound.playSalamChime();
    this.setSubtitle(bed?.label ?? 'Bed', 'Slept well for 7 hours — fatigue cleared and refreshed!', 5.0);
    saveProgress(this.progress);
    this.emitSnapshot();
  }

  public buyPubItem(itemId: ShopItemId, drinkNow = false): void {
    const spec = SHOP_ITEMS.find((s) => s.id === itemId);
    if (!spec) return;
    if (this.progress.money < spec.price) {
      this.showToast(`Not enough mk for ${spec.name} (${spec.price} mk).`);
      return;
    }
    this.progress.money -= spec.price;
    this.sound.playChime();
    if (drinkNow) {
      if (spec.thirstDelta) this.progress.thirst = Math.min(100, this.progress.thirst + spec.thirstDelta);
      if (spec.hungerDelta) this.progress.hunger = Math.min(100, this.progress.hunger + spec.hungerDelta);
      if (spec.stressDelta) this.progress.stress = Math.max(0, this.progress.stress + spec.stressDelta);
      if (spec.category === 'smoke') this.progress.cigaretteCount += 5;
      if (spec.id === 'coffee' || spec.id === 'energy_drink') this.fatigue = Math.max(0, this.fatigue - 28);
      if (spec.id === 'beer' || spec.id === 'beer_box') {
        this.beerBuzzTimer = spec.id === 'beer_box' ? 7 : 4;
        this.setSubtitle('Pub Nappo Bartender', 'Kippis! Enjoy your cold one!', 3.8);
      } else {
        this.setSubtitle('Pub Nappo Bartender', `Here you go — fresh ${spec.name}!`, 3.5);
      }
      saveProgress(this.progress);
      this.emitSnapshot();
      return;
    }
    this.heldItemSpec = spec;
    this.heldSlotId = null;
    this.heldItemPaid = true;
    this.clearSlot(this.fpHeldSlot);
    const heldMesh = createShopItemMesh(spec);
    heldMesh.scale.setScalar(0.95);
    this.fpHeldSlot.add(heldMesh);
    this.setSubtitle('Pub Nappo Bartender', `One ${spec.name} to go! G to drop, U to use.`, 4.2);
    saveProgress(this.progress);
    this.emitSnapshot();
  }

  public toggleMute(): void {
    this.muted = !this.muted;
    this.sound.setMuted(this.muted);
    this.emitSnapshot();
  }

  public warpTo(dest: 'home' | 'shop' | 'pub' | 'psk' | 'mosque' | 'lighthouse' | 'grandma' | 'repair' | 'apartments' | 'quarry' | 'highway' | 'sauna' | 'speedway' | 'efkj' | 'efva' | 'boxing' | 'lookout'): void {
    this.zone = 'finland';
    const cur = this.vehicles[this.activeVehicleIdx];
    const spots = {
      home: { x: 534, z: -26, h: -Math.PI * 0.5 },
      shop: { x: 42, z: -22, h: Math.PI },
      pub: { x: 68, z: -24, h: Math.PI },
      psk: { x: -16, z: -1208, h: Math.PI },
      mosque: { x: 1380, z: -984, h: Math.PI },
      lighthouse: { x: -1020, z: 234, h: Math.PI },
      grandma: { x: 840, z: -406, h: Math.PI },
      repair: { x: 112, z: 18, h: Math.PI },
      apartments: { x: -1525, z: -142, h: Math.PI },
      quarry: { x: 2965, z: -155, h: -Math.PI * 0.5 },
      highway: { x: 0, z: -HIGHWAY_RZ, h: Math.PI * 0.5 },
      sauna: { x: -350, z: -182, h: -Math.PI * 0.5 },
      speedway: { x: -1630, z: 1120, h: 0 },
      boxing: { x: 245, z: -146, h: Math.PI },
      lookout: { x: 220, z: -1448, h: Math.PI },
      efkj: { x: -3740, z: -1392, h: 0 },
      efva: { x: 3765, z: 1392, h: Math.PI },
    };
    const s = spots[dest];
    this.inBoat = false;
    this.ridingWith = null;
    this.hitchhiking = false;
    if (dest === 'lighthouse' || dest === 'grandma' || dest === 'mosque' || dest === 'efkj' || dest === 'efva' || dest === 'boxing' || dest === 'apartments' || dest === 'pub') {
      this.inCar = false;
      this.footX = s.x; this.footZ = s.z;
      const ap = isOnAirportPad(s.x, s.z, 20);
      this.footY = (ap ? ap.baseY : getDriveableSurfaceY(s.x, s.z)) + 0.04;
      this.footYaw = s.h;
      if (dest === 'efkj' || dest === 'efva') {
        this.showToast(`Arrived at ${dest.toUpperCase()} Airport · Walk into hangars or Ticket Desk!`);
      } else if (dest === 'boxing') {
        this.showToast('Sisu Boxing Studio · Walk inside to bet on live matches!');
      } else if (dest === 'apartments') {
        this.showToast('Peräjärvi Apartments · Enter south lobby doorway!');
      } else if (dest === 'pub') {
        this.showToast('Pub Nappo · Walk inside for cold beer, beer boxes & milk!');
      }
    } else {
      cur.x = s.x; cur.z = s.z; cur.heading = s.h; cur.vx = 0; cur.vy = 0; cur.vz = 0; cur.airborne = false;
      cur.y = getDriveableSurfaceY(s.x, s.z) + 0.04;
      cur.rig.root.position.set(cur.x, cur.y, cur.z);
      cur.rig.root.rotation.y = cur.heading;
      this.inCar = true;
    }
    this.sound.playDoorClick();
    this.emitSnapshot();
  }

  public buyPlaneTicket(dest: 'mecca' | 'dubai' | 'efkj' | 'efva'): void {
    const prices: Record<string, number> = { mecca: 450, dubai: 620, efkj: 180, efva: 180 };
    const price = prices[dest] ?? 200;
    if (this.progress.money < price) {
      this.showToast(`Need ${price} mk for ticket!`);
      return;
    }
    this.progress.money -= price;
    saveProgress(this.progress);
    this.sound.playChime();
    this.inCar = false;
    this.inBoat = false;
    this.ridingWith = null;
    this.modalOpen = null;
    this.onOpenModal(null);

    if (dest === 'mecca') {
      this.zone = 'mecca';
      this.footX = MECCA_SPEC.spawnX;
      this.footZ = MECCA_SPEC.spawnZ;
      this.footY = MECCA_SPEC.baseY + 0.04;
      this.footYaw = Math.PI;
      this.setMusicTrack('desert');
      this.setSubtitle('Brother Yusuf', 'Salam! Welcome to Al-Haram in Makkah. Greet us anytime for peace.', 6.0);
      this.showToast(`Flew to Mecca (-${price} mk) · Peaceful Sanctuary`);
    } else if (dest === 'dubai') {
      this.zone = 'dubai';
      this.footX = DUBAI_SPEC.spawnX;
      this.footZ = DUBAI_SPEC.spawnZ;
      this.footY = DUBAI_SPEC.baseY + 0.14;
      this.footYaw = Math.PI;
      this.setMusicTrack('desert');
      this.setSubtitle('Omar (Guide)', 'Salam! Welcome to Dubai Marina! Enjoy the skyline towers.', 5.8);
      this.showToast(`Flew to Dubai (-${price} mk)`);
    } else {
      this.zone = 'finland';
      this.setMusicTrack('folk');
      this.warpTo(dest);
      this.showToast(`Landed at ${dest.toUpperCase()} Airport (-${price} mk)`);
    }
    this.emitSnapshot();
  }

  public startBoxingBet(side: 'red' | 'blue', amount: number): void {
    if (this.boxingState.active) return;
    if (this.progress.money < amount) {
      this.showToast(`Need ${amount} mk to place bet!`);
      return;
    }
    this.progress.money -= amount;
    saveProgress(this.progress);
    this.boxingState = {
      active: true,
      betSide: side,
      betAmount: amount,
      timer: 0,
      duration: 12,
      redHp: 100,
      blueHp: 100,
      lastResult: null,
    };
    this.modalOpen = null;
    this.onOpenModal(null);
    this.sound.playBoxingBell();
    this.setSubtitle('Ring Announcer', `DING DING! ${amount} mk on ${side.toUpperCase()} corner! Watch the ring!`, 4.8);
    this.showToast(`Boxing Match Live! ${amount} mk on ${side.toUpperCase()}`);
    this.emitSnapshot();
  }

  private updateBoxingMatch(dt: number): void {
    if (!this.boxingState.active) return;
    this.boxingState.timer += dt;
    // Dynamic back-and-forth punch exchanges!
    if (Math.random() < dt * 2.4) {
      this.boxingState.redHp = Math.max(0, this.boxingState.redHp - (6 + Math.random() * 14));
    }
    if (Math.random() < dt * 2.4) {
      this.boxingState.blueHp = Math.max(0, this.boxingState.blueHp - (6 + Math.random() * 14));
    }
    if (this.boxingState.timer >= this.boxingState.duration || this.boxingState.redHp <= 0 || this.boxingState.blueHp <= 0) {
      const winner: 'red' | 'blue' = this.boxingState.redHp >= this.boxingState.blueHp ? 'red' : 'blue';
      const won = winner === this.boxingState.betSide;
      this.boxingState.active = false;
      this.sound.playBoxingBell();
      if (won) {
        const payout = this.boxingState.betAmount * 2;
        this.progress.money += payout;
        this.boxingState.lastResult = `${winner.toUpperCase()} WINS! You won +${payout} mk!`;
        this.sound.playChime();
        this.setSubtitle('Ring Announcer', `${winner.toUpperCase()} corner wins by knockout! +${payout} mk payout!`, 5.5);
        this.showToast(`YOU WON +${payout} mk at Sisu Boxing!`);
      } else {
        this.boxingState.lastResult = `${winner.toUpperCase()} WINS! Lost ${this.boxingState.betAmount} mk.`;
        this.setSubtitle('Ring Announcer', `${winner.toUpperCase()} corner takes the bout! Better luck next round.`, 5.0);
        this.showToast(`Lost ${this.boxingState.betAmount} mk bet.`);
      }
      saveProgress(this.progress);
      this.emitSnapshot();
    }
  }

  public triggerPoliceWanted(reason: string): void {
    if (this.zone !== 'finland') return;
    if (!this.policeUnit.wanted) {
      this.policeUnit.wanted = true;
      this.policeUnit.reason = reason;
      this.policeUnit.fineAmount = 120;
      this.setSubtitle('Poliisi', `STOP! ${reason}! Pull over immediately!`, 4.8);
      this.showToast(`POLIISI WANTED: ${reason}`);
    }
  }

  public payPoliceFine(): void {
    const fine = Math.min(this.progress.money, this.policeUnit.fineAmount);
    this.progress.money = Math.max(0, this.progress.money - fine);
    this.policeUnit.wanted = false;
    this.policeUnit.stopTimer = 0;
    this.sound.playChime();
    this.setSubtitle('Poliisi', `Thank you. ${fine} mk fine paid. Drive safely!`, 4.2);
    this.showToast(`Paid ${fine} mk Poliisi fine · Cleared!`);
    saveProgress(this.progress);
    this.emitSnapshot();
  }

  private updatePolice(dt: number): void {
    const p = this.policeUnit;
    if (this.zone !== 'finland') {
      this.sound.updateSiren(dt, false);
      return;
    }
    const cur = this.vehicles[this.activeVehicleIdx];
    const px = this.inCar ? cur.x : this.footX;
    const pz = this.inCar ? cur.z : this.footZ;
    const speedKmh = this.inCar ? Math.hypot(cur.vx, cur.vz) * 3.6 : 0;

    // Trigger speeding check if blasting past police cruiser > 115 km/h
    const dToPlayer = Math.hypot(p.x - px, p.z - pz);
    if (!p.wanted && this.inCar && !cur.planeRig && speedKmh > 115 && dToPlayer < 95) {
      this.triggerPoliceWanted(`Speeding (${Math.round(speedKmh)} km/h)`);
    }

    if (p.wanted) {
      // Chase player!
      const dx = px - p.x;
      const dz = pz - p.z;
      const dist = Math.hypot(dx, dz) || 1;
      const targetH = Math.atan2(dx, dz);
      let dAng = targetH - p.heading;
      while (dAng > Math.PI) dAng -= Math.PI * 2;
      while (dAng < -Math.PI) dAng += Math.PI * 2;
      p.heading += Math.max(-2.6 * dt, Math.min(2.6 * dt, dAng));
      if (dist > 11) {
        const chaseSpd = Math.min(34, 18 + dist * 0.08);
        p.x += Math.sin(p.heading) * chaseSpd * dt;
        p.z += Math.cos(p.heading) * chaseSpd * dt;
      }
      if (dist > 260) {
        p.wanted = false;
        this.showToast('You escaped the Poliisi!');
      }
    } else {
      // Patrol gently around the Ring Highway
      p.angle += 0.012 * dt;
      const n = HIGHWAY_POINTS.length;
      const idx = Math.floor(((p.angle % 1) + 1) % 1 * n);
      const pt = HIGHWAY_POINTS[idx];
      const next = HIGHWAY_POINTS[(idx + 1) % n];
      p.x = pt.x;
      p.z = pt.z;
      p.heading = Math.atan2(next.x - pt.x, next.z - pt.z);
    }

    p.group.position.set(p.x, getDriveableSurfaceY(p.x, p.z) + 0.04, p.z);
    p.group.rotation.y = p.heading;

    // Flash red/blue LED lightbar!
    const flash = Math.floor(this.elapsed * 9) % 2 === 0;
    p.redMat.emissiveIntensity = p.wanted ? (flash ? 3.5 : 0.2) : (flash ? 1.0 : 0.15);
    p.blueMat.emissiveIntensity = p.wanted ? (flash ? 0.2 : 3.5) : (flash ? 0.15 : 1.0);
    this.sound.updateSiren(dt, p.wanted && dToPlayer < 160);
  }

  public setMusicTrack(track: MusicTrackId): void {
    this.musicTrack = track;
    this.sound.setMusicTrack(track);
    this.emitSnapshot();
  }

  public cycleMusicTrack(): void {
    const order: MusicTrackId[] = ['off', 'folk', 'synth', 'chill', 'desert'];
    const next = order[(order.indexOf(this.musicTrack) + 1) % order.length];
    this.setMusicTrack(next);
    const names: Record<MusicTrackId, string> = {
      off: 'Music Off',
      folk: 'Kesäilta Folk',
      synth: 'Highway 88 Synth',
      chill: 'Lakeside Chill',
      desert: 'Desert Oud Breeze',
    };
    this.showToast(`Soundtrack: ${names[next]}`);
  }

  public resetCarToNearestRoad(): void {
    if (this.inBoat) {
      this.boatX = BOAT_SPAWN.x;
      this.boatZ = BOAT_SPAWN.z;
      this.boatVx = 0;
      this.boatVz = 0;
      this.showToast('Boat returned to sauna pier');
      this.emitSnapshot();
      return;
    }
    const cur = this.vehicles[this.activeVehicleIdx];
    const safe = findNearestRoadPoint(cur.x, cur.z);
    cur.x = safe.x; cur.z = safe.z; cur.heading = safe.heading; cur.vx = 0; cur.vz = 0;
    cur.y = getTerrainHeight(cur.x, cur.z);
    this.showToast('Returned vehicle to nearest road');
    this.emitSnapshot();
  }

  public repairVehicle(): void {
    const missing = 100 - this.progress.engineHealth;
    if (missing <= 0) {
      this.showToast('Vehicle is already in mint condition!');
      return;
    }
    const cost = Math.max(40, Math.round(missing * 2.2));
    if (this.progress.money < cost) {
      this.showToast(`Need ${cost} mk for repairs`);
      return;
    }
    this.progress.money -= cost;
    this.progress.engineHealth = 100;
    this.sound.playWrench();
    this.showToast('Mäkelä repaired body & engine to 100%!');
    saveProgress(this.progress);
    this.emitSnapshot();
  }

  public refuelCar(): void {
    const cur = this.vehicles[this.activeVehicleIdx];
    const curFuel = this.getVehicleFuel(cur.rig.id);
    const missing = 100 - curFuel;
    if (missing < 2) {
      this.showToast(`${cur.rig.name} tank is already full`);
      return;
    }
    const cost = Math.round(missing * 1.1);
    if (this.progress.money < cost) {
      this.setVehicleFuel(cur.rig.id, Math.min(100, curFuel + this.progress.money / 1.1));
      this.progress.money = 0;
    } else {
      this.setVehicleFuel(cur.rig.id, 100);
      this.progress.money -= cost;
    }
    this.sound.playChime();
    this.showToast(`Refueled ${cur.rig.name} at Kesä-Bensa`);
    saveProgress(this.progress);
    this.emitSnapshot();
  }

  public buyPart(partId: PartId): void {
    if (this.progress.ownedParts.includes(partId)) return;
    const spec = CAR_PARTS.find((p) => p.id === partId);
    if (!spec) return;
    if (this.progress.money < spec.price) {
      this.showToast(`Need ${spec.price} mk for ${spec.name}`);
      return;
    }
    this.progress.money -= spec.price;
    this.progress.ownedParts = [...this.progress.ownedParts, partId];
    this.progress.installedParts = [...this.progress.installedParts, partId];
    this.vehicles[0].rig.setInstalledParts?.(this.progress.installedParts);
    this.sound.playWrench();
    this.showToast(`Installed ${spec.name} on Kallio 1200`);
    saveProgress(this.progress);
    this.emitSnapshot();
  }

  public toggleInstallPart(partId: PartId): void {
    if (!this.progress.ownedParts.includes(partId)) return;
    const isIn = this.progress.installedParts.includes(partId);
    this.progress.installedParts = isIn
      ? this.progress.installedParts.filter((id) => id !== partId)
      : [...this.progress.installedParts, partId];
    this.vehicles[0].rig.setInstalledParts?.(this.progress.installedParts);
    this.sound.playWrench();
    saveProgress(this.progress);
    this.emitSnapshot();
  }

  public buyPaint(paintId: string): void {
    const sw = PAINT_SWATCHES.find((p) => p.id === paintId);
    if (!sw) return;
    if (sw.price > 0 && this.progress.money < sw.price) {
      this.showToast(`Need ${sw.price} mk for ${sw.name}`);
      return;
    }
    this.progress.money -= sw.price;
    this.progress.paintId = paintId;
    this.vehicles[this.activeVehicleIdx].rig.setPaint?.(paintId);
    this.sound.playChime();
    this.showToast(`Painted in ${sw.name}`);
    saveProgress(this.progress);
    this.emitSnapshot();
  }

  private clearSlot(slot: THREE.Group): void {
    while (slot.children.length > 0) {
      const ch = slot.children.pop()!;
      ch.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).geometry.dispose();
      });
    }
  }

  public pickupShopSlot(slotId: string): void {
    if (this.heldItemSpec) return;
    let slot = this.shopItems.slots.find((s) => s.slotId === slotId && s.available);
    let fromPsk = false;
    if (!slot) {
      slot = this.pskItems.slots.find((s) => s.slotId === slotId && s.available);
      fromPsk = true;
    }
    if (!slot) return;
    this.heldItemSpec = slot.spec;
    this.heldSlotId = slotId;
    this.heldFromPsk = fromPsk;
    this.heldItemPaid = false;
    if (fromPsk) this.pskItems.setSlotAvailable(slotId, false);
    else this.shopItems.setSlotAvailable(slotId, false);
    this.clearSlot(this.fpHeldSlot);
    const heldMesh = createShopItemMesh(slot.spec);
    heldMesh.scale.setScalar(0.95);
    this.fpHeldSlot.add(heldMesh);
    this.handReach = 1.0;
    this.sound.playDoorClick();
    this.showToast(`Holding ${slot.spec.name} · Bring to checkout counter (F to pay, G to put back)`);
    this.emitSnapshot();
  }

  public putBackHeldItem(): void {
    if (!this.heldItemSpec || !this.heldSlotId) return;
    const prev = this.heldItemSpec;
    if (this.heldFromPsk) this.pskItems.setSlotAvailable(this.heldSlotId, true);
    else this.shopItems.setSlotAvailable(this.heldSlotId, true);
    this.heldItemSpec = null;
    this.heldSlotId = null;
    this.heldFromPsk = false;
    this.heldItemPaid = false;
    this.clearSlot(this.fpHeldSlot);
    this.handReach = 0.7;
    this.sound.playDoorClick();
    this.showToast(`Put ${prev.name} back inside shelf`);
    this.emitSnapshot();
  }

  private spawnWorldDroppedItem(specId: ShopItemId, x: number, z: number): void {
    const spec = SHOP_ITEMS.find((s) => s.id === specId);
    if (!spec) return;
    const mesh = createShopItemMesh(spec);
    const y = getTerrainHeight(x, z) + 0.04;
    mesh.position.set(x, y, z);
    mesh.scale.setScalar(1.35);
    this.droppedGroup.add(mesh);
    this.droppedItems.push({ id: `drop_${++this.droppedSeq}`, spec, x, y, z, mesh });
  }

  public dropHeldItem(): void {
    if (!this.heldItemSpec || !this.heldItemPaid) return;
    const spec = this.heldItemSpec;
    const dx = this.footX + Math.sin(this.footYaw) * 1.1;
    const dz = this.footZ + Math.cos(this.footYaw) * 1.1;
    this.spawnWorldDroppedItem(spec.id, dx, dz);
    this.heldItemSpec = null;
    this.heldSlotId = null;
    this.heldItemPaid = false;
    this.clearSlot(this.fpHeldSlot);
    this.handReach = 0.8;
    this.sound.playDoorClick();
    this.showToast(`Dropped ${spec.name} on the ground (F to pick up)`);
    this.emitSnapshot();
  }

  public pickupDroppedItem(dropId: string): void {
    if (this.heldItemSpec) return;
    const idx = this.droppedItems.findIndex((d) => d.id === dropId);
    if (idx < 0) return;
    const [di] = this.droppedItems.splice(idx, 1);
    this.droppedGroup.remove(di.mesh);
    this.heldItemSpec = di.spec;
    this.heldSlotId = null;
    this.heldItemPaid = true;
    this.clearSlot(this.fpHeldSlot);
    const heldMesh = createShopItemMesh(di.spec);
    heldMesh.scale.setScalar(0.95);
    this.fpHeldSlot.add(heldMesh);
    this.handReach = 1.0;
    this.sound.playDoorClick();
    this.showToast(`Carrying ${di.spec.name} · G drop · U use · F at car hood to store`);
    this.emitSnapshot();
  }

  public useHeldItem(): void {
    if (!this.heldItemSpec || !this.heldItemPaid) return;
    const spec = this.heldItemSpec;
    if (spec.thirstDelta) this.progress.thirst = Math.max(0, Math.min(100, this.progress.thirst + spec.thirstDelta));
    if (spec.hungerDelta) this.progress.hunger = Math.max(0, Math.min(100, this.progress.hunger + spec.hungerDelta));
    if (spec.stressDelta && spec.category !== 'smoke') this.progress.stress = Math.max(0, Math.min(100, this.progress.stress + spec.stressDelta));
    if (spec.healthDelta) this.progress.engineHealth = Math.min(100, this.progress.engineHealth + spec.healthDelta);
    if (spec.fuelDelta) {
      const cur = this.vehicles[this.activeVehicleIdx];
      if (cur) this.setVehicleFuel(cur.rig.id, this.getVehicleFuel(cur.rig.id) + spec.fuelDelta);
    }
    if (spec.id === 'coolant') this.engineTemp = Math.max(60, this.engineTemp - 24);
    if (spec.id === 'coffee' || spec.id === 'energy_drink') this.fatigue = Math.max(0, this.fatigue - 28);
    if (spec.id === 'beer' || spec.id === 'beer_box') {
      this.beerBuzzTimer = spec.id === 'beer_box' ? 7 : 4;
      this.showToast(spec.id === 'beer_box' ? 'Cracked open a cold beer from the 24-pack! Kippis!' : 'Cold Olut beer refreshed you! Kippis!');
    }
    if (spec.category === 'smoke') this.progress.cigaretteCount += 5;

    if (spec.category === 'drink' || spec.category === 'eat') {
      this.clearSlot(this.fpConsumeSlot);
      const animMesh = createShopItemMesh(spec);
      animMesh.scale.setScalar(0.92);
      this.fpConsumeSlot.add(animMesh);
      this.consumeKind = spec.category;
      this.consumeAnimTimer = 1.25;
      if (spec.category === 'drink') this.sound.playDrink();
      else this.sound.playEat();
    } else {
      this.sound.playChime();
    }
    this.heldItemSpec = null;
    this.heldSlotId = null;
    this.heldItemPaid = false;
    this.clearSlot(this.fpHeldSlot);
    this.showToast(`Used ${spec.name} · ${spec.effect}`);
    saveProgress(this.progress);
    this.emitSnapshot();
  }

  public stashHeldInHood(): void {
    if (!this.heldItemSpec || !this.heldItemPaid) return;
    const cur = this.vehicles[this.activeVehicleIdx];
    if (!cur) return;
    if (!this.progress.vehicleTrunk) this.progress.vehicleTrunk = {};
    const list = this.progress.vehicleTrunk[cur.rig.id] ?? [];
    if (list.length >= 10) {
      this.showToast('Car hood storage is full (max 10 items)!');
      return;
    }
    this.progress.vehicleTrunk[cur.rig.id] = [...list, this.heldItemSpec.id];
    const nm = this.heldItemSpec.name;
    this.heldItemSpec = null;
    this.heldSlotId = null;
    this.heldItemPaid = false;
    this.clearSlot(this.fpHeldSlot);
    this.sound.playDoorClick();
    this.showToast(`Stored ${nm} under ${cur.rig.name} hood`);
    saveProgress(this.progress);
    this.emitSnapshot();
  }

  public takeFromHood(index: number): void {
    if (this.heldItemSpec) {
      this.showToast('Drop (G) or stash what you are holding first!');
      return;
    }
    const cur = this.vehicles[this.activeVehicleIdx];
    if (!cur) return;
    const list = this.progress.vehicleTrunk?.[cur.rig.id] ?? [];
    if (index < 0 || index >= list.length) return;
    const specId = list[index];
    const spec = SHOP_ITEMS.find((s) => s.id === specId);
    if (!spec) return;
    const next = [...list];
    next.splice(index, 1);
    this.progress.vehicleTrunk[cur.rig.id] = next;
    this.heldItemSpec = spec;
    this.heldSlotId = null;
    this.heldItemPaid = true;
    this.clearSlot(this.fpHeldSlot);
    const heldMesh = createShopItemMesh(spec);
    heldMesh.scale.setScalar(0.95);
    this.fpHeldSlot.add(heldMesh);
    this.sound.playDoorClick();
    this.showToast(`Took ${spec.name} out of hood (G drop · U use)`);
    saveProgress(this.progress);
    this.emitSnapshot();
  }

  public buyW12Engine(): void {
    const cur = this.vehicles[this.activeVehicleIdx];
    if (!cur) return;
    if (this.progress.vehicleW12?.[cur.rig.id]) return;
    if (this.progress.money < 250) {
      this.showToast('Need 250 mk for W12 Engine (~400 HP)');
      return;
    }
    this.progress.money -= 250;
    if (!this.progress.vehicleW12) this.progress.vehicleW12 = {};
    this.progress.vehicleW12[cur.rig.id] = true;
    cur.rig.setW12?.(true);
    this.sound.playWrench();
    this.showToast(`Installed W12 Twin-Turbo (~400 HP) in ${cur.rig.name}!`);
    saveProgress(this.progress);
    this.emitSnapshot();
  }

  public buyGripTires(): void {
    const cur = this.vehicles[this.activeVehicleIdx];
    if (!cur) return;
    if (this.progress.vehicleGripTires?.[cur.rig.id]) return;
    if (this.progress.money < 50) {
      this.showToast('Need 50 mk for High-Grip Racing Tires');
      return;
    }
    this.progress.money -= 50;
    if (!this.progress.vehicleGripTires) this.progress.vehicleGripTires = {};
    this.progress.vehicleGripTires[cur.rig.id] = true;
    cur.rig.setGripTires?.(true);
    this.sound.playWrench();
    this.showToast(`Fitted High-Grip Racing Tires on ${cur.rig.name}!`);
    saveProgress(this.progress);
    this.emitSnapshot();
  }

  public buyRaceLivery(): void {
    const cur = this.vehicles[this.activeVehicleIdx];
    if (!cur) return;
    if (this.progress.vehicleRaceLivery?.[cur.rig.id]) return;
    if (this.progress.money < 50) {
      this.showToast('Need 50 mk for Special Racing Pattern');
      return;
    }
    this.progress.money -= 50;
    if (!this.progress.vehicleRaceLivery) this.progress.vehicleRaceLivery = {};
    this.progress.vehicleRaceLivery[cur.rig.id] = true;
    cur.rig.setRaceLivery?.(true);
    this.sound.playWrench();
    this.showToast(`Applied Special Racing Pattern #74 to ${cur.rig.name}!`);
    saveProgress(this.progress);
    this.emitSnapshot();
  }

  public buyGtWheels(): void {
    const cur = this.vehicles[this.activeVehicleIdx];
    if (!cur || cur.planeRig) return;
    if (this.progress.vehicleGtWheels?.[cur.rig.id]) return;
    if (this.progress.money < 120) {
      this.showToast('Need 120 mk for GT Alloy Wheels');
      return;
    }
    this.progress.money -= 120;
    if (!this.progress.vehicleGtWheels) this.progress.vehicleGtWheels = {};
    this.progress.vehicleGtWheels[cur.rig.id] = true;
    cur.rig.setGtWheels?.(true);
    this.sound.playWrench();
    this.showToast(`Fitted Gold GT Alloy Wheels on ${cur.rig.name}!`);
    saveProgress(this.progress);
    this.emitSnapshot();
  }

  public buyGtSteering(): void {
    const cur = this.vehicles[this.activeVehicleIdx];
    if (!cur || cur.planeRig) return;
    if (this.progress.vehicleGtSteering?.[cur.rig.id]) return;
    if (this.progress.money < 65) {
      this.showToast('Need 65 mk for GT Sport Steering Wheel');
      return;
    }
    this.progress.money -= 65;
    if (!this.progress.vehicleGtSteering) this.progress.vehicleGtSteering = {};
    this.progress.vehicleGtSteering[cur.rig.id] = true;
    cur.rig.setGtSteering?.(true);
    this.sound.playWrench();
    this.showToast(`Installed GT Sport Steering Wheel in ${cur.rig.name}!`);
    saveProgress(this.progress);
    this.emitSnapshot();
  }

  public buyGtSkin(): void {
    const cur = this.vehicles[this.activeVehicleIdx];
    if (!cur || cur.planeRig) return;
    if (this.progress.vehicleGtSkin?.[cur.rig.id]) return;
    if (this.progress.money < 95) {
      this.showToast('Need 95 mk for GT Sport Skin & Wing');
      return;
    }
    this.progress.money -= 95;
    if (!this.progress.vehicleGtSkin) this.progress.vehicleGtSkin = {};
    this.progress.vehicleGtSkin[cur.rig.id] = true;
    cur.rig.setGtSkin?.(true);
    this.sound.playWrench();
    this.showToast(`Applied GT Sport Skin & Wing to ${cur.rig.name}!`);
    saveProgress(this.progress);
    this.emitSnapshot();
  }

  public startSpeedwayRace(): void {
    if (!this.inCar || this.raceState.active) return;
    const cur = this.vehicles[this.activeVehicleIdx];
    const startAng = -Math.PI * 0.5;
    const sf = getRaceTrackPoint(startAng);
    cur.x = sf.x - sf.tx * 2;
    cur.z = sf.z - sf.tz * 2;
    cur.y = RACE_TRACK.baseY + 0.16;
    cur.heading = Math.atan2(sf.tx, sf.tz);
    cur.vx = 0;
    cur.vz = 0;
    this.racePlayerAngle = startAng;
    this.racePlayerProgress = 0;
    this.raceNpcs.forEach((npc, idx) => {
      npc.angle = startAng - 0.015 * (idx + 1);
      npc.progressRad = 0;
      npc.speedRad = 0.24 + idx * 0.018;
      npc.laneOffset = -5.2 + idx * 5.2;
    });
    this.raceState = {
      active: true,
      countdown: 3.0,
      lap: 1,
      totalLaps: 2,
      position: 1,
      totalRacers: 4,
      elapsed: 0,
      lastResult: null,
    };
    this.sound.playHorn(1.2);
    this.showToast('Speedway 2-Lap Race starting! Win 450 mk!');
    this.emitSnapshot();
  }

  private updateSpeedwayRacers(dt: number): void {
    const frozen = this.raceState.active && this.raceState.countdown > 0;
    if (this.raceState.active) {
      if (this.raceState.countdown > 0) {
        this.raceState.countdown = Math.max(0, this.raceState.countdown - dt);
        if (this.raceState.countdown === 0) {
          this.sound.playHorn(1.55);
          this.showToast('GO! Race 2 Laps!');
        }
      } else {
        this.raceState.elapsed += dt;
        const cur = this.vehicles[this.activeVehicleIdx];
        const ang = Math.atan2((cur.z - RACE_TRACK.cz) / RACE_TRACK.rz, (cur.x - RACE_TRACK.cx) / RACE_TRACK.rx);
        let dAng = ang - this.racePlayerAngle;
        if (dAng < -Math.PI) dAng += Math.PI * 2;
        if (dAng > Math.PI) dAng -= Math.PI * 2;
        this.racePlayerAngle = ang;
        this.racePlayerProgress += dAng;
        this.raceState.lap = Math.max(1, Math.min(this.raceState.totalLaps, Math.floor(this.racePlayerProgress / (Math.PI * 2)) + 1));

        let ahead = 0;
        for (const npc of this.raceNpcs) {
          if (npc.progressRad > this.racePlayerProgress) ahead++;
        }
        this.raceState.position = ahead + 1;

        if (this.racePlayerProgress >= Math.PI * 2 * this.raceState.totalLaps) {
          const pos = this.raceState.position;
          const prize = pos === 1 ? 450 : pos === 2 ? 180 : pos === 3 ? 80 : 25;
          this.progress.money += prize;
          this.raceState.active = false;
          this.raceState.lastResult = `Finished #${pos}/4 · +${prize} mk!`;
          this.sound.playChime();
          this.showToast(`Speedway Race finished #${pos}/4! Prize: +${prize} mk!`);
          saveProgress(this.progress);
          this.emitSnapshot();
        }
      }
    }

    for (let i = 0; i < this.raceNpcs.length; i++) {
      const npc = this.raceNpcs[i];
      if (!frozen) {
        if (npc.spinTimer > 0) {
          // Speedway car accident / spinout recovery!
          npc.spinTimer = Math.max(0, npc.spinTimer - dt);
          npc.spinAngle += dt * 5.2 * (npc.spinTimer / 2.5);
          npc.smokeTimer -= dt;
          if (npc.smokeTimer <= 0) {
            npc.smokeTimer = 0.14;
            this.spawnDust(npc.x, RACE_TRACK.baseY + 1.1, npc.z, (Math.random() - 0.5) * 1.4, 2.2, (Math.random() - 0.5) * 1.4, 0.78);
          }
          const delta = npc.speedRad * 0.25 * dt;
          npc.angle = (npc.angle + delta) % (Math.PI * 2);
          if (this.raceState.active) npc.progressRad += delta;
        } else {
          npc.spinAngle = THREE.MathUtils.damp(npc.spinAngle, 0, 5, dt);
          const delta = npc.speedRad * dt;
          npc.angle = (npc.angle + delta) % (Math.PI * 2);
          if (this.raceState.active) npc.progressRad += delta;
          // Occasional dramatic Speedway racing accident!
          if (Math.random() < 0.00055) {
            npc.spinTimer = 2.8;
            this.sound.playCrash(0.55);
            this.spawnDust(npc.x, RACE_TRACK.baseY + 0.9, npc.z, (Math.random() - 0.5) * 3, 2.4, (Math.random() - 0.5) * 3, 1.1);
            if (Math.hypot(this.vehicles[this.activeVehicleIdx].x - npc.x, this.vehicles[this.activeVehicleIdx].z - npc.z) < 280) {
              this.setSubtitle('Speedway Announcer', 'Crash on the oval! Car spinning out in smoke!', 4.0);
            }
          }
        }
      }
      const pt = getRaceTrackPoint(npc.angle);
      const nx = -pt.tz;
      const nz = pt.tx;
      const wobble = npc.spinTimer > 0 ? Math.sin(this.elapsed * 9 + i) * 3.8 : 0;
      npc.x = pt.x + nx * (npc.laneOffset + wobble);
      npc.z = pt.z + nz * (npc.laneOffset + wobble);
      npc.heading = Math.atan2(pt.tx, pt.tz) + npc.spinAngle;
      npc.mesh.position.set(npc.x, RACE_TRACK.baseY + 0.16, npc.z);
      npc.mesh.rotation.y = npc.heading;
    }
    // Check NPC-to-NPC bumper collisions causing spinouts
    for (let i = 0; i < this.raceNpcs.length; i++) {
      for (let j = i + 1; j < this.raceNpcs.length; j++) {
        const a = this.raceNpcs[i];
        const b = this.raceNpcs[j];
        if (Math.hypot(a.x - b.x, a.z - b.z) < 3.6 && a.spinTimer <= 0 && b.spinTimer <= 0) {
          a.spinTimer = 2.0;
          b.spinTimer = 1.6;
          this.spawnDust((a.x + b.x) * 0.5, RACE_TRACK.baseY + 0.9, (a.z + b.z) * 0.5, 0, 2.1, 0, 0.95);
        }
      }
    }
  }

  public payHeldItem(): void {
    const spec = this.heldItemSpec;
    const slotId = this.heldSlotId;
    const fromPsk = this.heldFromPsk;
    if (!spec || !slotId) return;
    if (this.progress.money < spec.price) {
      this.showToast(`Need ${spec.price} mk for ${spec.name}`);
      this.setSubtitle(fromPsk ? 'PSK Clerk' : 'Teimo', `Sorry friend, ${spec.name} is ${spec.price} mk!`, 4.5);
      return;
    }
    this.progress.money -= spec.price;
    if (spec.thirstDelta) this.progress.thirst = Math.max(0, Math.min(100, this.progress.thirst + spec.thirstDelta));
    if (spec.hungerDelta) this.progress.hunger = Math.max(0, Math.min(100, this.progress.hunger + spec.hungerDelta));
    if (spec.stressDelta && spec.category !== 'smoke') this.progress.stress = Math.max(0, Math.min(100, this.progress.stress + spec.stressDelta));
    if (spec.healthDelta) this.progress.engineHealth = Math.min(100, this.progress.engineHealth + spec.healthDelta);
    if (spec.fuelDelta) {
      const cur = this.vehicles[this.activeVehicleIdx];
      if (cur) this.setVehicleFuel(cur.rig.id, this.getVehicleFuel(cur.rig.id) + spec.fuelDelta);
    }
    if (spec.id === 'coolant') this.engineTemp = Math.max(60, this.engineTemp - 24);
    if (spec.category === 'smoke') this.progress.cigaretteCount += 5;

    this.heldItemSpec = null;
    this.heldSlotId = null;
    this.heldFromPsk = false;
    this.clearSlot(this.fpHeldSlot);

    // Restock shelf copy shortly after checkout so store stays stocked
    window.setTimeout(() => {
      if (!this.disposed) {
        if (fromPsk) this.pskItems.setSlotAvailable(slotId, true);
        else this.shopItems.setSlotAvailable(slotId, true);
      }
    }, 6500);

    // Trigger authentic Drinking / Eating first-person animation + slurp/crunch audio!
    if (spec.category === 'drink' || spec.category === 'eat') {
      this.clearSlot(this.fpConsumeSlot);
      const animMesh = createShopItemMesh(spec);
      animMesh.scale.setScalar(0.92);
      this.fpConsumeSlot.add(animMesh);
      this.consumeKind = spec.category;
      this.consumeAnimTimer = 1.25;
      if (spec.category === 'drink') this.sound.playDrink();
      else this.sound.playEat();
    } else {
      this.sound.playChime();
    }

    this.setSubtitle(fromPsk ? 'PSK Clerk' : 'Teimo', `Kiitos! Enjoy your ${spec.name.toLowerCase()}!`, 5.0);
    this.showToast(`Bought ${spec.name} (-${spec.price} mk) · ${spec.effect}`);
    saveProgress(this.progress);
    this.emitSnapshot();
  }

  public submitPaperOrder(opts: {
    fuel?: boolean;
    repair?: boolean;
    parts?: PartId[];
  }): void {
    const cur = this.vehicles[this.activeVehicleIdx];
    const curFuel = this.getVehicleFuel(cur.rig.id);
    const fuelCost = opts.fuel ? Math.max(0, Math.round((100 - curFuel) * 1.1)) : 0;
    const repairCost = opts.repair && this.progress.engineHealth < 100 ? Math.max(40, Math.round((100 - this.progress.engineHealth) * 2.2)) : 0;
    const partSpecs = (opts.parts ?? [])
      .filter((id) => !this.progress.ownedParts.includes(id))
      .map((id) => CAR_PARTS.find((p) => p.id === id)!)
      .filter(Boolean);
    const partsCost = partSpecs.reduce((sum, p) => sum + p.price, 0);
    const total = fuelCost + repairCost + partsCost;

    if (total === 0) {
      this.showToast('Check at least one box on the paper sheet first');
      return;
    }
    if (this.progress.money < total) {
      this.showToast(`Order total is ${total} mk — not enough funds`);
      return;
    }

    this.progress.money -= total;
    if (opts.fuel && fuelCost > 0) this.setVehicleFuel(cur.rig.id, 100);
    if (opts.repair && repairCost > 0) this.progress.engineHealth = 100;
    if (partSpecs.length > 0) {
      const ids = partSpecs.map((p) => p.id);
      this.progress.ownedParts = [...this.progress.ownedParts, ...ids];
      this.progress.installedParts = [...this.progress.installedParts, ...ids];
      this.vehicles[0].rig.setInstalledParts?.(this.progress.installedParts);
      this.sound.playWrench();
    } else {
      this.sound.playChime();
    }
    this.teimoLine = 'Order signed and stamped! Kiitos paljon!';
    this.teimoTimer = 5.5;
    this.showToast(`Paper order paid (-${total} mk)`);
    saveProgress(this.progress);
    this.emitSnapshot();
  }

  public acceptJob(jobId: string): void {
    const job = DELIVERY_JOBS.find((j) => j.id === jobId);
    if (!job) return;
    this.activeJob = job;
    this.sound.playChime();
    this.showToast(`Delivery set: ${job.destinationName} (+${job.reward} mk)`);
    this.modalOpen = null;
    this.onOpenModal(null);
    this.emitSnapshot();
  }

  private completeActiveJob(): void {
    if (!this.activeJob) return;
    const reward = this.activeJob.reward;
    const name = this.activeJob.title;
    this.progress.money += reward;
    this.progress.stress = Math.max(0, this.progress.stress - 15);
    if (!this.progress.completedJobs.includes(this.activeJob.id)) {
      this.progress.completedJobs = [...this.progress.completedJobs, this.activeJob.id];
    }
    this.activeJob = null;
    this.beaconGroup.visible = false;
    this.sound.playChime();
    this.showToast(`Delivered ${name} · +${reward} mk`);
    saveProgress(this.progress);
    this.emitSnapshot();
  }

  private showToast(msg: string): void {
    this.notification = msg;
    this.notificationTimer = 3.2;
  }

  private emitSnapshot(): void {
    const cur = this.vehicles[this.activeVehicleIdx];
    const px = this.ridingWith === 'taxi' ? this.taxiX : this.ridingWith === 'fittan' ? this.fittanX : this.inBoat ? this.boatX : this.inCar ? cur.x : this.footX;
    const pz = this.ridingWith === 'taxi' ? this.taxiZ : this.ridingWith === 'fittan' ? this.fittanZ : this.inBoat ? this.boatZ : this.inCar ? cur.z : this.footZ;
    const speedKmh = this.ridingWith
      ? 48
      : this.inBoat
      ? Math.round(Math.hypot(this.boatVx, this.boatVz) * 3.6)
      : this.inCar ? Math.round((cur.planeRig ? cur.flightSpeedMs : Math.hypot(cur.vx, cur.vz)) * 3.6) : 0;

    const aglGround = isOnAirportPad(cur.x, cur.z, 18)?.baseY ?? Math.max(WATER_LEVEL, getTerrainHeight(cur.x, cur.z));
    const flight: FlightState = {
      isPlane: Boolean(this.inCar && cur.planeRig),
      iasKnots: Math.round(cur.flightSpeedMs * 1.94384),
      altM: Math.round(cur.y),
      aglM: Math.max(0, Math.round(cur.y - aglGround)),
      vsiMs: Math.round(cur.vy * 10) / 10,
      headingDeg: Math.round((((cur.heading * 180) / Math.PI) % 360 + 360) % 360),
      throttle: cur.throttle,
      pitchDeg: Math.round((cur.pitch * 180) / Math.PI),
      rollDeg: Math.round((cur.roll * 180) / Math.PI),
      flaps: cur.flaps,
      gearDown: cur.gearDown,
      hasRetractableGear: Boolean(cur.planeRig?.aero.hasRetractableGear),
      onGround: cur.onGround,
      stalling: cur.stalling,
      brakes: cur.brakes,
      lastLanding: cur.lastLanding,
    };

    this.onSnapshot({
      started: this.started,
      inCar: this.inCar,
      inBoat: this.inBoat,
      ridingWith: this.ridingWith,
      hitchhiking: this.hitchhiking,
      isDead: this.isDead,
      deathCause: this.deathCause,
      currentVehicleId: this.inBoat ? 'boat' : cur.rig.id,
      currentVehicleName: this.ridingWith === 'fittan' ? 'Drunk Fittan (Passenger)' : this.ridingWith === 'taxi' ? 'Kesäjärvi Taxi (Passenger)' : this.inBoat ? 'Terhi 410 Boat' : cur.rig.name,
      currentVehicleKind: cur.rig.kind,
      speedKmh,
      rpmNorm: this.rpmNorm,
      gear: this.inBoat ? 'F' : this.ridingWith ? 'D' : this.gear,
      fuel: Math.round(this.getVehicleFuel(cur.rig.id)),
      engineTemp: Math.round(this.engineTemp),
      engineHealth: this.progress.engineHealth,
      thirst: Math.round(this.progress.thirst),
      hunger: Math.round(this.progress.hunger),
      stress: Math.round(this.progress.stress),
      cigaretteCount: this.progress.cigaretteCount,
      money: Math.round(this.progress.money),
      headlights: this.headlights,
      hoodOpen: this.hoodOpen,
      surface: this.inBoat ? 'water' : getSurfaceAt(px, pz),
      locationName: getNearestLocationName(px, pz),
      odometerKm: Math.round(this.progress.odometerKm * 10) / 10,
      timeHours: this.timeHours,
      dayCycleRunning: this.dayCycleRunning,
      timeOfDay: this.getTimeOfDayBucket(),
      weather: this.weather,
      season: this.season,
      weatherAuto: this.weatherAuto,
      cameraMode: this.cameraMode,
      graphicsPreset: this.graphicsPreset,
      muted: this.muted,
      prompt: this.getCurrentPrompt(),
      activeJob: this.activeJob,
      distanceToJob: this.activeJob ? Math.round(Math.hypot(px - this.activeJob.x, pz - this.activeJob.z)) : null,
      ownedParts: this.progress.ownedParts,
      installedParts: this.progress.installedParts,
      satsumaParts: this.progress.satsumaParts,
      inventoryParts: this.progress.inventoryParts,
      satsumaSkinEnabled: this.satsumaSkinEnabled,
      satsumaSkinUrl: this.satsumaSkinUrl,
      satsumaSkinName: this.satsumaSkinName,
      paintId: this.progress.paintId,
      completedJobs: this.progress.completedJobs,
      notification: this.notification,
      teimoLine: this.teimoLine,
      subtitle: this.subtitle,
      playerX: px,
      playerZ: pz,
      playerHeading: this.ridingWith === 'taxi' ? this.taxiHeading : this.ridingWith === 'fittan' ? this.fittanHeading : this.inBoat ? this.boatHeading : this.inCar ? cur.heading : this.footYaw,
      vehicles: this.vehicles
        .filter((vs) => vs.rig.id !== 'f1_secret' || this.progress.discoveredF1)
        .map((vs) => ({
          id: vs.rig.id,
          name: vs.rig.name,
          kind: vs.rig.kind,
          x: vs.x,
          z: vs.z,
          heading: vs.heading,
          isCurrent: !this.inBoat && !this.ridingWith && vs.rig.id === cur.rig.id,
        })),
      boatPos: { x: this.boatX, z: this.boatZ, heading: this.boatHeading },
      fittanPos: { x: this.fittanX, z: this.fittanZ, heading: this.fittanHeading },
      taxiPos: { x: this.taxiX, z: this.taxiZ, heading: this.taxiHeading },
      highwayTruckPos: { x: this.truckX, z: this.truckZ, heading: this.truckHeading },
      grandmaPos: { x: GRANDMA_POS.x, z: GRANDMA_POS.z },
      aiCars: this.aiCars.map((c) => ({ x: c.x, z: c.z, heading: c.heading })),
      damageFlash: this.damageFlash,
      insideShop: !this.inCar && !this.inBoat && isInsideShop(this.footX, this.footZ),
      insidePSK: !this.inCar && !this.inBoat && isInsidePSK(this.footX, this.footZ),
      radioActive: this.radioActive,
      carRadioOn: this.carRadioOn,
      discoveredF1: this.progress.discoveredF1,
      heldItem: this.heldItemSpec,
      heldItemPaid: this.heldItemPaid,
      vehicleW12: Boolean(this.progress.vehicleW12?.[cur.rig.id]),
      vehicleGripTires: Boolean(this.progress.vehicleGripTires?.[cur.rig.id]),
      vehicleRaceLivery: Boolean(this.progress.vehicleRaceLivery?.[cur.rig.id]),
      vehicleGtWheels: Boolean(this.progress.vehicleGtWheels?.[cur.rig.id]),
      vehicleGtSteering: Boolean(this.progress.vehicleGtSteering?.[cur.rig.id]),
      vehicleGtSkin: Boolean(this.progress.vehicleGtSkin?.[cur.rig.id]),
      trunkItems: this.progress.vehicleTrunk?.[cur.rig.id] ?? [],
      race: { ...this.raceState },
      flight,
      boxing: { ...this.boxingState },
      police: {
        wanted: this.policeUnit.wanted,
        fineAmount: this.policeUnit.fineAmount,
        distanceM: Math.round(Math.hypot(px - this.policeUnit.x, pz - this.policeUnit.z)),
        reason: this.policeUnit.reason,
      },
      zone: this.zone,
      musicTrack: this.musicTrack,
      inBoxingStudio: !this.inCar && !this.inBoat && isInsideBoxingStudio(this.footX, this.footZ),
      inApartment: !this.inCar && !this.inBoat && isInsideApartment(this.footX, this.footZ),
      inPubNappo: !this.inCar && !this.inBoat && isInsidePubNappo(this.footX, this.footZ),
      fatigue: Math.round(this.fatigue),
      sleeping: this.sleeping,
      fps: this.currentFps,
      fpsMode: this.fpsMode,
      hasSave: hasSavedGame(),
      saveSummary: `${Math.round(this.progress.money)} mk · ${(Math.round(this.progress.odometerKm * 10) / 10).toFixed(1)} km`,
      settings: { ...this.settings },
      pointerLocked: this.pointerLocked,
      isFullscreen: this.isFullscreen,
      raceNpcPos: this.raceNpcs.map((n) => ({ x: n.x, z: n.z, heading: n.heading })),
      droppedItemsPos: this.droppedItems.map((d) => ({ x: d.x, z: d.z })),
      airborne: Boolean(this.inCar && !cur.planeRig && cur.airborne),
      webglLost: this.webglLost,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    window.removeEventListener('resize', this.onResizeBound);
    const canvas = this.renderer.domElement;
    canvas.removeEventListener('pointerdown', this.onPointerDownBound);
    window.removeEventListener('pointermove', this.onPointerMoveBound);
    window.removeEventListener('pointerup', this.onPointerUpBound);
    canvas.removeEventListener('webglcontextlost', this.onContextLostBound);
    canvas.removeEventListener('webglcontextrestored', this.onContextRestoredBound);
    document.removeEventListener('pointerlockchange', this.onPointerLockChangeBound);
    document.removeEventListener('fullscreenchange', this.onFullscreenChangeBound);

    this.sound.dispose();
    this.buildings.dispose();
    this.airports.dispose();
    this.destinations.dispose();
    this.highway.dispose();
    this.foliage.dispose();
    this.npcs.dispose();
    this.shopItems.dispose();
    this.pskItems.dispose();
    this.texPack.dispose();
    this.envTexture?.dispose();
    this.renderer.dispose();
    if (canvas.parentElement === this.container) this.container.removeChild(canvas);
  }
}
