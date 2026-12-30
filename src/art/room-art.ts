import { PixelBuffer } from './pixel-buffer.ts';

export type BlockKind = 'wall' | 'crate' | 'beer';
/** Position and size in art pixels. */
export interface Block { x: number; y: number; w: number; h: number; kind: BlockKind }

const INK = 0x2a2030;
const TILE = 20;

/** Same "random" value for the same pixel every time. */
function noise(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

export function drawRoom(width: number, height: number, blocks: readonly Block[]): PixelBuffer {
  const b = new PixelBuffer(width, height);
  drawFloor(b);
  for (const k of blocks) b.darken(k.x + 2, k.y + 3, k.w, k.h, 0.68);
  for (const k of blocks) {
    if (k.kind === 'wall') drawWall(b, k);
    else if (k.kind === 'crate') drawCrate(b, k);
    else drawBeerCrates(b, k);
  }
  return b;
}

function drawFloor(b: PixelBuffer): void {
  for (let y = 0; y < b.height; y++) {
    for (let x = 0; x < b.width; x++) {
      const col = Math.floor(x / TILE);
      const row = Math.floor(y / TILE);
      const dark = (col + row) % 2 === 1;
      const inX = x % TILE;
      const inY = y % TILE;
      let color = dark ? 0xc9a77c : 0xe6cfa0;
      if (inX === 0 || inY === 0) color = dark ? 0xb08d66 : 0xcdb384;
      else if (inX === 1 || inY === 1) color = dark ? 0xd4b489 : 0xf0dcb2;
      else {
        const n = noise(x, y);
        if (n > 0.975) color = dark ? 0xb8956c : 0xd8be8e;
        else if (n < 0.012) color = dark ? 0xd9bc93 : 0xf5e6c4;
      }
      // A few cracked and dirty tiles, so you can see how fast he moves.
      const tile = noise(col * 3.7, row * 9.1);
      if (tile > 0.93 && Math.abs(inX - inY + Math.round(noise(x >> 2, y >> 2) * 3)) < 1) color = 0xa07f5b;
      if (tile < 0.05 && Math.hypot(inX - 10, inY - 11) < 4 + noise(inX, inY) * 3) color = dark ? 0xb99a5f : 0xd6bf7e;
      b.set(x, y, color);
    }
  }
}

function drawWall(b: PixelBuffer, k: Block): void {
  const flat = k.w >= k.h;
  b.rect(k.x, k.y, k.w, k.h, 0x3d7f8a);
  for (let y = 1; y < k.h - 1; y++) {
    for (let x = 1; x < k.w - 1; x++) {
      // Bricks laid along the wall, every other row shifted.
      const along = flat ? x : y;
      const across = flat ? y : x;
      const row = Math.floor((across - 1) / 4);
      const joint = (across - 1) % 4 === 3 || (along + (row % 2) * 6) % 12 === 0;
      const brick = noise(Math.floor((along + (row % 2) * 6) / 12) + k.x, row + k.y * 2);
      let color = brick > 0.7 ? 0x59a3a8 : brick < 0.2 ? 0x458c96 : 0x4f98a0;
      if (joint) color = 0x34707c;
      b.set(k.x + x, k.y + y, color);
    }
  }
  b.rect(k.x + 1, k.y + 1, k.w - 2, 1, 0x8accc4);
  b.rect(k.x + 1, k.y + 1, 1, k.h - 2, 0x8accc4);
  b.rect(k.x + 1, k.y + k.h - 2, k.w - 2, 1, 0x2b5c6b);
  b.rect(k.x + k.w - 2, k.y + 1, 1, k.h - 2, 0x2b5c6b);
  b.frame(k.x, k.y, k.w, k.h, INK);
}

function drawCrate(b: PixelBuffer, k: Block): void {
  b.rect(k.x, k.y, k.w, k.h, 0xb0713a);
  for (let y = 4; y < k.h - 4; y++) {
    for (let x = 4; x < k.w - 4; x++) {
      const seam = (y - 4) % 5 === 4;
      const grain = noise(x >> 2, y + k.x) > 0.8;
      b.set(k.x + x, k.y + y, seam ? 0x7a4726 : grain ? 0xc08045 : 0xcc8d4e);
    }
  }
  b.frame(k.x + 1, k.y + 1, k.w - 2, k.h - 2, 0xdba25f);
  b.frame(k.x + 3, k.y + 3, k.w - 6, k.h - 6, 0x7a4726);
  for (const [x, y] of [[2, 2], [k.w - 3, 2], [2, k.h - 3], [k.w - 3, k.h - 3]] as const) b.set(k.x + x, k.y + y, 0x5a3320);
  b.frame(k.x, k.y, k.w, k.h, INK);
}

/** Three by three beer crates with bottle tops. */
function drawBeerCrates(b: PixelBuffer, k: Block): void {
  const size = Math.floor(k.w / 3);
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      const x = k.x + col * size;
      const y = k.y + row * size;
      const green = noise(col + k.x, row + k.y) > 0.5;
      b.rect(x, y, size, size, green ? 0x3f8f4c : 0xc9413a);
      b.frame(x + 1, y + 1, size - 2, size - 2, green ? 0x6cba5f : 0xe8705a);
      b.rect(x + 3, y + 3, size - 6, size - 6, green ? 0x24573a : 0x7d2436);
      for (let by = 0; by < 3; by++) {
        for (let bx = 0; bx < 3; bx++) {
          if (noise(x + bx * 5, y + by * 3) < 0.15) continue; // Somebody was here.
          b.rect(x + 3 + bx * 3, y + 3 + by * 3, 2, 2, 0xf2c14e);
          b.set(x + 3 + bx * 3, y + 3 + by * 3, 0xfff0b8);
        }
      }
      b.frame(x, y, size, size, INK);
    }
  }
}
