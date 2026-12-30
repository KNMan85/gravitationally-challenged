import type { PropKind } from '../core/props.ts';
import { PixelBuffer } from './pixel-buffer.ts';

const INK = 0x2a2030;

function image(w: number, h: number, draw: (b: PixelBuffer) => void, outline = true): PixelBuffer {
  const b = new PixelBuffer(w, h);
  draw(b);
  if (outline) b.outline(INK);
  return b;
}

/** The things he can knock over, standing. Seen from above. */
export const STANDING: Record<PropKind, () => PixelBuffer> = {
  cans: () => image(22, 22, (b) => {
    for (let i = 0; i < 6; i++) can(b, 11 + Math.cos((i * Math.PI) / 3) * 5.4, 11 + Math.sin((i * Math.PI) / 3) * 5.4, 0xc9413a);
    can(b, 11, 11, 0xe8604a);
  }),
  boxes: () => image(22, 22, (b) => {
    for (const [x, y, c] of [[2, 3, 0xe0a030], [11, 2, 0x3d7fc4], [3, 11, 0x3d7fc4], [12, 11, 0xe0a030]] as const) box(b, x, y, c);
    box(b, 7, 7, 0xf2c14e);
  }),
  bottles: () => image(22, 22, (b) => {
    for (const [x, y] of [[6, 5], [11, 4], [16, 6], [5, 11], [11, 10], [17, 12], [8, 16], [14, 17]] as const) {
      b.disc(x, y, 2.9, INK);
      b.disc(x, y, 2.2, 0x3f8f4c);
      b.rect(x - 1, y - 1, 2, 2, 0xf2c14e);
    }
  }),
  fruit: () => image(20, 20, (b) => {
    b.disc(10, 10, 7.6, 0x9a6233);
    b.disc(10, 10, 6.3, 0x5a3320);
    for (const [x, y, c] of [[7, 7, 0xd93a34], [12, 6, 0xe8804a], [14, 11, 0xd93a34], [6, 12, 0xe8804a], [10, 14, 0xd93a34], [10, 10, 0xf05a48]] as const) apple(b, x, y, c);
  }),
  sign: () => image(16, 14, (b) => {
    b.rect(2, 2, 12, 4, 0xf2c14e);
    b.rect(2, 8, 12, 4, 0xe0a030);
    b.rect(2, 6, 12, 2, 0x8a5a20);
    b.rect(7, 3, 2, 2, INK);
    b.rect(7, 9, 2, 2, INK);
  }),
  plant: () => image(26, 26, (b) => {
    b.disc(13, 13, 5.5, 0xb0603a);
    leaves(b, 13, 13, 10);
  }),
  cone: () => image(14, 14, (b) => {
    b.rect(2, 2, 10, 10, 0xb84a24);
    b.disc(7, 7, 4.4, 0xe8703a);
    b.disc(7, 7, 3, 0xf6f1e0);
    b.disc(7, 7, 1.8, 0xe8703a);
  }),
  trash: () => image(20, 20, (b) => {
    b.disc(10, 10, 7.6, 0x4c6a5a);
    b.disc(10, 10, 5.8, 0x26302e);
    for (const [x, y, c] of [[8, 8, 0xf6f1e0], [12, 9, 0xd93a34], [9, 12, 0xf2c14e], [12, 13, 0x8b93a5]] as const) b.rect(x - 1, y - 1, 3, 2, c);
  }),
  cart: () => image(18, 28, (b) => cart(b)),
};

