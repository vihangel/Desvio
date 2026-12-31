import type { Artwork } from "./entities";
import { roomSpace, type FloorPlan } from "./floorPlan";
import { placeOf, scenographyFor } from "./scenography";
// Stops of the guided visit, in the order someone walking the museum meets
// them: room by room, left wall before right. Rooms on the left wing are
// entered from the front and those on the right wing, on the way back, from
// behind. A room with a set has an order of its own, chosen with the artist.
// Technical demonstrations are not part of the visit.
export const tourStops = (works: Artwork[], plan: FloorPlan) => {
  const inward = (work: Artwork) =>
    (roomSpace(plan, work.roomId)?.x ?? -1) < 0 ? 1 : -1;
  const turn = (work: Artwork) => {
    const room = roomSpace(plan, work.roomId)?.room;
    const set = room && scenographyFor(room);
    const place = set && placeOf(set, work.title);
    return place ? set.places.indexOf(place) : Infinity;
  };
  return works
    .filter((w) => w.rights !== "demo" && roomSpace(plan, w.roomId))
    .sort((a, b) => {
      const [ax, , az] = a.placement.position;
      const [bx, , bz] = b.placement.position;
      const [first, second] = [turn(a), turn(b)];
      return (
        a.room - b.room ||
        (first === second ? 0 : first - second) ||
        (bz - az) * inward(a) ||
        (ax - bx) * inward(a)
      );
    });
};
