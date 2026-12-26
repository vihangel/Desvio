import { describe, expect, it } from "vitest";
import { createSeed } from "../src/infrastructure/local/seed";
import { createLinsckerPreview } from "../src/infrastructure/local/linsckerPreview";
import { selectArtworks } from "../src/domain/selectors";
import {
  arrivalSpot,
  canStand,
  floorPlan,
  placeInPlan,
  RECEPTION,
  roomSpace,
  spaceAt,
  standingSpot,
  type FloorPlan,
  type FloorPoint,
} from "../src/domain/floorPlan";
import { roomSlots } from "../src/domain/slots";
import { tourStops } from "../src/domain/tour";
import type { ExhibitionRoom, Placement } from "../src/domain/entities";
import Walk, {
  eachStep,
  guideEase,
  isGuideBehind,
  visitorEase,
} from "../src/gallery/Walk";
import {
  fixedObstacles,
  guidedPaths,
  guideSpot,
  planPath,
  viewingSpot,
} from "../src/gallery/walkPath";
const rooms = createSeed().draft.rooms;
const plan = floorPlan(rooms);
const works = placeInPlan(
  plan,
  selectArtworks(createLinsckerPreview(createSeed().published)),
);
const placementsOf = (room: ExhibitionRoom, inPlan = plan): Placement[] =>
  roomSlots(room).map((slot) => {
    const space = roomSpace(inPlan, room.id)!;
    const [x, y, z] = slot.position;
    return {
      id: slot.id,
      recordId: slot.id,
      mediaId: slot.id,
      roomId: room.id,
      slotId: slot.id,
      position: [space.x + x, y, space.z + z + room.order * 12],
      rotation: slot.rotation,
      scale: [1, 1, 1],
    };
  });
