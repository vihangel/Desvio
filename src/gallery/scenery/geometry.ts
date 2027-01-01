import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Vector3 } from "../../domain/entities";
import { random } from "./textures";
// A sheet of cloth: `at` says where each point of it is (u across, v down).
function sheet(
  columns: number,
  rows: number,
  at: (u: number, v: number) => Vector3,
) {
  const geometry = new THREE.PlaneGeometry(1, 1, columns, rows);
  const { position } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const u = (i % (columns + 1)) / columns;
    const v = Math.floor(i / (columns + 1)) / rows;
    position.setXYZ(i, ...at(u, v));
  }
  geometry.computeVertexNormals();
  return geometry;
}
const ease = (from: number, to: number, t: number) =>
  from + (to - from) * THREE.MathUtils.smoothstep(t, 0, 1);
const TIE = 0.58; // how far down the bow is
// Half of the entrance curtain, gathered to its side by a bow. `side` is -1 for
// the left half and 1 for the right one.
export const curtain = (side: number, top: number, edge: number) =>
  sheet(72, 40, (u, v) => {
    const above = v < TIE;
    const t = above ? v / TIE : (v - TIE) / (1 - TIE);
    const width = above ? ease(1.05, 0.13, t) : ease(0.13, 0.5, t * 1.3);
    const depth = above ? ease(0.05, 0.035, t) : ease(0.035, 0.07, t);
    return [
      side * (edge - u * width),
      top * (1 - v) + 0.03,
      Math.sin(u * Math.PI * 18 + v * 2) * depth +
        Math.sin(u * 7 + v * 5) * 0.02,
    ];
  });
export const curtainTie = (top: number) => top * (1 - TIE) + 0.03;
// Cloth hanging between two points, in folds that open towards the middle.
export const swag = (from: Vector3, to: Vector3, sag: number, height: number) =>
  sheet(48, 12, (u, v) => {
    const arc = 4 * u * (1 - u);
    const drop = v * height * (0.25 + 0.75 * arc);
    return [
      from[0] + (to[0] - from[0]) * u,
      from[1] + (to[1] - from[1]) * u - sag * arc - drop,
      from[2] +
        (to[2] - from[2]) * u +
        Math.sin(v * Math.PI * 5 + u * 3) * 0.05 * (0.4 + arc),
    ];
  });
// A length of cloth hanging free from the roof, wider and looser at the end.
export const fall = (width: number, top: number, end: number) =>
  sheet(40, 24, (u, v) => {
    const open = width * (0.55 + 0.45 * v);
    return [
      (u - 0.5) * open,
      top + (end - top) * v + Math.sin(u * 9) * 0.05 * v,
      Math.sin(u * Math.PI * 9 + v * 1.5) * (0.04 + 0.05 * v),
    ];
  });
// A cloth thrown over a small round table: flat on top, down to the carpet in
// folds, with a corner that trails on one side.
export const thrownCloth = (radius: number, height: number) =>
  sheet(144, 26, (u, v) => {
    const angle = u * Math.PI * 2;
    const fall = Math.max(0, (v - 0.3) / 0.7);
    // Around the edge before it falls.
    const bend = Math.min(1, fall * 6);
    const train = Math.max(0, Math.cos(angle - 0.9)) ** 8;
    const folds = 0.5 * Math.sin(angle * 11) + 0.5 * Math.sin(angle * 7 + 1.3);
    const reach =
      v < 0.3
        ? (radius * v) / 0.3
        : radius +
          0.018 * bend +
          fall * (0.07 + 0.045 * folds) +
          train * Math.max(0, fall - 0.45) * 0.75;
    const hem = 0.05 * (1 - train) * (0.5 + 0.5 * Math.sin(angle * 3 + 0.6));
    const drop = Math.min(1, fall * (1 + train * 0.55));
    return [
      Math.cos(angle) * reach,
      Math.max(0.075 + 0.02 * folds * fall, height - (height - hem) * drop) +
        0.008 * (1 - fall) +
        0.006 * folds * fall,
      Math.sin(angle) * reach,
    ];
  });
const box = (
  size: Vector3,
  position: Vector3,
  rotation: Vector3 = [0, 0, 0],
) => {
  const geometry = new THREE.BoxGeometry(...size);
  geometry.applyMatrix4(
    new THREE.Matrix4().compose(
      new THREE.Vector3(...position),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation)),
      new THREE.Vector3(1, 1, 1),
    ),
  );
  return geometry;
};
export const ROOF = { eaves: 4, ridge: 5.5, half: 5 };
const PITCH = Math.atan((ROOF.ridge - ROOF.eaves) / ROOF.half);
const SLOPE = Math.hypot(ROOF.ridge - ROOF.eaves, ROOF.half);
export const roofAt = (x: number) =>
  ROOF.ridge - (Math.abs(x) / ROOF.half) * (ROOF.ridge - ROOF.eaves);
