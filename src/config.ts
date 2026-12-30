/** Every tuning value lives here. The debug panel edits `tuning` live and saves it on the device. */
export const DEFAULT_TUNING = {
  /** Degrees of tilt that are ignored. */
  deadzoneDeg: 2,
  /** Standing still, he only leans until the tilt gets past this. */
  startDeg: 5,
  /** Roughly how long the upper body takes to tip over before the legs follow, in seconds. */
  startDelay: 1,
  /** Seconds the upper body takes to swing from one side to the other. The legs follow it. */
  bodyDelay: 0.45,
  /** How far he leans over backwards when he has to turn round. 0.5 = no more than when he walks. */
  backLean: 1.25,
  /** How fast the body turns once the upper body leans the new way, in degrees per second. */
  turnSpeed: 400,
  /** Share of his speed he carries into a new direction, before the body has turned. */
  momentum: 0.7,
  /** Three tiers on one smooth curve, in world units per second. */
  walkDeg: 15,
  walkSpeed: 300,
  runDeg: 35,
  runSpeed: 740,
  /** The phone is nearly on its side: he takes off. */
  flyDeg: 65,
  flySpeed: 1600,
  /** Low-pass filter on the sensor, in milliseconds. */
  smoothingMs: 40,
  /** Speed he gains per second once he runs, less in the first steps: lower = a longer way from walking to flying. */
  pickup: 1600,
  /** How quickly the legs do what the upper body asks, in seconds. */
  accelTime: 0.1,
  /** Same, but when the phone is level. Higher = he slides further. */
  glideTime: 0.8,
  /** Share of the speed he keeps when he bounces off a wall. */
  bounce: 0.45,
  /** How far he staggers from where he stopped, in world units. 0 = the feet stay put. */
  staggerRadius: 34,
  /** Life that drips away every second. */
  drain: 0.35,
  /** Which of the three recorded voices he has: 1, 2 or 3. */
  voice: 3,
};

export type Tuning = typeof DEFAULT_TUNING;
export type TuningKey = keyof Tuning;

/** Slider ranges for the debug panel: [min, max, step, label]. */
export const TUNING_RANGES: Record<TuningKey, [number, number, number, string]> = {
  walkSpeed: [80, 600, 10, 'Walk speed'],
  runSpeed: [200, 1000, 20, 'Run speed'],
  flySpeed: [300, 2400, 20, 'Fly speed'],
  walkDeg: [6, 30, 1, 'Walk tilt (°)'],
  runDeg: [15, 60, 1, 'Run tilt (°)'],
  flyDeg: [30, 90, 1, 'Fly tilt (°)'],
  pickup: [300, 5000, 100, 'Pickup'],
  bodyDelay: [0, 2, 0.05, 'Body delay (s)'],
  momentum: [0, 1, 0.05, 'Momentum'],
  backLean: [0.5, 1.6, 0.05, 'Back lean'],
  turnSpeed: [60, 1000, 20, 'Turn (°/s)'],
  startDelay: [0, 2, 0.05, 'Start delay (s)'],
  startDeg: [2, 14, 1, 'Start tilt (°)'],
  accelTime: [0.05, 1.5, 0.05, 'Accel time (s)'],
  glideTime: [0.05, 2, 0.05, 'Glide time (s)'],
  bounce: [0, 0.9, 0.05, 'Wall bounce'],
  staggerRadius: [0, 40, 2, 'Stagger'],
  drain: [0, 2, 0.05, 'Life drain (/s)'],
  voice: [1, 3, 1, 'Voice'],
  deadzoneDeg: [0, 8, 0.5, 'Dead zone (°)'],
  smoothingMs: [0, 200, 10, 'Smoothing (ms)'],
};

/** World units per art pixel. The physics uses world units, everything drawn uses art pixels. */
export const UNITS_PER_PIXEL = 2;
/** Art pixels across the screen, roughly: each one is a whole number of real pixels. */
export const VIEW_WIDTH = 200;
/** Wide computer windows are sized by height instead. */
export const VIEW_HEIGHT = 300;
export const PLAYER_RADIUS = 13;

/** Rules for damage, props and errands. Speeds are world units per second. */
export const RULES = {
  health: 100,
  /** Slower than this never hurts. The damage then rises evenly up to `fullDamageSpeed`. */
  safeSpeed: 420,
  fullDamageSpeed: 1300,
  wallDamage: 25,
  propDamage: 8,
  personDamage: 8,
  carDamage: 40,
  bikeDamage: 12,
  shoveDamage: 6,
  handbagDamage: 6,
  /** Past the broken railing and down on the next flight of stairs. */
  gapDamage: 25,
  manholeDamage: 30,
  /** Faster than this he flies right over a manhole. */
  leapSpeed: 900,
  /** At least this much life when he tries a room again. */
  retryHealth: 60,
  /** Seconds after a hit where only a harder hit counts. */
  safeTime: 0.6,
  foodHeals: 25,
  beerHeals: 25,
  /** He leaves food and beer alone until he misses this much life. */
  thirstyAt: 6,
  /** Slower than this he only leans on the props. */
  toppleSpeed: 130,
  spotRadius: 50,
  pickSeconds: 1.2,
  paySeconds: 1.8,
  /** He staggers less on a spot, so he can stand there. */
  spotStagger: 0.4,
  listLength: 4,
  /** Each of these costs a star when it is passed. */
  starTimes: [180, 300],
  starDamage: [60, 140],
};

/** Raise the number when new defaults should replace what testers have saved on their phones. */
const TUNING_STORE = 'gc.tuning.3';
const INVERT_STORE = 'gc.invert';
const SOUND_STORE = 'gc.sound';

function load(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null');
  } catch {
    return null;
  }
}

function save(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Private browsing: the values just last until the page closes.
  }
}

function loadTuning(): Tuning {
  const result = { ...DEFAULT_TUNING };
  const saved = load(TUNING_STORE);
  if (saved && typeof saved === 'object') {
    for (const key of Object.keys(result) as TuningKey[]) {
      const value = (saved as Record<string, unknown>)[key];
      if (typeof value === 'number' && Number.isFinite(value)) result[key] = value;
    }
  }
  return result;
}

export const tuning: Tuning = loadTuning();
export const settings = { invert: load(INVERT_STORE) === true, sound: load(SOUND_STORE) !== false };

export function saveTuning(): void {
  // Only what was changed, so new defaults still reach the other values.
  const changed = Object.entries(tuning).filter(([key, value]) => value !== DEFAULT_TUNING[key as TuningKey]);
  save(TUNING_STORE, Object.fromEntries(changed));
}

export function resetTuning(): void {
  Object.assign(tuning, DEFAULT_TUNING);
  saveTuning();
}

export function setSound(on: boolean): void {
  settings.sound = on;
  save(SOUND_STORE, on);
}

export function setInvert(invert: boolean): void {
  settings.invert = invert;
  save(INVERT_STORE, invert);
}
