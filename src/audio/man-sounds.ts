import type { BlockKind } from '../art/room-art.ts';
import { tuning } from '../config.ts';
import type { CrowdHit } from '../core/crowd.ts';
import type { PropSound } from '../core/props.ts';
import { sound } from './sound.ts';

const MATERIAL: Record<BlockKind, string> = {
  wall: 'brick', crate: 'wood', beer: 'glass', shelf: 'wood', fridge: 'glass', produce: 'wood', counter: 'metal',
  bed: 'body', cabinet: 'wood', kitchen: 'wood', icebox: 'metal', table: 'wood', sofa: 'body', tv: 'glass', door: 'wood', rail: 'metal',
  house: 'brick', market: 'brick', tree: 'wood', fountain: 'brick', bench: 'wood', stand: 'metal', edge: 'body',
};
const VOICES = ['a', 'b', 'c'];

let voiceFreeAt = 0;
let hitFreeAt = 0;
let skidFreeAt = 0;
let propFreeAt = 0;

/** He bumps into something. `impact` is in world units per second. */
export function playHit(kind: BlockKind, impact: number): void {
  const now = performance.now();
  if (now < hitFreeAt) return;
  hitFreeAt = now + 90;
  const force = Math.min(1, impact / 1000);

  sound.play('body', 0.25 + 0.75 * force, 0.12);
  if (impact > 330) sound.play(MATERIAL[kind], 0.15 + 0.75 * force, 0.1);
  if (impact > 1000) sound.play('boom', 0.8, 0.08);

  // Small bumps only make him grunt now and then.
  if (impact < 250 && Math.random() > 0.3) return;
  grunt(impact);
}

/** Something is knocked over, by him or by a rolling cart. */
export function playTopple(material: PropSound, speed: number, byHim: boolean): void {
  const now = performance.now();
  const force = Math.min(1, speed / 1000);
  if (now >= propFreeAt) {
    propFreeAt = now + 45;
    if (byHim) sound.play('body', 0.2 + 0.3 * force, 0.15);
    if (material !== 'soft') sound.play(material, 0.25 + 0.5 * force, 0.18);
  }
  if (byHim && Math.random() < 0.35) grunt(speed);
}

function grunt(impact: number): void {
  const now = performance.now();
  if (now < voiceFreeAt) return;
  const force = Math.min(1, impact / 1000);
  const voice = `voice-${VOICES[Math.round(tuning.voice) - 1] ?? 'a'}`;
  const big = impact > 1000 && Math.random() < 0.5;
  sound.play(`${voice}-${big ? 'big' : 'oof'}`, 0.45 + 0.55 * force, 0.07);
  voiceFreeAt = now + (big ? 1300 : 650);
}

/** He turns round at high speed and his shoes slide. */
export function playSkid(speed: number): void {
  const now = performance.now();
  if (now < skidFreeAt) return;
  skidFreeAt = now + 900;
  sound.play('skid', 0.15 + 0.25 * Math.min(1, speed / 1600), 0.1);
}

export const playPicked = () => sound.beep([1320, 1760]);
export const playPaid = () => sound.beep([1760, 1320, 1760, 2093, 2637], 0.12, 0.11);
export const playHealed = () => sound.beep([392, 330, 392, 523], 0.1, 0.07);
export const playFainted = () => {
  sound.play(`voice-${VOICES[Math.round(tuning.voice) - 1] ?? 'c'}-big`, 1, 0.05);
  sound.beep([392, 349, 311, 262], 0.1, 0.2);
};

/** He meets somebody in town. The others have the voices he does not use. */
export function playCrowdHit(hit: CrowdHit): void {
  const force = Math.min(1, hit.impact / 700);
  const others = VOICES.filter((_, i) => i !== Math.round(tuning.voice) - 1);
  sound.play('body', 0.3 + 0.6 * force, 0.15);
  if (hit.who === 'car') {
    sound.play('car', 0.3 + 0.7 * force, 0.1);
    grunt(500 + hit.impact);
    return;
  }
  if (hit.who === 'bike') sound.play('bike', 0.6, 0.15);
  // Old people sound deeper, the parent with the pram a little lighter.
  const pitch = hit.who === 'old' ? 0.85 : hit.who === 'stroller' ? 1.25 : 1;
  sound.play(`voice-${others[Math.floor(Math.random() * others.length)]}-oof`, 0.6, 0.12, pitch);
  if (hit.who === 'muscle' || Math.random() < 0.4) grunt(hit.impact);
}

export const playHonk = (loud: number) => sound.beep([415, 415, 415], 0.13 * loud, 0.13);
export const playBell = (loud: number) => sound.beep([2637, 2093, 2637, 2093], 0.07 * loud, 0.06);
export function playFalling(): void {
  sound.play(`voice-${VOICES[Math.round(tuning.voice) - 1] ?? 'c'}-big`, 1, 0.05);
  sound.beep([1200, 1070, 950, 850, 760, 670, 600, 530], 0.07, 0.07);
}
export function playLanded(): void {
  sound.play('boom', 0.9, 0.08);
  sound.play('body', 1, 0.1);
}
export const playDoor = () => sound.play('wood', 0.35, 0.1);
