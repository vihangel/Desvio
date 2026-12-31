import { connected, type FloorPlan } from "./floorPlan";
import { roomLights } from "./lighting";
// How many lights of each kind are on. The graphics card prepares every
// material for one exact count, so a room with another would hold the visitor's
// step at the door while all of them are made again.
export interface LightCount {
  spots: number;
  points: number;
  // Of those, how many cast shadows.
  spotShadows: number;
  pointShadows: number;
}
const KINDS = ["spots", "points", "spotShadows", "pointShadows"] as const;
const each = (count: (kind: keyof LightCount) => number) =>
  Object.fromEntries(KINDS.map((kind) => [kind, count(kind)])) as Record<
    keyof LightCount,
    number
  >;
// The rooms that keep their lights on: the one visited and those next to it.
export const isLit = (plan: FloorPlan, id: string, current: string) =>
  connected(plan, id, current);
export function litFrom(plan: FloorPlan, current: string): LightCount {
  const lights = plan.spaces.flatMap(({ id, room }) =>
    room && isLit(plan, id, current) ? roomLights(room) : [],
  );
  const spots = lights.filter((l) => l.kind === "spot");
  const points = lights.filter((l) => l.kind !== "spot");
  return {
    spots: spots.length,
    points: points.length,
    spotShadows: spots.filter((l) => l.castShadow).length,
    pointShadows: points.filter((l) => l.castShadow).length,
  };
}
// The most of each kind, with and without shadows, that any space needs: with
// dark ones making up the difference, the count is the same everywhere.
export function evenLights(plan: FloorPlan) {
  const all = plan.spaces.map((s) => plainAndShadows(litFrom(plan, s.id)));
  return each((kind) => Math.max(0, ...all.map((count) => count[kind])));
}
// The two sorts counted apart: `spots` and `points` without shadows.
const plainAndShadows = (count: LightCount): LightCount => ({
  ...count,
  spots: count.spots - count.spotShadows,
  points: count.points - count.pointShadows,
});
export function missingLights(plan: FloorPlan, current: string) {
  const most = evenLights(plan);
  const lit = plainAndShadows(litFrom(plan, current));
  return each((kind) => most[kind] - lit[kind]);
}
