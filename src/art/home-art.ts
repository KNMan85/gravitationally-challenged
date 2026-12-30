import { PixelBuffer } from './pixel-buffer.ts';
import { INK, noise, shade } from './paint.ts';

interface Box { x: number; y: number; w: number; h: number }

export function drawWoodFloor(b: PixelBuffer): void {
  for (let y = 0; y < b.height; y++) {
    const row = Math.floor(y / 9);
    for (let x = 0; x < b.width; x++) {
      const along = x + Math.floor(noise(row, 5) * 60);
      const plank = noise(Math.floor(along / 60), row);
      let color = plank > 0.66 ? 0xb9824c : plank > 0.33 ? 0xae7743 : 0xa36e3d;
      if (y % 9 === 0 || along % 60 === 0) color = 0x835530;
      else if (noise(x >> 3, y) > 0.86) color = shade(color, 0.92);
      b.set(x, y, color);
    }
  }
}

export function drawConcreteFloor(b: PixelBuffer): void {
  for (let y = 0; y < b.height; y++) {
    for (let x = 0; x < b.width; x++) {
      const n = noise(x, y);
      const spot = noise(x >> 1, y >> 1);
      b.set(x, y, n > 0.97 ? 0x8f929c : spot > 0.93 ? 0xb3b5bb : spot < 0.06 ? 0x9a9ca6 : 0xa6a8b0);
    }
  }
}

/** Steps, a little darker towards the bottom of the flight. */
export function drawSteps(b: PixelBuffer, k: Box, down: number): void {
  const size = 9;
  for (let i = 0; i < k.w; i++) {
    const fromTop = down > 0 ? i : k.w - 1 - i;
    const light = 1.06 - 0.22 * (fromTop / k.w);
    const inStep = fromTop % size;
    const color = shade(inStep === size - 1 ? 0x5b5e6b : inStep === size - 2 ? 0xe3e0d6 : 0xb7b8bd, light);
    b.rect(k.x + i, k.y, 1, k.h, color);
  }
}

/** Open drop. Far down you can see the next stairs. */
export function drawGap(b: PixelBuffer, k: Box): void {
  for (let y = 0; y < k.h; y++) {
    for (let x = 0; x < k.w; x++) {
      const depth = Math.min(1, y / 16);
      const step = (x + (y >> 1)) % 14 < 2 && y > 18;
      b.set(k.x + x, k.y + y, step ? 0x2b2536 : depth < 0.4 ? 0x6b6d79 : depth < 0.75 ? 0x3d3848 : 0x1c1724);
    }
  }
}

/** The doors are open, but there is no elevator. */
export function drawShaft(b: PixelBuffer, k: Box): void {
  b.rect(k.x, k.y, k.w, k.h, 0x120d18);
  b.rect(k.x, k.y, 3, k.h, 0x4a4757);
  b.rect(k.x + k.w - 3, k.y, 3, k.h, 0x4a4757);
  for (let i = 0; i < 4; i++) b.frame(k.x + 5 + i * 3, k.y + 3 + i * 3, k.w - 10 - i * 6, k.h - 6 - i * 6, shade(0x3a3446, 1 - i * 0.2));
  for (const x of [Math.floor(k.w / 2) - 4, Math.floor(k.w / 2) + 3]) b.rect(k.x + x, k.y, 1, k.h - 8, 0x7d7a8c);
  // Yellow and black edge.
  for (let x = 0; x < k.w; x++) for (let y = 0; y < 4; y++) b.set(k.x + x, k.y + k.h - 4 + y, (x + y) % 8 < 4 ? 0xf2c14e : INK);
}

export function drawRail(b: PixelBuffer, k: Box): void {
  b.rect(k.x, k.y, k.w, k.h, INK);
  const flat = k.w >= k.h;
  if (flat) b.rect(k.x + 1, k.y + 1, k.w - 2, Math.max(1, k.h - 2), 0xc9413a);
  else b.rect(k.x + 1, k.y + 1, Math.max(1, k.w - 2), k.h - 2, 0xc9413a);
  if (flat) b.rect(k.x + 1, k.y + 1, k.w - 2, 1, 0xee7a66);
  else b.rect(k.x + 1, k.y + 1, 1, k.h - 2, 0xee7a66);
  for (let i = 4; i < (flat ? k.w : k.h) - 2; i += 12) b.rect(k.x + (flat ? i : 1), k.y + (flat ? 1 : i), 2, 2, 0x7d2436);
}

export function drawDoor(b: PixelBuffer, k: Box): void {
  b.rect(k.x, k.y, k.w, k.h, INK);
  b.rect(k.x + 2, k.y + 1, k.w - 4, k.h - 2, 0x8a4a2c);
  b.rect(k.x + 3, k.y + 2, k.w - 6, 1, 0xb5683e);
  b.rect(k.x + Math.floor(k.w / 2), k.y + 1, 1, k.h - 2, 0x5a2d1c);
  b.rect(k.x + Math.floor(k.w / 2) - 4, k.y + Math.floor(k.h / 2), 2, 2, 0xf2c14e);
  b.rect(k.x + Math.floor(k.w / 2) + 3, k.y + Math.floor(k.h / 2), 2, 2, 0xf2c14e);
}

