import { DEFAULT_TUNING, TUNING_RANGES, resetTuning, saveTuning, tuning, type TuningKey } from '../config.ts';
import { sound } from '../audio/sound.ts';
import { game } from '../game-state.ts';
import { byId } from './dom.ts';

/** Hidden panel. Open it with three quick taps in the top left corner, or the key P. */
export function setupDebugPanel(): void {
  const panel = byId('debug');
  const readout = byId('debug-values');
  const dot = byId('debug-dot');
  const sliders = byId('debug-sliders');
  const refreshers: (() => void)[] = [];

  for (const key of Object.keys(TUNING_RANGES) as TuningKey[]) {
    const [min, max, step, label] = TUNING_RANGES[key];
    const row = document.createElement('label');
    const name = document.createElement('span');
    const value = document.createElement('output');
    const slider = document.createElement('input');
    name.textContent = label;
    Object.assign(slider, { type: 'range', min: String(min), max: String(max), step: String(step) });
    const refresh = () => {
      slider.value = String(tuning[key]);
      value.textContent = String(tuning[key]);
      row.classList.toggle('changed', tuning[key] !== DEFAULT_TUNING[key]);
    };
    slider.addEventListener('input', () => {
      tuning[key] = Number(slider.value);
      saveTuning();
      refresh();
    });
    refresh();
    refreshers.push(refresh);
    row.append(name, slider, value);
    sliders.append(row);
  }

  const measure = () => { game.coveredBottom = panel.offsetHeight / window.innerHeight; };
  const toggle = () => {
    panel.hidden = !panel.hidden;
    measure();
  };
  window.addEventListener('resize', measure);
  let taps: number[] = [];
  byId('debug-corner').addEventListener('pointerdown', () => {
    const now = performance.now();
    taps = [...taps.filter((t) => now - t < 700), now];
    if (taps.length >= 3) {
      taps = [];
      toggle();
    }
  });
  window.addEventListener('keydown', (event) => { if (event.code === 'KeyP' && !event.repeat) toggle(); });

  byId('debug-room').addEventListener('click', () => {
    toggle();
    game.request = 'skip';
  });
  byId('debug-close').addEventListener('click', toggle);
  byId('debug-reset').addEventListener('click', () => {
    resetTuning();
    for (const refresh of refreshers) refresh();
  });
  const copy = byId('debug-copy');
  copy.addEventListener('click', async () => {
    const text = JSON.stringify(tuning, null, 2);
    try {
      await navigator.clipboard.writeText(text);
      copy.textContent = 'Copied!';
      setTimeout(() => { copy.textContent = 'Copy values'; }, 1200);
    } catch {
      window.prompt('Copy the values:', text);
    }
  });

  const deg = (n: number) => `${n.toFixed(1).padStart(6)}°`;
  const tier = (n: number) => (n < 1 ? 'stand' : n <= tuning.walkSpeed ? 'WALK' : n <= tuning.runSpeed ? 'RUN' : 'FLY');
  const tick = () => {
    requestAnimationFrame(tick);
    if (panel.hidden) return;
    const { sensor, wanted } = game.input;
    const wantedSpeed = Math.hypot(wanted.x, wanted.y);
    readout.textContent = [
      sensor.hasData ? `beta ${deg(sensor.beta)}  gamma ${deg(sensor.gamma)}` : 'no sensor data',
      `tilt x ${deg(sensor.tilt.x)}  y ${deg(sensor.tilt.y)}`,
      `${game.leaning ? 'LEAN' : tier(wantedSpeed)}  speed ${Math.round(game.speed)}  last hit ${Math.round(game.lastImpact)}`,
      `sound ${sound.lastPlayed.join(', ') || '-'}`,
    ].join('\n');
    dot.style.transform = `translate(${(wanted.x / tuning.flySpeed) * 24}px, ${(wanted.y / tuning.flySpeed) * 24}px)`;
  };
  tick();
}
