import type { WalkerKind } from '../core/crowd.ts';
import { INK, drawText, pick, shade, textWidth } from './paint.ts';
import { PixelBuffer } from './pixel-buffer.ts';
import { drawPlayer, type Look } from './player-art.ts';

/** Everybody is drawn facing right and then turned in quarter circles, so the pixels stay square. */
export const PERSON_SIZE = 48;

const SKINS = [0xf2b184, 0xd99468, 0x9a6240, 0x6e432c, 0xf6c8a0];
const HAIRS = [0x2f2430, 0x70452c, 0xc98a3a, 0x8f3a2a, 0xe6c878, 0x4a4a58];
const SHIRTS = [0xd9603a, 0x4c9a68, 0xe0b040, 0x8a5fb0, 0x3f8fb8, 0xd87a98, 0x6a7a3a];
const TROUSERS = [0x3a4568, 0x57422f, 0x44474f, 0x7a7f92];

export const LOOKS = 7;

export function lookOf(kind: WalkerKind | 'bike', n: number): Look {
  const base: Look = {
    skin: pick(SKINS, n * 3), hair: pick(HAIRS, n), shirt: pick(SHIRTS, n), trousers: pick(TROUSERS, n), shoe: 0x33222a,
  };
  if (kind === 'old') return { ...base, hair: 0xdedbe2, shirt: pick([0x8a7f6a, 0x7f8a94, 0x96788a], n), cane: true };
  if (kind === 'muscle') return { ...base, shirt: base.skin, vest: pick([0x2f2f3a, 0xd93a34, 0xf6f1e0], n), wide: 1.25, bald: true };
  if (kind === 'bike') return { ...base, hair: pick([0xd93a34, 0xf6f1e0, 0x3d7fc4, 0xf2c14e], n) };
  return base;
}

const still = { lean: { x: 0, y: 0 }, arms: { x: 0, y: 0 }, spread: [0, 0] as [number, number], flying: 0, facing: 0 };

export function drawWalker(kind: WalkerKind, n: number, frame: number): PixelBuffer {
  const b = new PixelBuffer(kind === 'stroller' ? 72 : PERSON_SIZE, kind === 'stroller' ? 72 : PERSON_SIZE);
  const swing = (frame * Math.PI) / 2;
  if (kind === 'stroller') {
    drawPlayer(b, { ...still, stride: swing, moving: 1, arms: { x: 8, y: 0 }, spread: [-4, -4], offset: -13 }, lookOf('adult', n));
    drawPram(b, 48, 36, pick([0x3d7fc4, 0xd87a98, 0x4c9a68, 0x8a5fb0], n));
  } else {
    drawPlayer(b, { ...still, stride: swing, moving: 1, spread: kind === 'muscle' ? [0, 0] : [-1, -1], arms: { x: Math.sin(swing) * 2, y: 0 } }, lookOf(kind, n));
  }
  return b;
}

function drawPram(b: PixelBuffer, x: number, y: number, color: number): void {
  for (const [wx, wy] of [[-7, -8], [7, -8], [-7, 7], [7, 7]] as const) b.rect(x + wx - 2, y + wy, 5, 2, INK);
  b.rect(x - 10, y - 7, 20, 14, INK);
  b.rect(x - 9, y - 6, 18, 12, color);
  b.rect(x - 9, y - 6, 18, 1, shade(color, 1.35));
  b.rect(x - 1, y - 4, 9, 8, 0xf6f1e0);
  b.disc(x + 1, y, 2.6, 0xf2b184);
  b.rect(x - 9, y - 6, 7, 12, shade(color, 0.72));
}

/** On his back, arms and legs out. */
export function drawLying(kind: WalkerKind | 'bike', n: number): PixelBuffer {
  const b = new PixelBuffer(PERSON_SIZE, PERSON_SIZE);
  const look = lookOf(kind, n);
  const c = PERSON_SIZE / 2;
  for (const side of [-1, 1]) {
    b.line(c - 4, c + side * 2.5, c - 14, c + side * 5.5, 4, look.trousers);
    b.disc(c - 15, c + side * 6, 2.2, look.shoe);
    b.line(c + 5, c + side * 5, c + 7, c + side * 12, 3.4, look.shirt);
    b.disc(c + 7.5, c + side * 13.5, 2, look.skin);
  }
  b.ellipse(c + 1, c, 7.5, 5.6, 0, look.vest ?? look.shirt);
  b.disc(c + 11, c, 4.6, look.hair);
  b.disc(c + 10.4, c, 3.8, look.skin);
  b.rect(c + 10, c - 2, 1, 1, INK);
  b.rect(c + 10, c + 1, 1, 1, INK);
  if (look.cane) b.line(c - 8, c + 13, c + 6, c + 17, 1.4, 0x7a4726);
  b.outline(INK);
  return b;
}

