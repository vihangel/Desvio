import type { LibraryArea, Seat } from "./libraryLayout";
// What fills the memory space, in metres from the middle of its floor (x to
// the right, z towards the doors). The model made by tools/memory/build.py
// follows the same measures.
export const MEMORY_DEPTH = 12;
export const MEMORY_HEIGHT = 4.8;
// The wall in the middle, which carries the museum's phrase, and how far its
// face is.
export const PHRASE_WALL = { width: 6.4, depth: 0.3, z: -1.6 };
export const PHRASE_FACE = PHRASE_WALL.z + PHRASE_WALL.depth / 2;
export const MEMORY_BACK = -MEMORY_DEPTH / 2;
// Where people walk from one door to the other, in front of the phrase.
export const MEMORY_WAY = 3;
export const SHOWCASE = { x: 2, z: 0.15, width: 3.4, depth: 0.76, top: 0.86 };
// On the back wall: frames, a rack with books, a screen and four boards.
export const FRAMES = [-9.1, -7.85, -6.6].map((x) => ({
  x,
  y: 1.72,
  width: 0.92,
  height: 1.16,
}));
export const RACK = { x: -4.75, width: 1.9, rows: [1.9, 1.26, 0.62] };
export const SCREEN = { x: 5.75, y: 1.85, width: 1.6, height: 0.92 };
export const BOARDS = [0, 1, 2, 3].map((i) => ({
  x: 7.72 + (i % 2) * 1.22,
  y: 2.2 - Math.floor(i / 2) * 0.96,
  width: 1.12,
  height: 0.86,
}));
const TABLE = { x: -6.9, z: -3.3, width: 2.2, depth: 0.8 };
const TABLE_BENCH = { away: 0.78, depth: 0.42 };
const SIDE_BENCHES = [2.35, -0.05];
export const MEMORY_FURNITURE: LibraryArea[] = [
  {
    x: 0,
    z: PHRASE_WALL.z,
    width: PHRASE_WALL.width,
    depth: PHRASE_WALL.depth,
  },
  SHOWCASE,
  TABLE,
  ...[1, -1].map((side) => ({
    x: TABLE.x,
    z: TABLE.z + side * TABLE_BENCH.away,
    width: TABLE.width,
    depth: TABLE_BENCH.depth,
  })),
  // The desk under the screen.
  { x: SCREEN.x, z: MEMORY_BACK + 0.24, width: 2.4, depth: 0.48 },
  // Benches along the right wall, with planters behind them.
  ...SIDE_BENCHES.map((z) => ({ x: 8.75, z, width: 0.6, depth: 2 })),
  { x: 9.6, z: 1.15, width: 0.8, depth: 4.6 },
  // A bench facing the phrase, between two planters.
  { x: 0, z: 5.45, width: 2.4, depth: 0.6 },
  ...[-2.1, 2.1].map((x) => ({ x, z: 5.5, width: 0.8, depth: 0.6 })),
  { x: -9.6, z: 1.6, width: 0.8, depth: 2.6 },
].map(({ x, z, width, depth }) => ({ x, z, width, depth }));
export const MEMORY_SEATS: Seat[] = [
  ...[-0.75, 0, 0.75].map((x, i) => ({
    id: `frase-${i + 1}`,
    x,
    z: 5.45,
    yaw: 0,
    eye: 1.27,
    exit: { x, z: 4.7 },
  })),
  ...[1, -1].flatMap((side) =>
    [-0.55, 0.55].map((along, i) => ({
      id: `arquivo-${side > 0 ? "frente" : "fundo"}-${i + 1}`,
      x: TABLE.x + along,
      z: TABLE.z + side * TABLE_BENCH.away,
      // Those in front face the frames on the back wall.
      yaw: side > 0 ? 0 : Math.PI,
      eye: 1.22,
      exit: { x: TABLE.x + along, z: TABLE.z + side * 1.55 },
    })),
  ),
  ...SIDE_BENCHES.flatMap((z, bench) =>
    [0.5, -0.5].map((along, i) => ({
      id: `jardim-${bench + 1}-${i + 1}`,
      x: 8.75,
      z: z + along,
      yaw: Math.PI / 2,
      eye: 1.27,
      exit: { x: 7.9, z: z + along },
    })),
  ),
];
