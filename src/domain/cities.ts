// The drawing in public/maps/mato-grosso.json, made by tools/map/build.py:
// flat lists of x, y with y up, and where each municipality is.
export interface StateMap {
  width: number;
  height: number;
  outline: number[][];
  borders: number[][];
  cities: Record<string, [number, number]>;
}
const plain = (text: string) =>
  ` ${text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z]+/g, " ")} `;
// The cities named in what an artist wrote as their place, such as
// "Cuiabá e Várzea Grande, MT", in the order they come.
export function citiesIn(location: string, cities: StateMap["cities"]) {
  const text = plain(location);
  return Object.keys(cities)
    .map((city) => ({ city, at: text.indexOf(plain(city)) }))
    .filter(({ at }) => at >= 0)
    .sort((a, b) => a.at - b.at)
    .map(({ city }) => city);
}
