import type { Artwork } from "./entities";
import { roomSpace, type FloorPlan } from "./floorPlan";
// Stops of the guided visit, in the order someone walking the museum meets
// them: room by room, left wall before right. Rooms on the left wing are
// entered from the front and those on the right wing, on the way back, from
// behind. Technical demonstrations are not part of the visit.
export const tourStops = (works: Artwork[], plan: FloorPlan) => {
  const inward = (work: Artwork) =>
    (roomSpace(plan, work.roomId)?.x ?? -1) < 0 ? 1 : -1;
  return works
    .filter((w) => w.rights !== "demo")
    .sort((a, b) => {
      const [ax, , az] = a.placement.position;
      const [bx, , bz] = b.placement.position;
      return a.room - b.room || (bz - az) * inward(a) || (ax - bx) * inward(a);
    });
};
