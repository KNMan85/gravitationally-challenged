import type { Vec2 } from '../core/tilt.ts';
import { INK, shade } from './paint.ts';
import { PixelBuffer } from './pixel-buffer.ts';

/** What somebody looks like. Colours are 0xRRGGBB. */
export interface Look {
  skin: number;
  hair: number;
  shirt: number;
  trousers: number;
  shoe: number;
  tie?: number;
  /** Tank top over bare arms. */
  vest?: number;
  bald?: boolean;
  cane?: boolean;
  /** Shoulders, 1 = normal. */
  wide?: number;
}

const MAN: Look = { skin: 0xf2b184, hair: 0x70452c, shirt: 0xf6f1e0, trousers: 0x3a4568, shoe: 0x33222a, tie: 0xd93a34, bald: true };

export const PLAYER_SIZE = 76;

export interface Pose {
  /** Direction he faces, in radians. */
  facing: number;
  /** Walk cycle, in radians. */
  stride: number;
  /** 0 = standing, 1 = walking. */
  moving: number;
  /** 0 = on his feet, 1 = flying. */
  flying: number;
  /** Where the upper body leans, in art pixels. The feet stay where they are. */
  lean: Vec2;
  /** Where the arms are pulled, in art pixels. */
  arms: Vec2;
  /** Extra spread of the left and right arm, in art pixels. */
  spread: [number, number];
  /** Moves the whole figure forward, in art pixels. */
  offset?: number;
  /** Carries the groceries. */
  bag?: boolean;
}

/** Somebody from straight above. Drawn from the pose, so he can lean in every direction. */
export function drawPlayer(b: PixelBuffer, pose: Pose, look: Look = MAN): void {
  b.clear();
  const c = b.width / 2;
  const wide = look.wide ?? 1;
  const { facing, lean, arms, moving, flying } = pose;
  const f = { x: Math.cos(facing), y: Math.sin(facing) };
  const s = { x: -f.y, y: f.x };
  const at = (origin: Vec2, forward: number, side: number): Vec2 => ({
    x: origin.x + f.x * forward + s.x * side,
    y: origin.y + f.y * forward + s.y * side,
  });
  const ground = at({ x: c, y: c }, pose.offset ?? 0, 0);
  const chest = { x: ground.x + lean.x, y: ground.y + lean.y };
  const head = { x: ground.x + lean.x * 1.5, y: ground.y + lean.y * 1.5 };

  for (const side of [-1, 1]) {
    const step = Math.sin(pose.stride) * side * 5 * moving * (1 - flying * 0.6) - flying * 8;
    const foot = at(ground, step, side * 3);
    const hip = at({ x: (ground.x + chest.x) / 2, y: (ground.y + chest.y) / 2 }, 0, side * 2.5);
    b.line(hip.x, hip.y, foot.x, foot.y, 4, look.trousers);
    const toe = at(foot, 1.5, 0);
    b.ellipse(toe.x, toe.y, 2.6, 1.8, facing, look.shoe);
  }

  for (const [index, side] of [-1, 1].entries()) {
    const shoulder = at(chest, 0, side * 6 * wide);
    const reach = 3 + pose.spread[index]!;
    const hand = { x: shoulder.x + s.x * side * reach + arms.x, y: shoulder.y + s.y * side * reach + arms.y };
    b.line(shoulder.x, shoulder.y, hand.x, hand.y, 5 * wide, INK);
    b.line(shoulder.x, shoulder.y, hand.x, hand.y, 3.4 * wide, shade(look.shirt, 0.8));
    b.disc(hand.x, hand.y, 2.1 * wide, look.skin);
    if (look.cane && side === 1) b.line(hand.x, hand.y, hand.x + f.x * 7, hand.y + f.y * 7, 1.4, 0x7a4726);
    if (pose.bag && side === 1) {
      b.disc(hand.x, hand.y + 2, 5.4, INK);
      b.disc(hand.x, hand.y + 2, 4.5, 0xf2c14e);
      b.rect(Math.round(hand.x) - 2, Math.round(hand.y), 3, 3, 0xd93a34);
      b.rect(Math.round(hand.x) + 1, Math.round(hand.y) + 1, 2, 4, 0x3f8f4c);
    }
  }

  const body = look.vest ?? look.shirt;
  b.ellipse(chest.x, chest.y, 5, 8.6 * wide, facing, INK);
  b.ellipse(chest.x, chest.y, 4.2, 7.8 * wide, facing, shade(body, 0.8));
  b.ellipse(chest.x - 0.7, chest.y - 0.9, 3.4, 7 * wide, facing, body);
  if (look.tie !== undefined) {
    const knot = at(chest, 3, 0);
    const tip = at(chest, 9 - flying * 2, Math.sin(pose.stride * 0.7) * 1.6 * moving);
    b.line(knot.x, knot.y, tip.x, tip.y, 2.2, look.tie);
  }

  b.disc(head.x, head.y, 5.2, INK);
  const face = at(head, 1.2, 0);
  b.disc(face.x, face.y, 4.2, shade(look.skin, 0.86));
  b.disc(face.x - 0.4, face.y - 0.5, 3.8, look.skin);
  const hair = at(head, -0.9, 0);
  b.disc(hair.x, hair.y, 4.1, look.hair);
  b.disc(hair.x - 0.8, hair.y - 0.9, 2.9, shade(look.hair, 1.3));
  if (look.bald) {
    const bald = at(head, 0.5, 0);
    b.disc(bald.x, bald.y, 2.6, look.skin);
    b.set(Math.round(bald.x - 1), Math.round(bald.y - 1), shade(look.skin, 1.15));
  }

  b.outline(INK);
  // Flying lifts him, so the shadow moves away from him and gets smaller.
  b.shadowUnder(ground.x + 2 + flying * 5, ground.y + 3 + flying * 8, 9 - flying * 2, 90);
}
