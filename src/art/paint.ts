import type { PixelBuffer } from './pixel-buffer.ts';

export const INK = 0x2a2030;

/** Same "random" value for the same pixel every time. */
export function noise(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

export function shade(color: number, factor: number): number {
  const part = (shift: number) => Math.min(255, Math.round(((color >> shift) & 255) * factor)) << shift;
  return part(16) | part(8) | part(0);
}

export const pick = <T>(list: readonly T[], n: number): T => list[Math.abs(Math.floor(n)) % list.length]!;

const LETTERS: Record<string, string[]> = {
  A: ['.#.', '#.#', '###', '#.#', '#.#'], E: ['###', '#..', '##.', '#..', '###'], H: ['#.#', '#.#', '###', '#.#', '#.#'],
  K: ['#.#', '#.#', '##.', '#.#', '#.#'], M: ['#...#', '##.##', '#.#.#', '#...#', '#...#'], O: ['###', '#.#', '#.#', '#.#', '###'],
  R: ['##.', '#.#', '##.', '#.#', '#.#'], T: ['###', '.#.', '.#.', '.#.', '.#.'], W: ['#...#', '#...#', '#.#.#', '##.##', '#...#'],
  Y: ['#.#', '#.#', '.#.', '.#.', '.#.'], '!': ['#', '#', '#', '.', '#'], '#': ['.#.#.', '#####', '.#.#.', '#####', '.#.#.'],
  '*': ['...', '#.#', '.#.', '#.#', '...'],
};

export function textWidth(text: string, size: number): number {
  return [...text].reduce((sum, c) => sum + ((LETTERS[c]?.[0]?.length ?? 2) + 1) * size, -size);
}

export function drawText(b: PixelBuffer, text: string, x: number, y: number, size: number, color: number): void {
  for (const c of text) {
    const rows = LETTERS[c];
    rows?.forEach((row, ry) => [...row].forEach((dot, rx) => {
      if (dot === '#') b.rect(x + rx * size, y + ry * size, size, size, color);
    }));
    x += ((rows?.[0]?.length ?? 2) + 1) * size;
  }
}
