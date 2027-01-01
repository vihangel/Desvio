import { benchSeats, photoWallIn } from "./photoWall";
import type { Artwork, ExhibitionRoom } from "./entities";
import { ROOM_DEPTH } from "./constants";
import { LIBRARY_FURNITURE, LIBRARY_SEATS, type Seat } from "./libraryLayout";
import { roomAmbience } from "./lighting";
import {
  MEMORY_DEPTH,
  MEMORY_FURNITURE,
  MEMORY_SEATS,
  MEMORY_WAY,
} from "./memoryLayout";
import {
  SCREEN,
  scenographyFor,
  type Nook,
  type Scenography,
} from "./scenography";
// The museum's floor plan, derived from the list of rooms. The 3D scene, the
// walking limits, the guided route and the map all read it, so a room added in
// the admin shows up in every one of them.
//
//   memory             memory            The rooms go in along the left side and
//   ┌─────────┐        ┌─────────┐       come back along the right one, ending
//   │ library │        │ library │       at the reception again. The library
//   ├────┬────┤        ├────┬────┤       and the memory space take the far end;
//   │ 1  │ 2  │        │ 2  │ ·  │       an odd number of rooms leaves a lounge (·).
//   └────┴────┘        ├────┼────┤
//    reception         │ 1  │ 3  │
//                      └────┴────┘
//                       reception
//
// x runs left to right and z towards the entrance, in metres.
export interface FloorPoint {
  x: number;
  z: number;
}
export type SpaceKind = "reception" | "room" | "lounge" | "library" | "memory";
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
  round?: boolean;
}
export interface FloorPlan {
  spaces: Space[];
  doors: Door[];
  // Doorways walled up from the first space: the second sees a shut door.
  closedDoors: Door[];
  // Floor taken by benches and planters. `shift` is how far each set is from
  // the reception's, which is the one modelled in Blender.
  furniture: (Area & { shift: FloorPoint })[];
  // Floor nobody walks on: that furniture and the one in the spaces at the end.
  taken: Area[];
  // Where people can sit.
  seats: Seat[];
  // Furniture in the middle of a room, which works stand on.
  stands: Area[];
  // The walls built inside the rooms, and the corners behind them.
  partitions: Area[];
  nooks: Nook[];
}
export const RECEPTION = "reception";
export const LIBRARY = "library";
export const MEMORY = "memory";
export const DOOR_WIDTH = 3.4;
export const DOOR_HEIGHT = 3.1;
export const WING = 5.1; // from the centre line to the middle of a room
const HALF_ROOM = ROOM_DEPTH / 2;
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
// The shop, a small room behind the reception's front wall. It is part of the
// reception, open to it along the whole width.
export const SHOP_ROOM = { left: 3.1, right: 9.7, end: 23.1 };
// The reception's benches and planters, along the glass wall.
const FURNITURE: Area = { x: -6, z: 12.9, width: 2.9, depth: 7.2 };
// The shop's counter and shelves, and the desk of the postcards. See
// frontWall.ts.
const FRONT_FURNITURE: Area[] = [
  { x: 6.4, z: 22.75, width: 6.6, depth: 0.7 },
  { x: -6.73, z: 20.2, width: 0.86, depth: 0.6 },
];
// Three people on each bench, with their backs to the glass.
const BENCH_SEATS: Seat[] = [14.7, 11.9].flatMap((bench, n) =>
  [0.72, 0, -0.72].map((along, i) => ({
    id: `banco-${n + 1}-${i + 1}`,
    x: -5.4,
    z: bench + along,
    yaw: -Math.PI / 2,
    eye: 1.27,
    exit: { x: -4.1, z: bench + along },
  })),
);
const moved = <T extends FloorPoint>(spot: T, by: FloorPoint): T => ({
  ...spot,
  x: spot.x + by.x,
  z: spot.z + by.z,
});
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
// Whether the way further in is walled up.
const endsHere = ({ room }: Space) =>
  !!room && !!scenographyFor(room)?.closedEnd;
