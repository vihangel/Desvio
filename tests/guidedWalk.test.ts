import { describe, expect, it } from "vitest";
import { createSeed } from "../src/infrastructure/local/seed";
import { createLinsckerPreview } from "../src/infrastructure/local/linsckerPreview";
import { selectArtworks } from "../src/domain/selectors";
import { roomSlots } from "../src/domain/slots";
import { tourStops } from "../src/domain/tour";
import type { ExhibitionRoom, Placement } from "../src/domain/entities";
import Walk, { eachStep } from "../src/gallery/Walk";
import { guideSpot, planPath, viewingSpot } from "../src/gallery/walkPath";
const works = selectArtworks(createLinsckerPreview(createSeed().published));
const rooms = createSeed().draft.rooms;
const placementsOf = (room: ExhibitionRoom): Placement[] =>
  roomSlots(room).map((slot) => ({
    id: slot.id,
    recordId: slot.id,
    mediaId: slot.id,
    roomId: room.id,
    slotId: slot.id,
    position: slot.position,
    rotation: slot.rotation,
    scale: [1, 1, 1],
  }));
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
    const stops = tourStops(works);
    expect(stops.some((w) => w.rights === "demo")).toBe(false);
    expect(stops).toHaveLength(works.length - 1);
    for (let i = 1; i < stops.length; i++)
      expect(stops[i].placement.position[2]).toBeLessThanOrEqual(
        stops[i - 1].placement.position[2],
      );
  });
  it("faces wall works from inside the room and objects from the front", () => {
    const [room] = rooms;
    for (const placement of placementsOf(room)) {
      const spot = viewingSpot(placement);
      expect(Math.abs(spot.x)).toBeLessThan(4.7);
      const guide = guideSpot(placement, room.order);
      expect(Math.abs(guide.x)).toBeLessThanOrEqual(4.3);
      expect(Math.abs(guide.z)).toBeLessThanOrEqual(5.2);
      // Beside the work, not between it and the visitor.
      expect(Math.hypot(guide.x - spot.x, guide.z - spot.z)).toBeGreaterThan(
        1.5,
      );
    }
  });
  it.each([2, 4])("crosses doors and goes around %i pedestals", (count) => {
    const all = rooms.flatMap((room) =>
      placementsOf({ ...room, pedestalSlots: count }),
    );
    const pedestals = all
      .filter((p) => p.slotId.startsWith("pedestal"))
      .map((p) => ({ x: p.position[0], z: p.position[2] }));
    for (const from of all)
      for (const to of all) {
        const start = viewingSpot(from, pedestals);
        const end = viewingSpot(to, pedestals);
        const { trail, seconds } = walked(planPath(start, end, pedestals));
        const label = `${from.roomId}/${from.slotId} → ${to.roomId}/${to.slotId}`;
        expect(seconds, label).toBeLessThan(12);
        const last = trail[trail.length - 1];
        expect(Math.hypot(last.x - end.x, last.z - end.z), label).toBeLessThan(
          0.05,
        );
        // Measured first and asserted once: thousands of steps per run.
        const side = Math.max(...trail.map((p) => Math.abs(p.x)));
        const atDoors = trail.filter((p) =>
          [-6, -18].some((door) => Math.abs(p.z - door) < 0.3),
        );
        const doorSide = Math.max(0, ...atDoors.map((p) => Math.abs(p.x)));
        const gap = Math.min(
          ...trail.flatMap((p) =>
            pedestals.map((o) => Math.hypot(p.x - o.x, p.z - o.z)),
          ),
        );
        expect(side, label).toBeLessThan(4.7);
        expect(doorSide, label).toBeLessThan(1.4);
        // The pedestal itself is 1.4 m wide.
        expect(gap, label).toBeGreaterThan(0.75);
      }
  });
  it("stays put when the visitor is already there", () => {
    const spot = viewingSpot(works[0].placement);
    const { walk, seconds } = walked(planPath(spot, spot));
    expect(walk.arrived).toBe(true);
    expect(seconds).toBe(0);
    expect(walk.pointAhead(1).x).toBeCloseTo(spot.x);
  });
  it("takes the same time on slow devices, with fewer frames", () => {
    const path = planPath({ x: 0, z: 3 }, { x: -1.7, z: -20 });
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