// Walks the whole path as the scene does, returning every position and time.
function walked(points: ReturnType<typeof planPath>) {
  const walk = new Walk(points);
  const trail = [walk.pointAhead()];
  let seconds = 0;
  while (!walk.arrived && seconds < 60) {
    walk.advance(1 / 30);
    trail.push(walk.pointAhead());
    seconds += 1 / 30;
  }
  return { trail, seconds, walk };
}
describe("guided visit", () => {
  it("follows the rooms from front to back and skips demonstrations", () => {
    const [first, ...others] = works;
    const stops = tourStops([{ ...first, rights: "demo" }, ...others], plan);
    expect(stops.some((w) => w.rights === "demo")).toBe(false);
    expect(stops).toHaveLength(works.length - 1);
    for (let i = 1; i < stops.length; i++) {
      const [before, after] = [stops[i - 1], stops[i]];
      expect(after.room).toBeGreaterThanOrEqual(before.room);
      // Linscker's room has an order of its own, tested below.
      if (after.room !== before.room || after.room === rooms[0].order) continue;
      // The way back, on the right wing, enters rooms from behind.
      const inward = roomSpace(plan, after.roomId)!.x < 0 ? 1 : -1;
      expect(after.placement.position[2] * inward).toBeLessThanOrEqual(
        before.placement.position[2] * inward,
      );
    }
  });
  it("faces wall works from inside the room and objects from the front", () => {
    const [room] = rooms;
    const space = roomSpace(plan, room.id)!;
    for (const placement of placementsOf(room)) {
      const spot = standingSpot(plan, viewingSpot(placement, [], plan));
      expect(canStand(plan, spot)).toBe(true);
      const guide = guideSpot(placement, space, plan);
      expect(Math.abs(guide.x - space.x)).toBeLessThanOrEqual(4.3);
      expect(Math.abs(guide.z - space.z)).toBeLessThanOrEqual(5.2);
      // Beside the work, not between it and the visitor.
      expect(Math.hypot(guide.x - spot.x, guide.z - spot.z)).toBeGreaterThan(
        1.5,
      );
    }
  });
  it.each([2, 4])(
    "crosses doors and goes around %i pedestals",
    (count) => {
      const all = rooms.flatMap((room) =>
        placementsOf({ ...room, pedestalSlots: count }),
      );
      const pedestals = all
        .filter((p) => p.slotId.startsWith("pedestal"))
        .map((p) => ({ x: p.position[0], z: p.position[2] }));
      const obstacles = [...fixedObstacles(plan), ...pedestals];
      // The closest to the usual spot where someone fits, as in the scene.
      const spotFor = (p: Placement) =>
        standingSpot(plan, viewingSpot(p, obstacles, plan));
      const starts = [
        { label: RECEPTION, start: { x: 0, z: 19.4 } },
        ...all.map((from) => ({
          label: `${from.roomId}/${from.slotId}`,
          start: spotFor(from),
        })),
      ];
      for (const { label: origin, start } of starts)
        for (const to of all) {
          const end = spotFor(to);
          const { trail, seconds } = walked(
            planPath(plan, start, end, obstacles),
          );
          const label = `${origin} → ${to.roomId}/${to.slotId}`;
          expect(seconds, label).toBeLessThan(12);
          const last = trail[trail.length - 1];
          expect(
            Math.hypot(last.x - end.x, last.z - end.z),
            label,
          ).toBeLessThan(0.05);
          // Measured first and asserted once: thousands of steps per run.
          // Every other step: at most 13 cm apart, less than a door frame.
          const blocked = trail.filter((p, i) => i % 2 && !canStand(plan, p));
          const gap = Math.min(
            ...trail.flatMap((p) =>
              pedestals.map((o) => Math.hypot(p.x - o.x, p.z - o.z)),
            ),
          );
          // Never through walls, door frames or furniture.
          expect(blocked, label).toEqual([]);
          // The pedestal itself is 1.4 m wide.
          expect(gap, label).toBeGreaterThan(0.75);
        }
    },
    20_000,
  );
  it("stays put when the visitor is already there", () => {
    const spot = viewingSpot(works[0].placement);
    const { walk, seconds } = walked(planPath(plan, spot, spot));
    expect(walk.arrived).toBe(true);
    expect(seconds).toBe(0);
    expect(walk.pointAhead(1).x).toBeCloseTo(spot.x);
  });
  it("takes the same time on slow devices, with fewer frames", () => {
    const path = planPath(plan, { x: -5, z: 3 }, { x: 3, z: -4 });
    const duration = (frame: number) => {
      const walk = new Walk(path);
      let seconds = 0;
      while (!walk.arrived && seconds < 60) {
        eachStep(frame, (delta) => walk.advance(delta));
        seconds += frame;
      }
      return seconds;
    };
    expect(Math.abs(duration(1 / 6) - duration(1 / 60))).toBeLessThan(0.6);
  });
});
const between = (a: FloorPoint, b: FloorPoint) =>
  Math.hypot(a.x - b.x, a.z - b.z);
