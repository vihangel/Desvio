import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  arrivalSpot,
  arrivalYaw,
  canStand,
  floorPlan,
  MEMORY,
  placeInPlan,
  roomSpace,
  seatsIn,
} from "../src/domain/floorPlan";
import { roomAmbience, roomLights } from "../src/domain/lighting";
import { photoWallIn } from "../src/domain/photoWall";
import { filmOf, isSetWork, publicWorks } from "../src/domain/setWorks";
import { tourStops } from "../src/domain/tour";
import { EMARANHADOS, PETALA, TRANS_FORMA_ACAO } from "../src/domain/workIds";
import { validateRoomScene } from "../src/domain/validation";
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
  it("have every file the wall and the sheet ask for", () => {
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
  it("are what people see on arriving, in a room with only the bench in the way", () => {
    const plan = floorPlan(snapshot.rooms);
    const space = roomSpace(plan, ROOM)!;
    const from = arrivalSpot(space);
    const yaw = arrivalYaw(space, from);
    const away = space.x + photoWallIn({ id: ROOM })!.x - from.x;
    expect(from.z - away / Math.tan(-yaw)).toBeCloseTo(
      space.z + photoWallIn({ id: ROOM })!.facing,
    );
    const { bench } = photoWallIn({ id: ROOM })!;
    for (let x = -4; x <= 4; x += 0.5)
      for (let z = -5; z <= 5; z += 0.5)
        if (Math.abs(x - bench.x) > 0.7 || Math.abs(z - bench.z) > 1.6)
          expect(canStand(plan, { x: space.x + x, z: space.z + z })).toBe(true);
    // From the doors people go straight on, and the bench faces the wall.
    for (let z = -6; z <= 6; z += 0.25)
      expect(canStand(plan, { x: space.x, z: space.z + z })).toBe(true);
    const seats = seatsIn(plan, ROOM);
    expect(seats).toHaveLength(3);
    for (const seat of seats) {
      expect(-Math.sin(seat.yaw)).toBeCloseTo(1);
      expect(Math.abs(seat.x - space.x - bench.x)).toBeLessThan(0.1);
    }
  });
  it("come with a light the room editor accepts, and give way to a saved one", () => {
    const own = snapshot.rooms.find((r) => r.id === ROOM)!;
    const bare = { ...own, lights: undefined, ambience: undefined };
    expect(roomLights(bare)).toHaveLength(3);
    expect(() =>
      validateRoomScene({
        ...bare,
        lights: roomLights(bare),
        ambience: roomAmbience(bare),
      }),
    ).not.toThrow();
    expect(roomLights({ ...bare, lights: [] })).toEqual([]);
  });
});
it("says in every call that it is not the one to exhibit", () => {
  for (const { notice, asks, form } of OPEN_CALLS) {
    expect([notice, ...asks].join(" ")).toMatch(/não para obras|expor obras/);
    expect(form).toMatch(/^https:\/\/forms\.gle\//);
  }
});
