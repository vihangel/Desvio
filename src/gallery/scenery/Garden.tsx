import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import Surface from "../Surface";
// The set the photographs of Pétala were taken in, as large as a room: yellow
// cloth down to the floor, white flowers and dark leaves.
const WHITE = new THREE.Color("#fffdf7");
const SHADE = new THREE.Color("#d9d8cf");
const POLLEN = new THREE.Color("#e8b91a");
const LEAF = new THREE.Color("#0f4a31");
const VEIN = new THREE.Color("#3fa564");
// A surface from a grid of points, `across` by `along`, with their colours.
function sheet(
  across: number[],
  along: number[],
  point: (u: number, v: number) => [number, number, number],
  color: (u: number, v: number) => THREE.Color,
) {
  const geometry = new THREE.BufferGeometry();
  const points = along.flatMap((v) => across.map((u) => [u, v] as const));
  const index: number[] = [];
  const n = across.length;
  for (let j = 0; j + 1 < along.length; j++)
    for (let i = 0; i + 1 < n; i++) {
      const a = j * n + i;
      index.push(a, a + n, a + 1, a + 1, a + n, a + n + 1);
    }
  const numbers = (list: number[]) => new THREE.Float32BufferAttribute(list, 3);
  geometry.setAttribute(
    "position",
    numbers(points.flatMap(([u, v]) => point(u, v))),
  );
  geometry.setAttribute(
    "color",
    numbers(points.flatMap(([u, v]) => color(u, v).toArray())),
  );
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}
// Closer together at the tips, which are round.
const towardsTip = (count: number) =>
  steps(0, 1, count).map((t) => 1 - (1 - t) ** 1.9);
const steps = (from: number, to: number, count: number) =>
  Array.from({ length: count + 1 }, (_, i) => from + ((to - from) * i) / count);
// From the middle of the flower outwards, along +z, opening upwards.
function petal(length: number, rise: number, seed: number) {
  const width = (v: number) =>
    Math.sqrt(Math.max(0, 1 - (1.9 * v - 0.9) ** 2)) *
    (v < 0.5 ? 0.24 + 0.12 * v : 0.3);
  return sheet(
    steps(-1, 1, 6),
    towardsTip(12),
    (u, v) => {
      const w = width(v) * length;
      const fold = Math.sin(v * 5 + seed + u * 2) * 0.03 * v;
      return [
        u * w,
        length * (rise * v - 0.42 * rise * v * v + u * u * 0.1 * v + fold),
        length * v * Math.sqrt(1 - Math.min(0.8, rise * rise * 0.5)),
      ];
    },
    (u, v) =>
      SHADE.clone().lerp(
        WHITE,
        Math.min(1, v * 1.5) * (1 - 0.35 * (1 - Math.abs(u)) * (1 - v)),
      ),
  );
}
// One metre from the middle to the tips, facing up.
function flower(seed: number) {
  const ring = (count: number, length: number, rise: number, turn: number) =>
    Array.from({ length: count }, (_, i) =>
      petal(length * (1 - ((i * 7 + seed) % 4) * 0.04), rise, seed + i).rotateY(
        turn + (i * Math.PI * 2) / count,
      ),
    );
  const heart = Array.from({ length: 14 }, (_, i) => {
    const turn = i * 2.4;
    const away = Math.sqrt(i / 14) * 0.1;
    const grain = new THREE.IcosahedronGeometry(0.035, 1).translate(
      Math.sin(turn) * away,
      0.09 - away * 0.4,
      Math.cos(turn) * away,
    );
    return paint(grain, POLLEN);
  });
  return mergeGeometries(
    [
      ...ring(7, 1, 0.45, seed),
      ...ring(5, 0.68, 0.95, seed + 0.4),
      ...heart,
    ].map(plain),
  );
}
// Solids made by three come without an index or a colour of their own.
function paint(geometry: THREE.BufferGeometry, color: THREE.Color) {
  const { count } = geometry.getAttribute("position");
  const colors = Array.from({ length: count }, () => color.toArray()).flat();
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  return geometry;
}
function plain(geometry: THREE.BufferGeometry) {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  flat.deleteAttribute("uv");
  return flat;
}
// One metre long, along +z, bending down at the tip.
const leaf = () =>
  plain(
    sheet(
      [-1, -0.5, -0.07, -0.02, 0.02, 0.07, 0.5, 1],
      steps(0, 1, 20),
      (u, v) => {
        const w = Math.sin(Math.PI * v ** 0.8) * 0.24;
        return [u * w, Math.abs(u) * w * 0.35 + 0.3 * v - 0.3 * v * v, v];
      },
      (u) => (Math.abs(u) < 0.05 ? VEIN : LEAF),
    ),
  );