// Roof trusses and purlins, as one piece.
export function timberFrame() {
  const parts: THREE.BufferGeometry[] = [];
  for (const z of [-4.2, -1.4, 1.4, 4.2]) {
    parts.push(
      box([10, 0.16, 0.09], [0, 4.02, z]),
      box([0.1, 1.35, 0.09], [0, 4.75, z]),
    );
    for (const side of [-1, 1])
      parts.push(
        box(
          [SLOPE, 0.14, 0.09],
          [(side * ROOF.half) / 2, (ROOF.eaves + ROOF.ridge) / 2 - 0.12, z],
          [0, 0, -side * PITCH],
        ),
        box([1.75, 0.09, 0.08], [side * 1.25, 4.5, z], [0, 0, side * 0.52]),
      );
  }
  for (const x of [-3.8, -2.5, -1.2, 0, 1.2, 2.5, 3.8])
    parts.push(box([0.07, 0.1, 11.9], [x, roofAt(x) - 0.06, 0]));
  return mergeGeometries(parts)!;
}
export const roofPitch = PITCH;
export const roofSlope = SLOPE;
// The triangle of wall between the eaves and the ridge.
export const gable = () =>
  new THREE.ShapeGeometry(
    new THREE.Shape([
      new THREE.Vector2(-ROOF.half, ROOF.eaves),
      new THREE.Vector2(ROOF.half, ROOF.eaves),
      new THREE.Vector2(0, ROOF.ridge),
    ]),
  );
// Threads falling from the roof, each as two narrow ribbons that cross: short
// over the paths, long by the walls.
const THREAD_WIDTH = 0.004; // to each side
export function hangingThreads() {
  const next = random(23);
  const points: number[] = [];
  const thread = (x: number, z: number, end: number) => {
    const top = roofAt(x) - 0.05;
    const sway = (next() - 0.5) * 0.12;
    const steps = 5;
    const at = (t: number): Vector3 => [
      x + Math.sin(t * Math.PI) * sway,
      top + (end - top) * t,
      z + Math.sin(t * Math.PI * 1.6) * sway,
    ];
    for (let i = 0; i < steps; i++) {
      const [ax, ay, az] = at(i / steps);
      const [bx, by, bz] = at((i + 1) / steps);
      for (const [dx, dz] of [
        [THREAD_WIDTH, 0],
        [0, THREAD_WIDTH],
      ])
        points.push(
          ...[ax - dx, ay, az - dz, bx - dx, by, bz - dz, bx + dx, by, bz + dz],
          ...[ax - dx, ay, az - dz, bx + dx, by, bz + dz, ax + dx, ay, az + dz],
        );
    }
  };
  for (let i = 0; i < 230; i++) {
    const x = (next() - 0.5) * 9;
    const z = (next() - 0.5) * 11;
    thread(x, z, 2.65 + next() * 1.1);
  }
  // Curtains of thread in the far corners, down to the floor.
  for (const side of [-1, 1])
    for (let i = 0; i < 46; i++)
      thread(side * (4.45 + next() * 0.35), -5.75 + next() * 0.7, next() * 0.9);
  return new THREE.BufferGeometry().setAttribute(
    "position",
    new THREE.Float32BufferAttribute(points, 3),
  );
}
export const cord = (points: Vector3[], radius: number, closed = false) =>
  new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(
      points.map((p) => new THREE.Vector3(...p)),
      closed,
      "centripetal",
    ),
    points.length * 14,
    radius,
    6,
    closed,
  );
// A length of fabric hanging by its top corners.
export function hungCloth(width: number, height: number) {
  const cloth = new THREE.PlaneGeometry(width, height, 24, 16);
  const at = cloth.attributes.position;
  for (let i = 0; i < at.count; i++) {
    const x = at.getX(i) / width;
    const drop = 0.5 - at.getY(i) / height;
    at.setZ(i, Math.sin(x * 14) * 0.012 * (0.4 + drop));
    at.setY(i, at.getY(i) - (0.25 - x * x) * 0.06);
  }
  cloth.computeVertexNormals();
  return cloth;
}
