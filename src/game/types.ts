export type TimeOfDay = 'morning' | 'noon' | 'golden' | 'night';
export type CameraMode = 'chase' | 'cockpit' | 'orbit';
export type GraphicsPreset = 'low' | 'balanced' | 'ultra';
export type FpsMode = 'vsync' | '60' | '120' | 'max';
export type MaxFpsOption = 0 | 30 | 45 | 60 | 90 | 120;
export interface GameSettings {
  vsyncEnabled: boolean;
  maxFps: MaxFpsOption;
  graphicsPreset: GraphicsPreset;
  resolutionScale: number;
  shadowsEnabled: boolean;
  mouseSensitivity: number;
}
export type WeatherMode = 'clear' | 'normal_rain' | 'foggy_rain' | 'heavy_rain' | 'windstorm' | 'snow';
export type SeasonMode = 'summer' | 'winter';
export type ActiveModal = null | 'shop' | 'repair' | 'garage' | 'mailbox' | 'map' | 'psk' | 'satsuma' | 'hood' | 'boxing' | 'ticket' | 'pub' | 'pause' | 'settings';
export type DestinationZone = 'finland' | 'mecca' | 'dubai';
export type MusicTrackId = 'off' | 'folk' | 'synth' | 'chill' | 'desert';
export type SurfaceType = 'asphalt' | 'gravel' | 'grass' | 'sand' | 'forest' | 'water' | 'tile';

export type VehicleKind =
  | 'kallio'
  | 'hayosiko'
  | 'ferndale'
  | 'moped'
  | 'rusty'
  | 'satsuma'
  | 'truck'
  | 'f1'
  | 'ruscko'
  | 'svoboda'
  | 'tractor'
  | 'corris'
  | 'manta'
  | 'pickup'
  | 'cabrio'
  | 'hatch'
  | 'cessna'
  | 'cub'
  | 'extra'
  | 'biplane'
  | 'jet';

export function isPlaneKind(kind: VehicleKind): boolean {
  return kind === 'cessna' || kind === 'cub' || kind === 'extra' || kind === 'biplane' || kind === 'jet';
}

export interface VehicleMapInfo {
  id: string;
  name: string;
  kind: VehicleKind;
  x: number;
  z: number;
  heading: number;
  isCurrent: boolean;
}

export type PartId = 'rally_tires' | 'twin_carb' | 'sport_exhaust' | 'turbo_kit' | 'roof_rack' | 'rally_lights';

export interface CarPartSpec {
  id: PartId;
  name: string;
  price: number;
  summary: string;
  category: 'engine' | 'handling' | 'exterior';
}

export const CAR_PARTS: CarPartSpec[] = [
  { id: 'rally_tires', name: 'Gravel Rally Tires', price: 240, summary: 'High grip on dirt paths and faster cornering', category: 'handling' },
  { id: 'twin_carb', name: 'Twin Carburetor', price: 380, summary: '+22% acceleration and smoother throttle response', category: 'engine' },
  { id: 'sport_exhaust', name: 'Sport Exhaust Pipe', price: 290, summary: 'Deeper exhaust note and +14 km/h top speed', category: 'engine' },
  { id: 'turbo_kit', name: '1970s Turbo Kit', price: 680, summary: '+35% power and crisp high-RPM pull', category: 'engine' },
  { id: 'roof_rack', name: 'Timber Roof Rack', price: 150, summary: 'Utility rack mounted on the hatchback roof', category: 'exterior' },
  { id: 'rally_lights', name: 'Front Rally Lamps', price: 210, summary: 'Twin amber fog lamps for night highway runs', category: 'exterior' },
];

export type SatsumaPartId =
  | 'battery'
  | 'radiator'
  | 'alternator'
  | 'carburetor'
  | 'exhaust'
  | 'spark_plugs'
  | 'rally_wheels'
  | 'turbo_charger';

export interface SatsumaPartSpec {
  id: SatsumaPartId;
  name: string;
  price: number;
  source: 'teimo' | 'psk' | 'both';
  summary: string;
  color: string;
}

