import type { BlockKind } from '../art/room-art.ts';
import { tuning } from '../config.ts';
import { sound } from './sound.ts';

const MATERIAL: Record<BlockKind, string> = { wall: 'brick', crate: 'wood', beer: 'glass' };
const VOICES = ['a', 'b', 'c'];

let voiceFreeAt = 0;
let hitFreeAt = 0;
let skidFreeAt = 0;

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
  if (now < voiceFreeAt || (impact < 250 && Math.random() > 0.3)) return;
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
