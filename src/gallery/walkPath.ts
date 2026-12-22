import type { Placement } from "../domain/entities";
import { ROOM_DEPTH } from "../domain/constants";
// Floor geometry of the guided walk: where to stand and how to get there.
export interface FloorPoint {
  x: number;
  z: number;
}
const SIDE = 4.3; // furthest anyone stands from the corridor's centre line
const DOOR_SIDE = 0.7; // the doorway is 3.4 m wide; keep well inside it
const DOOR_MARGIN = 0.7;
const PEDESTAL_RADIUS = 1.35; // how far around a pedestal people walk
const PEDESTAL_CLEARANCE = 1.1; // and how close to one they may stand
const clamp = (n: number, min: number, max: number) =>
  Math.min(max, Math.max(min, n));
export const isObject = (placement: Placement) =>
  placement.slotId.startsWith("pedestal");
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
    lookAt: [x, isObject(placement) ? 1.4 : y, z] as Placement["position"],
  };
}
// The guide waits beside the work, on the side that leads further in, so the
// work stays in full view.
export function guideSpot(placement: Placement, room: number): FloorPoint {
  const [x, , z] = placement.position;
  const normal = facing(placement);
  const object = isObject(placement);
  const forward = object ? 0.4 : 0.8;
  const aside = object ? 1.5 : 1.35;
  const depth = -room * ROOM_DEPTH;
  const spots = [1, -1]
    .map((side) => ({
      x: x + normal.x * forward + normal.z * aside * side,
      z: z + normal.z * forward - normal.x * aside * side,
    }))
    .sort((a, b) => a.z - b.z || b.x - a.x);
  const spot =
    spots.find((p) => Math.abs(p.x) <= SIDE && Math.abs(p.z - depth) <= 5.2) ??
    spots[0];
  return {
    x: clamp(spot.x, -SIDE, SIDE),
    z: clamp(spot.z, depth - 5.2, depth + 5.2),
  };
}
// Doorways crossed on the way, as one point on each side of the wall.
function throughDoors(from: FloorPoint, to: FloorPoint): FloorPoint[] {
  const roomAt = (z: number) => Math.floor((ROOM_DEPTH / 2 - z) / ROOM_DEPTH);
  const first = roomAt(from.z);
  const last = roomAt(to.z);
  const step = Math.sign(last - first);
  const points = [from];
  for (let room = first; room !== last; room += step) {
    const door = -ROOM_DEPTH / 2 - Math.min(room, room + step) * ROOM_DEPTH;
    const previous = points[points.length - 1];
    const t = (door - previous.z) / (to.z - previous.z);
    const x = clamp(
      previous.x + (to.x - previous.x) * t,
      -DOOR_SIDE,
      DOOR_SIDE,
    );
    points.push(
      { x, z: door + step * DOOR_MARGIN },
      { x, z: door - step * DOOR_MARGIN },
    );
  }
  return [...points, to];
}
// A point beside the obstacle when the straight line would run into it.
function detour(
  from: FloorPoint,
  to: FloorPoint,
  obstacle: FloorPoint,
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
    x: clamp(obstacle.x + away.x * PEDESTAL_RADIUS, -SIDE, SIDE),
    z: obstacle.z + away.z * PEDESTAL_RADIUS,
  };
}
export function planPath(
  from: FloorPoint,
  to: FloorPoint,
  obstacles: FloorPoint[] = [],
): FloorPoint[] {
  const route = throughDoors(from, to);
  const path = [route[0]];
  for (const next of route.slice(1)) {
    const previous = path[path.length - 1];
    const around = obstacles
      .map((o) => detour(previous, next, o))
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
