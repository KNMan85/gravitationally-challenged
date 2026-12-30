import { PixelBuffer } from './pixel-buffer.ts';
import { INK, noise, pick, shade } from './paint.ts';

interface Box { x: number; y: number; w: number; h: number }
/** In art pixels. */
export interface TownPicture { roads: { axis: 'x' | 'y'; from: number }[]; grass: Box[] }

/** Across a street, in art pixels. Matches STREET in the level. */
const WALK = 55;
const BIKE = 80;
const ROAD_END = 170;
const BIKE_END = 195;
const WIDTH = 250;

type Part = 'walk' | 'bike' | 'road';
function part(across: number): Part | null {
  if (across < 0 || across >= WIDTH) return null;
  if (across < WALK || across >= BIKE_END) return 'walk';
  return across < BIKE || across >= ROAD_END ? 'bike' : 'road';
}

export function drawTownFloor(b: PixelBuffer, town: TownPicture): void {
  const rows = town.roads.filter((r) => r.axis === 'x').map((r) => r.from);
  const cols = town.roads.filter((r) => r.axis === 'y').map((r) => r.from);
  const within = (list: number[], v: number) => {
    for (const from of list) if (v >= from && v < from + WIDTH) return v - from;
    return -1;
  };
  const columnAt = Array.from({ length: b.width }, (_, x) => within(cols, x));
  for (let y = 0; y < b.height; y++) {
    const v = within(rows, y);
    for (let x = 0; x < b.width; x++) {
      const u = columnAt[x]!;
      b.set(x, y, streetColor(x, y, u, v));
    }
  }
  for (const g of town.grass) drawGrass(b, g);
}

function streetColor(x: number, y: number, u: number, v: number): number {
  const across = part(v); // the street along x
  const down = part(u); // the street along y
  const n = noise(x, y);
  if (!across && !down) return paving(x, y, n, 0x8f8b93); // alleys and yards
  if (across === 'road' || down === 'road') {
    const color = n > 0.96 ? 0x5a5865 : n < 0.03 ? 0x43414e : 0x4c4a57;
    if (across && down) {
      // Crossing: zebra stripes where the pavements meet the road.
      if (across === 'road' && down === 'walk') return zebra(v - BIKE, u < WALK ? u : u - BIKE_END) ? 0xe8e6da : color;
      if (down === 'road' && across === 'walk') return zebra(u - BIKE, v < WALK ? v : v - BIKE_END) ? 0xe8e6da : color;
      return color;
    }
    const lane = across ? v : u;
    const along = across ? x : y;
    if (lane === BIKE || lane === ROAD_END - 1) return 0xd9d5c4;
    if (Math.abs(lane - 125) < 1 && along % 24 < 13) return 0xe8e6da;
    return color;
  }
  if (across === 'bike' || down === 'bike') {
    if (across === 'walk' || down === 'walk') return n > 0.95 ? 0x5a7fa0 : 0x4f7394;
    const lane = across === 'bike' ? v : u;
    const edge = lane === WALK || lane === BIKE - 1 || lane === ROAD_END || lane === BIKE_END - 1;
    return edge ? 0x7c98ad : n > 0.95 ? 0x5a7fa0 : 0x4f7394;
  }
  const lane = across ? v : u;
  const kerb = lane === WALK - 1 || lane === BIKE_END;
  return kerb && !(across && down) ? 0xe6e1d2 : paving(x, y, n, 0xc4bdb2);
}

const zebra = (across: number, along: number) => across % 11 >= 2 && across % 11 < 8 && along > 14 && along < 42;

function paving(x: number, y: number, n: number, base: number): number {
  const row = Math.floor(y / 14);
  const shifted = x + (row % 2) * 11;
  if (y % 14 === 0 || shifted % 22 === 0) return shade(base, 0.82);
  if (y % 14 === 1 || shifted % 22 === 1) return shade(base, 1.07);
  const stone = noise(Math.floor(shifted / 22), row * 3.1);
  if (n > 0.985) return shade(base, 0.86);
  return stone > 0.8 ? shade(base, 0.95) : stone < 0.15 ? shade(base, 1.04) : base;
}