export const SATSUMA_PARTS: SatsumaPartSpec[] = [
  { id: 'battery', name: '12V Battery', price: 140, source: 'teimo', summary: 'Required to crank and start Satsuma', color: '#242930' },
  { id: 'spark_plugs', name: 'Spark Plug Set', price: 85, source: 'teimo', summary: 'Clean ignition and crisp throttle', color: '#d8dde2' },
  { id: 'alternator', name: 'Alternator Unit', price: 165, source: 'psk', summary: 'Keeps electrical & lights steady', color: '#8f98a2' },
  { id: 'radiator', name: 'Brass Radiator', price: 210, source: 'psk', summary: 'Stops engine overheating at high speed', color: '#b47b3c' },
  { id: 'carburetor', name: 'Dual-Barrel Carb', price: 260, source: 'psk', summary: '+24% horsepower & smoother idle', color: '#a8b0b8' },
  { id: 'exhaust', name: 'Steel Exhaust Pipe', price: 190, source: 'both', summary: '+16 km/h top speed & rally rasp', color: '#6b7075' },
  { id: 'rally_wheels', name: 'Alloy Rally Wheels', price: 240, source: 'psk', summary: 'Better dirt grip & crisp stance', color: '#d2b24a' },
  { id: 'turbo_charger', name: 'GT Turbocharger', price: 490, source: 'psk', summary: '+38% boost for highway screaming', color: '#c43e2d' },
];

export interface PaintSwatch {
  id: string;
  name: string;
  hex: string;
  price: number;
}

export const PAINT_SWATCHES: PaintSwatch[] = [
  { id: 'ochre', name: 'Nordic Ochre', hex: '#c85a32', price: 0 },
  { id: 'cobalt', name: 'Lake Cobalt', hex: '#2a5f8f', price: 120 },
  { id: 'sunburst', name: 'Summer Yellow', hex: '#d8a629', price: 120 },
  { id: 'pine', name: 'Forest Pine', hex: '#2f6448', price: 120 },
  { id: 'cream', name: 'Birch Cream', hex: '#d8d0bc', price: 120 },
  { id: 'maroon', name: 'Sauna Crimson', hex: '#7f2428', price: 140 },
];

export interface DeliveryJob {
  id: string;
  title: string;
  description: string;
  destinationId: string;
  destinationName: string;
  reward: number;
  x: number;
  z: number;
}

export const DELIVERY_JOBS: DeliveryJob[] = [
  {
    id: 'sauna_wood',
    title: 'Sauna Birch Wood',
    description: 'Drop firewood bundles at the Lakeside Sauna dock.',
    destinationId: 'sauna',
    destinationName: 'Lakeside Sauna',
    reward: 210,
    x: -360,
    z: -195,
  },
  {
    id: 'grandma_coffee',
    title: "Grandma's Coffee Tin",
    description: "Bring fresh coffee and bread to Mummo's Cottage porch.",
    destinationId: 'grandma',
    destinationName: "Grandma's Cottage",
    reward: 195,
    x: 840,
    z: -420,
  },
  {
    id: 'psk_crates',
    title: 'PSK Highway Delivery',
    description: 'Haul store crates up to the big PSK Supermarket.',
    destinationId: 'psk',
    destinationName: 'PSK Supermarket',
    reward: 280,
    x: 0,
    z: -1240,
  },
  {
    id: 'apt_mail',
    title: 'Apartment Post Sack',
    description: 'Deliver letters to the Highway Apartment Blocks.',
    destinationId: 'apartments',
    destinationName: 'Peräjärvi Apartments',
    reward: 290,
    x: -1520,
    z: -180,
  },
  {
    id: 'farm_parts',
    title: 'Tractor Alternator',
    description: 'Take a spare part box north to the Yellow Farmhouse.',
    destinationId: 'farm',
    destinationName: 'North Farmhouse',
    reward: 270,
    x: -140,
    z: -920,
  },
  {
    id: 'east_quarry',
    title: 'Quarry Oil Drums',
    description: 'Take the East sun-ray highway out to the Quarry.',
    destinationId: 'quarry',
    destinationName: 'East Quarry Depot',
    reward: 460,
    x: 2980,
    z: -160,
  },
  {
    id: 'north_outpost',
    title: 'Forest Rally Crate',
    description: 'Take the North sun-ray highway to the Ridge Outpost.',
    destinationId: 'north_outpost',
    destinationName: 'North Ridge Outpost',
    reward: 500,
    x: 220,
    z: -2220,
  },
];

