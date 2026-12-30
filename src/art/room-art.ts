import { UNITS_PER_PIXEL } from '../config.ts';
import type { Level } from '../levels/level.ts';
import {
  drawBed, drawCabinet, drawConcreteFloor, drawDoor, drawGap, drawIcebox, drawKitchen, drawRail, drawShaft, drawSofa, drawSteps,
  drawTable, drawTv, drawWoodFloor,
} from './home-art.ts';
import { INK, drawText, noise, shade, textWidth } from './paint.ts';
import { PixelBuffer } from './pixel-buffer.ts';
import {
  drawBench, drawFountain, drawHouse, drawManhole, drawMarket, drawStand, drawTownFloor, drawTree,
} from './town-art.ts';

export type BlockKind =
  | 'wall' | 'crate' | 'beer' | 'shelf' | 'fridge' | 'produce' | 'counter'
  | 'bed' | 'cabinet' | 'kitchen' | 'icebox' | 'table' | 'sofa' | 'tv' | 'door' | 'rail'
  | 'house' | 'market' | 'tree' | 'fountain' | 'bench' | 'stand' | 'edge';
export type FloorKind = 'old' | 'store' | 'wood' | 'concrete' | 'town';
interface Box { x: number; y: number; w: number; h: number }
/** Position and size in art pixels. */
export interface Block extends Box { kind: BlockKind }

const TILE = 20;

/** No square shadow under these. */
const FLAT_OR_ROUND = new Set<BlockKind>(['rail', 'door', 'tree', 'fountain']);

const px = (units: number) => Math.round(units / UNITS_PER_PIXEL);
const scaled = <T extends Box>(r: T): T => ({ ...r, x: px(r.x), y: px(r.y), w: px(r.w), h: px(r.h) });