function drawGrass(b: PixelBuffer, g: Box): void {
  for (let y = 0; y < g.h; y++) {
    for (let x = 0; x < g.w; x++) {
      const n = noise(x, y);
      const patch = noise(Math.floor(x / 9 + Math.sin(y / 7)), Math.floor(y / 9 + Math.sin(x / 8)));
      // A winding gravel path through the middle, both ways.
      const path = Math.abs(y - g.h / 2 - 62 - Math.sin(x / 45) * 14) < 12 || Math.abs(x - g.w * 0.68 - Math.sin(y / 40) * 14) < 12;
      let color = patch > 0.6 ? 0x67a552 : 0x5d9a4b;
      if (path) color = n > 0.9 ? 0xb89f74 : n < 0.08 ? 0xe0cba0 : 0xd0b88a;
      else if (n > 0.965) color = 0x82bd62;
      else if (n < 0.004) color = 0xf2e27a;
      else if (n < 0.03) color = 0x4c843f;
      b.set(g.x + x, g.y + y, color);
    }
  }
  b.frame(g.x, g.y, g.w, g.h, 0x3f7038);
}

const ROOFS = [0xa65a48, 0x7d6a8c, 0x5e7f86, 0x9a7a52, 0x6f7a94, 0x8c5563, 0x6d8a62];

export function drawHouse(b: PixelBuffer, k: Box): void {
  roof(b, k, pick(ROOFS, noise(k.x, k.y + 7) * 97));
}

export function drawMarket(b: PixelBuffer, k: Box): void {
  roof(b, k, 0x3f8f7a);
  // Striped awning over the entrance side.
  for (let x = 1; x < k.w - 1; x++) for (let y = 1; y < 12; y++) b.set(k.x + x, k.y + y, Math.floor(x / 8) % 2 ? 0xf6f1e0 : 0xd93a34);
  b.rect(k.x + 1, k.y + 11, k.w - 2, 1, INK);
}

function roof(b: PixelBuffer, k: Box, color: number): void {
  for (let y = 0; y < k.h; y++) {
    for (let x = 0; x < k.w; x++) {
      const row = Math.floor(y / 6);
      const seam = y % 6 === 5 || (x + (row % 2) * 7) % 14 === 0;
      const old = noise(Math.floor((x + (row % 2) * 7) / 14) + k.x, row + k.y);
      b.set(k.x + x, k.y + y, seam ? shade(color, 0.86) : old > 0.85 ? shade(color, 1.08) : old < 0.12 ? shade(color, 0.93) : color);
    }
  }
  // Low wall round the edge.
  for (let i = 0; i < 5; i++) b.frame(k.x + i, k.y + i, k.w - 2 * i, k.h - 2 * i, i === 0 ? INK : i === 4 ? shade(color, 0.6) : shade(color, 1.28));
  // Air conditioning and skylights.
  const step = 62;
  for (let y = 18; y + 34 < k.h; y += step) {
    for (let x = 16; x + 34 < k.w; x += step) {
      const n = noise(k.x + x, k.y + y);
      if (n > 0.72) fan(b, k.x + x, k.y + y);
      else if (n < 0.3) skylight(b, k.x + x, k.y + y);
    }
  }
}

function fan(b: PixelBuffer, x: number, y: number): void {
  b.darken(x + 3, y + 3, 22, 22, 0.7);
  b.rect(x, y, 22, 22, INK);
  b.rect(x + 1, y + 1, 20, 20, 0xb9c0cc);
  b.disc(x + 11, y + 11, 8, 0x545c70);
  for (const a of [0.4, 1.97, 3.54, 5.11]) b.line(x + 11, y + 11, x + 11 + Math.cos(a) * 6, y + 11 + Math.sin(a) * 6, 2.4, 0x8d95a8);
}

function skylight(b: PixelBuffer, x: number, y: number): void {
  b.rect(x, y, 26, 16, INK);
  b.rect(x + 1, y + 1, 24, 14, 0x8cc7dc);
  for (let i = 0; i < 12; i++) b.rect(x + 3 + i, y + 13 - i, 3, 1, 0xc8ecf4);
  b.rect(x + 12, y + 1, 2, 14, 0x55606f);
}

