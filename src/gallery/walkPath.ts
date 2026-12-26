import type { Placement } from "../domain/entities";
import {
  cages,
  canStand,
  DOOR_WIDTH,
  doorsBetween,
  spaceAt,
  spaceById,
  standingSpot,
  stepTo,
  type Door,
  type FloorPlan,
  type FloorPoint,
} from "../domain/floorPlan";
// Floor geometry of the guided walk: where to stand and how to get there.
const SIDE = 4.3; // furthest anyone stands from a room's centre line
const DOOR_SIDE = 0.7; // the doorway is 3.4 m wide; keep well inside it
const DOOR_MARGIN = 0.7;
const PEDESTAL_RADIUS = 1.35; // how far around a pedestal people walk
const PEDESTAL_CLEARANCE = 1.1; // and how close to one they may stand
// What the guided walk goes around, as wide as a pedestal if it does not say.
export type Obstacle = FloorPoint & { radius?: number };
// Wide enough for the straight lines between points not to touch the bars.
export const fixedObstacles = (plan: FloorPlan): Obstacle[] => [
  ...cages(plan.spaces).map(({ x, z, width }) => ({
    x,
    z,
    radius: width / 2 + 0.75,
  })),
  ...plan.stands.map(({ x, z }) => ({ x, z })),
];
const clamp = (n: number, min: number, max: number) =>
  Math.min(max, Math.max(min, n));
// A 3D object standing on the floor or on a pedestal. One that hangs, or rests
// on furniture, is looked at like a picture: from where it faces.
export const isObject = (placement: Placement) =>
  placement.slotId.startsWith("pedestal") && placement.position[1] < 0.3;
// Works away from the walls, which people walk around.
export const standsInTheWay = (placement: Placement, room: FloorPoint) =>
  Math.abs(placement.position[0] - room.x) < 3.8 &&
  Math.abs(placement.position[2] - room.z) < 5.2;
// A 3D object's rotation is its own orientation, not a viewing direction: look
// at it from the room entrance side. Wall works face away from their wall.
const facing = (placement: Placement): FloorPoint => {
  const yaw = isObject(placement) ? 0 : placement.rotation[1];
  return { x: Math.sin(yaw), z: Math.cos(yaw) };
};
export function viewingSpot(
  placement: Placement,
  obstacles: Obstacle[] = [],
  // With it, people stay on this side of a wall built in the room.
  plan?: FloorPlan,
) {
  const [x, y, z] = placement.position;
  const normal = facing(placement);
  let distance = isObject(placement) ? 3.6 : 3;
  const walls = plan?.partitions ?? [];
  // Steps closer when the usual distance falls on another pedestal or in a wall.
  const blocked = () =>
    walls.some(
      (w) =>
        Math.abs(x + normal.x * distance - w.x) < w.width / 2 + 0.35 &&
        Math.abs(z + normal.z * distance - w.z) < w.depth / 2 + 0.35,
    ) ||
    obstacles.some(
      (o) =>
        Math.hypot(o.x - x, o.z - z) > 0.01 &&
        Math.hypot(
          o.x - x - normal.x * distance,
          o.z - z - normal.z * distance,
        ) < PEDESTAL_CLEARANCE,
    );
  while (distance > 2.2 && blocked()) distance -= 0.1;
  return {
    x: x + normal.x * distance,
    z: z + normal.z * distance,
    lookAt: [
      x,
      // The position of a hanging object is that of its base.
      isObject(placement)
        ? 1.4
        : placement.slotId.startsWith("pedestal")
          ? y + 0.3
          : y,
      z,
    ] as Placement["position"],
  };
}
// The guide waits beside the work, on the side that leads further in, so the
// work stays in full view.
export function guideSpot(
  placement: Placement,
  room: FloorPoint,
  // With it, the guide does not stand inside a wall built in the room.
  plan?: FloorPlan,
): FloorPoint {
  const [x, , z] = placement.position;
  const normal = facing(placement);
  const object = isObject(placement);
  const forward = object ? 0.4 : 0.8;
  const aside = object ? 1.5 : 1.35;
  // Closer to the work when there is no room beside it.
  const spots = [aside, aside / 2].flatMap((far) =>
    [far, -far]
      .map((along) => ({
        x: x + normal.x * forward + normal.z * along,
        z: z + normal.z * forward - normal.x * along,
      }))
      .sort((a, b) => a.z - b.z || b.x - a.x),
  );
  const spot =
    spots.find(
      (p) =>
        Math.abs(p.x - room.x) <= SIDE &&
        Math.abs(p.z - room.z) <= 5.2 &&
        (!plan || canStand(plan, p)),
    ) ?? spots[0];
  return {
    x: clamp(spot.x, room.x - SIDE, room.x + SIDE),
    z: clamp(spot.z, room.z - 5.2, room.z + 5.2),
  };
}
const inDoorway = ({ x, z }: FloorPoint, door: Door) =>
  Math.abs(x - door.x) < DOOR_WIDTH / 2 && Math.abs(z - door.z) < DOOR_MARGIN;
