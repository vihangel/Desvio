import * as THREE from "three";
import { canvas, random, texture } from "./textures";
// The title of "Entre Fios & Tramas" as it was on the wall in 2024: letters
// drawn by hand, each stroke made of lengths of yarn glued side by side.
type Point = [x: number, y: number];
interface Stroke {
  points: Point[];
  curved?: boolean;
  closed?: boolean;
}
interface Glyph {
  width: number;
  strokes: Stroke[];
}
const line = (...points: Point[]): Stroke => ({ points });
const curve = (...points: Point[]): Stroke => ({ points, curved: true });
const STEM = line([0.05, 0], [0.05, 1]);
const OVAL: Stroke = {
  points: Array.from({ length: 12 }, (_, i) => {
    const turn = (i / 12) * Math.PI * 2 - Math.PI / 2;
    return [0.31 + 0.26 * Math.cos(turn), 0.5 + 0.45 * Math.sin(turn)];
  }),
  curved: true,
  closed: true,
};
const E: Glyph = {
  width: 0.52,
  strokes: [
    STEM,
    line([0.02, 0.95], [0.52, 0.95]),
    line([0.05, 0.53], [0.45, 0.53]),
    line([0.02, 0.05], [0.52, 0.05]),
  ],
};
// Capitals one unit high, standing on 0. Only the ones the title needs.
const GLYPHS: Record<string, Glyph> = {
  E,
  Ê: {
    width: E.width,
    strokes: [...E.strokes, curve([0.06, 1.11], [0.27, 1.26], [0.48, 1.11])],
  },
  N: {
    width: 0.62,
    strokes: [STEM, line([0.06, 1], [0.56, 0]), line([0.57, 0], [0.57, 1])],
  },
  T: {
    width: 0.62,
    strokes: [line([0.31, 0], [0.31, 0.95]), line([0, 0.95], [0.62, 0.95])],
  },
  R: {
    width: 0.58,
    strokes: [
      STEM,
      line([0.2, 0.52], [0.55, 0]),
      curve(
        [0.03, 0.95],
        [0.36, 0.95],
        [0.51, 0.88],
        [0.53, 0.73],
        [0.51, 0.59],
        [0.36, 0.52],
        [0.05, 0.52],
      ),
    ],
  },
  F: {
    width: 0.5,
    strokes: [
      STEM,
      line([0.02, 0.95], [0.5, 0.95]),
      line([0.05, 0.5], [0.4, 0.5]),
    ],
  },
  I: { width: 0.1, strokes: [STEM] },
  O: { width: 0.62, strokes: [OVAL] },
  Õ: {
    width: 0.62,
    strokes: [
      OVAL,
      curve([0.1, 1.12], [0.22, 1.22], [0.4, 1.12], [0.52, 1.22]),
    ],
  },
  S: {
    width: 0.56,
    strokes: [
      curve(
        [0.52, 0.78],
        [0.43, 0.92],
        [0.27, 0.95],
        [0.11, 0.87],
        [0.08, 0.71],
        [0.2, 0.57],
        [0.37, 0.45],
        [0.5, 0.29],
        [0.45, 0.12],
        [0.27, 0.05],
        [0.03, 0.09],
      ),
    ],
  },
  "&": {
    width: 0.68,
    strokes: [
      curve(
        [0.66, 0],
        [0.44, 0.38],
        [0.22, 0.76],
        [0.27, 0.93],
        [0.39, 0.92],
        [0.42, 0.78],
        [0.3, 0.6],
        [0.1, 0.38],
        [0.06, 0.18],
        [0.2, 0.05],
        [0.4, 0.09],
        [0.56, 0.26],
        [0.62, 0.44],
      ),
    ],
  },
  A: {
    width: 0.66,
    strokes: [
      line([0.04, 0], [0.32, 1]),
      line([0.34, 1], [0.62, 0]),
      line([0.15, 0.34], [0.51, 0.34]),
    ],
  },
  M: {
    width: 0.76,
    strokes: [
      line([0.05, 0], [0.1, 1]),
      line([0.11, 1], [0.38, 0.3]),
      line([0.38, 0.3], [0.65, 1]),
      line([0.66, 1], [0.71, 0]),
    ],
  },
  G: {
    width: 0.62,
    strokes: [
      curve(
        [0.55, 0.8],
        [0.44, 0.93],
        [0.29, 0.94],
        [0.12, 0.79],
        [0.06, 0.5],
        [0.12, 0.2],
        [0.3, 0.05],
        [0.48, 0.09],
        [0.56, 0.24],
        [0.56, 0.43],
      ),
      line([0.33, 0.43], [0.58, 0.43]),
    ],
  },
  D: {
    width: 0.6,
    strokes: [
      STEM,
      curve(
        [0.03, 0.95],
        [0.28, 0.92],
        [0.48, 0.76],
        [0.55, 0.5],
        [0.48, 0.23],
        [0.28, 0.08],
        [0.03, 0.05],
      ),
    ],
  },
};
const GAP = 0.2; // between letters
const SPACE = 0.36;
export interface YarnLine {
  text: string;
  height: number;
  y: number; // where it stands
  // Spreads the letters to fill it.
  width?: number;
  // From which letter to which, in the other pink.
  other?: [from: number, to: number];
}
interface Placed extends Stroke {
  other: boolean;
}
// Where each stroke goes, each line centred on x = 0.
export function yarnStrokes(lines: YarnLine[]): Placed[] {
  const next = random(23);
  return lines.flatMap(({ text, height, y, width, other }) => {
    const letters = [...text];
    const own = letters.reduce(
      (sum, c) => sum + (c === " " ? SPACE - GAP : GLYPHS[c].width),
      0,
    );
    const gap = width ? (width / height - own) / (letters.length - 1) : GAP;
    const total = own + gap * (letters.length - 1);
    let x = -total / 2;
    return letters.flatMap((c, i) => {
      const start = x;
      x += (c === " " ? SPACE - GAP : GLYPHS[c].width) + gap;
      if (c === " ") return [];
      // Never quite straight: a hand placed them.
      const lean = (next() - 0.5) * 0.035;
      const lift = (next() - 0.5) * 0.02;
      return GLYPHS[c].strokes.map((stroke) => ({
        ...stroke,
        other: !!other && i >= other[0] && i < other[1],
        points: stroke.points.map(([px, py]): Point => [
          (start + px + lean * py) * height,
          y + (py + lift) * height,
        ]),
      }));
    });
  });
}
const STRANDS = 5;
const PITCH = 0.0052; // from one strand to the next, in metres
const RADIUS = 0.0031;
const ROUND = 5; // points around the half that shows
const TWIST = 0.042; // how long a turn of the yarn is
// Points along a stroke, close together where it bends.
function along({ points, curved, closed }: Stroke) {
  const at = points.map(([x, y]) => new THREE.Vector3(x, y, 0));
  if (curved) {
    const path = new THREE.CatmullRomCurve3(at, closed);
    return path.getSpacedPoints(
      Math.max(8, Math.round(path.getLength() / 0.02)),
    );
  }
  const [from, to] = at;
  const steps = Math.max(2, Math.round(from.distanceTo(to) / 0.06));
  return Array.from({ length: steps + 1 }, (_, i) =>
    from.clone().lerp(to, i / steps),
  );
}
// The yarn itself, as half tubes lying on the wall, and the shadow around it.
export function yarnLetters(
  lines: YarnLine[],
  colors: { main: string; other: string },
) {
  const next = random(31);
  const yarn = new Mesh();
  const shadow = new Mesh();
  const tint = {
    main: new THREE.Color(colors.main),
    other: new THREE.Color(colors.other),
  };
  yarnStrokes(lines).forEach((stroke, index) => {
    const path = along(stroke);
    const side = path.map((_, i) => {
      const last = path.length - 1;
      const before = path[i === 0 ? (stroke.closed ? last - 1 : 0) : i - 1];
      const after = path[i === last ? (stroke.closed ? 1 : last) : i + 1];
      const d = after.clone().sub(before).normalize();
      return new THREE.Vector3(-d.y, d.x, 0);
    });
    // Strokes that cross lie one over the other.
    const base = (index % 4) * 0.0009;
    const half = (STRANDS * PITCH) / 2;
    shadow.strip(
      path.length,
      4,
      (i, j) => {
        const across = [
          -half - 0.011,
          -half + 0.002,
          half - 0.002,
          half + 0.011,
        ][j];
        const p = path[i].clone().addScaledVector(side[i], across);
        return { p: p.add(new THREE.Vector3(0.003, -0.005, 0.0006)) };
      },
      (_, j) => [0.2, 0.04, 0.09, j === 1 || j === 2 ? 0.42 : 0],
    );
    for (let s = 0; s < STRANDS; s++) {
      const offset = (s - (STRANDS - 1) / 2) * PITCH;
      const shade = 0.86 + next() * 0.24;
      const color = tint[stroke.other ? "other" : "main"]
        .clone()
        .multiplyScalar(shade);
      const phase = next() * 6;
      // Cut with scissors, one by one: no two ends match.
      const ends = stroke.closed
        ? [0, 0]
        : [next() * 0.009 - 0.002, next() * 0.009 - 0.002];
      const centre = path.map((p, i) => {
        const at = p
          .clone()
          .addScaledVector(
            side[i],
            offset + Math.sin(i * 1.7 + phase) * PITCH * 0.09,
          );
        const end = i === 0 ? ends[0] : i === path.length - 1 ? ends[1] : 0;
        const out = new THREE.Vector3(side[i].y, -side[i].x, 0);
        return at.addScaledVector(out, i === 0 ? -end : end);
      });
      let run = phase;
      const length = centre.map((p, i) =>
        i ? (run += p.distanceTo(centre[i - 1])) : run,
      );
      yarn.strip(
        path.length,
        ROUND,
        (i, j) => {
          const angle = (j / (ROUND - 1)) * Math.PI;
          const n = side[i]
            .clone()
            .multiplyScalar(-Math.cos(angle))
            .setZ(Math.sin(angle));
          const p = centre[i].clone().addScaledVector(n, RADIUS);
          p.z += base + 0.001;
          return { p, n, uv: [length[i] / TWIST, j / (ROUND - 1)] };
        },
        () => [color.r, color.g, color.b, 1],
      );
    }
  });
  return { yarn: yarn.build(), shadow: shadow.build() };
}
// Strips of quads gathered into one geometry, so the whole title is one drawing.
class Mesh {
  private position: number[] = [];
  private normal: number[] = [];
  private uv: number[] = [];
  private color: number[] = [];
  private index: number[] = [];
  strip(
    rows: number,
    columns: number,
    at: (
      row: number,
      column: number,
    ) => { p: THREE.Vector3; n?: THREE.Vector3; uv?: number[] },
    color: (row: number, column: number) => number[],
  ) {
    const first = this.position.length / 3;
    for (let i = 0; i < rows; i++)
      for (let j = 0; j < columns; j++) {
        const { p, n, uv } = at(i, j);
        this.position.push(p.x, p.y, p.z);
        this.normal.push(...(n ? [n.x, n.y, n.z] : [0, 0, 1]));
        this.uv.push(...(uv ?? [0, 0]));
        this.color.push(...color(i, j));
        if (!i || !j) continue;
        const d = first + i * columns + j;
        const [a, b, c] = [d - columns - 1, d - columns, d - 1];
        this.index.push(a, c, b, b, c, d);
      }
  }
  build() {
    const geometry = new THREE.BufferGeometry();
    const set = (name: string, values: number[], size: number) =>
      geometry.setAttribute(
        name,
        new THREE.Float32BufferAttribute(values, size),
      );
    set("position", this.position, 3);
    set("normal", this.normal, 3);
    set("uv", this.uv, 2);
    set("color", this.color, 4);
    geometry.setIndex(this.index);
    return geometry;
  }
}
// Two plies turning around each other, with the fibres that stick out.
export function twistedYarn() {
  const W = 64;
  const H = 32;
  const { element, context } = canvas(W, H);
  const image = context.createImageData(W, H);
  const next = random(47);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const ply = Math.abs(Math.sin(Math.PI * ((2 * x) / W + (0.9 * y) / H)));
      const fibre = (next() - 0.5) * 0.16;
      const v = Math.min(1, 0.56 + 0.42 * Math.pow(ply, 0.6) + fibre) * 255;
      image.data.set([v, v, v, 255], (y * W + x) * 4);
    }
  context.putImageData(image, 0, 0);
  return texture(element, [1, 1]);
}
