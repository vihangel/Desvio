import { PETALA } from "./workIds";
import type {
  ExhibitionRoom,
  RoomAmbience,
  RoomLight,
  Vector3,
} from "./entities";
// The birdcage in the room "Arquivos em movimento", tall enough for a person,
// where a figure by Linscker Marim will stand. In metres from the room's centre.
export interface CagedFigure {
  // A GLB of the site, with its bones and one animation.
  url: string;
  height: number;
  // Where it looks: 0 is the reception's side.
  yaw?: number;
}
// A photograph hung by a thread, the same on both sides.
export interface CagedPrint {
  // Its number among the pictures of the work.
  photo: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  height: number;
}
export interface Cage {
  // Beside the way between the doors, and between the places for 3D works.
  x: number;
  z: number;
  radius: number;
  // Up to where the bars start to close, and up to their meeting point.
  shoulder: number;
  top: number;
  // Where the feet of the figure go.
  floor: number;
  // Until it is ready, the cage is empty.
  figure?: CagedFigure;
  prints?: { work: string; photos: CagedPrint[] };
  // The room's look until someone changes it in the editor.
  lights: RoomLight[];
  ambience: RoomAmbience;
}
const X = -2.4;
const Z = -0.2;
const deg = (d: number) => (d * Math.PI) / 180;
const spot = (
  id: string,
  position: Vector3,
  intensity: number,
  color: string,
  castShadow = false,
): RoomLight => ({
  id: `gaiola-${id}`,
  kind: "spot",
  position,
  target: [X, 1.2, Z],
  color,
  intensity,
  distance: 10,
  angle: deg(36),
  penumbra: 0.6,
  castShadow,
});
const glow = (id: string, z: number): RoomLight => ({
  id: `gaiola-${id}`,
  kind: "point",
  position: [1.6, 3.65, z],
  color: "#ffe3cf",
  intensity: 7,
  distance: 8,
});
const CAGE: Cage = {
  x: X,
  z: Z,
  radius: 1.1,
  shoulder: 2.15,
  top: 3.1,
  floor: 0.17,
  prints: {
    work: PETALA,
    photos: [
      { photo: 12, x: 0.1, y: 1.72, z: 0.32, yaw: 0.25, height: 0.9 },
      { photo: 5, x: -0.42, y: 1.18, z: -0.12, yaw: -0.5, height: 0.72 },
      { photo: 6, x: 0.45, y: 1.02, z: -0.2, yaw: 0.8, height: 0.72 },
    ],
  },
  lights: [
    // Low and from the way in, so the bars' shadows run up the walls.
    spot("frente", [0.6, 3.5, 2.6], 60, "#ffe2bd", true),
    spot("contra", [-0.8, 3.75, -3.8], 30, "#ff9fb4"),
    glow("entrada", 4),
    glow("fundo", -4),
  ],
  ambience: { wallColor: "#f0d6d0", floorColor: "#b59a8b", ambient: 0.6 },
};
const BY_ROOM: Record<string, Cage> = {
  "00000000-0000-4000-8000-000000000012": CAGE,
};
export const cageIn = (
  room: Pick<ExhibitionRoom, never> & { id?: string },
): Cage | undefined => BY_ROOM[room.id ?? ""];