/** The whole level as one picture: floor, holes, furniture and houses. */
export function drawRoom(level: Level): PixelBuffer {
  const b = new PixelBuffer(px(level.w), px(level.h));
  if (level.town) {
    drawTownFloor(b, { roads: level.town.roads.map((r) => ({ ...r, from: px(r.from) })), grass: level.town.grass.map(scaled) });
  } else if (level.floor === 'store') drawStoreFloor(b);
  else if (level.floor === 'wood') drawWoodFloor(b);
  else if (level.floor === 'concrete') drawConcreteFloor(b);
  else drawFloor(b);
  for (const s of level.slopes) drawSteps(b, scaled(s), s.downX);
  for (const m of level.marks) drawMat(b, scaled(m));
  for (const h of level.holes.map(scaled)) {
    if (h.kind === 'manhole') drawManhole(b, h);
    else if (h.kind === 'shaft') drawShaft(b, h);
    else drawGap(b, h);
  }
  const blocks = level.obstacles.filter((o) => o.kind !== 'edge').map(scaled);
  for (const k of blocks) if (!FLAT_OR_ROUND.has(k.kind)) b.darken(k.x + 2, k.y + 3, k.w, k.h, 0.68);
  for (const k of blocks) DRAW[k.kind](b, k);
  for (const t of level.signs) {
    const pad = t.size + 3;
    b.rect(px(t.x) - pad, px(t.y) - pad, textWidth(t.text, t.size) + 2 * pad, 5 * t.size + 2 * pad, INK);
    b.frame(px(t.x) - pad + 1, px(t.y) - pad + 1, textWidth(t.text, t.size) + 2 * pad - 2, 5 * t.size + 2 * pad - 2, 0xf2c14e);
    drawText(b, t.text, px(t.x), px(t.y), t.size, t.color);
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

const DRAW: Record<BlockKind, (b: PixelBuffer, k: Block) => void> = {
  wall: drawWall,
  crate: drawCrate,
  beer: drawBeerCrates,
  shelf: drawShelf,
  fridge: drawFridge,
  produce: drawProduce,
  counter: drawCounter,
  bed: drawBed, cabinet: drawCabinet, kitchen: drawKitchen, icebox: drawIcebox, table: drawTable, sofa: drawSofa, tv: drawTv,
  door: drawDoor, rail: drawRail, house: drawHouse, market: drawMarket, tree: drawTree, fountain: drawFountain, bench: drawBench,
  stand: drawStand, edge: () => {},
};

function drawStoreFloor(b: PixelBuffer): void {
  for (let y = 0; y < b.height; y++) {
    for (let x = 0; x < b.width; x++) {
      const dark = (Math.floor(x / TILE) + Math.floor(y / TILE)) % 2 === 1;
      const inX = x % TILE;
      const inY = y % TILE;
      const n = noise(x, y);
      let color = dark ? 0xc2d4d2 : 0xe6ebdf;
      if (inX === 0 || inY === 0) color = dark ? 0xadc2c2 : 0xd0d9cf;
      else if (n > 0.985) color = dark ? 0xb3c8c8 : 0xd6dfd4;
      // A little shine in the light tiles.
      else if (!dark && inX + inY > 9 && inX + inY < 13 && inX > 2 && inX < 9) color = 0xf6f8ee;
      b.set(x, y, color);
    }
  }
}

function drawMat(b: PixelBuffer, k: Box): void {
  b.rect(k.x, k.y, k.w, k.h, 0x4a5568);
  b.frame(k.x + 1, k.y + 1, k.w - 2, k.h - 2, 0x6b7a90);
  for (let y = 3; y < k.h - 3; y++) {
    for (let x = 3; x < k.w - 3; x++) if ((x + y) % 4 === 0) b.set(k.x + x, k.y + y, 0x3b4456);
  }
}

const GOODS = [0xd93a34, 0xf2c14e, 0x3f8f4c, 0x3d7fc4, 0xe8804a, 0xf6f1e0, 0x8a4fa0, 0x6cc0c8];

/** Rack seen from above, with goods along both long sides. */
function drawShelf(b: PixelBuffer, k: Block): void {
  b.rect(k.x, k.y, k.w, k.h, 0x6d7488);
  const middle = Math.floor(k.w / 2);
  b.rect(k.x + middle - 2, k.y + 1, 4, k.h - 2, 0xa9b0c0);
  b.rect(k.x + middle - 2, k.y + 1, 1, k.h - 2, 0xd3d8e2);
  const depth = middle - 5;
  for (const [side, x0] of [[0, k.x + 2], [1, k.x + middle + 3]] as const) {
    let y = k.y + 2;
    while (y < k.y + k.h - 5) {
      // The same product for a stretch, then the next one.
      const stretch = 3 + Math.floor(noise(y + side * 57, k.x) * 4);
      const color = GOODS[Math.floor(noise(k.x + side * 31, y) * GOODS.length)]!;
      const size = 3 + Math.floor(noise(y, side + k.x) * 2);
      for (let i = 0; i < stretch && y < k.y + k.h - size - 1; i++, y += size + 1) {
        for (let x = 0; x + size <= depth; x += size + 1) {
          if (noise(x0 + x, y) < 0.08) continue;
          b.rect(x0 + x, y, size, size, shade(color, 0.7));
          b.rect(x0 + x, y, size - 1, size - 1, color);
          b.set(x0 + x, y, shade(color, 1.35));
        }
      }
      y += 1;
    }
  }
  b.frame(k.x, k.y, k.w, k.h, INK);
}

function drawFridge(b: PixelBuffer, k: Block): void {
  b.rect(k.x, k.y, k.w, k.h, 0xdfe7ee);
  const doors = Math.max(1, Math.round(k.w / 40));
  const width = Math.floor((k.w - 2) / doors);
  for (let d = 0; d < doors; d++) {
    const x0 = k.x + 2 + d * width;
    for (let y = 4; y < k.h - 5; y++) {
      for (let x = 0; x < width - 3; x++) {
        const good = noise(Math.floor(x / 4) + x0, Math.floor(y / 5) + 3);
        const gap = x % 4 === 3 || y % 5 === 4;
        let color = gap ? 0x3f6e8c : shade(GOODS[Math.floor(good * GOODS.length)]!, 0.85);
        if ((x + y) % 17 < 3) color = 0xbfe3ee;
        b.set(x0 + x, k.y + y, color);
      }
    }
    b.frame(x0 - 1, k.y + 3, width - 1, k.h - 7, 0x8fb7c9);
  }
  b.rect(k.x + 1, k.y + k.h - 4, k.w - 2, 1, 0xffffff);
  b.rect(k.x + 1, k.y + k.h - 3, k.w - 2, 2, 0xa8b8c6);
  b.frame(k.x, k.y, k.w, k.h, INK);
}

function drawProduce(b: PixelBuffer, k: Block): void {
  b.rect(k.x, k.y, k.w, k.h, 0x9a6233);
  const fruits = [0xd93a34, 0xf2c14e, 0x6cb04c, 0xe8804a, 0x8a4fa0, 0x9ccc52];
  const w = Math.floor((k.w - 2) / 3);
  const h = Math.floor((k.h - 2) / 2);
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 3; col++) {
      const x0 = k.x + 1 + col * w;
      const y0 = k.y + 1 + row * h;
      const color = fruits[Math.floor(noise(k.x + col * 7, k.y + row * 13) * fruits.length)]!;
      b.rect(x0 + 1, y0 + 1, w - 2, h - 2, shade(color, 0.45));
      for (let y = 4; y < h - 2; y += 4) {
        for (let x = 4; x < w - 2; x += 4) {
          const cx = x0 + x + ((y / 4) % 2);
          b.disc(cx, y0 + y, 2.2, shade(color, 0.75));
          b.disc(cx - 0.4, y0 + y - 0.4, 1.6, color);
          b.set(Math.floor(cx) - 1, y0 + y - 1, shade(color, 1.4));
        }
      }
      b.frame(x0, y0, w, h, 0xc88a4c);
    }
  }
  b.frame(k.x, k.y, k.w, k.h, INK);
}

/** Checkout with a belt and a till. */
function drawCounter(b: PixelBuffer, k: Block): void {
  b.rect(k.x, k.y, k.w, k.h, 0xc9ced8);
  b.rect(k.x + 1, k.y + 1, k.w - 2, 1, 0xffffff);
  b.rect(k.x + 5, k.y + 4, k.w - 10, k.h - 30, 0x33343f);
  for (let y = 6; y < k.h - 28; y += 5) b.rect(k.x + 6, k.y + y, k.w - 12, 1, 0x4c4e5c);
  for (let i = 0; i < 4; i++) {
    const color = GOODS[Math.floor(noise(k.x, i * 9) * GOODS.length)]!;
    b.rect(k.x + 8 + (i % 2) * 5, k.y + 8 + i * 9, 5, 6, color);
    b.rect(k.x + 8 + (i % 2) * 5, k.y + 8 + i * 9, 5, 1, shade(color, 1.35));
  }
  const y = k.y + k.h - 22;
  b.rect(k.x + 4, y, k.w - 8, 16, 0x4a5568);
  b.rect(k.x + 6, y + 2, k.w - 12, 5, 0x7ee08a);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) b.rect(k.x + 7 + i * 4, y + 9 + j * 3, 2, 2, 0xf6f1e0);
  b.frame(k.x, k.y, k.w, k.h, INK);
}
