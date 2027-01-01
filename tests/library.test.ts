import { describe, expect, it } from "vitest";
import type { Book } from "../src/domain/entities";
import {
  arrivalSpot,
  canStand,
  freeSeat,
  floorPlan,
  LIBRARY,
  MEMORY,
  planRoutes,
  seatAt,
  seatsIn,
  spaceAt,
  spaceById,
} from "../src/domain/floorPlan";
import {
  BOOK_THEMES,
  MAX_BOOKS,
  shelveBooks,
  themeOf,
  validateBooks,
} from "../src/domain/library";
import { photoWallIn } from "../src/domain/photoWall";
import { LocalCollectionRepository } from "../src/infrastructure/local/LocalCollectionRepository";
import { createSeed } from "../src/infrastructure/local/seed";
import { snapshotSchema } from "../src/infrastructure/serialization/collectionSchema";
import { booksOf } from "../src/shared/library";
import { references } from "../src/shared/references";
const seed = createSeed().published;
const book = (id: string, url = "https://example.com"): Book => ({
  id,
  title: `Livro ${id}`,
  author: "",
  url,
});
describe("library", () => {
  it("is in the museum however many rooms there are", () => {
    for (let count = 0; count < 8; count++) {
      const rooms = Array.from({ length: count }, (_, order) => ({
        ...seed.rooms[0],
        id: `room-${order}`,
        order,
      }));
      const plan = floorPlan(rooms);
      const library = spaceById(plan, LIBRARY);
      expect(library.kind).toBe("library");
      expect(canStand(plan, arrivalSpot(library))).toBe(true);
      // The library closes the museum, from one side to the other.
      expect(library.width).toBe(spaceById(plan, MEMORY).width);
      // Nobody walks through the furniture.
      for (const { x, z } of plan.taken)
        expect(canStand(plan, { x, z })).toBe(false);
    }
  });
  it("has seats people can reach, leave and be seen on", () => {
    const plan = floorPlan(seed.rooms);
    expect(new Set(plan.seats.map((s) => s.id)).size).toBe(plan.seats.length);
    expect(seatsIn(plan, "reception")).toHaveLength(6);
    for (const seat of plan.seats) {
      expect(canStand(plan, seat), seat.id).toBe(false);
      expect(canStand(plan, seat.exit), seat.id).toBe(true);
      const space = spaceAt(plan, seat);
      expect(
        ["reception", "library", "memory"].includes(space.kind) ||
          photoWallIn(space.room!),
        seat.id,
      ).toBeTruthy();
      expect(spaceAt(plan, seat.exit)).toBe(spaceAt(plan, seat));
      // Positions reach the others rounded to the centimetre.
      const short = (n: number) => Math.round(n * 100) / 100;
      expect(seatAt(plan, { x: short(seat.x), z: short(seat.z) })).toBe(seat);
      expect(seatAt(plan, seat.exit)).toBeUndefined();
    }
  });
  it("leaves the way suggested on the map clear in the memory space", () => {
    const plan = floorPlan(seed.rooms);
    const spots = planRoutes(plan).flatMap((route) =>
      route.slice(1).flatMap((to, i) =>
        Array.from({ length: 101 }, (_, n) => ({
          x: route[i].x + ((to.x - route[i].x) * n) / 100,
          z: route[i].z + ((to.z - route[i].z) * n) / 100,
        })),
      ),
    );
    // Away from the doors, whose walls are not furniture.
    const { z, depth } = spaceById(plan, MEMORY);
    const inside = spots.filter((p) => p.z < z + depth / 2 - 0.5);
    expect(inside.length).toBeGreaterThan(100);
    for (const spot of inside)
      expect(canStand(plan, spot), JSON.stringify(spot)).toBe(true);
  });
  it("offers the closest seat nobody has taken", () => {
    const plan = floorPlan(seed.rooms);
    const [first] = plan.seats;
    expect(freeSeat(plan, first, [])).toBe(first);
    expect(freeSeat(plan, first, [first])).not.toBe(first);
    // Not one behind the wall, when these are full.
    expect(freeSeat(plan, first, seatsIn(plan, "reception"))).toBeUndefined();
    // An odd number of rooms: the lounge has the same benches.
    const odd = floorPlan(seed.rooms.slice(0, 1));
    expect(seatsIn(odd, "lounge")).toHaveLength(6);
    for (const seat of seatsIn(odd, "lounge"))
      expect(canStand(odd, seat.exit), seat.id).toBe(true);
  });
  it("finds room for every book however the themes are divided", () => {
    const themes = BOOK_THEMES.map((t) => t.value);
    for (const counts of [
      [0, 0, 0, 0],
      [36, 0, 0, 0],
      [10, 10, 10, 6],
      [1, 1, 1, 33],
      [0, 0, 4, 18],
    ]) {
      const books = counts.flatMap((n, t) =>
        Array.from({ length: n }, (_, i) => ({
          ...book(`${t}-${i}`),
          theme: themes[t],
        })),
      );
      const bays = shelveBooks(books);
      expect(bays).toHaveLength(8);
      expect(bays.slice(0, 4).map((b) => b.theme)).toEqual(themes);
      for (const { theme, rows } of bays)
        for (const row of rows) {
          expect(row.length).toBeLessThanOrEqual(3);
          for (const b of row) expect(themeOf(b)).toBe(theme);
        }
      const shelved = bays.flatMap((b) => b.rows.flat());
      expect(new Set(shelved).size).toBe(books.length);
      expect(shelved).toHaveLength(books.length);
    }
  });
  it("starts with the readings behind the museum, until the shelf changes", () => {
    const starters = booksOf(seed.exhibition);
    expect(starters).toHaveLength(Object.keys(references).length);
    expect(() => validateBooks(starters)).not.toThrow();
    expect(booksOf({ ...seed.exhibition, books: [] })).toEqual([]);
  });
  it("only takes books that lead somewhere safe", () => {
    expect(() => validateBooks([book("a", "javascript:alert(1)")])).toThrow(
      "http",
    );
    expect(() => validateBooks([{ ...book("a"), title: " " }])).toThrow(
      "título",
    );
    expect(() => validateBooks([book("a"), book("a")])).toThrow("repetido");
    expect(() =>
      validateBooks(
        Array.from({ length: MAX_BOOKS + 1 }, (_, i) => book(String(i))),
      ),
    ).toThrow(String(MAX_BOOKS));
  });
  it("keeps the shelf with the exhibition", async () => {
    const kept = new Map<string, string>();
    const repository = new LocalCollectionRepository({
      getItem: (key) => kept.get(key) ?? null,
      setItem: (key, value) => void kept.set(key, value),
    });
    const { draft, revision } = await repository.load();
    const books = [book("a")];
    await repository.saveExhibition({ ...draft.exhibition, books }, revision);
    const saved = await repository.load();
    expect(saved.published.exhibition.books).toEqual(books);
    expect(snapshotSchema.parse(saved.draft).exhibition.books).toEqual(books);
  });
});
