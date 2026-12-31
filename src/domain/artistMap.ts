import { citiesIn, type StateMap } from "./cities";
import type { Artist, ArtistLink } from "./entities";
import { safeLink } from "./validation";
// Being on the map is not being on show: only these are the museum's artists.
export const exhibitedArtists = (artists: Artist[]) =>
  artists.filter((artist) => !artist.mapOnly);
export const byName = (artists: Artist[]) =>
  [...artists].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
export const ELSEWHERE = "Outros lugares";
export interface CityArtists {
  city: string;
  // In the units of the drawing, with y up; the last group has no place on it.
  at?: [number, number];
  artists: Artist[];
}
type Pinned = { at: [number, number] };
export const onDrawing = (places: CityArtists[]) =>
  places.filter((p): p is CityArtists & Pinned => !!p.at);
// Who is in each city, from A to Z, with the cities from north to south.
// Whoever lives in more than one is in all of them, and whoever is in a city
// that the drawing does not have comes in a group at the end.
export function artistsByCity(
  artists: Artist[],
  cities?: StateMap["cities"],
): CityArtists[] {
  // The drawing may not have loaded: everybody is still on the list.
  if (!cities) return [{ city: "Mato Grosso", artists: byName(artists) }];
  const found = new Map<string, Artist[]>();
  const elsewhere: Artist[] = [];
  for (const artist of byName(artists)) {
    const own = citiesIn(artist.location, cities);
    if (!own.length) elsewhere.push(artist);
    for (const city of own)
      found.set(city, [...(found.get(city) ?? []), artist]);
  }
  return [
    ...[...found]
      .map(([city, people]) => ({ city, at: cities[city], artists: people }))
      .sort((a, b) => b.at[1] - a.at[1]),
    ...(elsewhere.length ? [{ city: ELSEWHERE, artists: elsewhere }] : []),
  ];
}
// Which group is open: the one chosen, or the only one there is.
export const openPlace = (places: CityArtists[], city?: string) =>
  places.length === 1 ? places[0] : places.find((p) => p.city === city);
// The city alone: an address typed by mistake is never shown on the map.
export function cityOf({ location }: Artist, cities: StateMap["cities"]) {
  const own = citiesIn(location, cities);
  if (own.length) return own.join(" e ");
  return /\d/.test(location) ? "" : location.trim();
}
// Only the year is kept, so the age may be one less.
export const ageOf = (
  { birthYear }: Artist,
  year = new Date().getFullYear(),
) => (birthYear && birthYear < year ? year - birthYear : undefined);
// Names of neighbours one under the other: the height of each, for places
// that come from north to south.
export function labelHeights(places: Pinned[], gap: number) {
  let above = Infinity;
  return places.map(({ at }) => (above = Math.min(at[1], above - gap)));
}
// The name goes on the left of the dot, unless there is no space for it or
// another city's dot is there.
export const nameOnRight = (places: Pinned[], [x, y]: Pinned["at"]) =>
  x < 350 ||
  places.some(
    ({ at }) => at[0] < x && x - at[0] < 150 && Math.abs(at[1] - y) < 40,
  );
export function nearestPlace<T extends Pinned>(
  places: T[],
  x: number,
  y: number,
): T | undefined {
  const far = ({ at }: T) => Math.hypot(at[0] - x, at[1] - y);
  return [...places].sort((a, b) => far(a) - far(b))[0];
}
export const LINK_KINDS: { value: ArtistLink["kind"]; label: string }[] = [
  { value: "social", label: "Rede social" },
  { value: "portfolio", label: "Portfólio" },
  { value: "cv", label: "Currículo" },
  { value: "other", label: "Outro" },
];
// Links that can be opened; anything that is not https stays out.
export const openLinks = ({ links = [] }: Artist) =>
  links
    .filter(({ url }) => safeLink(url))
    .map(({ kind, label, url }) => ({
      url,
      text:
        label?.trim() ||
        (kind === "other"
          ? "Link"
          : LINK_KINDS.find((k) => k.value === kind)!.label),
    }));
// What the form leaves empty is not kept.
export function tidyArtist({
  mapOnly,
  practice,
  birthYear,
  links,
  ...artist
}: Artist): Artist {
  const kept = (links ?? [])
    .filter(({ label, url }) => label?.trim() || url.trim())
    .map(({ kind, label, url }) => ({
      kind,
      url: url.trim(),
      ...(label?.trim() ? { label: label.trim() } : {}),
    }));
  return {
    ...artist,
    ...(mapOnly ? { mapOnly } : {}),
    ...(practice?.trim() ? { practice: practice.trim() } : {}),
    ...(birthYear ? { birthYear } : {}),
    ...(kept.length ? { links: kept } : {}),
  };
}