export function drawCyclist(n: number): PixelBuffer {
  const b = new PixelBuffer(PERSON_SIZE, PERSON_SIZE);
  const c = PERSON_SIZE / 2;
  drawPlayer(b, { ...still, stride: 0, moving: 0, arms: { x: 7, y: 0 }, spread: [-2, -2] }, lookOf('bike', n));
  const frame = pick([0xd93a34, 0x3d7fc4, 0x3f8f4c, 0xf2c14e], n + 1);
  // Wheels stick out in front and behind, with the handlebars over his hands.
  for (const [from, to] of [[-20, -7], [8, 21]] as const) {
    b.rect(c + from, c - 2, to - from, 4, INK);
    b.rect(c + from + 1, c - 1, to - from - 2, 2, 0x8b93a5);
  }
  b.rect(c + 8, c - 1, 6, 2, frame);
  b.rect(c + 8, c - 8, 2, 16, INK);
  return b;
}

/** The bike seen from the side, because it lies down. */
export function drawFallenBike(n: number): PixelBuffer {
  const b = new PixelBuffer(PERSON_SIZE, PERSON_SIZE);
  const c = PERSON_SIZE / 2;
  const frame = pick([0xd93a34, 0x3d7fc4, 0x3f8f4c, 0xf2c14e], n + 1);
  for (const x of [-10, 10]) {
    b.disc(c + x, c, 7, INK);
    b.disc(c + x, c, 5.6, 0x9aa1b2);
    b.disc(c + x, c, 4.4, 0x5d6374);
    b.disc(c + x, c, 1.4, 0xd3d8e2);
  }
  b.line(c - 10, c, c - 3, c - 8, 1.8, frame);
  b.line(c - 3, c - 8, c + 7, c - 8, 1.8, frame);
  b.line(c - 3, c - 8, c, c, 1.8, frame);
  b.line(c, c, c + 7, c - 8, 1.8, frame);
  b.line(c + 7, c - 10, c + 10, c, 1.8, frame);
  b.line(c + 5, c - 11, c + 10, c - 11, 1.8, INK);
  return b;
}

const PAINT = [0xd93a34, 0x3d7fc4, 0xe8e6da, 0x3f8f7a, 0xe8804a, 0x55586a];
export const CAR_SIZE = 64;
export const CAR_LOOKS = PAINT.length + 1;

export function drawCar(n: number): PixelBuffer {
  const b = new PixelBuffer(CAR_SIZE, CAR_SIZE);
  const taxi = n % CAR_LOOKS === PAINT.length;
  const color = taxi ? 0xf2c14e : PAINT[n % CAR_LOOKS]!;
  const c = CAR_SIZE / 2;
  const long = 54;
  const wide = 26;
  const x = c - long / 2;
  const y = c - wide / 2;
  for (const wx of [8, 36]) for (const wy of [-1, wide - 2]) b.rect(x + wx, y + wy, 10, 3, INK);
  b.rect(x + 2, y, long - 4, wide, color);
  b.rect(x, y + 2, long, wide - 4, color);
  b.rect(x + 3, y + 1, long - 6, 1, shade(color, 1.3));
  b.rect(x + 3, y + wide - 3, long - 6, 2, shade(color, 0.72));
  // Bonnet, windscreen, roof and rear window
  b.rect(x + 35, y + 3, 1, wide - 6, shade(color, 0.8));
  b.rect(x + 27, y + 3, 8, wide - 6, 0x2c3a4c);
  for (let i = 0; i < 7; i++) b.rect(x + 28 + i, y + 15 - i, 1, 5, 0x7fb4cc);
  b.rect(x + 6, y + 4, 5, wide - 8, 0x2c3a4c);
  b.rect(x + 11, y + 3, 16, wide - 6, shade(color, 1.12));
  b.rect(x + 13, y + 2, 12, 1, 0x2c3a4c);
  b.rect(x + 13, y + wide - 3, 12, 1, 0x2c3a4c);
  if (taxi) {
    b.rect(x + 16, y + 8, 6, 10, INK);
    b.rect(x + 17, y + 9, 4, 8, 0xfff0b8);
  }
  for (const ly of [2, wide - 6]) {
    b.rect(x + long - 2, y + ly, 2, 4, 0xfff3c4);
    b.rect(x, y + ly, 2, 4, 0xc22a2a);
  }
  b.outline(INK);
  return b;
}

/** What they think of him. */
export function drawBubble(text: string): PixelBuffer {
  const w = textWidth(text, 1) + 8;
  const b = new PixelBuffer(w + 2, 17);
  b.rect(2, 1, w - 2, 11, 0xffffff);
  b.rect(1, 2, w, 9, 0xffffff);
  b.rect(5, 12, 3, 1, 0xffffff);
  b.rect(5, 13, 2, 1, 0xffffff);
  b.outline(INK);
  drawText(b, text, 5, 4, 1, 0xc22a2a);
  return b;
}

export function drawLight(green: boolean): PixelBuffer {
  const b = new PixelBuffer(12, 18);
  b.rect(1, 1, 10, 16, INK);
  b.rect(2, 2, 8, 14, 0x55586a);
  b.disc(6, 5.5, 2.6, green ? 0x5a2630 : 0xff5a48);
  b.disc(6, 12.5, 2.6, green ? 0x6cf07a : 0x24503a);
  return b;
}