export type ShopItemId =
  | 'coffee'
  | 'milk'
  | 'beer'
  | 'beer_box'
  | 'soda_pack'
  | 'sparkling_water'
  | 'energy_drink'
  | 'sausage'
  | 'bread'
  | 'chips'
  | 'pulla'
  | 'pea_soup'
  | 'chocolate'
  | 'salmon_can'
  | 'cigarettes'
  | 'motor_oil'
  | 'coolant'
  | 'brake_fluid'
  | 'spark_cleaner'
  | 'washer_fluid'
  | 'wax_bottle'
  | 'jerry_can';

export interface ShopItemSpec {
  id: ShopItemId;
  name: string;
  price: number;
  effect: string;
  category: 'drink' | 'eat' | 'smoke' | 'auto';
  color: string;
  accent: string;
  hungerDelta?: number;
  thirstDelta?: number;
  stressDelta?: number;
  healthDelta?: number;
  fuelDelta?: number;
}

export const SHOP_ITEMS: ShopItemSpec[] = [
  { id: 'coffee', name: 'Hot Coffee', price: 25, effect: '+35% thirst, -22% stress', category: 'drink', color: '#f2ece0', accent: '#4e2f1d', thirstDelta: 35, stressDelta: -22 },
  { id: 'milk', name: 'Fresh Milk Carton', price: 22, effect: '+45% thirst, +12% hunger', category: 'drink', color: '#e9f0f5', accent: '#2c6aa0', thirstDelta: 45, hungerDelta: 12 },
  { id: 'beer', name: 'Olut Beer Bottle', price: 14, effect: '+28% thirst, -24% stress', category: 'drink', color: '#6b3e19', accent: '#e8c456', thirstDelta: 28, stressDelta: -24 },
  { id: 'beer_box', name: 'Beer Box (24-Pack)', price: 165, effect: '+80% thirst, -55% stress', category: 'drink', color: '#1b4f8c', accent: '#e5a93c', thirstDelta: 80, stressDelta: -55 },
  { id: 'soda_pack', name: 'Kola Six-Pack', price: 45, effect: '+65% thirst, -18% stress', category: 'drink', color: '#285f99', accent: '#e6ecf2', thirstDelta: 65, stressDelta: -18 },
  { id: 'sparkling_water', name: 'Vichy Mineral Water', price: 18, effect: '+42% thirst, -8% stress', category: 'drink', color: '#b7dce8', accent: '#1d5b7a', thirstDelta: 42, stressDelta: -8 },
  { id: 'energy_drink', name: 'ES Energy Can', price: 28, effect: '+38% thirst, -26% stress', category: 'drink', color: '#1b2836', accent: '#75e62f', thirstDelta: 38, stressDelta: -26 },
  { id: 'sausage', name: 'Makkara Sausages', price: 35, effect: '+48% hunger, -10% stress', category: 'eat', color: '#b83b2e', accent: '#e8d7a8', hungerDelta: 48, stressDelta: -10 },
  { id: 'bread', name: 'Rye Bread Loaf', price: 24, effect: '+36% hunger, -6% stress', category: 'eat', color: '#6b4a2b', accent: '#d8b77e', hungerDelta: 36, stressDelta: -6 },
  { id: 'chips', name: 'Potato Chips Bag', price: 20, effect: '+26% hunger, -14% stress', category: 'eat', color: '#d49a22', accent: '#b83028', hungerDelta: 26, stressDelta: -14 },
  { id: 'pulla', name: 'Cinnamon Pulla Box', price: 32, effect: '+40% hunger, -20% stress', category: 'eat', color: '#e6c591', accent: '#754120', hungerDelta: 40, stressDelta: -20 },
  { id: 'pea_soup', name: 'Hernekeitto Soup Can', price: 26, effect: '+52% hunger, +15% thirst', category: 'eat', color: '#3b7338', accent: '#f3ebd8', hungerDelta: 52, thirstDelta: 15 },
  { id: 'chocolate', name: 'Nordic Chocolate Bar', price: 19, effect: '+22% hunger, -24% stress', category: 'eat', color: '#1f497d', accent: '#e6c15a', hungerDelta: 22, stressDelta: -24 },
  { id: 'salmon_can', name: 'Smoked Salmon Tin', price: 38, effect: '+46% hunger, -12% stress', category: 'eat', color: '#d97652', accent: '#253340', hungerDelta: 46, stressDelta: -12 },
  { id: 'cigarettes', name: 'Koskenpoika Pack', price: 30, effect: '+5 smokes (-28% stress ea.)', category: 'smoke', color: '#c43b2a', accent: '#f3ebd8', stressDelta: -28 },
  { id: 'motor_oil', name: 'Motor Oil (4L)', price: 65, effect: '+28% engine health', category: 'auto', color: '#d4a124', accent: '#1e2428', healthDelta: 28 },
  { id: 'coolant', name: 'Coolant Bottle', price: 55, effect: 'Cools engine & +14% health', category: 'auto', color: '#1e88a8', accent: '#e8f4f8', healthDelta: 14 },
  { id: 'brake_fluid', name: 'DOT-4 Brake Fluid', price: 48, effect: '+16% health & steady brakes', category: 'auto', color: '#2b2d30', accent: '#e04f3e', healthDelta: 16 },
  { id: 'spark_cleaner', name: 'Carb & Spark Spray', price: 42, effect: '+15% health, -8% stress', category: 'auto', color: '#c9382b', accent: '#f4f0e8', healthDelta: 15, stressDelta: -8 },
  { id: 'washer_fluid', name: 'Winter Washer Fluid', price: 30, effect: 'De-ices & +8% health', category: 'auto', color: '#2f95c7', accent: '#dbeff8', healthDelta: 8 },
  { id: 'wax_bottle', name: 'Nordic Car Wax', price: 52, effect: 'Fresh shine & -12% stress', category: 'auto', color: '#8f3a8a', accent: '#f3e5f5', healthDelta: 10, stressDelta: -12 },
  { id: 'jerry_can', name: '5L Fuel Jerry Can', price: 75, effect: '+35% fuel in current vehicle', category: 'auto', color: '#b82e24', accent: '#e5a93c', fuelDelta: 35 },
];