type Spot = [
  at: [x: number, y: number, z: number],
  turned: [x: number, y: number, z: number],
  size: number,
];
const placed = (
  geometry: THREE.BufferGeometry,
  [at, turned, size]: Spot,
): THREE.BufferGeometry =>
  geometry.applyMatrix4(
    new THREE.Matrix4().compose(
      new THREE.Vector3(...at),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...turned, "YXZ")),
      new THREE.Vector3(size, size, size),
    ),
  );
// In the corners, out of everyone's way, and over the bench.
const ON_THE_WALL: Spot[] = [
  [[-4.72, 2.3, 0], [0, 0.3, -Math.PI / 2], 1.02],
  [[-4.4, 0.42, -5.1], [0.5, 0.8, 0], 0.85],
  [[-3.3, 0.2, -5.5], [0.35, 0, 0], 0.5],
  [[-4.5, 1.35, -5.55], [0.9, 0.7, 0], 0.55],
  [[-4.4, 0.4, 5.1], [0.5, 2.3, 0], 0.8],
  [[-3.4, 0.2, 5.5], [0.35, 3, 0], 0.48],
];
const LEAVES: Spot[] = [
  [[-4.74, 2.3, 0.35], [-0.35, 0.2, -1.45], 1.5],
  [[-4.74, 2.3, -0.35], [0.35, Math.PI - 0.2, 1.45], 1.5],
  [[-4.7, 0.05, -5.5], [-1.35, 0.5, 0], 2.5],
  [[-4.2, 0.05, -5.65], [-1.2, 1.1, 0], 1.9],
  [[-4.7, 0.05, -4.9], [-1.15, 0.1, 0], 1.7],
  [[-3.7, 0.05, -5.7], [-0.9, 1.5, 0], 1.3],
  [[-4.7, 0.05, 5.5], [-1.35, 2.6, 0], 2.4],
  [[-4.2, 0.05, 5.65], [-1.2, 2, 0], 1.8],
  [[-4.7, 0.05, 4.9], [-1.15, 3, 0], 1.6],
];
// Hanging upside down over the way through the room.
const HANGING: Spot[] = [
  [[-1.7, 3.3, -3.3], [Math.PI - 0.15, 0.3, 0.1], 0.8],
  [[-0.9, 3.3, -0.4], [Math.PI + 0.12, 1.2, -0.1], 0.62],
  [[1.2, 3.15, 2], [Math.PI, 2.2, 0.14], 0.72],
  [[-1.3, 3.1, 3.9], [Math.PI - 0.1, 0.8, 0], 0.6],
];
function Cloth() {
  const geometry = useMemo(
    () =>
      sheet(
        steps(-5.86, 5.86, 150),
        // Down the wall and out over the floor.
        [0, 1, 2, 3, 4],
        (z, row) => {
          const wave = Math.sin(z * 5.1 + Math.sin(z * 1.9) * 1.6);
          const [y, out, depth] = [
            [3.93, 0, 0.035],
            [0.5, 0, 0.055],
            [0.14, 0.06, 0.05],
            [0.03, 0.2, 0.03],
            [0.012, 0.55, 0.09],
          ][row];
          return [-4.83 + out + wave * depth, y, z];
        },
        () => WHITE,
      ),
    [],
  );
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh geometry={geometry} receiveShadow>
      <Surface color="#f2bd16" roughness={0.95} side={THREE.DoubleSide} />
    </mesh>
  );
}
function Plants({ spots, leaves = [] }: { spots: Spot[]; leaves?: Spot[] }) {
  // All in one: a single thing to draw.
  const geometry = useMemo(() => {
    const parts = [
      ...spots.map((spot, i) => placed(flower(i * 1.7), spot)),
      ...leaves.map((spot) => placed(leaf(), spot)),
    ];
    const merged = mergeGeometries(parts);
    parts.forEach((p) => p.dispose());
    return merged;
  }, [spots, leaves]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh geometry={geometry}>
      <Surface vertexColors roughness={0.85} side={THREE.DoubleSide} />
    </mesh>
  );
}
export default function Garden({ wall }: { wall: boolean }) {
  return (
    <>
      <mesh position={[0, 3.92, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[9.8, 11.8]} />
        <Surface color="#fbf4e2" roughness={1} />
      </mesh>
      <Plants spots={HANGING} />
      {HANGING.map(([[x, y, z]]) => (
        <mesh key={z} position={[x, (y + 3.92) / 2, z]}>
          <cylinderGeometry args={[0.006, 0.006, 3.92 - y, 5]} />
          <meshBasicMaterial color="#3d7d57" />
        </mesh>
      ))}
      {wall && (
        <>
          <Cloth />
          <Plants spots={ON_THE_WALL} leaves={LEAVES} />
        </>
      )}
    </>
  );
}
