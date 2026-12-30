import { RULES } from '../config.ts';
import { game, type Result } from '../game-state.ts';
import { byId } from './dom.ts';

export function clock(seconds: number): string {
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

/** Health, time and shopping list in the corner. */
export function setupHud(): void {
  const hud = byId('hud');
  const fill = byId('health-fill');
  const time = byId('hud-time');
  const list = byId('hud-list');
  let shown = '';
  const tick = () => {
    requestAnimationFrame(tick);
    const { round } = game;
    hud.hidden = !round || !game.running;
    if (!round) return;
    const { shopping, health } = round;
    fill.style.width = `${(health.value / RULES.health) * 100}%`;
    fill.classList.toggle('low', health.value <= RULES.health * 0.3);
    time.textContent = clock(shopping.time);
    const rows = shopping.list.map((e) => ({ text: e.label, state: e.done ? 'done' : '' }));
    if (shopping.readyToPay) rows.push({ text: shopping.checkout.label, state: 'now' });
    const key = JSON.stringify(rows);
    if (key === shown) return;
    shown = key;
    list.replaceChildren(...rows.map(({ text, state }) => {
      const item = document.createElement('li');
      item.textContent = text;
      item.className = state;
      return item;
    }));
  };
  tick();
}

const STAR = ['....##....', '....##....', '...####...', '##########', '.########.', '..######..', '..######..', '.###..###.', '.##....##.'];

function star(earned: boolean): string {
  const color = earned ? '#e0a030' : '#cfc5a8';
  const pixels = STAR.flatMap((row, y) => [...row].map((c, x) => (c === '#' ? `<rect x="${x}" y="${y}" width="1" height="1"/>` : '')));
  return `<svg viewBox="0 0 10 9" fill="${color}" aria-hidden="true">${pixels.join('')}</svg>`;
}

export function showResult(result: Result): void {
  const stars = byId('result-stars');
  stars.hidden = !result.won;
  stars.innerHTML = [1, 2, 3].map((n) => star(n <= result.stars)).join('');
  stars.setAttribute('aria-label', `${result.stars} of 3 stars`);
  byId('result-title').textContent = result.won ? 'Groceries done!' : 'He passed out';
  byId('result-text').textContent = result.won
    ? `Time ${clock(result.seconds)}\nDamage ${Math.round(result.damage)}`
    : 'Too many hard knocks. Food and beer help.';
  byId('again-button').textContent = result.won ? 'Play again' : 'Try again';
}
