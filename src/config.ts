/** Every tuning value lives here. The debug panel edits `tuning` live and saves it on the device. */
export const DEFAULT_TUNING = {
  /** Degrees of tilt that are ignored. */
  deadzoneDeg: 2,
  /** Degrees of tilt that give full input. */
  fullTiltDeg: 15,
  /** 1 = linear. Higher = finer control at small tilts. */
  curve: 1,
  /** Low-pass filter on the sensor, in milliseconds. */
  smoothingMs: 40,
  /** World units per second at full tilt. The man is about 26 units wide. */
  topSpeed: 340,
  /** Seconds to get about 63 % of the way to the wanted speed while tilting. */
  accelTime: 0.3,
  /** Same, but when the phone is level. Higher = he slides further. */
  glideTime: 0.8,
  /** Share of the speed he keeps when he bounces off a wall. */
  bounce: 0.3,
};

export type Tuning = typeof DEFAULT_TUNING;
export type TuningKey = keyof Tuning;

/** Slider ranges for the debug panel: [min, max, step, label]. */
export const TUNING_RANGES: Record<TuningKey, [number, number, number, string]> = {
  topSpeed: [80, 600, 10, 'Top speed'],
  accelTime: [0.05, 1.5, 0.05, 'Accel time (s)'],
  glideTime: [0.05, 2, 0.05, 'Glide time (s)'],
  bounce: [0, 0.9, 0.05, 'Wall bounce'],
  deadzoneDeg: [0, 8, 0.5, 'Dead zone (°)'],
  fullTiltDeg: [8, 45, 1, 'Full tilt (°)'],
  curve: [0.6, 2.5, 0.1, 'Tilt curve'],
  smoothingMs: [0, 200, 10, 'Smoothing (ms)'],
};

/** Width of the visible world, whatever the phone size, so everybody sees the same amount. */
export const VIEW_WIDTH = 400;
export const PLAYER_RADIUS = 13;

/** Raise the number when new defaults should replace what testers have saved on their phones. */
const TUNING_STORE = 'gc.tuning.2';
const INVERT_STORE = 'gc.invert';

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
export const settings = { invert: load(INVERT_STORE) === true };

export function saveTuning(): void {
  // Only what was changed, so new defaults still reach the other values.
  const changed = Object.entries(tuning).filter(([key, value]) => value !== DEFAULT_TUNING[key as TuningKey]);
  save(TUNING_STORE, Object.fromEntries(changed));
}

export function resetTuning(): void {
  Object.assign(tuning, DEFAULT_TUNING);
  saveTuning();
}

export function setInvert(invert: boolean): void {
  settings.invert = invert;
  save(INVERT_STORE, invert);
}
