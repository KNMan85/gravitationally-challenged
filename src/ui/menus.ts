import { sound } from '../audio/sound.ts';
import { setInvert, setSound, settings } from '../config.ts';
import { game } from '../game-state.ts';
import { byId } from './dom.ts';
import { showResult } from './hud.ts';

type Screen = 'start' | 'calibrate' | 'pause' | 'result' | 'playing';

const NO_ACCESS =
  'The game needs permission to feel the phone tilt. Close this tab, open the link again and tap Allow. Still stuck? Allow motion sensors for this page in the browser settings.';
const NO_SENSOR = 'No tilt sensor found. Playing with the arrow keys or WASD. Shift to walk, Space to fly.';

let screenNow: Screen = 'start';
let calibratedFrom: Screen = 'start';
/** Tell about the keys together with the first hint. */
let keysNext = false;
let toastTimer = 0;
let wakeLock: WakeLockSentinel | null = null;

export function setupMenus(): void {
  byId('start-button').addEventListener('click', () => void start());
  byId('calibrate-button').addEventListener('click', () => void calibrate());
  byId('pause-button').addEventListener('click', () => show('pause'));
  byId('resume-button').addEventListener('click', () => {
    sound.unlock();
    show('playing');
  });
  byId('restart-button').addEventListener('click', () => {
    game.request = 'trip';
    show('playing');
  });
  let won = false;
  byId('again-button').addEventListener('click', () => {
    sound.unlock();
    game.request = won ? 'trip' : 'room';
    show('playing');
  });
  game.onHint = (text) => {
    toast(keysNext ? `${NO_SENSOR} ${text}` : text);
    keysNext = false;
  };
  game.onResult = (result) => {
    won = result.won;
    showResult(result);
    show('result');
  };
  byId('recalibrate-button').addEventListener('click', () => {
    calibratedFrom = 'pause';
    byId('calibrate-message').textContent = '';
    show('calibrate');
  });

  const invert = byId('invert') as HTMLInputElement;
  invert.checked = settings.invert;
  invert.addEventListener('change', () => setInvert(invert.checked));

  const soundOn = byId('sound') as HTMLInputElement;
  soundOn.checked = settings.sound;
  soundOn.addEventListener('change', () => {
    setSound(soundOn.checked);
    sound.applyMute();
  });

  window.addEventListener('keydown', (event) => {
    if (event.code !== 'Escape' || event.repeat) return;
    if (screenNow === 'playing') show('pause');
    else if (screenNow === 'pause') show('playing');
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screenNow === 'playing') show('pause');
    else if (!document.hidden) {
      sound.wake();
      void keepScreenOn();
    }
  });

  // Phones only: a computer window is allowed to be wide.
  const sideways = window.matchMedia('(orientation: landscape) and (pointer: coarse) and (max-height: 600px)');
  const onRotate = () => {
    byId('rotate').hidden = !sideways.matches;
    updateRunning();
  };
  sideways.addEventListener('change', onRotate);
  onRotate();
  show('start');
}

const isTouchDevice = () => window.matchMedia('(pointer: coarse)').matches;

function show(next: Screen): void {
  screenNow = next;
  for (const name of ['start', 'calibrate', 'pause', 'result'] as const) byId(name).hidden = name !== next;
  byId('pause-button').hidden = next !== 'playing';
  byId('recalibrate-button').hidden = !game.input.sensor.hasData;
  updateRunning();
}

function updateRunning(): void {
  game.running = screenNow === 'playing' && byId('rotate').hidden === true;
}

async function start(): Promise<void> {
  const button = byId('start-button') as HTMLButtonElement;
  const message = byId('start-message');
  button.disabled = true;
  message.textContent = '';
  sound.unlock();
  // First of all, while the browser still counts this as part of the tap.
  const permission = await game.input.sensor.requestPermission();
  if (permission === 'denied' && isTouchDevice()) {
    message.textContent = NO_ACCESS;
    button.disabled = false;
    return;
  }
  await lockPortrait();
  void keepScreenOn();
  const hasSensor = permission === 'granted' && (await game.input.sensor.waitForData(1000));
  button.disabled = false;
  if (hasSensor) {
    calibratedFrom = 'start';
    show('calibrate');
  } else {
    keysNext = true;
    game.request = 'trip';
    show('playing');
  }
}

async function calibrate(): Promise<void> {
  const button = byId('calibrate-button') as HTMLButtonElement;
  const message = byId('calibrate-message');
  button.disabled = true;
  message.textContent = 'Hold still…';
  const result = await game.input.sensor.calibrate();
  button.disabled = false;
  if (result === 'ok') {
    message.textContent = '';
    if (calibratedFrom === 'start') game.request = 'trip';
    show('playing');
  } else {
    message.textContent = result === 'unsteady'
      ? 'The phone moved. Keep it still and try again.'
      : 'No data from the tilt sensor. Reload the page and try again.';
  }
}

/** Works on Android. iPhones ignore it, so there the player needs the phone's own rotation lock. */
async function lockPortrait(): Promise<void> {
  if (!isTouchDevice()) return;
  try {
    await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    const orientation = screen.orientation as ScreenOrientation & { lock?: (type: string) => Promise<void> };
    await orientation.lock?.('portrait');
  } catch {
    // Not supported here. The "rotate" message covers it.
  }
}

/** Nobody touches the screen while playing, so the phone would otherwise go to sleep. */
async function keepScreenOn(): Promise<void> {
  if (screenNow === 'start' && !game.input.sensor.hasData) return;
  try {
    if (!wakeLock || wakeLock.released) wakeLock = await navigator.wakeLock.request('screen');
  } catch {
    // Not supported, or battery saver is on.
  }
}

function toast(text: string): void {
  const element = byId('toast');
  element.textContent = text;
  element.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => { element.hidden = true; }, 6000);
}
