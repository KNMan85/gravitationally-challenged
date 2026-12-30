import Phaser from 'phaser';
import './style.css';
import { TestRoom } from './scenes/test-room.ts';
import { setupDebugPanel } from './ui/debug-panel.ts';
import { setupMenus } from './ui/menus.ts';

// Draw in real screen pixels (at most 2x), so it stays sharp on phones.
const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
const size = () => ({
  width: Math.round(window.innerWidth * pixelRatio),
  height: Math.round(window.innerHeight * pixelRatio),
});

const phaser = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#2c3440',
  scale: { mode: Phaser.Scale.NONE, zoom: 1 / pixelRatio, ...size() },
  input: { keyboard: false, mouse: false, touch: false },
  audio: { noAudio: true },
  banner: false,
  scene: TestRoom,
});

window.addEventListener('resize', () => {
  const { width, height } = size();
  phaser.scale.resize(width, height);
});

setupMenus();
setupDebugPanel();
