import { existsSync } from "node:fs";
import { expect, it } from "vitest";
import {
  arrivalSpot,
  canStand,
  floorPlan,
  RECEPTION,
  scatteredArrival,
  spaceById,
} from "../src/domain/floorPlan";
import { FRONT_WALL } from "../src/domain/frontWall";
import { interestLink, SHOP_ITEMS, SHOP_SHELVES } from "../src/domain/shop";
import { lines, SCENES, sceneImage } from "../src/features/visit/postcard";
it("has a picture of everything on the shelves, and every shelf in use", () => {
  for (const { image, alt } of SHOP_ITEMS) {
    expect(existsSync(`public${image}`), image).toBe(true);
    expect(alt).toBeTruthy();
  }
  for (const { value } of SHOP_SHELVES)
    expect(SHOP_ITEMS.some((item) => item.shelf === value)).toBe(true);
  for (const { id } of SCENES)
    expect(existsSync(`public${sceneImage(id)}`), id).toBe(true);
});
it("writes the message for whoever wants something", () => {
  const whatsapp = new URL(interestLink("Caneca", { whatsapp: "5565000" }));
  expect(whatsapp.origin + whatsapp.pathname).toBe("https://wa.me/5565000");
  expect(whatsapp.searchParams.get("text")).toContain("“Caneca”");
  const email = new URL(interestLink("Pôster & cia", { email: "a@b.test" }));
  expect(email.pathname).toBe("a@b.test");
  expect(email.searchParams.get("body")).toContain("Pôster & cia");
});
it("breaks the message of a postcard to fit, without losing any of it", () => {
  const measure = (text: string) => text.length;
  expect(lines("Vem ver o museu comigo", 10, measure)).toEqual([
    "Vem ver o",
    "museu",
    "comigo",
  ]);
  const long = "a".repeat(25);
  expect(lines(`oi ${long}`, 10, measure).join("")).toBe(`oi${long}`);
  expect(lines("   ", 10, measure)).toEqual([]);
});
it("keeps the counter out of the way of whoever arrives", () => {
  const plan = floorPlan([]);
  const reception = spaceById(plan, RECEPTION);
  expect(canStand(plan, arrivalSpot(reception))).toBe(true);
  for (const random of [0, 0.5, 0.999])
    expect(
      canStand(
        plan,
        scatteredArrival(plan, reception, () => random),
      ),
    ).toBe(true);
  for (const x of [FRONT_WALL.shop, FRONT_WALL.signatures + 1.67]) {
    expect(canStand(plan, { x, z: 20 })).toBe(false);
    expect(canStand(plan, { x, z: 19 })).toBe(true);
  }
});