export function floorPlan(rooms: ExhibitionRoom[]): FloorPlan {
  const ordered = [...rooms].sort((a, b) => a.order - b.order);
  const rows = Math.ceil(ordered.length / 2);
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
  const left = ordered.slice(0, rows).map((room, i) => asRoom(-1, i, room));
  const right = ordered
    .slice(rows)
    .reverse()
    .map((room, i) => asRoom(1, i, room));
  if (right.length < rows)
    right.push(
      cell(1, rows - 1, { id: "lounge", kind: "lounge", name: "Convívio" }),
    );
  const library: Space = {
    id: LIBRARY,
    kind: "library",
    name: "Biblioteca",
    x: 0,
    z: -rows * ROOM_DEPTH,
    width: WING * 4,
    depth: ROOM_DEPTH,
    outline: rectangle(0, -rows * ROOM_DEPTH, WING * 4, ROOM_DEPTH),
  };
  const end = library.z - HALF_ROOM;
  const memory: Space = {
    id: MEMORY,
    kind: "memory",
    name: "Memória",
    x: 0,
    z: end - MEMORY_DEPTH / 2,
    width: WING * 4,
    depth: MEMORY_DEPTH,
    outline: rectangle(0, end - MEMORY_DEPTH / 2, WING * 4, MEMORY_DEPTH),
  };
  const entrance = reception();
  const within = <T extends FloorPoint>(
    parts: (set: Scenography) => T[],
  ): T[] =>
    [...left, ...right].flatMap((space) => {
      const set = space.room && scenographyFor(space.room);
      return set ? parts(set).map((part) => moved(part, space)) : [];
    });
  // The benches in front of walls of photographs.
  const benches = [...left, ...right].flatMap((space) => {
    const wall = space.room && photoWallIn(space.room);
    return wall ? [{ wall, space }] : [];
  });
  const partitions = within((set) => set.partitions);
  const stands = within((set) => set.stands);
  const ways = [left, right].flatMap((wing, side) => {
    const chain = [entrance, ...wing, library, memory];
    return chain.slice(1).map((space, i) => ({
      shut: endsHere(chain[i]),
      door: {
        x: side ? WING : -WING,
        z: HALF_ROOM - i * ROOM_DEPTH,
        between: [chain[i].id, space.id],
      } as Door,
    }));
  });
  const doorways = (shut: boolean) =>
    ways.filter((way) => way.shut === shut).map((way) => way.door);
  const furniture = [
    { x: 0, z: 0 },
    ...right
      .filter((s) => s.kind === "lounge")
      .map((s) => ({
        // Off the wall, so the leaves do not go through it.
        x: s.x - WING + 0.95 - RECEPTION_SPACE.left,
        z: s.z - FURNITURE.z,
      })),
  ].map((shift) => ({
    ...moved(FURNITURE, shift),
    shift,
  }));
  const seats = (own: Seat[], by: FloorPoint, id = "") =>
    own.map((seat) => ({
      ...moved(seat, by),
      id: seat.id + id,
      exit: moved(seat.exit, by),
    }));
  return {
    spaces: [entrance, ...left, ...right, library, memory],
    doors: doorways(false),
    closedDoors: doorways(true),
    furniture,
    taken: [
      ...furniture,
      ...FRONT_FURNITURE,
      ...partitions,
      // Round, so that people take its corners in a curve.
      ...stands.map((stand) => ({ ...stand, round: true })),
      ...benches.map(({ wall, space }) => moved(wall.bench, space)),
      ...LIBRARY_FURNITURE.map((f) => moved(f, library)),
      ...MEMORY_FURNITURE.map((f) => moved(f, memory)),
    ],
    seats: [
      ...furniture.flatMap(({ shift }, i) =>
        seats(BENCH_SEATS, shift, i ? "-convivio" : ""),
      ),
      ...benches.flatMap(({ wall, space }) => seats(benchSeats(wall), space)),
      ...seats(LIBRARY_SEATS, library),
      ...seats(MEMORY_SEATS, memory),
    ],
    stands,
    partitions,
    nooks: [...left, ...right].flatMap((space) => {
      const set = space.room && scenographyFor(space.room);
      return (set?.nooks ?? []).map((nook) => ({
        ...moved(nook, space),
        way: nook.way.map((point) => moved(point, space)),
      }));
    }),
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
    plan.taken.some((f) =>
      f.round
        ? Math.hypot(x - f.x, z - f.z) < f.width / 2 + 0.25
        : Math.abs(x - f.x) < f.width / 2 + 0.3 &&
          Math.abs(z - f.z) < f.depth / 2 + 0.3,
    )
  )
    return false;
  const { left, right, end } = SHOP_ROOM;
  return (
    plan.spaces.some((space) => depthInside(space, { x, z }) >= WALL_MARGIN) ||
    (x >= left + WALL_MARGIN &&
      x <= right - WALL_MARGIN &&
      z >= RECEPTION_SPACE.front - WALL_MARGIN &&
      z <= end - WALL_MARGIN) ||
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
const faceAWall = (room?: ExhibitionRoom) =>
  !!room && !!scenographyFor(room)?.partitions.length;
// Where people arrive in a space: a few steps in, looking further ahead.
export function arrivalSpot({ kind, x, z, room }: Space): FloorPoint {
  if (kind === "reception") return { x: 0, z: RECEPTION_SPACE.front - 1.1 };
  // As far as possible from the wall in front of the way in.
  if (faceAWall(room)) return { x, z: z + 5.5 };
  return { x, z: z + (kind === "memory" ? 4.5 : 5.2) };
}
// Which way to look on arriving: at the middle of a title, which a phone would
// leave partly out of the picture, at a wall of photographs, or straight ahead.
export function arrivalYaw(space: Space, from: FloorPoint) {
  const wall = space.room && photoWallIn(space.room);
  if (faceAWall(space.room))
    return Math.atan2(from.x - space.x, from.z - (space.z + SCREEN.z));
  return wall
    ? Math.atan2(from.x - (space.x + wall.x), from.z - (space.z + wall.facing))
    : 0;
}
// The seat at a point, if any. Nobody can stand on one, so whoever is there is
// sitting, and there is no need to say so to the others.
export const seatAt = (plan: Pick<FloorPlan, "seats">, { x, z }: FloorPoint) =>
  plan.seats.find((s) => Math.hypot(s.x - x, s.z - z) < 0.05);
export const seatsIn = (plan: FloorPlan, space: string) =>
  plan.seats.filter((s) => spaceAt(plan, s).id === space);
// The closest seat in the same space that nobody has taken.
export const freeSeat = (
  plan: FloorPlan,
  from: FloorPoint,
  people: Iterable<FloorPoint>,
) => {
  const taken = new Set([...people].map((p) => seatAt(plan, p)));
  const distance = (s: Seat) => Math.hypot(s.x - from.x, s.z - from.z);
  return seatsIn(plan, spaceAt(plan, from).id)
    .filter((s) => !taken.has(s))
    .sort((a, b) => distance(a) - distance(b))
    .at(0);
};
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
  // Closer together where there is a phrase to read, which a phone would crop.
  const [aside, ahead] = faceAWall(space.room)
    ? [0.4, 0.4]
    : space.kind === "memory"
      ? [0.8, 0.5]
      : [3.6, 1.6];
  const { x, z } = stepTo(plan, spot, {
    x: spot.x + (random() - 0.5) * aside,
    z: spot.z - random() * ahead,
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
const SHARED_COLORS: Partial<Record<SpaceKind, string>> = {
  library: "#e9cfa1",
  memory: "#f1c3b8",
  lounge: "#d5e3cf",
};
export const spaceColor = ({ kind, room }: Space) =>
  room ? roomAmbience(room).wallColor : (SHARED_COLORS[kind] ?? "#ffffff");
const MARKS: Partial<Record<SpaceKind, string>> = {
  library: "B",
  memory: "M",
  lounge: "C",
};
// What identifies a space on the map, in the drawing and in the list: the
// number of a room, or a letter.
export const mapMark = ({ kind, room }: Space) =>
  room ? String(room.order + 1) : (MARKS[kind] ?? "");
// The spaces with a mark: rooms in order, then the others.
export const markedSpaces = (plan: FloorPlan) => [
  ...plan.spaces
    .filter((s) => s.room)
    .sort((a, b) => a.room!.order - b.room!.order),
  ...(["library", "memory", "lounge"] as const).flatMap((kind) =>
    plan.spaces.filter((s) => s.kind === kind),
  ),
];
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
// The shop's floor on the maps: it is not a space of its own.
export const SHOP_OUTLINE = rectangle(
  (SHOP_ROOM.left + SHOP_ROOM.right) / 2,
  (RECEPTION_SPACE.front + SHOP_ROOM.end) / 2,
  SHOP_ROOM.right - SHOP_ROOM.left,
  SHOP_ROOM.end - RECEPTION_SPACE.front,
);
export const SHOP_COLOR = "#ddd3c2";
// Wall segments with the doorways left open, for drawing the plan.
export function planWalls(plan: FloorPlan): [FloorPoint, FloorPoint][] {
  const inside = plan.partitions.map(
    ({ x, z, width, depth }): [FloorPoint, FloorPoint] =>
      width > depth
        ? [
            { x: x - width / 2, z },
            { x: x + width / 2, z },
          ]
        : [
            { x, z: z - depth / 2 },
            { x, z: z + depth / 2 },
          ],
  );
  const outer = plan.spaces.flatMap(({ id, outline }) => {
    const sides = outline.map((a, i): [FloorPoint, FloorPoint] => [
      a,
      outline[(i + 1) % outline.length],
    ]);
    const [a, b, c, d] = SHOP_OUTLINE;
    const shop: [FloorPoint, FloorPoint][] =
      id === RECEPTION
        ? [
            [b, c],
            [c, d],
            [d, a],
          ]
        : [];
    return sides.concat(shop).flatMap(([a, b]): [FloorPoint, FloorPoint][] => {
      if (a.z !== b.z) return [[a, b]];
      const [from, to] = [Math.min(a.x, b.x), Math.max(a.x, b.x)];
      const gaps = plan.doors
        .filter((d) => d.z === a.z && d.between.includes(id))
        .sort((c, d) => c.x - d.x)
        .flatMap((d) => [d.x - DOOR_WIDTH / 2, d.x + DOOR_WIDTH / 2]);
      if (a.z === RECEPTION_SPACE.front)
        gaps.push(SHOP_ROOM.left, SHOP_ROOM.right);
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
    });
  });
  return [...outer, ...inside];
}
// The suggested way through the rooms, from the reception. It comes back to it,
// unless a room is walled up at its far end: then that one is a visit apart,
// and the way goes on through the other side of the building.
export function planRoutes(plan: FloorPlan): FloorPoint[][] {
  const start = { x: 0, z: 9 };
  const front = HALF_ROOM + 1.5;
  const way = spaceById(plan, MEMORY).z + MEMORY_WAY;
  const dead = plan.spaces.find(endsHere);
  if (!dead)
    return [
      [
        start,
        { x: -WING, z: front },
        { x: -WING, z: way },
        { x: WING, z: way },
        { x: WING, z: front },
      ],
    ];
  const { x, z } = dead;
  const passage = plan.nooks.find((n) => spaceAt(plan, n) === dead)?.way[0];
  return [
    [
      start,
      { x, z: front },
      // Round the wall in front of its entrance.
      ...(passage
        ? [
            { x, z: passage.z + 0.4 },
            { ...passage, z: passage.z + 0.4 },
          ]
        : []),
      { x: passage?.x ?? x, z: z - 3 },
    ],
    [
      start,
      { x: -x, z: front },
      { x: -x, z: way },
      { x, z: way },
      { x, z: z - HALF_ROOM - 3 },
    ],
  ];
}
export function planBounds(plan: FloorPlan) {
  const points = [...plan.spaces.flatMap((s) => s.outline), ...SHOP_OUTLINE];
  const xs = points.map((p) => p.x);
  const zs = points.map((p) => p.z);
  return {
    minX: Math.min(...xs),
    maxX: Math.max(...xs),
    minZ: Math.min(...zs),
    maxZ: Math.max(...zs),
  };
}
