import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Cage } from "../../domain/cage";
const BRASS = "#b98d4c";
const DARK_BRASS = "#8a6533";
const WOOD = "#5a2c2b";
const BARS = 26;
const BAR = 0.013;
const UP = new THREE.Vector3(0, 1, 0);
const CEILING = 3.93;
function painted(geometry: THREE.BufferGeometry, color: string) {
  const { count } = geometry.attributes.position;
  const { r, g, b } = new THREE.Color(color);
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) colors.set([r, g, b], i * 3);
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return geometry;
}
const rod = (from: THREE.Vector3, to: THREE.Vector3, radius: number) => {
  const along = to.clone().sub(from);
  return new THREE.CylinderGeometry(radius, radius, along.length(), 6, 1)
    .applyQuaternion(
      new THREE.Quaternion().setFromUnitVectors(UP, along.normalize()),
    )
    .translate(...from.clone().lerp(to, 0.5).toArray());
};
const hoop = (radius: number, y: number, thickness: number) =>
  new THREE.TorusGeometry(radius, thickness, 6, 56)
    .rotateX(Math.PI / 2)
    .translate(0, y, 0);
const disc = (radius: number, from: number, to: number) =>
  new THREE.CylinderGeometry(radius, radius, to - from, 56).translate(
    0,
    (from + to) / 2,
    0,
  );
// The whole cage as one piece, standing at the origin with its door towards the
// entrance. The bars rise straight and close in a dome.
export function cageGeometry({ radius, shoulder, top, floor }: Cage) {
  const parts: THREE.BufferGeometry[] = [];
  const add = (color: string, ...pieces: THREE.BufferGeometry[]) =>
    parts.push(...pieces.map((piece) => painted(piece, color)));
  const at = (angle: number, y: number, r = radius) =>
    new THREE.Vector3(Math.sin(angle) * r, y, Math.cos(angle) * r);
  // `t` goes from the shoulder (0) to the top (1).
  const NECK = 0.09;
  const dome = (angle: number, t: number) => {
    const turn = (t * Math.PI) / 2;
    return at(
      angle,
      shoulder + Math.sin(turn) * (top - shoulder),
      NECK + Math.cos(turn) * (radius - NECK),
    );
  };
  for (let i = 0; i < BARS; i++) {
    const angle = (i / BARS) * Math.PI * 2;
    const arch = new THREE.CatmullRomCurve3(
      Array.from({ length: 9 }, (_, n) => dome(angle, n / 8)),
    );
    add(
      BRASS,
      rod(at(angle, floor - 0.02), at(angle, shoulder), BAR),
      new THREE.TubeGeometry(arch, 12, BAR, 6),
    );
  }
  add(WOOD, disc(radius + 0.09, 0, 0.09), disc(radius + 0.02, 0.09, floor));
  add(DARK_BRASS, hoop(radius + 0.09, 0.09, 0.022));
  add(BRASS, hoop(radius, floor + 0.02, 0.022), hoop(radius, 1.1, 0.014));
  for (const y of [shoulder - 0.09, shoulder])
    add(BRASS, hoop(radius, y, 0.017));
  const middle = dome(0, 0.5);
  add(BRASS, hoop(middle.z, middle.y, 0.014));
  // The door: a thicker frame between bars, its hinges and its latch.
  const half = (Math.PI * 2 * 2.5) / BARS;
  const lintel = 1.95;
  for (const side of [-1, 1])
    add(
      DARK_BRASS,
      rod(at(side * half, floor), at(side * half, lintel), 0.022),
    );
  add(
    DARK_BRASS,
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(
        Array.from({ length: 9 }, (_, n) => at(half * (n / 4 - 1), lintel)),
      ),
      12,
      0.022,
      6,
    ),
    ...[0.55, 1.55].map((y) =>
      rod(at(-half, y - 0.06), at(-half, y + 0.06), 0.04),
    ),
    rod(
      at(half - 0.1, 1.1, radius + 0.03),
      at(half + 0.06, 1.1, radius + 0.03),
      0.024,
    ),
    new THREE.SphereGeometry(0.04, 12, 8).translate(
      ...at(half - 0.1, 1.1, radius + 0.04).toArray(),
    ),
  );
  // What holds it, up to the ceiling.
  add(
    DARK_BRASS,
    new THREE.CylinderGeometry(0.05, NECK + 0.03, 0.1, 20).translate(
      0,
      top + 0.02,
      0,
    ),
    new THREE.SphereGeometry(0.065, 16, 12).translate(0, top + 0.12, 0),
  );
  const from = top + 0.21;
  const links = 9;
  const pitch = (CEILING - from) / (links - 1);
  for (let i = 0; i < links; i++)
    add(
      DARK_BRASS,
      new THREE.TorusGeometry(0.042, 0.01, 6, 14)
        .scale(0.7, pitch / 0.07, 1)
        .rotateY(i % 2 ? Math.PI / 2 : 0)
        .translate(0, from + i * pitch, 0),
    );
  const merged = mergeGeometries(parts)!;
  parts.forEach((part) => part.dispose());
  return merged;
}