/** What they turn into when he has been there. */
export const PIECE: Record<PropKind, (variant: number) => PixelBuffer> = {
  cans: () => image(9, 7, (b) => {
    b.rect(1, 1, 7, 5, 0xc9413a);
    b.rect(1, 1, 7, 1, 0xee7a66);
    b.rect(1, 1, 1, 5, 0xd3d8e2);
    b.rect(7, 1, 1, 5, 0xa9b0c0);
    b.rect(3, 2, 3, 2, 0xf6f1e0);
  }),
  boxes: (v) => image(11, 9, (b) => {
    const color = v % 2 ? 0x3d7fc4 : 0xf2c14e;
    b.rect(1, 1, 9, 7, color);
    b.rect(3, 3, 4, 3, 0xf6f1e0);
    if (v % 3 === 0) for (const [x, y] of [[8, 1], [9, 3], [8, 6]] as const) b.rect(x, y, 2, 1, 0xd99a50);
  }),
  bottles: (v) => image(12, 7, (b) => {
    if (v % 2) {
      b.rect(1, 2, 6, 3, 0x3f8f4c);
      b.rect(7, 3, 3, 1, 0x3f8f4c);
      b.rect(2, 2, 3, 1, 0x7cc474);
      b.set(10, 3, 0xf2c14e);
    } else {
      // Broken glass and a puddle.
      b.ellipse(6, 3.5, 4.5, 2.4, 0, 0xe0a83c);
      for (const [x, y] of [[2, 2], [5, 4], [9, 2]] as const) b.rect(x, y, 2, 1, 0x7cc474);
    }
  }),
  fruit: (v) => image(7, 7, (b) => apple(b, 3.5, 3.5, v % 2 ? 0xd93a34 : 0xe8804a)),
  sign: () => image(16, 14, (b) => {
    b.rect(2, 2, 12, 10, 0xf2c14e);
    b.rect(4, 4, 8, 6, 0xf6d676);
    b.rect(7, 4, 2, 4, INK);
    b.rect(7, 9, 2, 1, INK);
  }),
  plant: () => image(28, 20, (b) => {
    b.ellipse(19, 10, 6, 4.5, 0, 0x5a3a28);
    b.rect(3, 6, 8, 8, 0xb0603a);
    b.rect(3, 6, 2, 8, 0xd0805a);
    leaves(b, 18, 10, 8);
  }),
  cone: () => image(18, 14, (b) => {
    b.rect(2, 2, 3, 10, 0xb84a24);
    for (let i = 0; i < 11; i++) b.rect(5 + i, 3 + Math.floor(i / 3), 1, 8 - 2 * Math.floor(i / 3), i > 3 && i < 7 ? 0xf6f1e0 : 0xe8703a);
  }),
  trash: (v) => v === 0 ? image(18, 18, (b) => {
    b.rect(2, 4, 14, 10, 0x4c6a5a);
    b.rect(2, 4, 14, 2, 0x6f9080);
    b.rect(14, 5, 2, 8, 0x26302e);
  }) : image(8, 8, (b) => {
    b.rect(1, 2, 5, 4, [0xf6f1e0, 0xd93a34, 0xf2c14e, 0x8b93a5, 0x6cb04c][v % 5]!);
    b.rect(2, 1, 3, 1, 0xc3c3cc);
  }),
  cart: () => image(18, 28, (b) => cart(b)),
};

function can(b: PixelBuffer, x: number, y: number, color: number): void {
  b.disc(x, y, 3, INK);
  b.disc(x, y, 2.5, color);
  b.disc(x, y, 1.6, 0xd3d8e2);
  b.set(Math.floor(x) - 1, Math.floor(y) - 1, 0xffffff);
}

function box(b: PixelBuffer, x: number, y: number, color: number): void {
  b.rect(x, y, 8, 8, INK);
  b.rect(x + 1, y + 1, 6, 6, color);
  b.rect(x + 2, y + 3, 4, 2, 0xf6f1e0);
}

function apple(b: PixelBuffer, x: number, y: number, color: number): void {
  b.disc(x, y, 2.3, color);
  b.set(Math.floor(x) - 1, Math.floor(y) - 1, 0xffc9a8);
  b.set(Math.floor(x), Math.floor(y) - 2, 0x3f8f4c);
}

function leaves(b: PixelBuffer, x: number, y: number, size: number): void {
  for (let i = 0; i < 9; i++) {
    const angle = (i * Math.PI * 2) / 9 + 0.3;
    const length = size * (i % 2 ? 0.75 : 1);
    b.line(x, y, x + Math.cos(angle) * length, y + Math.sin(angle) * length, 2.6, i % 2 ? 0x57a34e : 0x3f8443);
  }
  b.disc(x, y, 2, 0x86c564);
}

function cart(b: PixelBuffer): void {
  b.rect(3, 3, 12, 20, 0x8b93a5);
  for (let y = 4; y < 22; y++) for (let x = 4; x < 14; x++) if (x % 3 !== 0 && y % 3 !== 0) b.set(x, y, 0x4c5266);
  b.frame(3, 3, 12, 20, 0xd3d8e2);
  b.rect(2, 24, 14, 2, 0xc9413a);
  b.rect(3, 23, 1, 1, 0xd3d8e2);
  b.rect(14, 23, 1, 1, 0xd3d8e2);
}

