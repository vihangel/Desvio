import { byName, openPlace, type CityArtists } from "../../domain/artistMap";
import type { Artist } from "../../domain/entities";
const count = (n: number) => `${n} ${n === 1 ? "artista" : "artistas"}`;
// The names of a city, from A to Z; without one chosen, everybody's.
export default function ArtistNames({
  places,
  city,
  onCity,
  onOpen,
}: {
  places: CityArtists[];
  city?: string;
  onCity: (city?: string) => void;
  onOpen: (artist: Artist) => void;
}) {
  const place = openPlace(places, city);
  const people =
    place?.artists ?? byName([...new Set(places.flatMap((p) => p.artists))]);
  return (
    <div className="artist-names">
      {places.length > 1 && (
        <label>
          Cidade
          <select
            value={place?.city ?? ""}
            onChange={(e) => onCity(e.target.value || undefined)}
          >
            <option value="">Todas</option>
            {[...places]
              .sort(
                (a, b) =>
                  Number(!a.at) - Number(!b.at) ||
                  a.city.localeCompare(b.city, "pt-BR"),
              )
              .map((p) => (
                <option key={p.city}>{p.city}</option>
              ))}
          </select>
        </label>
      )}
      <p role="status">
        <b>{place?.city ?? "Mato Grosso"}</b> · {count(people.length)}
      </p>
      <ul>
        {people.map((artist) => (
          <li key={artist.id}>
            <button onClick={() => onOpen(artist)} aria-haspopup="dialog">
              <b>{artist.name}</b>
              {artist.practice && <small>{artist.practice}</small>}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