export function drawBed(b: PixelBuffer, k: Box): void {
  b.rect(k.x, k.y, k.w, k.h, INK);
  b.rect(k.x + 1, k.y + 1, k.w - 2, k.h - 2, 0xf3eee0);
  b.rect(k.x + 1, k.y + 1, k.w - 2, 3, 0x7a4726);
  for (const x of [4, Math.floor(k.w / 2) + 2]) {
    b.rect(k.x + x, k.y + 7, Math.floor(k.w / 2) - 6, 13, 0xffffff);
    b.frame(k.x + x, k.y + 7, Math.floor(k.w / 2) - 6, 13, 0xc3c3cc);
  }
  // The blanket is a mess.
  for (let y = 27; y < k.h - 1; y++) {
    for (let x = 1; x < k.w - 1; x++) {
      if (y < 27 + Math.sin(x / 6) * 3 + (x > k.w * 0.6 ? 9 : 0) + 2) continue;
      const fold = Math.sin((x + y * 0.6) / 5) > 0.75;
      b.set(k.x + x, k.y + y, fold ? 0x2f5f94 : (x + y) % 12 < 1 ? 0x6fa4d8 : 0x3d7fc4);
    }
  }
}

export function drawCabinet(b: PixelBuffer, k: Box): void {
  b.rect(k.x, k.y, k.w, k.h, INK);
  b.rect(k.x + 1, k.y + 1, k.w - 2, k.h - 2, 0x9a6233);
  b.rect(k.x + 1, k.y + 1, k.w - 2, 1, 0xc88a4c);
  b.rect(k.x + Math.floor(k.w / 2), k.y + 2, 1, k.h - 3, 0x5a3320);
}

export function drawKitchen(b: PixelBuffer, k: Box): void {
  b.rect(k.x, k.y, k.w, k.h, INK);
  b.rect(k.x + 1, k.y + 1, k.w - 2, k.h - 2, 0xd8d3ca);
  b.rect(k.x + 1, k.y + k.h - 4, k.w - 2, 3, 0x8a5a3a);
  // Sink full of plates
  b.rect(k.x + 8, k.y + 4, 24, 14, 0x8b93a5);
  b.rect(k.x + 10, k.y + 6, 20, 10, 0x5f6a80);
  for (const [x, y] of [[15, 10], [21, 12], [25, 9]] as const) { b.disc(k.x + x, k.y + y, 3.4, 0xffffff); b.disc(k.x + x, k.y + y, 1.6, 0xc3c3cc); }
  // Cooker
  b.rect(k.x + k.w - 32, k.y + 3, 26, 17, 0x33343f);
  for (const [x, y] of [[8, 5], [18, 5], [8, 12], [18, 12]] as const) { b.disc(k.x + k.w - 32 + x, k.y + 3 + y, 3, 0x6b6d79); b.disc(k.x + k.w - 32 + x, k.y + 3 + y, 1.6, 0xd9603a); }
}

export function drawIcebox(b: PixelBuffer, k: Box): void {
  b.rect(k.x, k.y, k.w, k.h, INK);
  b.rect(k.x + 1, k.y + 1, k.w - 2, k.h - 2, 0xe6edf4);
  b.rect(k.x + 1, k.y + k.h - 5, k.w - 2, 4, 0xb4c0cf);
  b.rect(k.x + 5, k.y + k.h - 4, 10, 2, 0x5f6a80);
  for (const [x, y, c] of [[8, 5, 0xd93a34], [20, 9, 0xf2c14e], [13, 12, 0x3f8f4c]] as const) b.rect(k.x + x, k.y + y, 3, 3, c);
}

export function drawTable(b: PixelBuffer, k: Box): void {
  b.rect(k.x, k.y, k.w, k.h, INK);
  for (let y = 1; y < k.h - 1; y++) for (let x = 1; x < k.w - 1; x++) b.set(k.x + x, k.y + y, (x + (y >> 3)) % 9 === 0 ? 0xa9693a : 0xcc8d4e);
  b.rect(k.x + 1, k.y + 1, k.w - 2, 1, 0xe5b070);
  // Last night
  b.disc(k.x + k.w * 0.35, k.y + k.h * 0.35, 5, 0xffffff);
  b.disc(k.x + k.w * 0.35, k.y + k.h * 0.35, 3, 0xd99a50);
  for (const [x, y] of [[0.7, 0.3], [0.62, 0.7], [0.3, 0.75]] as const) { b.disc(k.x + k.w * x, k.y + k.h * y, 2.4, INK); b.disc(k.x + k.w * x, k.y + k.h * y, 1.7, 0x3f8f4c); }
}

export function drawSofa(b: PixelBuffer, k: Box): void {
  b.rect(k.x, k.y, k.w, k.h, INK);
  b.rect(k.x + 1, k.y + 1, k.w - 2, k.h - 2, 0x7a3c4c);
  b.rect(k.x + 1, k.y + 1, 8, k.h - 2, 0x95505f);
  const seat = Math.floor((k.h - 14) / 2);
  for (const y of [7, 7 + seat]) {
    b.rect(k.x + 10, k.y + y, k.w - 12, seat - 1, 0xa85c6c);
    b.rect(k.x + 10, k.y + y, k.w - 12, 1, 0xc67c8a);
  }
  b.rect(k.x + 13, k.y + 12, 8, 9, 0xf2c14e);
}

export function drawTv(b: PixelBuffer, k: Box): void {
  b.rect(k.x, k.y, k.w, k.h, INK);
  b.rect(k.x + 1, k.y + 1, k.w - 2, k.h - 2, 0x9a6233);
  b.rect(k.x + 3, k.y + 5, 5, k.h - 10, 0x22202c);
  b.rect(k.x + 3, k.y + 7, 1, k.h - 14, 0x7cc4e8);
}
