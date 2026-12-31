import { exhibitedArtists } from "../../domain/artistMap";
import type { Artist, Artwork } from "../../domain/entities";
import { pictureOf } from "../../domain/selectors";
import ArtistIntro from "../../shared/ArtistIntro";
import { useStateMap } from "../../shared/useStateMap";
import ArtistMap from "./ArtistMap";
export default function ArtistsPage({
  artists,
  works,
  onSelect: open,
}: {
  artists: Artist[];
  works: Artwork[];
  onSelect: (work: Artwork) => void;
}) {
  const map = useStateMap();
  return (
    <main className="admin public-collection">
      <div className="eyebrow">QUEM CRIA</div>
      <h1>Artistas</h1>
      <p>Quem são as pessoas por trás das obras e o que elas mostram aqui.</p>
      <div className="artist-grid">
        {exhibitedArtists(artists).map((artist) => {
          const own = works.filter((w) => w.artistIds.includes(artist.id));
          return (
            <ArtistIntro key={artist.id} artist={artist}>
              {artist.source && (
                <a
                  href={artist.source}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Ler mais sobre a trajetória ↗
                  <span className="sr-only"> (abre em nova aba)</span>
                </a>
              )}
              {!!own.length && (
                <>
                  <h3>Obras no museu</h3>
                  <ul className="artist-works">
                    {own.map((work) => (
                      <li key={work.id}>
                        <button onClick={() => open(work)}>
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
              )}
            </ArtistIntro>
          );
        })}
      </div>
      <ArtistMap artists={artists} works={works} map={map} onSelect={open} />
    </main>
  );
}