// The points that go round the walls built inside a room, when one end of a
// stretch is in a corner behind them and the other is not.
function roundWalls(
  plan: FloorPlan,
  from: FloorPoint,
  to: FloorPoint,
): FloorPoint[] {
  if (!plan.nooks.length || spaceAt(plan, from) !== spaceAt(plan, to))
    return [];
  const nook = ({ x, z }: FloorPoint) =>
    plan.nooks.find(
      (n) => Math.abs(x - n.x) < n.width / 2 && Math.abs(z - n.z) < n.depth / 2,
    );
  const [out, into] = [nook(from), nook(to)];
  if (out === into) return [];
  return [...(out?.way ?? []), ...[...(into?.way ?? [])].reverse()];
}
// Doorways crossed on the way, as one point on each side of the wall, and the
// middle of the open spaces walked across.
function throughDoors(
  plan: FloorPlan,
  from: FloorPoint,
  to: FloorPoint,
  doors: Door[],
): FloorPoint[] {
  const points = [from];
  let here = spaceAt(plan, from);
  // Setting off from a doorway: out of it first, clear of its frame.
  const threshold = plan.doors.find((door) => inDoorway(from, door));
  if (threshold && threshold !== doors[0])
    points.push({
      x: from.x,
      z: threshold.z + Math.sign(here.z - threshold.z) * DOOR_MARGIN,
    });
  doors.forEach((door, i) => {
    const previous = points[points.length - 1];
    const side = Math.sign(here.z - door.z);
    const t = clamp((door.z - previous.z) / (to.z - previous.z || 1), 0, 1);
    const x = clamp(
      previous.x + (to.x - previous.x) * t,
      door.x - DOOR_SIDE,
      door.x + DOOR_SIDE,
    );
    // Out of the reception clear of the benches by the glass wall.
    if (here.kind === "reception" && previous.z > door.z + 3)
      points.push({ x: door.x * 0.6, z: door.z + 3 });
    if (door !== threshold) points.push({ x, z: door.z + side * DOOR_MARGIN });
    points.push({ x, z: door.z - side * DOOR_MARGIN });
    const next = door.between.find((id) => id !== here.id);
    here = plan.spaces.find((s) => s.id === next) ?? here;
    if (i < doors.length - 1 && here.kind === "reception")
      points.push({ x: 0, z: door.z + 2.6 });
  });
  return [...points, to];
}
// A point beside the obstacle when the straight line would run into it.
function detour(
  from: FloorPoint,
  to: FloorPoint,
  obstacle: Obstacle,
  centre: number,
): FloorPoint | null {
  const { radius = PEDESTAL_RADIUS } = obstacle;
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const length = Math.hypot(dx, dz);
  if (length < 0.01) return null;
  const t =
    ((obstacle.x - from.x) * dx + (obstacle.z - from.z) * dz) / length ** 2;
  if (t <= 0.02 || t >= 0.98) return null;
  const offX = from.x + dx * t - obstacle.x;
  const offZ = from.z + dz * t - obstacle.z;
  const gap = Math.hypot(offX, offZ);
  if (gap >= radius) return null;
  // Straight through the middle: either side will do.
  const away =
    gap > 0.01
      ? { x: offX / gap, z: offZ / gap }
      : { x: -dz / length, z: dx / length };
  return {
    x: clamp(obstacle.x + away.x * radius, centre - SIDE, centre + SIDE),
    z: obstacle.z + away.z * radius,
  };
}
export function planPath(
  plan: FloorPlan,
  from: FloorPoint,
  to: FloorPoint,
  obstacles: Obstacle[] = [],
  doors = doorsBetween(plan, from, to),
): FloorPoint[] {
  const route = throughDoors(plan, from, to, doors).flatMap(
    (point, i, points) =>
      i ? [...roundWalls(plan, points[i - 1], point), point] : [point],
  );
  const path = [route[0]];
  for (const next of route.slice(1)) {
    const previous = path[path.length - 1];
    const around = obstacles
      .map((o) => detour(previous, next, o, spaceAt(plan, o).x))
      .filter((p) => p !== null)
      .sort(
        (a, b) =>
          Math.hypot(a.x - previous.x, a.z - previous.z) -
          Math.hypot(b.x - previous.x, b.z - previous.z),
      );
    path.push(...around, next);
  }
  // Repeated points would break the curve drawn through them.
  return path.filter(
    (p, i) =>
      i === 0 || Math.hypot(p.x - path[i - 1].x, p.z - path[i - 1].z) > 0.01,
  );
}
// The two paths of a guided walk to a work. The visitor's position alone picks
// the doorways: two rooms may be linked both by the reception and by the
// library, and each one on their own could choose a different way round.
export function guidedPaths(
  plan: FloorPlan,
  visitor: FloorPoint & { yaw: number },
  // Null when the guide is not in the scene yet.
  guide: FloorPoint | null,
  work: Placement,
  obstacles: Obstacle[] = [],
) {
  const { lookAt, ...ideal } = viewingSpot(work, obstacles, plan);
  const spot = standingSpot(plan, ideal);
  const doors = doorsBetween(plan, visitor, spot);
  const here = spaceAt(plan, visitor).id;
  const at = guide && spaceAt(plan, guide).id;
  // Already through the first doorway, waiting on the way.
  const ahead = at !== here && !!at && !!doors[0]?.between.includes(at);
  let start = guide;
  if (!start || (at !== here && !ahead)) {
    // Left in some other space: joins the visitor a few steps ahead or, facing
    // a wall, right where they stand, unseen until it gets out of the way.
    const { x, z } = stepTo(plan, visitor, {
      x: visitor.x - Math.sin(visitor.yaw) * 2.8 + 0.5,
      z: visitor.z - Math.cos(visitor.yaw) * 2.8,
    });
    start = spaceAt(plan, { x, z }).id === here ? { x, z } : visitor;
  }
  return {
    lookAt,
    visitor: planPath(plan, visitor, spot, obstacles, doors),
    guide: planPath(
      plan,
      start,
      guideSpot(work, spaceById(plan, work.roomId), plan),
      obstacles,
      ahead ? doors.slice(1) : doors,
    ),
  };
}
