import type { Artwork, ExhibitionRoom } from "./entities";
import { ROOM_DEPTH } from "./constants";
import { roomAmbience } from "./lighting";
// The museum's floor plan, derived from the list of rooms. The 3D scene, the
// walking limits, the guided route and the map all read it, so a room added in
// the admin shows up in every one of them.
//
//   passage            passage           The rooms go in along the left side and
//   ┌────┬────┐        ┌────┬────┐       come back along the right one, ending
//   │ ·  │ B  │        │ 2  │ B  │       at the reception again. The library
//   ├────┼────┤        ├────┼────┤       (B) is always at the far end; an even
//   │ 1  │ 2  │        │ 1  │ 3  │       number leaves a lounge across (·).
//   └────┴────┘        └────┴────┘
//    reception          reception
//
// x runs left to right and z towards the entrance, in metres.
export interface FloorPoint {
  x: number;
  z: number;
}
export type SpaceKind = "reception" | "room" | "lounge" | "library" | "passage";
export interface Space {
  id: string;
  kind: SpaceKind;
  name: string;
  // Only for rooms.
  room?: ExhibitionRoom;
  x: number;
  z: number;
  width: number;
  depth: number;
  // Convex, clockwise seen from above (x right, z down).
  outline: FloorPoint[];
}
// Every doorway is on a wall that runs along x.
export interface Door {
  x: number;
  z: number;
  between: [string, string];
}
interface Area {
  x: number;
  z: number;
  width: number;
  depth: number;
}
export interface FloorPlan {
  spaces: Space[];
  doors: Door[];
  // Floor taken by benches and planters. `shift` is how far each set is from
  // the reception's, which is the one modelled in Blender.
  furniture: (Area & { shift: FloorPoint })[];
  // Floor taken by the library's bookcase, against the wall the benches face.
  bookcase: Area;
}
export const RECEPTION = "reception";
export const LIBRARY = "library";
export const DOOR_WIDTH = 3.4;
export const DOOR_HEIGHT = 3.1;
const WING = 5.1; // from the centre line to the middle of a room
const HALF_ROOM = ROOM_DEPTH / 2;
const PASSAGE_DEPTH = 3.4;
// The reception matches the model made by tools/reception/build.py.
export const RECEPTION_SPACE = {
  left: -7.4,
  right: 10,
  front: 20.5,
  back: 6,
  // Where the slanted wall that holds the map starts, beside the right door.
  corner: 6.95,
  height: 6,
};
// The reception's benches and planters, along the glass wall.
const FURNITURE: Area = { x: -6, z: 12.9, width: 2.9, depth: 7.2 };
// Room for the longest shelf, and how far it stands from the wall.
export const BOOKCASE = { length: 7, depth: 0.34 };
const WALL_THICKNESS = 0.2;
const rectangle = (
  x: number,
  z: number,
  width: number,
  depth: number,
): FloorPoint[] => [
  { x: x - width / 2, z: z - depth / 2 },
  { x: x + width / 2, z: z - depth / 2 },
  { x: x + width / 2, z: z + depth / 2 },
  { x: x - width / 2, z: z + depth / 2 },
];
function reception(): Space {
  const { left, right, front, back, corner } = RECEPTION_SPACE;
  return {
    id: RECEPTION,
    kind: "reception",
    name: "Recepção",
    x: (left + right) / 2,
    z: (front + back) / 2,
    width: right - left,
    depth: front - back,
    outline: [
      { x: left, z: back },
      { x: corner, z: back },
      { x: right, z: back + right - corner },
      { x: right, z: front },
      { x: left, z: front },
    ],
  };
}
export function floorPlan(rooms: ExhibitionRoom[]): FloorPlan {
  const ordered = [...rooms].sort((a, b) => a.order - b.order);
  const rows = Math.ceil((ordered.length + 1) / 2);
  const cell = (
    side: -1 | 1,
    row: number,
    space: Pick<Space, "id" | "kind" | "name" | "room">,
  ): Space => {
    const x = side * WING;
    const z = -row * ROOM_DEPTH;
    return {
      ...space,
      x,
      z,
      width: WING * 2,
      depth: ROOM_DEPTH,
      outline: rectangle(x, z, WING * 2, ROOM_DEPTH),
    };
  };
  const asRoom = (side: -1 | 1, row: number, room: ExhibitionRoom) =>
    cell(side, row, { id: room.id, kind: "room", name: room.name, room });
  const middle = Math.ceil(ordered.length / 2);
  const left = ordered.slice(0, middle).map((room, i) => asRoom(-1, i, room));
  if (left.length < rows)
    left.push(
      cell(-1, rows - 1, { id: "lounge", kind: "lounge", name: "Convívio" }),
    );
  const library = cell(1, rows - 1, {
    id: LIBRARY,
    kind: "library",
    name: "Biblioteca",
  });
  const right = [
    ...ordered
      .slice(middle)
      .reverse()
      .map((room, i) => asRoom(1, i, room)),
    library,
  ];
  const end = -(rows - 1) * ROOM_DEPTH - HALF_ROOM;
  const passage: Space = {
    id: "passage",
    kind: "passage",
    name: "Passagem",
    x: 0,
    z: end - PASSAGE_DEPTH / 2,
    width: WING * 4,
    depth: PASSAGE_DEPTH,
    outline: rectangle(0, end - PASSAGE_DEPTH / 2, WING * 4, PASSAGE_DEPTH),
  };
  const entrance = reception();
  const doors = [left, right].flatMap((wing) => {
    const chain = [entrance, ...wing, passage];
    return chain.slice(1).map((space, i): Door => ({
      x: wing[0].x,
      z: HALF_ROOM - i * ROOM_DEPTH,
      between: [chain[i].id, space.id],
    }));
  });
  return {
    spaces: [entrance, ...left, ...right, passage],
    doors,
    furniture: [
      { x: 0, z: 0 },
      ...[...left, ...right]
        .filter((s) => s.kind === "lounge" || s.kind === "library")
        .map((s) => ({
          // Off the wall, so the leaves do not go through it.
          x: s.x - WING + 0.95 - RECEPTION_SPACE.left,
          z: s.z - FURNITURE.z,
        })),
    ].map((shift) => ({
      ...FURNITURE,
      x: FURNITURE.x + shift.x,
      z: FURNITURE.z + shift.z,
      shift,
    })),
    bookcase: {
      x: library.x + WING - WALL_THICKNESS - BOOKCASE.depth / 2,
      z: library.z,
      width: BOOKCASE.depth,
      depth: BOOKCASE.length,
    },
  };
}
// How deep inside the space a point is: distance to the closest wall, negative
// outside.
function depthInside({ outline }: Space, { x, z }: FloorPoint) {
  return Math.min(
    ...outline.map((a, i) => {
      const b = outline[(i + 1) % outline.length];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      return (dx * (z - a.z) - dz * (x - a.x)) / Math.hypot(dx, dz);
    }),
  );
}
export const spaceAt = (plan: FloorPlan, point: FloorPoint) =>
  plan.spaces.reduce((best, space) =>
    depthInside(space, point) > depthInside(best, point) ? space : best,
  );
