import type { Artwork } from "./entities";
// Stops of the guided visit, in the order someone walking in from the entrance
// would meet them: room by room, front to back, left wall before right.
// Technical demonstrations are not part of the visit.
export const tourStops = (works: Artwork[]) =>
  works
    .filter((w) => w.rights !== "demo")
    .sort((a, b) => {
      const [ax, , az] = a.placement.position;
      const [bx, , bz] = b.placement.position;
      return a.room - b.room || bz - az || ax - bx;
    });
