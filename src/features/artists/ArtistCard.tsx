import { ageOf, cityOf, openLinks } from "../../domain/artistMap";
import type { StateMap } from "../../domain/cities";
import type { Artist, Artwork } from "../../domain/entities";
import { pictureOf } from "../../domain/selectors";
import ArtistPortrait from "../../shared/ArtistPortrait";
import VisitDialog from "../visit/VisitDialog";
// Who someone on the map is, with links to where their work lives.
export default function ArtistCard({
  artist,
  works,
  map,
  onSelect,
  onClose,
}: {
  artist: Artist;
  works: Artwork[];
  map?: StateMap;
  onSelect: (work: Artwork) => void;
  onClose: () => void;
}) {
  const own = works.filter((w) => w.artistIds.includes(artist.id));
  const links = openLinks(artist);
  const age = ageOf(artist);
  return (
    <VisitDialog label={artist.name} className="modal-artist" onClose={onClose}>
      <div className="artist-card">
        <ArtistPortrait artist={artist} />
        <div>
          <small>MAPA DE ARTISTAS</small>
          <h2>{artist.name}</h2>
          <p>
            {[
              cityOf(artist, map?.cities ?? {}),
              age && `cerca de ${age} ${age === 1 ? "ano" : "anos"}`,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
      </div>
      {artist.practice && (
        <p>
          <b>O que produz:</b> {artist.practice}
        </p>
      )}
      {artist.bio && <p>{artist.bio}</p>}
      {(!!links.length || artist.source) && (
        <ul className="map-links">
          {[
            ...links,
            ...(artist.source
              ? [{ text: "Ler mais sobre a trajetória", url: artist.source }]
              : []),
          ].map(({ text, url }, i) => (
            <li key={i}>
              <a href={url} target="_blank" rel="noopener noreferrer">
                {text} ↗<span className="sr-only"> (abre em nova aba)</span>
              </a>
            </li>
          ))}
        </ul>
      )}
      {own.length ? (
        <>
          <h3>Obras no acervo do museu</h3>
          <ul className="artist-works">
            {own.map((work) => (
              <li key={work.id}>
                <button
                  onClick={() => {
                    onClose();
                    onSelect(work);
                  }}
                >
                  {pictureOf(work) ? (
                    <img src={pictureOf(work)} alt="" loading="lazy" />
                  ) : (
                    <span aria-hidden="true">{work.kind}</span>
                  )}
                  <b>{work.title}</b>
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="desk-note">
          Está no mapa de artistas, sem obra exposta no museu.
        </p>
      )}
    </VisitDialog>
  );
}
