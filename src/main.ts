import '@fontsource/pixelify-sans/latin-400.css';
import '@fontsource/pixelify-sans/latin-700.css';
import Phaser from 'phaser';
import './style.css';
import { VIEW_HEIGHT, VIEW_WIDTH } from './config.ts';
import { game } from './game-state.ts';
import { LevelScene } from './scenes/level-scene.ts';
import { setupDebugPanel } from './ui/debug-panel.ts';
import { setupHud } from './ui/hud.ts';
import { setupMenus } from './ui/menus.ts';

/** Every art pixel covers a whole number of real pixels, so they all get the same size. */
function fit() {
  const ratio = window.devicePixelRatio || 1;
  const width = window.innerWidth * ratio;
  const height = window.innerHeight * ratio;
  const scale = Math.max(1, Math.round(Math.min(width / VIEW_WIDTH, height / VIEW_HEIGHT)));
  return { width: Math.ceil(width / scale), height: Math.ceil(height / scale), zoom: scale / ratio };
}

const phaser = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#2a2030',
  pixelArt: true,
  scale: { mode: Phaser.Scale.NONE, ...fit() },
  input: { keyboard: false, mouse: false, touch: false },
  audio: { noAudio: true },
  banner: false,
  scene: LevelScene,
});

window.addEventListener('resize', () => {
  const { width, height, zoom } = fit();
  phaser.scale.setZoom(zoom);
  phaser.scale.resize(width, height);
});

setupMenus();
setupHud();
setupDebugPanel();

// For testing in the console while developing. Not in the published game.
if (import.meta.env.DEV) Object.assign(window, { phaser, game });
