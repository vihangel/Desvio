import { useMemo, useState, type MouseEvent } from "react";
import {
  artistsByCity,
  labelHeights,
  nameOnRight,
  nearestPlace,
  onDrawing,
  openPlace,
} from "../../domain/artistMap";
import type { StateMap } from "../../domain/cities";
import type { Artist, Artwork } from "../../domain/entities";
import { MAP_NOTE, MAP_SIGN_UP } from "../../shared/artistMapTexts";
import ArtistCard from "./ArtistCard";
import ArtistNames from "./ArtistNames";
const LABEL_GAP = 62; // in the units of the drawing
const STARTING = 6; // with fewer people, the map says it is starting
const pathOf = (lines: number[][], height: number) =>
  lines
    .map((line) => {
      const points = [];
      for (let i = 0; i + 1 < line.length; i += 2)
        points.push(`${line[i]} ${height - line[i + 1]}`);
      return `M${points.join("L")}`;
    })
    .join("");
// Mato Grosso with who makes art in each city, on show in the museum or not.
export default function ArtistMap({
  artists,
  works,
  map,
  onSelect,
}: {
  artists: Artist[];
  works: Artwork[];
  map?: StateMap;
  onSelect: (work: Artwork) => void;
}) {
  const [city, setCity] = useState<string>();
  const [card, setCard] = useState<Artist>();
  const places = useMemo(
    () => artistsByCity(artists, map?.cities),
    [artists, map],
  );
  const pins = onDrawing(places);
  const heights = labelHeights(pins, LABEL_GAP);
  const chosen = openPlace(places, city)?.city;
  const drawing = useMemo(
    () =>
      map && {
        outline: pathOf(map.outline, map.height),
        borders: pathOf(map.borders, map.height),
      },
    [map],
  );
  // Neighbours overlap on phones: a touch goes to the closest one.
  const touch = (e: MouseEvent<HTMLButtonElement>, own: string) => {
    const box = e.currentTarget.parentElement!.getBoundingClientRect();
    const near =
      e.detail > 0 &&
      nearestPlace(
        pins,
        ((e.clientX - box.left) / box.width) * map!.width,
        (1 - (e.clientY - box.top) / box.height) * map!.height,
      );
    setCity(near ? near.city : own);
  };
  return (
    <section className="artist-map" aria-labelledby="artist-map-title">
      <h2 id="artist-map-title">Mapa de artistas</h2>
      <p>
        Quem faz arte em Mato Grosso, cidade por cidade. Escolha uma cidade e
        toque em um nome para conhecer a pessoa. <b>{MAP_NOTE}</b>
      </p>
      <div className="artist-map-columns">
        {map && drawing && (
          <div
            className="artist-map-drawing"
            style={{ aspectRatio: `${map.width} / ${map.height}` }}
          >
            <svg viewBox={`0 0 ${map.width} ${map.height}`} aria-hidden="true">
              <path className="borders" d={drawing.borders} />
              <path className="outline" d={drawing.outline} />
            </svg>
            {pins.map(({ city: name, at }, i) => (
              <button
                key={name}
                className={nameOnRight(pins, at) ? "to-right" : undefined}
                style={{
                  left: `${(at[0] / map.width) * 100}%`,
                  top: `${(1 - at[1] / map.height) * 100}%`,
                }}
                aria-label={`${name} no mapa`}
                aria-pressed={chosen === name}
                onClick={(e) => touch(e, name)}
              >
                <i aria-hidden="true" />
                <span
                  aria-hidden="true"
                  style={{
                    // Relative to the drawing, whose width the page decides.
                    top: `calc(50% + ${(at[1] - heights[i]) / map.width} * 100cqw)`,
                  }}
                >
                  {name}
                </span>
              </button>
            ))}
          </div>
        )}
        <div>
          <ArtistNames
            places={places}
            city={city}
            onCity={setCity}
            onOpen={setCard}
          />
          <p className="artist-map-invite">
            {artists.length < STARTING && <b>O mapa está começando. </b>}
            Faz arte em Mato Grosso? O cadastro é para o mapa de artistas. Não é
            inscrição para expor no museu.{" "}
            <a href={MAP_SIGN_UP} target="_blank" rel="noopener noreferrer">
              Fazer o cadastro para o mapa ↗
              <span className="sr-only"> (abre em nova aba)</span>
            </a>
          </p>
          {map && <small>Desenho do mapa: IBGE.</small>}
        </div>
      </div>
      {card && (
        <ArtistCard
          artist={card}
          works={works}
          map={map}
          onSelect={onSelect}
          onClose={() => setCard(undefined)}
        />
      )}
    </section>
  );
}