// The visitor and the guide walking to a work at the same time, as in the scene.
function together(
  plan: FloorPlan,
  from: FloorPoint,
  guideAt: FloorPoint | null,
  work: Placement,
) {
  const paths = guidedPaths(plan, { ...from, yaw: 0 }, guideAt, work);
  const visitor = new Walk(paths.visitor);
  const guide = new Walk(paths.guide);
  const trail = [{ visitor: visitor.pointAhead(), guide: guide.pointAhead() }];
  let seconds = 0;
  while (!(visitor.arrived && guide.arrived) && seconds < 60) {
    const gap = between(visitor.pointAhead(), guide.pointAhead());
    const following = !guide.arrived && visitor.remaining > 0.8;
    const behind =
      following && isGuideBehind(guide.remaining, visitor.remaining);
    visitor.advance(1 / 20, following ? visitorEase(gap, behind) : 1);
    guide.advance(1 / 20, guideEase(gap, behind));
    trail.push({ visitor: visitor.pointAhead(), guide: guide.pointAhead() });
    seconds += 1 / 20;
  }
  return { trail, seconds };
}
type Company = ReturnType<typeof together>;
// Same doorways, never through a wall, and never further apart than they began
// (or than a few steps).
function expectTogether(
  plan: FloorPlan,
  { trail, seconds }: Company,
  work: Placement,
  label: string,
) {
  const spacesOf = (who: "visitor" | "guide") =>
    trail
      .map((p) => spaceAt(plan, p[who]).id)
      .filter((id, i, all) => id !== all[i - 1])
      .join(" > ");
  const visited = spacesOf("visitor");
  const guided = spacesOf("guide");
  expect(visited.endsWith(guided), `${label}: ${visited} | ${guided}`).toBe(
    true,
  );
  const walls = { ...plan, taken: [] };
  const blocked = trail.filter(
    (p) => !canStand(walls, p.visitor) || !canStand(walls, p.guide),
  );
  expect(blocked, label).toEqual([]);
  const gaps = trail.map((p) => between(p.visitor, p.guide));
  expect(Math.max(...gaps), label).toBeLessThan(Math.max(6.5, gaps[0] + 1));
  expect(seconds, label).toBeLessThan(20);
  const last = trail[trail.length - 1];
  const spot = standingSpot(plan, viewingSpot(work, [], plan));
  const beside = guideSpot(work, roomSpace(plan, work.roomId)!, plan);
  expect(between(last.visitor, spot), label).toBeLessThan(0.05);
  expect(between(last.guide, beside), label).toBeLessThan(0.05);
}
describe.each([1, 2, 3, 4])("changing rooms with the guide, %i rooms", (n) => {
  const some = Array.from({ length: n }, (_, order) => ({
    ...rooms[order % rooms.length],
    id: `sala-${order + 1}`,
    order,
  }));
  const plan = floorPlan(some);
  const stops = some.flatMap((room) => placementsOf(room, plan));
  const named = (p: Placement) => `${p.roomId}/${p.slotId}`;
  const beside = (p: Placement) =>
    guideSpot(p, roomSpace(plan, p.roomId)!, plan);
  const before = (p: Placement) => standingSpot(plan, viewingSpot(p, [], plan));
  it("goes from any work to any other one", () => {
    for (const from of stops)
      for (const to of stops)
        if (from !== to)
          expectTogether(
            plan,
            together(plan, before(from), beside(from), to),
            to,
            `${named(from)} → ${named(to)}`,
          );
  });
  it("goes on from the space picked in the menu or on the map", () => {
    for (const space of plan.spaces)
      for (const to of stops) {
        const from = arrivalSpot(space);
        const guide = { x: space.x + 1.2, z: from.z - 2.8 };
        const label = `${space.name} → ${named(to)}`;
        const company = together(plan, from, guide, to);
        expect(between(company.trail[0].guide, guide), label).toBeLessThan(
          0.01,
        );
        expectTogether(plan, company, to, label);
      }
  });
  it("meets again a visitor who wandered off alone", () => {
    const spots = plan.spaces
      .flatMap(({ x, z }) =>
        [-3, 0, 3].flatMap((dx) =>
          [-5, 0, 5].map((dz) => ({ x: x + dx, z: z + dz })),
        ),
      )
      .filter((p) => canStand(plan, p));
    const few = stops.filter((_, i) => i % 5 === 0);
    for (const from of spots)
      for (const [i, to] of few.entries())
        for (const guide of [null, beside(few[(i + 1) % few.length])])
          expectTogether(
            plan,
            together(plan, from, guide, to),
            to,
            `${from.x},${from.z} → ${named(to)}`,
          );
  });
  it("changes its mind halfway without jumping or getting stuck", () => {
    const few = stops.filter((_, i) => i % 4 === 0);
    for (const from of few)
      for (const [i, to] of few.entries()) {
        const { trail } = together(plan, before(from), beside(from), to);
        const next = few[(i + 1) % few.length];
        for (const share of [0.2, 0.4, 0.6, 0.8]) {
          const { visitor, guide } = trail[Math.floor(trail.length * share)];
          const label = `${named(from)} → ${named(to)} (${share}) → ${named(next)}`;
          const company = together(plan, visitor, guide, next);
          expect(between(company.trail[0].visitor, visitor), label).toBe(0);
          expectTogether(plan, company, next, label);
        }
      }
  });
});
