import type { RoomAmbience, RoomLight } from "./entities";
import type { Seat } from "./libraryLayout";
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
  // The rest of the series, on the wall across the room.
  opposite: WallPhoto[];
  // The coloured panel with its name. It starts beside the door at the end, goes
  // round the corner and stops at the first photograph.
  panel: {
    from: number;
    end: number;
    until: number;
    bottom: number;
    height: number;
  };
  // The point of the wall people face on arriving: the name and the first
  // photographs fit in the picture, even on a phone.
  facing: number;
  // Where people sit to look at it, with their backs to the other wall.
  bench: { x: number; z: number; width: number; depth: number };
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
  color: "#fff2dc",
  intensity: 12,
  distance: 8,
});
const WALLS: Record<string, PhotoWall> = {
  "00000000-0000-4000-8000-000000000012": {
    work: PETALA,
    x: 4.88,
    panel: {
      from: 2.02,
      end: -5.84,
      until: START - GAP,
      bottom: BOTTOM,
      height: HEIGHT,
    },
    facing: -3.9,
    // Clear of who looks at works on the other wall, and of the guided visit.
    bench: { x: -2.95, z: 0, width: 0.62, depth: 2.5 },
    photos: columns([[7], [2, 3], [4, 5], [8], [1, 6], [11, 12]]),
    opposite: [9, 10].map((photo, i) => ({
      photo,
      along: i ? 2.75 : -2.75,
      y: 1.95,
      width: 2.5 * RATIO,
      height: 2.5,
    })),
    lights: [glow("entrada", 4), glow("meio", 0), glow("fundo", -4)],
    ambience: { wallColor: "#1d5c3f", floorColor: "#c9a873", ambient: 1 },
  },
};
const SEAT_HEIGHT = 1.27; // of the eyes of who sits
export const benchSeats = ({ bench }: PhotoWall): Seat[] =>
  [0.8, 0, -0.8].map((along, i) => ({
    id: `petala-${i + 1}`,
    x: bench.x,
    z: bench.z + along,
    yaw: -Math.PI / 2,
    eye: SEAT_HEIGHT,
    exit: { x: bench.x + 1, z: bench.z + along },
  }));
export const photoWallIn = (room: { id?: string }): PhotoWall | undefined =>
  WALLS[room.id ?? ""];
