/**
 * Turns device orientation into a tilt relative to the calibrated position.
 *
 * It works on the direction of gravity instead of subtracting beta and gamma. That gives the right
 * answer in every direction, also when the phone is calibrated at an angle in the hand.
 */
export interface Vec2 { x: number; y: number }
export interface Vec3 { x: number; y: number; z: number }

const RAD = Math.PI / 180;

/**
 * Unit vector pointing down, in device axes: x = right edge, y = top edge, z = out of the screen.
 * Follows from the W3C rotation order Z(alpha) X(beta) Y(gamma).
 */
export function gravityFromAngles(beta: number, gamma: number): Vec3 {
  const b = beta * RAD;
  const g = gamma * RAD;
  return { x: Math.cos(b) * Math.sin(g), y: -Math.sin(b), z: -Math.cos(b) * Math.cos(g) };
}

export function normalize(v: Vec3): Vec3 {
  const length = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / length, y: v.y / length, z: v.z / length };
}

/** Rotates `g` by the shortest rotation that takes `zero` to straight down (0, 0, -1). */
function relativeToZero(g: Vec3, zero: Vec3): Vec3 {
  const cos = -zero.z;
  if (cos < -0.99) return g; // Calibrated face down: no unique shortest rotation.
  // axis = zero x (0, 0, -1)
  const ax = -zero.y;
  const ay = zero.x;
  const k = (ax * g.x + ay * g.y) / (1 + cos);
  return {
    x: g.x * cos + ay * g.z + ax * k,
    y: g.y * cos - ax * g.z + ay * k,
    z: g.z * cos + ax * g.y - ay * g.x,
  };
}

/** Tilt in degrees along the screen axes. +x = right edge lowered, +y = bottom edge lowered. */
export function tiltDegrees(g: Vec3, zero: Vec3): Vec2 {
  const r = relativeToZero(g, zero);
  const flat = Math.hypot(r.x, r.y);
  if (flat < 1e-9) return { x: 0, y: 0 };
  const angle = Math.atan2(flat, -r.z) / RAD;
  return { x: (r.x / flat) * angle, y: (-r.y / flat) * angle };
}

/** Applies dead zone, full tilt and curve. The result has a length between 0 and 1. */
export function tiltToInput(tilt: Vec2, deadzoneDeg: number, fullTiltDeg: number, curve: number): Vec2 {
  const angle = Math.hypot(tilt.x, tilt.y);
  if (angle <= deadzoneDeg) return { x: 0, y: 0 };
  const range = Math.max(0.1, fullTiltDeg - deadzoneDeg);
  const strength = Math.pow(Math.min(1, (angle - deadzoneDeg) / range), curve);
  return { x: (tilt.x / angle) * strength, y: (tilt.y / angle) * strength };
}

/** Converts device axes to screen axes when the page is rotated (screen.orientation.angle). */
export function rotateToScreen(tilt: Vec2, screenAngleDeg: number): Vec2 {
  const cos = Math.cos(screenAngleDeg * RAD);
  const sin = Math.sin(screenAngleDeg * RAD);
  return { x: tilt.x * cos + tilt.y * sin, y: tilt.y * cos - tilt.x * sin };
}
