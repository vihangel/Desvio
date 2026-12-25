import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { citiesIn, type StateMap } from "../src/domain/cities";
import { createSeed } from "../src/infrastructure/local/seed";
const map = JSON.parse(
  readFileSync("public/maps/mato-grosso.json", "utf8"),
) as StateMap;
it("finds the cities of an artist, however they are written", () => {
  const find = (text: string) => citiesIn(text, map.cities);
  expect(find("Cuiabá e Várzea Grande, MT")).toEqual([
    "Cuiabá",
    "Várzea Grande",
  ]);
  expect(find("rondonopolis - mt")).toEqual(["Rondonópolis"]);
  expect(find("São Paulo, SP")).toEqual([]);
  expect(find("")).toEqual([]);
});
it("has every artist of the museum on the map, inside the drawing", () => {
  for (const { location } of createSeed().published.artists)
    expect(citiesIn(location, map.cities)).not.toEqual([]);
  for (const [x, y] of Object.values(map.cities)) {
    expect(x > 0 && x < map.width).toBe(true);
    expect(y > 0 && y < map.height).toBe(true);
  }
});