export interface SubtitleLine {
  speaker: string;
  text: string;
}

export interface InteractPrompt {
  key: string;
  label: string;
  action:
    | 'enter_car'
    | 'exit_car'
    | 'enter_boat'
    | 'shop'
    | 'psk'
    | 'refuel'
    | 'repair'
    | 'garage'
    | 'open_satsuma'
    | 'mailbox'
    | 'pick_item'
    | 'pay_item'
    | 'toggle_door'
    | 'talk_grandma'
    | 'pickup_loot'
    | 'toggle_radio'
    | 'board_ride'
    | 'deliver'
    | 'pickup_dropped'
    | 'hood_storage'
    | 'join_race'
    | 'boxing_bet'
    | 'air_ticket'
    | 'salam'
    | 'pull_over'
    | 'return_finland'
    | 'sleep'
    | 'open_pub';
  targetId?: string;
}

export interface BoxingState {
  active: boolean;
  betSide: 'red' | 'blue';
  betAmount: number;
  timer: number;
  duration: number;
  redHp: number;
  blueHp: number;
  lastResult: string | null;
}

export interface PoliceState {
  wanted: boolean;
  fineAmount: number;
  distanceM: number;
  reason: string;
}

export interface RaceState {
  active: boolean;
  countdown: number;
  lap: number;
  totalLaps: number;
  position: number;
  totalRacers: number;
  elapsed: number;
  lastResult: string | null;
}

export interface FlightState {
  isPlane: boolean;
  iasKnots: number;
  altM: number;
  aglM: number;
  vsiMs: number;
  headingDeg: number;
  throttle: number; // 0..1
  pitchDeg: number;
  rollDeg: number;
  flaps: 0 | 1 | 2;
  gearDown: boolean;
  hasRetractableGear: boolean;
  onGround: boolean;
  stalling: boolean;
  brakes: boolean;
  lastLanding: string | null;
}