/** Pictures for the shopping list, 16 x 16. */
export const ICONS: Record<string, () => PixelBuffer> = {
  milk: () => image(16, 16, (b) => {
    b.rect(4, 5, 8, 9, 0xf6f8ff);
    b.rect(4, 9, 8, 3, 0x3d7fc4);
    b.rect(5, 2, 6, 3, 0xc5d3e6);
    b.rect(5, 2, 6, 1, 0x3d7fc4);
  }),
  pizza: () => image(16, 16, (b) => {
    b.disc(8, 8, 6.3, 0xc98a45);
    b.disc(8, 8, 5, 0xf2c14e);
    for (const [x, y] of [[6, 6], [10, 6], [8, 10], [11, 9], [5, 9]] as const) b.rect(x - 1, y - 1, 2, 2, 0xd93a34);
  }),
  cheese: () => image(16, 16, (b) => {
    for (let y = 0; y < 8; y++) b.rect(2, 5 + y, 12, 1, 0xf2c14e);
    b.rect(2, 5, 12, 2, 0xffe08a);
    for (const [x, y] of [[4, 9], [8, 8], [11, 10]] as const) b.rect(x, y, 2, 2, 0xc98a30);
  }),
  bread: () => image(16, 16, (b) => {
    b.ellipse(8, 8.5, 6.4, 4, 0, 0xb0713a);
    b.ellipse(8, 7.8, 5.6, 3.1, 0, 0xd99a50);
    for (const x of [5, 8, 11]) b.rect(x, 6, 1, 4, 0xf3cf93);
  }),
  bananas: () => image(16, 16, (b) => {
    b.line(4, 4, 5, 9, 3, 0xe0a030);
    b.line(5, 9, 12, 12, 3, 0xe0a030);
    b.line(5, 3, 7, 8, 3, 0xf7d34e);
    b.line(7, 8, 13, 10, 3, 0xf7d34e);
    b.rect(4, 2, 2, 2, 0x5a3320);
  }),
  coffee: () => image(16, 16, (b) => {
    b.rect(4, 3, 8, 11, 0x6b3f2a);
    b.rect(4, 3, 8, 2, 0xc9a066);
    b.rect(5, 7, 6, 4, 0xf2c14e);
    b.rect(7, 8, 2, 2, 0x5a3320);
  }),
  beans: () => image(16, 16, (b) => {
    b.rect(4, 3, 8, 11, 0x3d9aa0);
    b.rect(4, 3, 8, 2, 0xd3d8e2);
    b.rect(4, 12, 8, 2, 0xa9b0c0);
    b.rect(5, 7, 6, 3, 0xe8804a);
  }),
  eggs: () => image(16, 16, (b) => {
    b.rect(2, 8, 12, 5, 0x8a8f9c);
    for (const x of [4, 8, 12]) {
      b.disc(x, 7.5, 2.3, 0xf3dcc0);
      b.set(x - 1, 6, 0xffffff);
    }
  }),
  paper: () => image(16, 16, (b) => {
    b.disc(8, 7, 5.4, 0xf6f8ff);
    b.disc(8, 7, 2, 0xb09a80);
    b.rect(10, 7, 4, 7, 0xe3e8f2);
  }),
  fridge: () => image(16, 16, (b) => {
    b.rect(3, 1, 10, 14, 0xe6edf4);
    b.rect(3, 6, 10, 1, 0x8b93a5);
    b.rect(5, 3, 1, 2, 0x5f6a80);
    b.rect(5, 8, 1, 4, 0x5f6a80);
    b.rect(9, 9, 2, 2, 0xd93a34);
  }),
  checkout: () => image(16, 16, (b) => {
    b.disc(8, 8, 6, 0xe0a030);
    b.disc(8, 8, 4.6, 0xf7d34e);
    b.rect(7, 4, 2, 8, 0x8a5a20);
    b.rect(5, 5, 5, 1, 0x8a5a20);
    b.rect(6, 7, 4, 1, 0x8a5a20);
    b.rect(6, 10, 5, 1, 0x8a5a20);
  }),
  beer: () => image(16, 16, (b) => {
    b.rect(3, 4, 8, 10, 0xe9a52c);
    b.rect(3, 2, 8, 4, 0xfffbe8);
    b.rect(5, 7, 1, 6, 0xffd77a);
    b.rect(11, 6, 2, 1, 0xd3d8e2);
    b.rect(13, 6, 1, 5, 0xd3d8e2);
    b.rect(11, 11, 2, 1, 0xd3d8e2);
  }),
  food: () => image(16, 16, (b) => {
    b.ellipse(8, 6.5, 6, 4, 0, 0xd99a50);
    b.rect(2, 8, 12, 1, 0x6cb04c);
    b.rect(2, 9, 12, 2, 0x7a3f28);
    b.rect(3, 11, 10, 2, 0xc98a45);
    for (const [x, y] of [[5, 5], [8, 4], [11, 5]] as const) b.set(x, y, 0xfff0cc);
  }),
};

/** Ring on the floor with a gap that turns, and a green part that grows while he stands still. */
export function drawRing(b: PixelBuffer, radius: number, progress: number, turn: number): void {
  b.clear();
  const c = b.width / 2;
  for (let y = 0; y < b.height; y++) {
    for (let x = 0; x < b.width; x++) {
      const dx = x + 0.5 - c;
      const dy = y + 0.5 - c;
      const distance = Math.hypot(dx, dy);
      if (distance > radius) continue;
      // 0 at the top, then clockwise to 1.
      const around = (Math.atan2(dx, -dy) / (Math.PI * 2) + 1) % 1;
      const filled = around < progress;
      if (distance > radius - 3) {
        const dash = ((around * 12 + turn) % 1 + 1) % 1 < 0.6;
        if (filled) b.set(x, y, 0x4fc45a);
        else if (dash) b.set(x, y, 0xe8502f);
      } else if (filled) {
        b.set(x, y, 0x7ee08a, 130);
      } else {
        b.set(x, y, 0xffe08a, 90);
      }
    }
  }
}

/** Points the way to something outside the screen. */
export function drawArrow(b: PixelBuffer, angle: number): void {
  b.clear();
  const c = b.width / 2;
  const f = { x: Math.cos(angle), y: Math.sin(angle) };
  for (let i = -3; i <= 4; i += 0.5) {
    const half = ((4 - i) / 7) * 5;
    b.line(c + f.x * i - f.y * half, c + f.y * i + f.x * half, c + f.x * i + f.y * half, c + f.y * i - f.x * half, 1.4, 0xe8502f);
  }
  b.outline(INK);
}
