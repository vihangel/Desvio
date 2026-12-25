import { RECEPTION_SPACE } from "./floorPlan";
// The reception's front wall, on both sides of the glass doors: the shop, and
// the signatures with the postcards. Measures match tools/reception/build.py:
// x runs to the right of whoever faces the wall, from the middle of each side.
export interface WallSpot {
  x: number;
  y: number;
  width: number;
  height: number;
  // How far out of the wall it reaches.
  depth: number;
}
export const FRONT_WALL = {
  z: RECEPTION_SPACE.front,
  shop: 6.35,
  signatures: -4.9,
};
export const SIGNATURE_BOARD: WallSpot = {
  x: 0.65,
  y: 1.775,
  width: 3.2,
  height: 1.95,
  depth: 0.05,
};
export const POSTCARD_DESK: WallSpot = {
  x: -1.67,
  y: 1,
  width: 0.86,
  height: 2,
  depth: 0.56,
};
