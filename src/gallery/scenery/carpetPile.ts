import * as THREE from "three";
import { canvas, grey, random, texture } from "./textures";
export const PILE = 0.05; // metres
const TILE = 1; // metres of carpet in one drawing of the tufts
// Which way the pile lies: it changes slowly across the room, as if hands and
// feet had passed over it.
export const lean = (x: number, z: number): [number, number] => {
  const turn =
    Math.sin(x * 0.9 + z * 0.5) * 1.7 +
    Math.sin(z * 1.3 - x * 0.7 + 2) * 1.3 +
    Math.sin(x * 2.3 + z * 1.9) * 0.5;
  const much = 0.028 + 0.012 * Math.sin(x * 1.7 - z * 1.1);
  return [Math.cos(turn) * much, Math.sin(turn) * much];
};
// One sheet for each cut of the pile. The alpha of a vertex says how tall a
// tuft must be to reach that sheet: with the alpha test at 0.5, only tufts
// taller than the sheet are drawn. Darker near the ground, where light is lost.
export function carpetPile(width: number, depth: number, layers: number) {
  const columns = Math.round(width * 3);
  const rows = Math.round(depth * 3);
  const position: number[] = [];
  const normal: number[] = [];
  const uv: number[] = [];
  const color: number[] = [];
  const index: number[] = [];
  // From the top down: what is in front hides what is behind.
  for (let layer = layers; layer >= 0; layer--) {
    const height = layer / (layers + 1);
    const first = position.length / 3;
    const shade = 0.6 + 0.4 * height ** 0.7;
    const alpha = layer === 0 ? 100 : 0.5 / height;
    for (let row = 0; row <= rows; row++)
      for (let column = 0; column <= columns; column++) {
        const x = (column / columns - 0.5) * width;
        const z = (row / rows - 0.5) * depth;
        const [dx, dz] = lean(x, z);
        const bend = height ** 1.6;
        position.push(x, height * PILE, z);
        normal.push(0, 1, 0);
        uv.push((x - dx * bend) / TILE, (z - dz * bend) / TILE);
        color.push(shade, shade, shade, alpha);
      }
    for (let row = 0; row < rows; row++)
      for (let column = 0; column < columns; column++) {
        const a = first + row * (columns + 1) + column;
        const b = a + columns + 1;
        index.push(a, b, a + 1, b, b + 1, a + 1);
      }
  }
  const geometry = new THREE.BufferGeometry();
  const set = (name: string, values: number[], size: number) =>
    geometry.setAttribute(name, new THREE.Float32BufferAttribute(values, size));
  set("position", position, 3);
  set("normal", normal, 3);
  set("uv", uv, 2);
  set("color", color, 4);
  geometry.setIndex(index);
  return geometry;
}
// `tufts`: how tall the pile is at each point. `patches`: lighter and darker
// areas, larger than the tufts and out of step with them, so the eye does not
// catch the drawing repeating.
export function pile() {
  const SIZE = 1024;
  const next = random(23);
  const tufts = canvas(SIZE, SIZE);
  // Not quite black: the ground sheet has no holes.
  tufts.context.fillStyle = "#0c0c0c";
  tufts.context.fillRect(0, 0, SIZE, SIZE);
  tufts.context.globalCompositeOperation = "lighten";
  for (let i = 0; i < 5200; i++) {
    const x = next() * SIZE;
    const y = next() * SIZE;
    const radius = 9 + next() * 9;
    const top = 0.55 + next() * 0.45;
    // Drawn again on the other side when it crosses the edge of the tile.
    for (const dx of [0, x < radius ? SIZE : x > SIZE - radius ? -SIZE : 0])
      for (const dy of [0, y < radius ? SIZE : y > SIZE - radius ? -SIZE : 0]) {
        const g = tufts.context.createRadialGradient(
          x + dx,
          y + dy,
          0,
          x + dx,
          y + dy,
          radius,
        );
        g.addColorStop(0, grey(top));
        g.addColorStop(1, "#000");
        tufts.context.fillStyle = g;
        tufts.context.fillRect(
          x + dx - radius,
          y + dy - radius,
          radius * 2,
          radius * 2,
        );
      }
  }
  const SOFT = 256;
  const patches = canvas(SOFT, SOFT);
  patches.context.fillStyle = grey(0.95);
  patches.context.fillRect(0, 0, SOFT, SOFT);
  for (let i = 0; i < 200; i++) {
    const x = next() * SOFT;
    const y = next() * SOFT;
    const radius = 8 + next() * 22;
    const light = next() > 0.5;
    for (const dx of [-SOFT, 0, SOFT])
      for (const dy of [-SOFT, 0, SOFT]) {
        const g = patches.context.createRadialGradient(
          x + dx,
          y + dy,
          0,
          x + dx,
          y + dy,
          radius,
        );
        g.addColorStop(0, light ? "#ffffff20" : "#9090901a");
        g.addColorStop(1, light ? "#ffffff00" : "#70707000");
        patches.context.fillStyle = g;
        patches.context.fillRect(0, 0, SOFT, SOFT);
      }
  }
  return {
    tufts: texture(tufts.element, [1, 1], false),
    patches: texture(patches.element, [0.31, 0.27]),
  };
}
