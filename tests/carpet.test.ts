import { describe, expect, it } from "vitest";
import { createSeed } from "../src/infrastructure/local/seed";
import { roomFloor } from "../src/domain/lighting";
import { validateRoomScene } from "../src/domain/validation";
import { carpetPile, lean, PILE } from "../src/gallery/scenery/carpetPile";
const [linscker, other] = createSeed().draft.rooms;
const ambience = { wallColor: "#ffffff", floorColor: "#ffffff", ambient: 1 };
describe("floors", () => {
  it("lays the pink carpet in Linscker's room only, until someone chooses", () => {
    expect(roomFloor(linscker)).toBe("plush");
    expect(roomFloor(other)).toBe("smooth");
    // Colours saved before floors existed keep the room's own floor.
    expect(roomFloor({ ...linscker, ambience })).toBe("plush");
    expect(
      roomFloor({ ...linscker, ambience: { ...ambience, floor: "bricks" } }),
    ).toBe("bricks");
  });
  it("refuses a floor that does not exist", () => {
    expect(() =>
      validateRoomScene({
        ...other,
        ambience: { ...ambience, floor: "lava" as "plush" },
      }),
    ).toThrow("piso");
  });
});
describe("carpet", () => {
  const layers = 6;
  const pile = carpetPile(9.8, 12, layers);
  const { position, color, uv } = pile.attributes;
  const perSheet = position.count / (layers + 1);
  it("covers the room and stays under ankle height", () => {
    pile.computeBoundingBox();
    const { min, max } = pile.boundingBox!;
    expect(max.x - min.x).toBeCloseTo(9.8);
    expect(max.z - min.z).toBeCloseTo(12);
    expect(min.y).toBe(0);
    expect(max.y).toBeLessThan(PILE);
  });
  it("goes from the tips to a ground without holes", () => {
    // What a tuft must measure to show on each sheet (alpha test at 0.5).
    const needed = Array.from(
      { length: layers + 1 },
      (_, i) => 0.5 / color.getW(i * perSheet),
    );
    expect(needed).toEqual([...needed].sort((a, b) => b - a));
    expect(needed[0]).toBeLessThan(1);
    // The darkest point of the drawing is 12 of 255.
    expect(needed[layers]).toBeLessThan(12 / 255);
  });
  it("bends the tips, not the roots", () => {
    const root = layers * perSheet;
    expect(uv.getX(root)).toBeCloseTo(position.getX(root));
    expect(uv.getX(0)).not.toBeCloseTo(position.getX(0), 3);
    expect(Math.hypot(...lean(1, 2))).toBeLessThan(PILE);
  });
});
