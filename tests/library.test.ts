import { describe, expect, it } from "vitest";
import type { Book } from "../src/domain/entities";
import {
  arrivalSpot,
  canStand,
  floorPlan,
  LIBRARY,
  spaceById,
} from "../src/domain/floorPlan";
import { MAX_BOOKS, validateBooks } from "../src/domain/library";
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
      // Nobody walks into the bookcase, but one can stand right before it.
      const { x, z } = plan.bookcase;
      expect(canStand(plan, { x, z })).toBe(false);
      expect(canStand(plan, { x: x - 0.6, z })).toBe(true);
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
