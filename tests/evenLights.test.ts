import { describe, expect, it } from "vitest";
import { evenLights, litFrom, missingLights } from "../src/domain/evenLights";
import { floorPlan } from "../src/domain/floorPlan";
import { createSeed } from "../src/infrastructure/local/seed";
describe("lights along the museum", () => {
  const plan = floorPlan(createSeed().published.rooms);
  it("keeps the same count of each kind in every space", () => {
    const most = evenLights(plan);
    for (const { id } of plan.spaces) {
      const lit = litFrom(plan, id);
      const dark = missingLights(plan, id);
      expect(lit.spots - lit.spotShadows + dark.spots).toBe(most.spots);
      expect(lit.points - lit.pointShadows + dark.points).toBe(most.points);
      expect(lit.spotShadows + dark.spotShadows).toBe(most.spotShadows);
      expect(lit.pointShadows + dark.pointShadows).toBe(most.pointShadows);
    }
  });
  it("never asks for less than nothing, and has something to even out", () => {
    const missing = plan.spaces.map(({ id }) => missingLights(plan, id));
    for (const count of missing)
      expect(Math.min(...Object.values(count))).toBeGreaterThanOrEqual(0);
    expect(
      new Set(plan.spaces.map((s) => JSON.stringify(litFrom(plan, s.id)))).size,
    ).toBeGreaterThan(1);
  });
});
