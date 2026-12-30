import type Phaser from 'phaser';
import type { PixelBuffer } from '../art/pixel-buffer.ts';

/** Makes a texture, also when one with the same name is left from the last round. */
export function freshCanvas(scene: Phaser.Scene, key: string, w: number, h: number): Phaser.Textures.CanvasTexture {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  return scene.textures.createCanvas(key, w, h)!;
}

export function paint(texture: Phaser.Textures.CanvasTexture, pixels: PixelBuffer): void {
  texture.context.putImageData(pixels.toImageData(), 0, 0);
  texture.refresh();
}

/** Draws a picture the first time it is needed and reuses it after that. */
export function picture(scene: Phaser.Scene, key: string, draw: () => PixelBuffer): string {
  if (!scene.textures.exists(key)) {
    const pixels = draw();
    paint(freshCanvas(scene, key, pixels.width, pixels.height), pixels);
  }
  return key;
}
