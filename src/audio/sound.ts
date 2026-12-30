import { settings } from '../config.ts';
import { ShuffleBag } from '../core/shuffle-bag.ts';

/** Files are named <group>-<number>.mp3. Add a file and the group gets one more variation. */
const FILES = import.meta.glob<string>('../assets/sfx/*.mp3', { eager: true, query: '?url', import: 'default' });

const LOOPS = import.meta.glob<string>('../assets/ambience/*.mp3', { eager: true, query: '?url', import: 'default' });

interface Clip {
  name: string;
  buffer: AudioBuffer;
  /** Seconds of silence to skip, so the sound comes exactly on the hit. */
  start: number;
  /** Evens out how loud the recordings are. */
  level: number;
}

const AMBIENCE_VOLUME = 0.35;
/** Leaves room for several sounds at once. */
const MASTER_VOLUME = 0.7;
const TARGET_LOUDNESS = 0.22;

/** Plays short effects. Every play picks another clip and changes the pitch a little. */
class Sound {
  /** For the debug panel, so a sound can be pointed out by name. */
  lastPlayed: string[] = [];
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private loops = new Map<string, AudioBuffer>();
  private wantedLoop: string | null = null;
  private playing: { name: string; source: AudioBufferSourceNode; gain: GainNode } | null = null;
  private groups = new Map<string, ShuffleBag<Clip>>();

  /** Must be called from a tap: phones keep the sound off until then. */
  unlock(): void {
    if (!this.context) {
      if (typeof AudioContext === 'undefined') return;
      this.context = new AudioContext({ latencyHint: 'interactive' });
      const limiter = this.context.createDynamicsCompressor();
      this.master = this.context.createGain();
      this.master.connect(limiter).connect(this.context.destination);
      void this.load(this.context);
    }
    this.applyMute();
    this.wake();
  }

  /** Phones stop the sound during calls and when the page is hidden. */
  wake(): void {
    if (this.context && this.context.state !== 'running') this.context.resume().catch(() => {});
  }

  applyMute(): void {
    if (this.master) this.master.gain.value = settings.sound ? MASTER_VOLUME : 0;
  }

  /** Background sound of the room he is in. Null = quiet. */
  ambience(name: string | null): void {
    this.wantedLoop = name;
    const { context, master } = this;
    if (!context || !master || this.playing?.name === name) return;
    if (this.playing) {
      const { source, gain } = this.playing;
      gain.gain.setTargetAtTime(0, context.currentTime, 0.2);
      source.stop(context.currentTime + 1);
      this.playing = null;
    }
    const buffer = name ? this.loops.get(name) : undefined;
    if (!name || !buffer) return;
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    // MP3 files get a little silence at both ends.
    source.loopStart = 0.06;
    source.loopEnd = buffer.duration - 0.06;
    const gain = context.createGain();
    gain.gain.value = 0;
    gain.gain.setTargetAtTime(AMBIENCE_VOLUME * measure(buffer).level, context.currentTime, 0.5);
    source.connect(gain).connect(master);
    source.start(0, 0.06);
    this.playing = { name, source, gain };
  }

  /** `spread` is how much the pitch may vary, 0.1 = 10 % up or down. */
  play(group: string, volume: number, spread = 0.08, pitch = 1): void {
    const { context, master } = this;
    if (!context || !master || context.state !== 'running') return;
    const clip = this.groups.get(group)?.next();
    if (!clip) return;
    const source = context.createBufferSource();
    source.buffer = clip.buffer;
    source.playbackRate.value = pitch * (1 + (Math.random() * 2 - 1) * spread);
    const gain = context.createGain();
    gain.gain.value = volume * clip.level * (0.9 + Math.random() * 0.2);
    source.connect(gain).connect(master);
    source.start(0, clip.start);
    this.lastPlayed = [clip.name, ...this.lastPlayed].slice(0, 3);
  }

  /** Simple electronic beeps, for the till and the like. */
  beep(notes: readonly number[], volume = 0.12, length = 0.09): void {
    const { context, master } = this;
    if (!context || !master || context.state !== 'running') return;
    notes.forEach((note, i) => {
      const at = context.currentTime + i * length;
      const tone = context.createOscillator();
      const gain = context.createGain();
      tone.type = 'square';
      tone.frequency.value = note;
      gain.gain.setValueAtTime(volume, at);
      gain.gain.setValueAtTime(volume, at + length * 0.7);
      gain.gain.linearRampToValueAtTime(0, at + length);
      tone.connect(gain).connect(master);
      tone.start(at);
      tone.stop(at + length);
    });
  }

  private async load(context: AudioContext): Promise<void> {
    void Promise.all(Object.entries(LOOPS).map(async ([path, url]) => {
      try {
        const buffer = await context.decodeAudioData(await (await fetch(url)).arrayBuffer());
        this.loops.set(path.split('/').pop()!.replace('.mp3', ''), buffer);
        this.ambience(this.wantedLoop);
      } catch {
        // Then it is just quiet.
      }
    }));
    const clips = await Promise.all(Object.entries(FILES).map(async ([path, url]) => {
      const name = path.split('/').pop()!.replace('.mp3', '');
      try {
        const buffer = await context.decodeAudioData(await (await fetch(url)).arrayBuffer());
        return { name, buffer, ...measure(buffer) };
      } catch {
        return null; // One missing sound must not silence the rest.
      }
    }));
    const groups = new Map<string, Clip[]>();
    for (const clip of clips) {
      if (!clip) continue;
      const group = clip.name.replace(/-\d+$/, '');
      groups.set(group, [...(groups.get(group) ?? []), clip]);
    }
    for (const [group, list] of groups) this.groups.set(group, new ShuffleBag(list));
  }
}

function measure(buffer: AudioBuffer): { start: number; level: number } {
  const data = buffer.getChannelData(0);
  const first = data.findIndex((v) => Math.abs(v) > 0.02);
  // Loudest tenth of a second.
  const size = Math.max(1, Math.floor(buffer.sampleRate / 10));
  let loudest = 0;
  for (let from = 0; from < data.length; from += size) {
    let sum = 0;
    const to = Math.min(data.length, from + size);
    for (let i = from; i < to; i++) sum += data[i]! * data[i]!;
    loudest = Math.max(loudest, Math.sqrt(sum / size));
  }
  return { start: Math.max(0, first) / buffer.sampleRate, level: Math.min(4, TARGET_LOUDNESS / (loudest || 1)) };
}

export const sound = new Sound();
