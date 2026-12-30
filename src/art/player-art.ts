import type { Vec2 } from '../core/tilt.ts';
import { PixelBuffer } from './pixel-buffer.ts';

const INK = 0x2a2030;
const SHIRT = 0xf6f1e0;
const SHIRT_SHADE = 0xc3c3cc;
const SKIN = 0xf2b184;
const SKIN_SHADE = 0xd08a62;
const HAIR = 0x70452c;
const HAIR_LIGHT = 0x94613b;
const TROUSERS = 0x3a4568;
const SHOE = 0x33222a;
const TIE = 0xd93a34;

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
}

/** The office man from straight above. Drawn from the pose, so he can lean in every direction. */
export function drawPlayer(b: PixelBuffer, pose: Pose): void {
  b.clear();
  const c = PLAYER_SIZE / 2;
  const { facing, lean, arms, moving, flying } = pose;
  const f = { x: Math.cos(facing), y: Math.sin(facing) };
  const s = { x: -f.y, y: f.x };
  const at = (origin: Vec2, forward: number, side: number): Vec2 => ({
    x: origin.x + f.x * forward + s.x * side,
    y: origin.y + f.y * forward + s.y * side,
  });
  const ground = { x: c, y: c };
  const chest = { x: c + lean.x, y: c + lean.y };
  const head = { x: c + lean.x * 1.5, y: c + lean.y * 1.5 };

  for (const side of [-1, 1]) {
    const step = Math.sin(pose.stride) * side * 5 * moving * (1 - flying * 0.6) - flying * 8;
    const foot = at(ground, step, side * 3);
    const hip = at({ x: (ground.x + chest.x) / 2, y: (ground.y + chest.y) / 2 }, 0, side * 2.5);
    b.line(hip.x, hip.y, foot.x, foot.y, 4, TROUSERS);
    const toe = at(foot, 1.5, 0);
    b.ellipse(toe.x, toe.y, 2.6, 1.8, facing, SHOE);
  }

  for (const [index, side] of [-1, 1].entries()) {
    const shoulder = at(chest, 0, side * 6);
    const reach = 3 + pose.spread[index]!;
    const hand = { x: shoulder.x + s.x * side * reach + arms.x, y: shoulder.y + s.y * side * reach + arms.y };
    b.line(shoulder.x, shoulder.y, hand.x, hand.y, 5, INK);
    b.line(shoulder.x, shoulder.y, hand.x, hand.y, 3.4, SHIRT_SHADE);
    b.disc(hand.x, hand.y, 2.1, SKIN);
  }

  b.ellipse(chest.x, chest.y, 5, 8.6, facing, INK);
  b.ellipse(chest.x, chest.y, 4.2, 7.8, facing, SHIRT_SHADE);
  b.ellipse(chest.x - 0.7, chest.y - 0.9, 3.4, 7, facing, SHIRT);
  const knot = at(chest, 3, 0);
  const tip = at(chest, 9 - flying * 2, Math.sin(pose.stride * 0.7) * 1.6 * moving);
  b.line(knot.x, knot.y, tip.x, tip.y, 2.2, TIE);

  b.disc(head.x, head.y, 5.2, INK);
  const face = at(head, 1.2, 0);
  b.disc(face.x, face.y, 4.2, SKIN_SHADE);
  b.disc(face.x - 0.4, face.y - 0.5, 3.8, SKIN);
  const hair = at(head, -0.9, 0);
  b.disc(hair.x, hair.y, 4.1, HAIR);
  b.disc(hair.x - 0.8, hair.y - 0.9, 2.9, HAIR_LIGHT);
  const bald = at(head, 0.5, 0);
  b.disc(bald.x, bald.y, 2.6, SKIN);
  b.set(Math.round(bald.x - 1), Math.round(bald.y - 1), 0xffe0bd);

  b.outline(INK);
  // Flying lifts him, so the shadow moves away from him and gets smaller.
  b.shadowUnder(c + 2 + flying * 5, c + 3 + flying * 8, 9 - flying * 2, 90);
}
