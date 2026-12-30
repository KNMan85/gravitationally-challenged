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

export interface TiltTiers {
  deadzoneDeg: number;
  walkDeg: number;
  walkSpeed: number;
  runDeg: number;
  runSpeed: number;
  flyDeg: number;
  flySpeed: number;
}

/**
 * Speed for a tilt angle: one smooth curve through standing, walk, run and fly, without corners.
 * It starts flat, so the first few degrees are gentle. (Monotone cubic interpolation.)
 */
export function speedForTilt(angle: number, t: TiltTiers): number {
  // The sliders can be set in any order, so keep the angles apart and the speeds rising.
  const x = [t.deadzoneDeg, t.walkDeg, t.runDeg, t.flyDeg];
  const y = [0, t.walkSpeed, t.runSpeed, t.flySpeed];
  for (let i = 1; i < 4; i++) {
    x[i] = Math.max(x[i]!, x[i - 1]! + 1);
    y[i] = Math.max(y[i]!, y[i - 1]!);
  }
  if (angle <= x[0]!) return 0;
  if (angle >= x[3]!) return y[3]!;
  const slope = [0, 1, 2].map((i) => (y[i + 1]! - y[i]!) / (x[i + 1]! - x[i]!));
  const joint = (a: number, b: number) => (a > 0 && b > 0 ? (2 * a * b) / (a + b) : 0);
  const tangent = [0, joint(slope[0]!, slope[1]!), joint(slope[1]!, slope[2]!), 0];
  const i = angle < x[1]! ? 0 : angle < x[2]! ? 1 : 2;
  const width = x[i + 1]! - x[i]!;
  const s = (angle - x[i]!) / width;
  const s2 = s * s;
  const s3 = s2 * s;
  return (
    y[i]! * (2 * s3 - 3 * s2 + 1) +
    tangent[i]! * width * (s3 - 2 * s2 + s) +
    y[i + 1]! * (3 * s2 - 2 * s3) +
    tangent[i + 1]! * width * (s3 - s2)
  );
}

/** Wanted velocity in world units per second. */
export function tiltToVelocity(tilt: Vec2, t: TiltTiers): Vec2 {
  const angle = Math.hypot(tilt.x, tilt.y);
  const speed = speedForTilt(angle, t);
  return speed === 0 ? { x: 0, y: 0 } : { x: (tilt.x / angle) * speed, y: (tilt.y / angle) * speed };
}

/** Converts device axes to screen axes when the page is rotated (screen.orientation.angle). */
export function rotateToScreen(tilt: Vec2, screenAngleDeg: number): Vec2 {
  const cos = Math.cos(screenAngleDeg * RAD);
  const sin = Math.sin(screenAngleDeg * RAD);
  return { x: tilt.x * cos + tilt.y * sin, y: tilt.y * cos - tilt.x * sin };
}