const WALL_MARGIN = 0.45;
// Whether someone can stand there: inside a space or crossing a doorway.
export function canStand(plan: FloorPlan, { x, z }: FloorPoint) {
  if (
    [...plan.furniture, plan.bookcase].some(
      (f) =>
        Math.abs(x - f.x) < f.width / 2 + 0.3 &&
        Math.abs(z - f.z) < f.depth / 2 + 0.3,
    )
  )
    return false;
  return (
    plan.spaces.some((space) => depthInside(space, { x, z }) >= WALL_MARGIN) ||
    plan.doors.some(
      (door) =>
        Math.abs(x - door.x) < DOOR_WIDTH / 2 - 0.3 &&
        Math.abs(z - door.z) <= WALL_MARGIN,
    )
  );
}
// Next position when walking: along the wall when it blocks the way ahead.
export function stepTo(plan: FloorPlan, from: FloorPoint, to: FloorPoint) {
  return (
    [to, { x: to.x, z: from.z }, { x: from.x, z: to.z }].find((point) =>
      canStand(plan, point),
    ) ?? from
  );
}
// Where people arrive in a space: a few steps in, looking further ahead.
export function arrivalSpot({ kind, x, z }: Space): FloorPoint {
  if (kind === "reception") return { x: 0, z: RECEPTION_SPACE.front - 1.1 };
  return { x, z: kind === "passage" ? z : z + 5.2 };
}
// Which way people look on arrival: ahead or, in the library, to the books.
export const arrivalYaw = ({ kind }: Space) => (kind === "library" ? -0.75 : 0);
// The point itself or, when nobody could stand there (a work turned to the
// wall, for example), the closest one on the way to the middle of the space.
export function standingSpot(plan: FloorPlan, point: FloorPoint) {
  const { x, z } = spaceAt(plan, point);
  for (let t = 0; t < 1; t += 0.05) {
    const spot = {
      x: point.x + (x - point.x) * t,
      z: point.z + (z - point.z) * t,
    };
    if (canStand(plan, spot)) return spot;
  }
  return { x, z };
}
// Where to appear when others may be arriving too: near the usual spot, not on
// top of whoever is already standing there.
export function scatteredArrival(
  plan: FloorPlan,
  space: Space,
  random: () => number = Math.random,
): FloorPoint {
  const spot = arrivalSpot(space);
  const { x, z } = stepTo(plan, spot, {
    x: spot.x + (random() - 0.5) * 3.6,
    z: spot.z - random() * 1.6,
  });
  return { x, z };
}
// Doorways on the shortest way between two points.
export function doorsBetween(
  plan: FloorPlan,
  from: FloorPoint,
  to: FloorPoint,
): Door[] {
  const start = spaceAt(plan, from).id;
  const goal = spaceAt(plan, to).id;
  if (start === goal) return [];
  const distance = (a: FloorPoint, b: FloorPoint) =>
    Math.hypot(a.x - b.x, a.z - b.z);
  const open = plan.doors
    .filter((d) => d.between.includes(start))
    .map((door) => ({ route: [door], length: distance(from, door) }));
  const done = new Set<Door>();
  let best: { route: Door[]; length: number } | undefined;
  while (open.length) {
    open.sort((a, b) => a.length - b.length);
    const { route, length } = open.shift()!;
    const last = route[route.length - 1];
    if (best && length >= best.length) break;
    if (done.has(last)) continue;
    done.add(last);
    if (last.between.includes(goal)) {
      const total = length + distance(last, to);
      if (!best || total < best.length) best = { route, length: total };
    }
    for (const door of plan.doors)
      if (
        !done.has(door) &&
        door.between.some((id) => last.between.includes(id))
      )
        open.push({
          route: [...route, door],
          length: length + distance(last, door),
        });
  }
  return best?.route ?? [];
}
export const connected = (plan: FloorPlan, a: string, b: string) =>
  a === b ||
  plan.doors.some((d) => d.between.includes(a) && d.between.includes(b));
