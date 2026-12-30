import {
  DOOR_WIDTH,
  spaceAt,
  type Door,
  type FloorPlan,
  type FloorPoint,
} from "./floorPlan";
// What can be seen from a point of the plan. Walls hide everything but what
// shows through the doorways, so the rest need not be drawn.
export interface View extends FloorPoint {
  // Which way it looks, and how far to each side, in radians.
  yaw: number;
  half: number;
}
type Range = [from: number, to: number];
const FULL = Math.PI * 2;
const wrapped = (angle: number) => angle - FULL * Math.round(angle / FULL || 0);
// Standing in a doorway one sees all of the other side.
const THRESHOLD = 0.6;
const inDoorway = (door: Door, { x, z }: FloorPoint) =>
  Math.abs(door.z - z) < THRESHOLD &&
  Math.abs(door.x - x) < DOOR_WIDTH / 2 + THRESHOLD;
// The part of the view a doorway takes; angles grow to the left.
function opening(door: Door, view: View): Range {
  const at = (x: number) => Math.atan2(view.x - x, view.z - door.z);
  const middle = at(door.x);
  const sides = [-1, 1].map((side) =>
    wrapped(at(door.x + (side * DOOR_WIDTH) / 2) - middle),
  );
  const centre = wrapped(middle - view.yaw);
  return [centre + Math.min(...sides), centre + Math.max(...sides)];
}
export function spacesInSight(plan: FloorPlan, view: View): Set<string> {
  const seen = new Set<string>();
  const look = (space: string, range: Range, path: string[]) => {
    seen.add(space);
    for (const door of plan.doors) {
      if (!door.between.includes(space)) continue;
      const beyond = door.between.find((id) => id !== space)!;
      if (path.includes(beyond)) continue;
      if (inDoorway(door, view)) {
        look(beyond, range, [...path, beyond]);
        continue;
      }
      const [from, to] = opening(door, view);
      // Behind one's back, the same doorway counts from either side.
      for (const turn of [-FULL, 0, FULL]) {
        const left = Math.max(range[0], from + turn);
        const right = Math.min(range[1], to + turn);
        if (left < right) look(beyond, [left, right], [...path, beyond]);
      }
    }
  };
  const here = spaceAt(plan, view).id;
  look(here, [-view.half, view.half], [here]);
  return seen;
}
// How far to each side a camera sees, which is more when it looks up or down.
// `fov` is vertical, as in three; all in radians.
export function halfView(fov: number, aspect: number, pitch: number) {
  const up = Math.tan(fov / 2);
  const ahead = Math.cos(pitch) - up * Math.abs(Math.sin(pitch));
  return ahead <= 0.05 ? Math.PI : Math.atan((up * aspect) / ahead);
}
// Distance to the closest doorway of a space.
export const distanceToSpace = (
  plan: FloorPlan,
  id: string,
  { x, z }: FloorPoint,
) =>
  spaceAt(plan, { x, z }).id === id
    ? 0
    : Math.min(
        ...plan.doors
          .filter((door) => door.between.includes(id))
          .map((door) => Math.hypot(door.x - x, door.z - z)),
      );