export interface PersistedProgress {
  money: number;
  fuel: number;
  vehicleFuels: Record<string, number>;
  vehicleW12: Record<string, boolean>;
  vehicleGripTires: Record<string, boolean>;
  vehicleRaceLivery: Record<string, boolean>;
  vehicleGtWheels: Record<string, boolean>;
  vehicleGtSteering: Record<string, boolean>;
  vehicleGtSkin: Record<string, boolean>;
  vehicleTrunk: Record<string, ShopItemId[]>;
  season: SeasonMode;
  engineHealth: number;
  thirst: number;
  hunger: number;
  stress: number;
  ownedParts: PartId[];
  installedParts: PartId[];
  satsumaParts: SatsumaPartId[];
  inventoryParts: SatsumaPartId[];
  cigaretteCount: number;
  collectedLootIds: string[];
  discoveredF1: boolean;
  paintId: string;
  completedJobs: string[];
  odometerKm: number;
}

export interface HudSnapshot {
  started: boolean;
  inCar: boolean;
  inBoat: boolean;
  ridingWith: null | 'taxi' | 'fittan';
  hitchhiking: boolean;
  isDead: boolean;
  deathCause: string;
  currentVehicleId: string;
  currentVehicleName: string;
  currentVehicleKind: VehicleKind;
  speedKmh: number;
  rpmNorm: number;
  gear: string;
  fuel: number;
  engineTemp: number;
  engineHealth: number;
  thirst: number;
  hunger: number;
  stress: number;
  cigaretteCount: number;
  money: number;
  headlights: boolean;
  hoodOpen: boolean;
  surface: SurfaceType;
  locationName: string;
  odometerKm: number;
  timeHours: number;
  dayCycleRunning: boolean;
  timeOfDay: TimeOfDay;
  weather: WeatherMode;
  season: SeasonMode;
  weatherAuto: boolean;
  cameraMode: CameraMode;
  graphicsPreset: GraphicsPreset;
  muted: boolean;
  prompt: InteractPrompt | null;
  activeJob: DeliveryJob | null;
  distanceToJob: number | null;
  ownedParts: PartId[];
  installedParts: PartId[];
  satsumaParts: SatsumaPartId[];
  inventoryParts: SatsumaPartId[];
  satsumaSkinEnabled: boolean;
  satsumaSkinUrl: string;
  satsumaSkinName: string;
  paintId: string;
  completedJobs: string[];
  notification: string | null;
  teimoLine: string | null;
  subtitle: SubtitleLine | null;
  playerX: number;
  playerZ: number;
  playerHeading: number;
  vehicles: VehicleMapInfo[];
  boatPos: { x: number; z: number; heading: number };
  fittanPos: { x: number; z: number; heading: number };
  taxiPos: { x: number; z: number; heading: number };
  highwayTruckPos: { x: number; z: number; heading: number };
  grandmaPos: { x: number; z: number };
  aiCars: Array<{ x: number; z: number; heading: number }>;
  damageFlash: number;
  insideShop: boolean;
  insidePSK: boolean;
  radioActive: boolean;
  carRadioOn: boolean;
  discoveredF1: boolean;
  heldItem: ShopItemSpec | null;
  heldItemPaid: boolean;
  vehicleW12: boolean;
  vehicleGripTires: boolean;
  vehicleRaceLivery: boolean;
  vehicleGtWheels: boolean;
  vehicleGtSteering: boolean;
  vehicleGtSkin: boolean;
  trunkItems: ShopItemId[];
  race: RaceState;
  flight: FlightState;
  boxing: BoxingState;
  police: PoliceState;
  zone: DestinationZone;
  musicTrack: MusicTrackId;
  inBoxingStudio: boolean;
  inApartment: boolean;
  inPubNappo: boolean;
  fatigue: number;
  sleeping: boolean;
  fps: number;
  fpsMode: FpsMode;
  hasSave: boolean;
  saveSummary: string;
  settings: GameSettings;
  pointerLocked: boolean;
  isFullscreen: boolean;
  raceNpcPos: Array<{ x: number; z: number; heading: number }>;
  droppedItemsPos: Array<{ x: number; z: number }>;
  airborne: boolean;
  webglLost: boolean;
}