export function drawTree(b: PixelBuffer, k: Box): void {
  const x = k.x + k.w / 2;
  const y = k.y + k.h / 2;
  const r = k.w / 2;
  b.disc(x, y, r + 1, INK);
  b.disc(x, y, r, 0x2f6b39);
  for (let i = 0; i < 26; i++) {
    const a = noise(k.x + i, k.y) * Math.PI * 2;
    const d = Math.sqrt(noise(i, k.x)) * (r - 4);
    b.disc(x + Math.cos(a) * d - 1, y + Math.sin(a) * d - 1, 3.4, i % 3 ? 0x43894a : 0x5ba257);
  }
  for (let i = 0; i < 7; i++) b.disc(x - r * 0.3 + noise(i, 3) * 8 - 4, y - r * 0.35 + noise(3, i) * 8 - 4, 1.6, 0x8cc86c);
}

export function drawFountain(b: PixelBuffer, k: Box): void {
  const x = k.x + k.w / 2;
  const y = k.y + k.h / 2;
  const r = k.w / 2;
  b.disc(x, y, r, INK);
  b.disc(x, y, r - 1, 0xc8c3ba);
  b.disc(x, y, r - 6, 0x6d6a72);
  b.disc(x, y, r - 7, 0x4d9cc4);
  for (let i = 0; i < 40; i++) {
    const a = noise(i, 1) * Math.PI * 2;
    const d = 6 + noise(1, i) * (r - 16);
    b.rect(Math.round(x + Math.cos(a) * d), Math.round(y + Math.sin(a) * d), 3, 1, 0x9ad6e8);
  }
  b.disc(x, y, 7, INK);
  b.disc(x, y, 6, 0xd8d3ca);
  b.disc(x, y, 3, 0xe8fbff);
}

export function drawBench(b: PixelBuffer, k: Box): void {
  b.rect(k.x, k.y, k.w, k.h, INK);
  for (let y = 1; y < k.h - 1; y++) b.rect(k.x + 1, k.y + y, k.w - 2, 1, y % 4 === 0 ? 0x6b3f2a : y % 4 === 1 ? 0xcc8d4e : 0xb0713a);
}

/** Hot dog stand with a parasol. */
export function drawStand(b: PixelBuffer, k: Box): void {
  b.rect(k.x, k.y, k.w, k.h, INK);
  b.rect(k.x + 1, k.y + 1, k.w - 2, k.h - 2, 0xd3d8e2);
  const x = k.x + k.w / 2;
  const y = k.y + k.h / 2;
  const r = k.h / 2 - 1;
  for (let py = -r; py <= r; py++) {
    for (let px = -r * 1.6; px <= r * 1.6; px++) {
      if (Math.hypot(px / 1.6, py) > r) continue;
      const slice = Math.floor(((Math.atan2(py, px / 1.6) + Math.PI) / (Math.PI * 2)) * 8);
      b.set(Math.round(x + px), Math.round(y + py), slice % 2 ? 0xf2c14e : 0xd93a34);
    }
  }
}

/** Open hole in the street. */
export function drawManhole(b: PixelBuffer, k: Box): void {
  const x = k.x + k.w / 2;
  const y = k.y + k.h / 2;
  const r = k.w / 2;
  b.disc(x, y, r, 0x8d8a94);
  b.disc(x, y, r - 1, 0x5b5964);
  b.disc(x, y, r - 3, 0x17121e);
  b.disc(x + 1, y + 2, r - 5, 0x0c0911);
  for (let i = 0; i < 3; i++) b.rect(x - 3, Math.round(y - r + 5 + i * 4), 6, 1, 0x6f6c78);
  // The lid lies next to it.
  const lx = x + r + 5;
  const ly = y + r - 5;
  b.disc(lx, ly, 8, INK);
  b.disc(lx, ly, 7, 0x77747f);
  for (let i = -4; i <= 4; i += 3) b.rect(Math.round(lx - 4), Math.round(ly + i), 8, 1, 0x55525d);
}
