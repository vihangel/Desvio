import { RECEPTION_SPACE, SHOP_ROOM } from "./floorPlan";

// The two sides of the reception's glass doors: the shop, a room of its own,
// and the wall with the signatures and the postcards. Measures match
// tools/reception/build.py: x runs to the right of whoever faces the wall,
// from its middle, and z comes out of it.
export interface WallSpot {
  x: number;
  y: number;
  width: number;
  height: number;
  // How far out of the wall it reaches, and where it starts when not on it.
  depth: number;
  from?: number;
}
export interface WallSide {
  x: number;
  z: number;
}
export const SHOP_WALL: WallSide = {
  x: (SHOP_ROOM.left + SHOP_ROOM.right) / 2,
  z: SHOP_ROOM.end,
};
export const SIGNATURE_WALL: WallSide = { x: -4.9, z: RECEPTION_SPACE.front };
// The colour painted on the wall, and the part of it for the names.
export const SIGNATURE_FIELD: WallSpot = {
  x: -0.45,
  y: 1.87,
  width: 3.2,
  height: 2.3,
  depth: 0.02,
};
export const SIGNATURE_NAMES = { x: -0.45, y: 1.66, width: 2.8, height: 1.4 };
export const POSTCARD_DESK: WallSpot = {
  x: 1.83,
  y: 1.05,
  width: 0.92,
  height: 2.1,
  depth: 0.56,
};
