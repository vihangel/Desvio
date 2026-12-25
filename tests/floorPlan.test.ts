import { describe, expect, it } from "vitest";
import {
  arrivalSpot,
  canStand,
  connected,
  doorsBetween,
  floorPlan,
  placeInPlan,
  planWalls,
  RECEPTION,
  roomSpace,
  spaceAt,
  standingSpot,
  stepTo,
} from "../src/domain/floorPlan";
import { ROOM_LIMIT } from "../src/domain/constants";
import { selectArtworks } from "../src/domain/selectors";
import { createSeed } from "../src/infrastructure/local/seed";
import type { ExhibitionRoom } from "../src/domain/entities";
const seed = createSeed().published;
const makeRooms = (count: number): ExhibitionRoom[] =>
  Array.from({ length: count }, (_, order) => ({
    ...seed.rooms[0],
    id: `room-${order}`,
    name: `Sala ${order + 1}`,
    order,
  }));
describe("floor plan", () => {
  it.each([0, 1, 2, 3, 4, 7, ROOM_LIMIT])(
    "reaches every one of %i rooms from the reception",
    (count) => {
      const rooms = makeRooms(count);
      const plan = floorPlan(rooms);
      expect(plan.spaces.filter((s) => s.room)).toHaveLength(count);
      const [reception] = plan.spaces;
      expect(reception.id).toBe(RECEPTION);
      for (const space of plan.spaces) {
        const spot = arrivalSpot(space);
        expect(canStand(plan, spot), space.id).toBe(true);
        expect(spaceAt(plan, spot).id).toBe(space.id);
        // Walks from door to door until the space.
        let here = RECEPTION;
        for (const door of doorsBetween(plan, arrivalSpot(reception), spot)) {
          expect(door.between).toContain(here);
          here = door.between.find((id) => id !== here)!;
        }
        expect(here).toBe(space.id);
      }
      // Nobody shares floor, and doors always join two spaces.
      const cells = new Set(plan.spaces.map((s) => `${s.x}:${s.z}`));
      expect(cells.size).toBe(plan.spaces.length);
    },
  );
  it("opens the first and the last rooms onto the reception", () => {
    const plan = floorPlan(makeRooms(4));
    expect(connected(plan, RECEPTION, "room-0")).toBe(true);
    expect(connected(plan, RECEPTION, "room-3")).toBe(true);
    expect(connected(plan, RECEPTION, "room-1")).toBe(false);
  });
  it("keeps visitors inside, sliding along walls", () => {
    const plan = floorPlan(makeRooms(3));
    const wall = { x: -1, z: 6.5 };
    expect(canStand(plan, { x: -1, z: 5.9 })).toBe(false);
    expect(stepTo(plan, wall, { x: -1.1, z: 6.3 })).toEqual({
      x: -1.1,
      z: 6.5,
    });
    // Through the doorway, but not through its frame.
    expect(canStand(plan, { x: -5.1, z: 6 })).toBe(true);
    expect(canStand(plan, { x: -3.5, z: 6 })).toBe(false);
    // Benches and planters take floor.
    expect(canStand(plan, { x: -6, z: 13 })).toBe(false);
  });
  it("finds a place to stand for works turned to the wall", () => {
    const plan = floorPlan(makeRooms(2));
    expect(canStand(plan, standingSpot(plan, { x: -12, z: 0 }))).toBe(true);
    const fine = { x: -5, z: 1 };
    expect(standingSpot(plan, fine)).toEqual(fine);
  });
  it("moves works with their rooms, without touching what is stored", () => {
    const works = selectArtworks(seed);
    const before = structuredClone(works);
    const plan = floorPlan(seed.rooms);
    for (const [i, work] of placeInPlan(plan, works).entries()) {
      const space = roomSpace(plan, work.roomId)!;
      const [x, , z] = work.placement.position;
      expect(spaceAt(plan, { x, z }).id).toBe(work.roomId);
      expect(x - space.x).toBeCloseTo(works[i].placement.position[0]);
    }
    expect(works).toEqual(before);
  });
  it("draws walls with the doorways open", () => {
    const plan = floorPlan(makeRooms(3));
    const walls = planWalls(plan);
    for (const door of plan.doors)
      expect(
        walls.some(
          ([a, b]) =>
            a.z === door.z &&
            b.z === door.z &&
            Math.min(a.x, b.x) < door.x &&
            Math.max(a.x, b.x) > door.x,
        ),
      ).toBe(false);
  });
});
