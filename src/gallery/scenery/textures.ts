import * as THREE from "three";
// Surfaces drawn once in code, in greys: the material's colour tints them, so
// the colours picked in the editor still apply.
export function canvas(width: number, height: number) {
  const element = document.createElement("canvas");
  element.width = width;
  element.height = height;
  return { element, context: element.getContext("2d")! };
}
// Same numbers every time: the room must not change between visits.
export function random(seed: number) {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}
export const grey = (n: number) => {
  const v = Math.round(Math.min(1, Math.max(0, n)) * 255);
  return `rgb(${v},${v},${v})`;
};
export function texture(
  element: HTMLCanvasElement,
  repeat: [number, number],
  color = true,
) {
  const result = new THREE.CanvasTexture(element);
  result.wrapS = result.wrapT = THREE.RepeatWrapping;
  result.repeat.set(...repeat);
  result.anisotropy = 8;
  if (color) result.colorSpace = THREE.SRGBColorSpace;
  return result;
}
// Terracotta bricks laid in herringbone. One tile is 16 × 16 half bricks.
export function herringbone(width: number, depth: number) {
  const CELLS = 16;
  const CELL = 64;
  const size = CELLS * CELL;
  const { element, context } = canvas(size, size);
  const next = random(11);
  context.fillStyle = grey(0.5);
  context.fillRect(0, 0, size, size);
  const brick = (x: number, y: number, w: number, h: number) => {
    context.fillStyle = grey(0.78 + next() * 0.22);
    // Drawn again on the other side when it crosses the edge of the tile.
    for (const dx of [0, -size])
      for (const dy of [0, -size])
        context.fillRect(x + dx + 2, y + dy + 2, w - 4, h - 4);
  };
  const at = (n: number) => (((n % CELLS) + CELLS) % CELLS) * CELL;
  for (let row = 0; row < CELLS; row++)
    for (let period = 0; period < CELLS; period += 4) {
      brick(at(row + period), at(row), CELL * 2, CELL);
      brick(at(row + period + 2), at(row - 1), CELL, CELL * 2);
    }
  const tile = CELLS * 0.11;
  return texture(element, [width / tile, depth / tile]);
}
// Bricks under white paint: hardly any colour, most of it is relief.
export function paintedBricks(width: number, height: number) {
  const COLUMNS = 8;
  const ROWS = 16;
  const W = 128;
  const H = 40;
  const JOINT = 5;
  const colors = canvas(COLUMNS * W, ROWS * H);
  const relief = canvas(COLUMNS * W, ROWS * H);
  const next = random(5);
  colors.context.fillStyle = grey(0.8);
  relief.context.fillStyle = grey(0.25);
  for (const { context } of [colors, relief])
    context.fillRect(0, 0, COLUMNS * W, ROWS * H);
  for (let row = 0; row < ROWS; row++)
    for (let column = -1; column < COLUMNS; column++) {
      const x = column * W + (row % 2 ? W / 2 : 0);
      const shade = next() * 0.07;
      const height = next() * 0.2;
      // The brick cut by the edge is the same one on both sides.
      if (row % 2 && column === -1) continue;
      for (const dx of row % 2 && column === COLUMNS - 1
        ? [0, -COLUMNS * W]
        : [0]) {
        const box: [number, number, number, number] = [
          x + dx + JOINT / 2,
          row * H + JOINT / 2,
          W - JOINT,
          H - JOINT,
        ];
        colors.context.fillStyle = grey(0.93 + shade);
        colors.context.fillRect(...box);
        relief.context.fillStyle = grey(0.75 + height);
        relief.context.fillRect(...box);
      }
    }
  const repeat: [number, number] = [
    width / (COLUMNS * 0.23),
    height / (ROWS * 0.075),
  ];
  return {
    map: texture(colors.element, repeat),
    bumpMap: texture(relief.element, repeat, false),
  };
}
