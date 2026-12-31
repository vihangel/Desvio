import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import {
  ageOf,
  artistsByCity,
  cityOf,
  exhibitedArtists,
  labelHeights,
  nearestPlace,
  openLinks,
  openPlace,
  tidyArtist,
} from "../src/domain/artistMap";
import type { StateMap } from "../src/domain/cities";
import type { Artist } from "../src/domain/entities";
import { selectArtworks } from "../src/domain/selectors";
import { validateArtist } from "../src/domain/validation";
import ArtistMap from "../src/features/artists/ArtistMap";
import ArtistsPage from "../src/features/artists/ArtistsPage";
import HomePage from "../src/features/home/HomePage";
import { createSeed } from "../src/infrastructure/local/seed";
import { snapshotSchema } from "../src/infrastructure/serialization/collectionSchema";
const map = JSON.parse(
  readFileSync("src/assets/mato-grosso.json", "utf8"),
) as StateMap;
const { published } = createSeed();
const person = (name: string, location: string, more: Partial<Artist> = {}) =>
  ({ id: name, name, location, bio: "", source: "", ...more }) as Artist;
const shown = person("Pessoa exposta", "Rondonópolis, MT");
const mapped = person("Pessoa do mapa", "Cuiabá e Várzea Grande, MT", {
  mapOnly: true,
});
const away = person("Pessoa de fora", "Goiânia, GO", { mapOnly: true });
it("puts each person in their cities, from A to Z, and keeps who is in none", () => {
  const more = ["Zeca", "Ágata", "Bia"].map((n) => person(n, "Cuiabá"));
  const places = artistsByCity([...more, shown, mapped, away], map.cities);
  expect(places.map((p) => [p.city, p.artists.map((a) => a.name)])).toEqual([
    ["Cuiabá", ["Ágata", "Bia", mapped.name, "Zeca"]],
    ["Várzea Grande", [mapped.name]],
    ["Rondonópolis", [shown.name]],
    ["Outros lugares", [away.name]],
  ]);
  expect(openPlace(places)).toBeUndefined();
  expect(openPlace(places, "Cuiabá")).toBe(places[0]);
});
it("opens the only city there is", () => {
  const places = artistsByCity([shown], map.cities);
  expect(openPlace(places)?.city).toBe("Rondonópolis");
});
it("tells the age from the year of birth, when there is one", () => {
  expect(ageOf(person("A", "", { birthYear: 1990 }), 2026)).toBe(36);
  expect(ageOf(person("A", ""), 2026)).toBeUndefined();
  for (const birthYear of [19, 1990.5, 3000])
    expect(() => validateArtist(person("A", "", { birthYear }))).toThrow("ano");
});
it("shows the city, never an address", () => {
  const city = (location: string) => cityOf(person("A", location), map.cities);
  expect(city("Rua das Flores, 123, Cuiabá")).toBe("Cuiabá");
  expect(city("Rua das Flores, 123")).toBe("");
  expect(city("Goiânia, GO")).toBe("Goiânia, GO");
});
it("keeps the names of neighbours apart and finds the closest city", () => {
  const places = [{ at: [5, 100] }, { at: [9, 98] }, { at: [5, 20] }] as {
    at: [number, number];
  }[];
  expect(labelHeights(places, 10)).toEqual([100, 90, 20]);
  expect(nearestPlace(places, 10, 97)).toBe(places[1]);
  expect(nearestPlace([], 0, 0)).toBeUndefined();
});
it("only takes links and photos over https", () => {
  const withLink = (url: string) =>
    person("A", "", { links: [{ kind: "cv", url }] });
  const good = withLink("https://example.com/cv");
  expect(() => validateArtist(good)).not.toThrow();
  expect(openLinks(good)).toEqual([
    { url: "https://example.com/cv", text: "Currículo" },
  ]);
  for (const url of [
    "http://example.com",
    "javascript:alert(1)",
    "data:text/html,x",
    "https://",
    "",
  ]) {
    expect(() => validateArtist(withLink(url))).toThrow("https://");
    expect(openLinks(withLink(url))).toEqual([]);
  }
  const links = Array(6).fill({ kind: "other", url: "https://a.com" });
  expect(() => validateArtist(person("A", "", { links }))).toThrow("máximo");
  const photo = (src: string) => person("A", "", { photo: { src } });
  expect(() => validateArtist(photo("https://a.com/a.jpg"))).not.toThrow();
  expect(() => validateArtist(photo("http://a.com/a.jpg"))).toThrow("foto");
});
it("reads artists with and without the new fields, and keeps none empty", () => {
  expect(snapshotSchema.parse(published).artists).toEqual(published.artists);
  const full = {
    ...published.artists[0],
    mapOnly: true,
    practice: "Pintura",
    birthYear: 1990,
    links: [{ kind: "social" as const, url: "https://example.com" }],
  };
  expect(
    snapshotSchema.parse({ ...published, artists: [full] }).artists,
  ).toEqual([full]);
  expect(
    tidyArtist({
      ...shown,
      mapOnly: false,
      practice: " ",
      links: [{ kind: "social", label: "", url: " " }],
    }),
  ).toEqual(shown);
});
it("never presents who is only on the map as on show", () => {
  const artists = [...published.artists, mapped];
  const works = selectArtworks(published);
  expect(exhibitedArtists(artists)).toEqual(published.artists);
  const home = renderToStaticMarkup(
    <HomePage
      snapshot={{ ...published, artists }}
      onVisit={() => {}}
      onCollection={() => {}}
      onArtists={() => {}}
    />,
  );
  expect(home).not.toContain(mapped.name);
  expect(home).toContain(
    `${published.artists.length} ${published.artists.length === 1 ? "artista" : "artistas"} ·`,
  );
  const [grid, below] = renderToStaticMarkup(
    <ArtistsPage artists={artists} works={works} onSelect={() => {}} />,
  ).split('class="artist-map"');
  expect(grid).not.toContain(mapped.name);
  expect(below).toContain(mapped.name);
});
it("lists everyone on the map, and says what being there means", () => {
  const html = renderToStaticMarkup(
    <ArtistMap
      artists={[shown, mapped, away]}
      works={[]}
      map={map}
      onSelect={() => {}}
    />,
  );
  for (const { name } of [shown, mapped, away]) expect(html).toContain(name);
  expect(html).toContain('aria-label="Rondonópolis no mapa"');
  expect(html).toContain("Outros lugares");
  expect(html).toContain(
    "Estar no mapa não quer dizer ter obra exposta no museu.",
  );
  expect(html).toContain("Não é inscrição para expor");
  expect(html).toContain("O mapa está começando.");
});
