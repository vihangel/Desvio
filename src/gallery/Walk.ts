import * as THREE from "three";
import type { FloorPoint } from "../domain/floorPlan";
const PACE = 1.9; // metres per second, a calm walk
const LONGEST = 8; // seconds; long ways are walked faster
const angleBetween = (from: number, to: number) =>
  Math.atan2(Math.sin(to - from), Math.cos(to - from));
// Turns towards an angle without ever spinning fast enough to cause nausea.
export function turnTowards(from: number, to: number, delta: number) {
  const difference = angleBetween(from, to);
  const limit = 1.7 * delta;
  return from + THREE.MathUtils.clamp(difference * 4 * delta, -limit, limit);
}
// Splits a frame into short steps, so a slow device sees fewer frames of the
// walk instead of a slower walk. Long pauses (a hidden tab) are not made up.
export function eachStep(frame: number, step: (delta: number) => void) {
  const time = Math.min(frame, 0.3);
  const steps = Math.max(1, Math.ceil(time / 0.05));
  for (let i = 0; i < steps; i++) step(time / steps);
}
// How the two of a guided walk keep together, from the metres between them: the
// visitor lets the guide get ahead, and the guide waits up for the visitor.
export const visitorEase = (gap: number, guideBehind: boolean) =>
  guideBehind ? 0.12 : THREE.MathUtils.clamp((gap - 2.4) / 1.2, 0.12, 1);
export const guideEase = (gap: number, guideBehind: boolean) =>
  gap > 4.8 && !guideBehind ? 0.45 : 1;
// By what is left to walk; their paths end a few steps apart.
export const isGuideBehind = (guideLeft: number, visitorLeft: number) =>
  guideLeft > visitorLeft + 1;
// Someone walking along a path, advanced frame by frame.
export default class Walk {
  readonly length: number;
  travelled = 0;
  speed = 0;
  private readonly curve: THREE.CatmullRomCurve3 | null;
  private readonly start: THREE.Vector3;
  private readonly cruise: number;
  constructor(points: FloorPoint[]) {
    const path = points.map((p) => new THREE.Vector3(p.x, 0, p.z));
    this.start = path[0];
    this.curve =
      path.length > 1
        ? new THREE.CatmullRomCurve3(path, false, "centripetal")
        : null;
    this.length = this.curve?.getLength() ?? 0;
    this.cruise = Math.max(PACE, this.length / LONGEST);
  }
  get remaining() {
    return this.length - this.travelled;
  }
  get arrived() {
    return this.remaining < 0.01;
  }
  // 0 standing still, 1 at full pace: drives the steps.
  get effort() {
    return Math.min(1, this.speed / PACE);
  }
  // `ease` below 1 slows the walk down, such as while turning around.
  advance(delta: number, ease = 1) {
    const wanted = Math.min(
      this.cruise * ease,
      0.25 + Math.max(0, this.remaining) * 1.8,
    );
    this.speed += (wanted - this.speed) * Math.min(1, delta * 5);
    this.travelled = Math.min(this.length, this.travelled + this.speed * delta);
    if (this.arrived) this.speed = 0;
  }
  pointAhead(distance = 0) {
    if (!this.curve) return this.start.clone();
    return this.curve.getPointAt(
      THREE.MathUtils.clamp((this.travelled + distance) / this.length, 0, 1),
    );
  }
}
export const facingError = (yaw: number, target: number) =>
  Math.abs(angleBetween(yaw, target));
