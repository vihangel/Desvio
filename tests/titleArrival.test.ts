import { expect, it } from "vitest";
import { createSeed } from "../src/infrastructure/local/seed";
import {
  arrivalSpot,
  arrivalYaw,
  floorPlan,
  scatteredArrival,
} from "../src/domain/floorPlan";
import { scenographyFor, SCREEN } from "../src/domain/scenography";
it("faces the middle of the title wherever one arrives in front of it", () => {
  const plan = floorPlan(createSeed().draft.rooms);
  const space = plan.spaces.find(
    (s) => s.room && scenographyFor(s.room)?.partitions.length,
  )!;
  for (const n of [0, 0.5, 1]) {
    const from = scatteredArrival(plan, space, () => n);
    const yaw = arrivalYaw(space, from);
    const away = from.z - (space.z + SCREEN.z);
    expect(away).toBeGreaterThan(1.8);
    expect(from.x - Math.tan(yaw) * away).toBeCloseTo(space.x);
  }
  expect(arrivalYaw(space, arrivalSpot(space))).toBe(0);
});
