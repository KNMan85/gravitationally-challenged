import { settings, tuning } from '../config.ts';
import { gravityFromAngles, normalize, rotateToScreen, tiltDegrees, tiltToInput, type Vec2, type Vec3 } from '../core/tilt.ts';

export type PermissionResult = 'granted' | 'denied' | 'unsupported';
export type CalibrationResult = 'ok' | 'unsteady' | 'no-data';

interface OrientationEventWithPermission {
  requestPermission?: () => Promise<'granted' | 'denied'>;
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export class TiltSensor {
  /** Latest raw angles, for the debug panel. */
  beta = 0;
  gamma = 0;
  /** Tilt from the calibrated position, in degrees along the screen. */
  tilt: Vec2 = { x: 0, y: 0 };
  hasData = false;

  private raw: Vec3 = { x: 0, y: 0, z: -1 };
  private filtered: Vec3 = { x: 0, y: 0, z: -1 };
  private zero: Vec3 | null = null;
  private listening = false;

  get calibrated(): boolean {
    return this.zero !== null;
  }

  /** Must be called straight from a tap: iPhones only show the permission question then. */
  async requestPermission(): Promise<PermissionResult> {
    if (typeof DeviceOrientationEvent === 'undefined') return 'unsupported';
    const api = DeviceOrientationEvent as unknown as OrientationEventWithPermission;
    if (typeof api.requestPermission === 'function') {
      try {
        if ((await api.requestPermission()) !== 'granted') return 'denied';
      } catch {
        return 'denied';
      }
    }
    if (!this.listening) {
      this.listening = true;
      window.addEventListener('deviceorientation', this.onOrientation);
    }
    return 'granted';
  }

  /** Computers have the event but never send real angles, so wait and see. */
  async waitForData(timeoutMs: number): Promise<boolean> {
    const end = performance.now() + timeoutMs;
    while (!this.hasData && performance.now() < end) await wait(50);
    return this.hasData;
  }

  async calibrate(): Promise<CalibrationResult> {
    if (!this.hasData) return 'no-data';
    await wait(350); // Let the phone settle after the tap.
    // Read at fixed times: some browsers send no events while the phone lies still.
    const samples: Vec3[] = [];
    for (let i = 0; i < 12; i++) {
      samples.push(this.raw);
      await wait(45);
    }
    const sum = samples.reduce((a, b) => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z }));
    const mean = normalize(sum);
    const steady = samples.every((s) => {
      const t = tiltDegrees(s, mean);
      return Math.hypot(t.x, t.y) < 3;
    });
    if (!steady) return 'unsteady';
    this.zero = mean;
    this.filtered = mean;
    return 'ok';
  }

  /** Runs every frame. Returns the input vector. */
  update(dt: number): Vec2 {
    if (!this.hasData || !this.zero) return { x: 0, y: 0 };
    const blend = tuning.smoothingMs > 0 ? 1 - Math.exp((-dt * 1000) / tuning.smoothingMs) : 1;
    const f = this.filtered;
    this.filtered = normalize({
      x: f.x + (this.raw.x - f.x) * blend,
      y: f.y + (this.raw.y - f.y) * blend,
      z: f.z + (this.raw.z - f.z) * blend,
    });
    this.tilt = rotateToScreen(tiltDegrees(this.filtered, this.zero), screen.orientation?.angle ?? 0);
    const input = tiltToInput(this.tilt, tuning.deadzoneDeg, tuning.fullTiltDeg, tuning.curve);
    return settings.invert ? { x: -input.x, y: -input.y } : input;
  }

  private onOrientation = (event: DeviceOrientationEvent): void => {
    if (event.beta === null || event.gamma === null) return;
    this.beta = event.beta;
    this.gamma = event.gamma;
    this.raw = gravityFromAngles(event.beta, event.gamma);
    this.hasData = true;
  };
}