export const spaceById = (plan: FloorPlan, id: string) =>
  plan.spaces.find((s) => s.id === id) ?? plan.spaces[0];
// Colour of each space on the map: rooms take the colour of their walls.
export const spaceColor = ({ room }: Space) =>
  room ? roomAmbience(room).wallColor : "#ffffff";
export const roomSpace = (plan: FloorPlan, roomId: string) =>
  plan.spaces.find((s) => s.room?.id === roomId);
// Placements are stored along a corridor (z = −order × depth), which is what
// the editor uses. This moves each work to where its room is in the museum.
export function placeInPlan(plan: FloorPlan, works: Artwork[]): Artwork[] {
  return works.map((work) => {
    const space = roomSpace(plan, work.roomId);
    if (!space) return work;
    const [x, y, z] = work.placement.position;
    return {
      ...work,
      placement: {
        ...work.placement,
        position: [
          space.x + x,
          y,
          space.z + z + space.room!.order * ROOM_DEPTH,
        ],
      },
    };
  });
}
// Wall segments with the doorways left open, for drawing the plan.
export function planWalls(plan: FloorPlan): [FloorPoint, FloorPoint][] {
  return plan.spaces.flatMap(({ id, outline }) =>
    outline.flatMap((a, i): [FloorPoint, FloorPoint][] => {
      const b = outline[(i + 1) % outline.length];
      if (a.z !== b.z) return [[a, b]];
      const [from, to] = [Math.min(a.x, b.x), Math.max(a.x, b.x)];
      const gaps = plan.doors
        .filter((d) => d.z === a.z && d.between.includes(id))
        .sort((c, d) => c.x - d.x)
        .flatMap((d) => [d.x - DOOR_WIDTH / 2, d.x + DOOR_WIDTH / 2]);
      const stops = [from, ...gaps, to];
      return stops.flatMap((x, n): [FloorPoint, FloorPoint][] =>
        n % 2
          ? []
          : [
              [
                { x, z: a.z },
                { x: stops[n + 1], z: a.z },
              ],
            ],
      );
    }),
  );
}
// The suggested way through the rooms, from the reception and back to it.
export function planRoute(plan: FloorPlan): FloorPoint[] {
  const wing = (side: -1 | 1) =>
    plan.doors.filter((d) => Math.sign(d.x) === side);
  const left = wing(-1);
  const right = wing(1);
  const passage = plan.spaces.find((s) => s.kind === "passage")!;
  return [
    { x: 0, z: 9 },
    { x: left[0].x, z: left[0].z + 1.5 },
    { x: left[0].x, z: passage.z },
    { x: right[0].x, z: passage.z },
    { x: right[0].x, z: right[0].z + 1.5 },
  ];
}
export function planBounds(plan: FloorPlan) {
  const points = plan.spaces.flatMap((s) => s.outline);
  const xs = points.map((p) => p.x);
  const zs = points.map((p) => p.z);
  return {
    minX: Math.min(...xs),
    maxX: Math.max(...xs),
    minZ: Math.min(...zs),
    maxZ: Math.max(...zs),
  };
}
