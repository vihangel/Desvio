import type { RoomAmbience, RoomLight } from "./entities";
import { PETALA } from "./workIds";
// Photographs that cover the right wall of a room from end to end, in columns
// of one large or two small ones. In metres from the room's centre, `along`
// growing towards the back of the museum.
export interface WallPhoto {
  // Its number among the pictures of the work.
  photo: number;
  along: number;
  y: number;
  width: number;
  height: number;
}
export interface PhotoWall {
  // The work the photographs belong to.
  work: string;
  x: number;
  photos: WallPhoto[];
  // Where its name goes, before the first photograph.
  title: number;
  // The room's look until someone changes it in the editor.
  lights: RoomLight[];
  ambience: RoomAmbience;
}
const HEIGHT = 3.62;
const BOTTOM = 0.16;
const GAP = 0.05;
const RATIO = 2 / 3;
const SMALL = (HEIGHT - GAP) / 2;
const START = -4.35;
function columns(shape: number[][]): WallPhoto[] {
  let edge = START;
  return shape.flatMap((column) => {
    const height = column.length > 1 ? SMALL : HEIGHT;
    const width = height * RATIO;
    const along = edge + width / 2;
    edge += width + GAP;
    return column.map((photo, i) => ({
      photo,
      along,
      y: BOTTOM + HEIGHT - height / 2 - i * (height + GAP),
      width,
      height,
    }));
  });
}
const glow = (id: string, z: number): RoomLight => ({
  id: `petala-${id}`,
  kind: "point",
  position: [0, 3.65, z],
  color: "#ffe3cf",
  intensity: 12,
  distance: 8,
});
const WALLS: Record<string, PhotoWall> = {
  "00000000-0000-4000-8000-000000000012": {
    work: PETALA,
    x: 4.88,
    title: START - 0.15,
    photos: columns([[7], [2, 3], [4, 5], [8], [1, 6], [11, 12]]),
    lights: [glow("entrada", 4), glow("meio", 0), glow("fundo", -4)],
    ambience: { wallColor: "#f0d6d0", floorColor: "#b59a8b", ambient: 0.8 },
  },
};
export const photoWallIn = (room: { id?: string }): PhotoWall | undefined =>
  WALLS[room.id ?? ""];
