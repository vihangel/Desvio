import type {
  ExhibitionRoom,
  Placement,
  RoomAmbience,
  RoomLight,
  Vector3,
} from "./entities";
import { LIGHT_LIMITS, ROOM_DEPTH, type Floor } from "./constants";
import { photoWallIn } from "./photoWall";
import { scenographyFor } from "./scenography";
const deg = (d: number) => (d * Math.PI) / 180;
// What the rooms looked like before lights were configurable.
const ORIGINAL_LIGHT = {
  kind: "point" as const,
  color: "#fff1d9",
  intensity: 17,
  distance: 7,
};
export const DEFAULT_WALL = "#ebe7df";
// How a room looks until someone picks its colours in the editor.
export function defaultAmbience(
  room: Pick<ExhibitionRoom, "order"> & { id?: string },
): RoomAmbience {
  return (
    scenographyFor(room)?.ambience ??
    photoWallIn(room)?.ambience ?? {
      wallColor: DEFAULT_WALL,
      floorColor: room.order === 1 ? "#beb3a2" : "#d2c7b5",
      ambient: 1,
    }
  );
}
export function defaultLights(): RoomLight[] {
  return [-3, 0, 3].map((x) => ({
    ...ORIGINAL_LIGHT,
    id: `default-${x}`,
    position: [x, 3.65, 0],
  }));
}
export const roomLights = (room: ExhibitionRoom) =>
  room.lights ??
  scenographyFor(room)?.lights ??
  photoWallIn(room)?.lights ??
  defaultLights();
// A colour that suits each floor, offered when it is chosen.
export const FLOOR_COLORS: Record<Floor, string> = {
  smooth: "#d2c7b5",
  bricks: "#c08468",
  plush: "#ffb8d6",
};
export const roomFloor = (room: ExhibitionRoom): Floor =>
  roomAmbience(room).floor ?? defaultAmbience(room).floor ?? "smooth";
export const roomAmbience = (room: ExhibitionRoom) =>
  room.ambience ?? defaultAmbience(room);
// Placements are stored in corridor coordinates; lights and the editor use
// coordinates relative to the room's centre.
export const toRoomSpace = (room: ExhibitionRoom, p: Vector3): Vector3 => [
  p[0],
  p[1],
  p[2] + room.order * ROOM_DEPTH,
];
export const toCorridorSpace = (room: ExhibitionRoom, p: Vector3): Vector3 => [
  p[0],
  p[1],
  p[2] - room.order * ROOM_DEPTH,
];
// A spot on the ceiling in front of a work, aimed at its centre.
export function spotFor(
  room: ExhibitionRoom,
  placement: Placement,
  color = "#fff4e2",
): RoomLight {
  const [x, y, z] = toRoomSpace(room, placement.position);
  const towardCentre = x === 0 ? 0 : -Math.sign(x) * 1.8;
  return {
    id: crypto.randomUUID(),
    kind: "spot",
    position: [x + towardCentre, 3.8, z],
    target: [x, Math.max(y, 1), z],
    color,
    intensity: 30,
    distance: 9,
    angle: deg(28),
    penumbra: 0.5,
  };
}
export function newLight(kind: RoomLight["kind"]): RoomLight {
  return {
    id: crypto.randomUUID(),
    kind,
    position: [0, 3.6, 0],
    target: kind === "spot" ? [0, 0, 0] : undefined,
    color: "#fff1d9",
    intensity: kind === "spot" ? 30 : 15,
    distance: kind === "spot" ? 9 : 7,
    angle: kind === "spot" ? deg(30) : undefined,
    penumbra: kind === "spot" ? 0.4 : undefined,
  };
}
export const LIGHTING_PRESETS = [
  {
    id: "gallery",
    label: "Galeria neutra",
    description: "A luz original: clara e por igual.",
  },
  {
    id: "warm",
    label: "Luz quente",
    description: "Tons amarelados e um pouco mais baixos.",
  },
  {
    id: "spotlit",
    label: "Focos nas obras",
    description: "Sala mais escura e um foco em cada obra.",
  },
  {
    id: "dark",
    label: "Sala escura",
    description: "Paredes escuras e só os focos acesos.",
  },
] as const;
export type LightingPreset = (typeof LIGHTING_PRESETS)[number]["id"];
// Spots for the works, up to the per-room limit.
const workSpots = (room: ExhibitionRoom, placements: Placement[]) =>
  placements.slice(0, LIGHT_LIMITS.perRoom).map((p) => spotFor(room, p));
export function applyPreset(
  preset: LightingPreset,
  room: ExhibitionRoom,
  placements: Placement[],
): { lights: RoomLight[]; ambience: RoomAmbience } {
  const base = defaultAmbience(room);
  switch (preset) {
    case "gallery":
      return { lights: defaultLights(), ambience: { ...base, ambient: 1 } };
    case "warm":
      return {
        lights: defaultLights().map((l) => ({
          ...l,
          id: crypto.randomUUID(),
          color: "#ffd8a6",
          intensity: 15,
        })),
        ambience: { ...base, wallColor: "#efe2cf", ambient: 0.75 },
      };
    case "spotlit":
      return {
        lights: workSpots(room, placements),
        ambience: { ...base, ambient: 0.45 },
      };
    case "dark":
      return {
        lights: workSpots(room, placements),
        ambience: {
          wallColor: "#3b3734",
          floorColor: "#2a2725",
          ambient: 0.15,
        },
      };
  }
}
// Rough check for the editor: works no light reaches, in a dim room.
export function unlitPlacements(
  room: ExhibitionRoom,
  placements: Placement[],
): Placement[] {
  if (roomAmbience(room).ambient >= 0.6) return [];
  const lights = roomLights(room);
  return placements.filter((placement) => {
    const at = toRoomSpace(room, placement.position);
    return !lights.some((light) => {
      const d = sub(at, light.position);
      if (length(d) > light.distance || light.intensity <= 0) return false;
      if (light.kind === "point") return true;
      const axis = sub(light.target ?? [0, 0, 0], light.position);
      const cos = dot(d, axis) / (length(d) * length(axis) || 1);
      return Math.acos(Math.min(1, cos)) <= (light.angle ?? deg(30));
    });
  });
}
const sub = (a: Vector3, b: Vector3): Vector3 => [
  a[0] - b[0],
  a[1] - b[1],
  a[2] - b[2],
];
const dot = (a: Vector3, b: Vector3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const length = (a: Vector3) => Math.sqrt(dot(a, a));
