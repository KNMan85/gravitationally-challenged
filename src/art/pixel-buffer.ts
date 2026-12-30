/** A small image drawn pixel by pixel, with hard edges and no smoothing. Colours are 0xRRGGBB. */
export class PixelBuffer {
  readonly width: number;
  readonly height: number;
  readonly data: Uint8ClampedArray<ArrayBuffer>;

  constructor(width: number, height: number) {
    this.width = width;
    this.height = height;
    this.data = new Uint8ClampedArray(width * height * 4);
  }

  clear(): void {
    this.data.fill(0);
  }

  set(x: number, y: number, color: number, alpha = 255): void {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return;
    const i = (y * this.width + x) * 4;
    this.data[i] = color >> 16;
    this.data[i + 1] = (color >> 8) & 255;
    this.data[i + 2] = color & 255;
    this.data[i + 3] = alpha;
  }

  opaque(x: number, y: number): boolean {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return false;
    return this.data[(y * this.width + x) * 4 + 3] === 255;
  }

  rect(x: number, y: number, w: number, h: number, color: number): void {
    for (let py = y; py < y + h; py++) for (let px = x; px < x + w; px++) this.set(px, py, color);
  }

  /** One pixel wide frame. */
  frame(x: number, y: number, w: number, h: number, color: number): void {
    this.rect(x, y, w, 1, color);
    this.rect(x, y + h - 1, w, 1, color);
    this.rect(x, y, 1, h, color);
    this.rect(x + w - 1, y, 1, h, color);
  }

  /** Multiplies the colours in an area, for shadows. */
  darken(x: number, y: number, w: number, h: number, factor: number): void {
    for (let py = Math.max(0, y); py < Math.min(this.height, y + h); py++) {
      for (let px = Math.max(0, x); px < Math.min(this.width, x + w); px++) {
        const i = (py * this.width + px) * 4;
        for (let c = 0; c < 3; c++) this.data[i + c]! *= factor;
      }
    }
  }

  disc(cx: number, cy: number, r: number, color: number): void {
    this.ellipse(cx, cy, r, r, 0, color);
  }

  /** `along` and `across` are radii. `along` points in the direction of `angle`. */
  ellipse(cx: number, cy: number, along: number, across: number, angle: number, color: number): void {
    const reach = Math.max(along, across);
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    for (let y = Math.floor(cy - reach); y <= Math.ceil(cy + reach); y++) {
      for (let x = Math.floor(cx - reach); x <= Math.ceil(cx + reach); x++) {
        const dx = x + 0.5 - cx;
        const dy = y + 0.5 - cy;
        const u = (dx * cos + dy * sin) / along;
        const v = (dy * cos - dx * sin) / across;
        if (u * u + v * v <= 1) this.set(x, y, color);
      }
    }
  }

  /** Thick line with round ends. */
  line(x0: number, y0: number, x1: number, y1: number, thickness: number, color: number): void {
    const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
    for (let i = 0; i <= steps; i++) {
      this.disc(x0 + ((x1 - x0) * i) / steps, y0 + ((y1 - y0) * i) / steps, thickness / 2, color);
    }
  }

  /** Puts a one pixel outline around everything drawn so far. */
  outline(color: number): void {
    const edge: [number, number][] = [];
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        if (this.opaque(x, y)) continue;
        if (this.opaque(x - 1, y) || this.opaque(x + 1, y) || this.opaque(x, y - 1) || this.opaque(x, y + 1)) edge.push([x, y]);
      }
    }
    for (const [x, y] of edge) this.set(x, y, color);
  }

  /** Round see-through shadow, only where nothing is drawn yet. */
  shadowUnder(cx: number, cy: number, r: number, alpha: number): void {
    for (let y = Math.floor(cy - r); y <= cy + r; y++) {
      for (let x = Math.floor(cx - r); x <= cx + r; x++) {
        if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy) <= r && !this.opaque(x, y)) this.set(x, y, 0x1b1420, alpha);
      }
    }
  }

  toImageData(): ImageData {
    return new ImageData(this.data, this.width, this.height);
  }
}
