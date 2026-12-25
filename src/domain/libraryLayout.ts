// What fills the library, in metres from the middle of its floor (x to the
// right, z towards the entrance). The model made by tools/library/build.py
// follows the same measures.
export interface LibraryArea {
  x: number;
  z: number;
  width: number;
  depth: number;
}
export interface Seat {
  id: string;
  x: number;
  z: number;
  // Which way people face when they sit.
  yaw: number;
  // Height of the eyes of someone sitting there.
  eye: number;
  // Where they stand up to.
  exit: { x: number; z: number };
}
export const LIBRARY_HEIGHT = 6;
// Bookcases: along the back wall, facing the entrance, and along the right one.
export const SHELF = {
  // Bays in each bookcase.
  bays: 4,
  bay: 1.68,
  depth: 0.36,
  rows: 3,
  // Bottom of the lowest row, and from one row to the next.
  first: 0.78,
  pitch: 0.72,
};
const LENGTH = SHELF.bays * SHELF.bay;
export const BOOKCASES = [
  { x: 0, z: -5.96 + SHELF.depth / 2, rotation: 0 },
  { x: 10.1 - SHELF.depth / 2, z: -2.3, rotation: -Math.PI / 2 },
];
// Ledges on the right wall, with books facing the room.
export const LEDGES = {
  x: 10.04,
  z: 3.5,
  length: 3.7,
  rows: [2.54, 1.92, 1.3],
};
export const DISPLAY_CASE = { x: 9.56, z: 3.3, width: 0.76, depth: 2.74 };
const TABLE = { x: 0, z: 0, width: 2.6, depth: 3.9 };
const ARMCHAIRS = [-2.9, 1.1];
// Floor nobody walks on.
export const LIBRARY_FURNITURE: LibraryArea[] = [
  { ...BOOKCASES[0], width: LENGTH, depth: SHELF.depth },
  { ...BOOKCASES[1], width: SHELF.depth, depth: LENGTH },
  DISPLAY_CASE,
  TABLE,
  ...ARMCHAIRS.map((z) => ({ x: -7.9, z, width: 0.9, depth: 0.9 })),
  { x: -7.95, z: -0.9, width: 0.8, depth: 0.8 },
  // Bench along the glass, and planters.
  { x: -9.78, z: -0.6, width: 0.66, depth: 6 },
  { x: -9.65, z: 4.15, width: 0.8, depth: 2.8 },
  { x: -9.65, z: -5.45, width: 0.6, depth: 0.6 },
  { x: 9.65, z: 5.5, width: 0.6, depth: 0.6 },
].map(({ x, z, width, depth }) => ({ x, z, width, depth }));
export const LIBRARY_SEATS: Seat[] = [
  ...[1, -1].flatMap((side) =>
    [1.25, 0, -1.25].map((z, i) => ({
      id: `mesa-${side > 0 ? "direita" : "esquerda"}-${i + 1}`,
      x: side * 0.98,
      z,
      yaw: (side * Math.PI) / 2,
      eye: 1.22,
      exit: { x: side * 1.95, z },
    })),
  ),
  // The armchairs, turned towards each other and a little to the table.
  ...ARMCHAIRS.map((z, i) => ({
    id: `poltrona-${i + 1}`,
    x: -7.9,
    z,
    yaw: i ? -0.35 : Math.PI + 0.35,
    eye: 1.12,
    exit: { x: -6.95, z },
  })),
  ...[-2.6, -0.6, 1.4].map((z, i) => ({
    id: `janela-${i + 1}`,
    x: -9.62,
    z,
    yaw: -Math.PI / 2,
    eye: 1.2,
    exit: { x: -8.9, z },
  })),
];
