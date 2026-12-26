import type { ReactNode } from "react";
import type { Artist } from "../domain/entities";
// Who an artist is, on the home page and on the artists' page.
export default function ArtistIntro({
  artist,
  children,
}: {
  artist: Artist;
  children?: ReactNode;
}) {
  return (
    <article>
      {artist.photo?.src && (
        <img
          className="artist-photo"
          src={artist.photo.src}
          alt={`Retrato de ${artist.name}`}
          loading="lazy"
        />
      )}
      <div>
        <small>{artist.location}</small>
        <h2>{artist.name}</h2>
        <p>{artist.bio}</p>
        {children}
      </div>
    </article>
  );
}
