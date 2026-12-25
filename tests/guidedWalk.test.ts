import { describe, expect, it } from "vitest";
import { createSeed } from "../src/infrastructure/local/seed";
import { createLinsckerPreview } from "../src/infrastructure/local/linsckerPreview";
import { selectArtworks } from "../src/domain/selectors";
import {
  canStand,
  floorPlan,
  placeInPlan,
  RECEPTION,
  roomSpace,
} from "../src/domain/floorPlan";
import { roomSlots } from "../src/domain/slots";
import { tourStops } from "../src/domain/tour";
import type { ExhibitionRoom, Placement } from "../src/domain/entities";
import Walk, { eachStep } from "../src/gallery/Walk";
import { guideSpot, planPath, viewingSpot } from "../src/gallery/walkPath";
const rooms = createSeed().draft.rooms;
const plan = floorPlan(rooms);
const works = placeInPlan(
  plan,
  selectArtworks(createLinsckerPreview(createSeed().published)),
);
const placementsOf = (room: ExhibitionRoom): Placement[] =>
  roomSlots(room).map((slot) => {
    const space = roomSpace(plan, room.id)!;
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
    const stops = tourStops(works, plan);
    expect(stops.some((w) => w.rights === "demo")).toBe(false);
    expect(stops).toHaveLength(works.length - 1);
    for (let i = 1; i < stops.length; i++) {
      const [before, after] = [stops[i - 1], stops[i]];
      expect(after.room).toBeGreaterThanOrEqual(before.room);
      if (after.room !== before.room) continue;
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
      const spot = viewingSpot(placement);
      expect(canStand(plan, spot)).toBe(true);
      const guide = guideSpot(placement, space);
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
      const starts = [
        { label: RECEPTION, start: { x: 0, z: 19.4 } },
        ...all.map((from) => ({
          label: `${from.roomId}/${from.slotId}`,
          start: viewingSpot(from, pedestals),
        })),
      ];
      for (const { label: origin, start } of starts)
        for (const to of all) {
          const end = viewingSpot(to, pedestals);
          const { trail, seconds } = walked(
            planPath(plan, start, end, pedestals),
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
