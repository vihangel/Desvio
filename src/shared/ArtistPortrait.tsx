import { useEffect, useState } from "react";
import type { Artist } from "../domain/entities";
// The portrait, which may be on someone else's site; the initial of the name
// takes its place when there is none, or when it does not load.
export default function ArtistPortrait({ artist }: { artist: Artist }) {
  const src = artist.photo?.src;
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  return src && !failed ? (
    <img
      className="artist-photo"
      src={src}
      alt={`Retrato de ${artist.name}`}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
    />
  ) : (
    <span className="artist-photo artist-initial" aria-hidden="true">
      {artist.name.trim().charAt(0).toUpperCase()}
    </span>
  );
}
