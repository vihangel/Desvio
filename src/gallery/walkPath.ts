import type { Placement } from "../domain/entities";
import {
  doorsBetween,
  spaceAt,
  type FloorPlan,
  type FloorPoint,
} from "../domain/floorPlan";
// Floor geometry of the guided walk: where to stand and how to get there.
const SIDE = 4.3; // furthest anyone stands from a room's centre line
const DOOR_SIDE = 0.7; // the doorway is 3.4 m wide; keep well inside it
const DOOR_MARGIN = 0.7;
const PEDESTAL_RADIUS = 1.35; // how far around a pedestal people walk
const PEDESTAL_CLEARANCE = 1.1; // and how close to one they may stand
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
  obstacles: FloorPoint[] = [],
) {
  const [x, y, z] = placement.position;
  const normal = facing(placement);
  let distance = isObject(placement) ? 3.6 : 3;
  // Steps closer when the usual distance falls on another pedestal.
  const blocked = () =>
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
export function guideSpot(placement: Placement, room: FloorPoint): FloorPoint {
  const [x, , z] = placement.position;
  const normal = facing(placement);
  const object = isObject(placement);
  const forward = object ? 0.4 : 0.8;
  const aside = object ? 1.5 : 1.35;
  const spots = [1, -1]
    .map((side) => ({
      x: x + normal.x * forward + normal.z * aside * side,
      z: z + normal.z * forward - normal.x * aside * side,
    }))
    .sort((a, b) => a.z - b.z || b.x - a.x);
  const spot =
    spots.find(
      (p) => Math.abs(p.x - room.x) <= SIDE && Math.abs(p.z - room.z) <= 5.2,
    ) ?? spots[0];
  return {
    x: clamp(spot.x, room.x - SIDE, room.x + SIDE),
    z: clamp(spot.z, room.z - 5.2, room.z + 5.2),
  };
}
// Doorways crossed on the way, as one point on each side of the wall, and the
// middle of the open spaces walked across.
function throughDoors(
  plan: FloorPlan,
  from: FloorPoint,
  to: FloorPoint,
): FloorPoint[] {
  const points = [from];
  let here = spaceAt(plan, from);
  const doors = doorsBetween(plan, from, to);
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
    points.push(
      { x, z: door.z + side * DOOR_MARGIN },
      { x, z: door.z - side * DOOR_MARGIN },
    );
    const next = door.between.find((id) => id !== here.id);
    here = plan.spaces.find((s) => s.id === next) ?? here;
    if (i < doors.length - 1 && here.kind === "passage")
      points.push({ x: 0, z: here.z });
    if (i < doors.length - 1 && here.kind === "reception")
      points.push({ x: 0, z: door.z + 2.6 });
  });
  return [...points, to];
}
// A point beside the obstacle when the straight line would run into it.
function detour(
  from: FloorPoint,
  to: FloorPoint,
  obstacle: FloorPoint,
  centre: number,
): FloorPoint | null {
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
  if (gap >= PEDESTAL_RADIUS) return null;
  // Straight through the middle: either side will do.
  const away =
    gap > 0.01
      ? { x: offX / gap, z: offZ / gap }
      : { x: -dz / length, z: dx / length };
  return {
    x: clamp(
      obstacle.x + away.x * PEDESTAL_RADIUS,
      centre - SIDE,
      centre + SIDE,
    ),
    z: obstacle.z + away.z * PEDESTAL_RADIUS,
  };
}
export function planPath(
  plan: FloorPlan,
  from: FloorPoint,
  to: FloorPoint,
  obstacles: FloorPoint[] = [],
): FloorPoint[] {
  const route = throughDoors(plan, from, to);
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
