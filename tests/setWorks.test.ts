import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { cageIn } from "../src/domain/cage";
import { floorPlan, MEMORY, placeInPlan } from "../src/domain/floorPlan";
import { photoWallIn } from "../src/domain/photoWall";
import { filmOf, isSetWork, publicWorks } from "../src/domain/setWorks";
import { tourStops } from "../src/domain/tour";
import { EMARANHADOS, PETALA, TRANS_FORMA_ACAO } from "../src/domain/workIds";
import { youtubeId } from "../src/domain/youtube";
import { createSeed } from "../src/infrastructure/local/seed";
import { albumOf } from "../src/shared/artworkPhotos";
import { OPEN_CALLS } from "../src/shared/openCalls";
const ROOM = "00000000-0000-4000-8000-000000000012";
const LINSCKER = "00000000-0000-4000-8000-000000000001";
const seed = createSeed().published;
const [room] = seed.rooms;
const snapshot = {
  ...seed,
  artists: [{ ...seed.artists[0], id: LINSCKER }],
  records: [],
  media: [],
  placements: [],
  rooms: [
    { ...room, order: 0 },
    { ...room, id: ROOM, order: 1 },
  ],
};
describe("works that are part of the set", () => {
  it("are listed with the others while their artist and room are there", () => {
    expect(publicWorks(snapshot).map((w) => w.id)).toEqual([
      PETALA,
      TRANS_FORMA_ACAO,
    ]);
    expect(publicWorks(snapshot).every(isSetWork)).toBe(true);
    expect(publicWorks({ ...snapshot, artists: [] })).toEqual([]);
    expect(
      publicWorks({ ...snapshot, rooms: [snapshot.rooms[0]] }).map(
        (w) => w.roomId,
      ),
    ).toEqual([MEMORY]);
  });
  it("lead the guided visit only to those in a room", () => {
    const plan = floorPlan(snapshot.rooms);
    const works = placeInPlan(plan, publicWorks(snapshot));
    expect(tourStops(works, plan).map((w) => w.id)).toEqual([PETALA]);
  });
  it("have their films on YouTube", () => {
    for (const id of [EMARANHADOS, TRANS_FORMA_ACAO])
      expect(youtubeId(filmOf({ id })!)).toBeTruthy();
    expect(filmOf({ id: PETALA })).toBeUndefined();
  });
});
describe("photographs of Pétala", () => {
  const photos = albumOf(PETALA)!.photos;
  it("have every file the wall, the cage and the sheet ask for", () => {
    for (const { src, mini } of photos)
      for (const file of [src, mini, src.replace(".webp", "-parede.webp")])
        expect(existsSync(`public${file}`), file).toBe(true);
  });
  it("fit on the wall, side by side, without repeating", () => {
    const wall = photoWallIn({ id: ROOM })!;
    const used = wall.photos.map((p) => p.photo);
    expect(new Set(used).size).toBe(used.length);
    for (const { photo, along, y, width, height } of wall.photos) {
      expect(photos[photo - 1]).toBeTruthy();
      expect(Math.abs(along) + width / 2).toBeLessThan(5.86);
      expect(y - height / 2).toBeGreaterThan(0.1);
      expect(y + height / 2).toBeLessThan(3.9);
    }
  });
  it("stay inside the cage", () => {
    const { radius, prints } = cageIn({ id: ROOM })!;
    for (const { x, z, height } of prints!.photos)
      expect(Math.hypot(x, z) + height / 3).toBeLessThan(radius);
  });
});
it("says in every call what it is not", () => {
  for (const { notice, form } of OPEN_CALLS) {
    expect(notice).toMatch(/não/i);
    expect(form).toMatch(/^https:\/\/forms\.gle\//);
  }
});
