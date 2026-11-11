import type { Artist, CollectionSnapshot } from "./entities";
import { selectRecordDraft } from "./selectors";
import { validateArtist, validateLiveRecord } from "./validation";
export type ReviewDecision = "approve" | "return";
// The curators' answer to a work an artist sent: publish it, or send it back
// with a reason the artist reads in the editor.
export function applyReview(
  snapshot: CollectionSnapshot,
  id: string,
  decision: ReviewDecision,
  note = "",
) {
  const record = snapshot.records.find((r) => r.id === id);
  if (!record) throw new Error("Obra inexistente.");
  delete record.reviewRequested;
  if (decision === "approve") {
    record.status = "published";
    delete record.reviewNote;
    validateLiveRecord(selectRecordDraft(snapshot, id), snapshot);
    return;
  }
  if (!note.trim())
    throw new Error("Explique o que precisa mudar antes de devolver a obra.");
  record.status = "draft";
  record.reviewNote = note.trim();
}
// What an artist may change about themselves; the name stays with the curators,
// since works and rooms credit it.
export type ArtistProfile = Pick<
  Artist,
  "location" | "bio" | "source" | "photo"
>;
export function applyArtistProfile(
  snapshot: CollectionSnapshot,
  artistId: string,
  profile: ArtistProfile,
) {
  const artist = snapshot.artists.find((a) => a.id === artistId);
  if (!artist) throw new Error("Pessoa artista inexistente.");
  const next: Artist = {
    ...artist,
    location: profile.location,
    bio: profile.bio,
    source: profile.source,
  };
  if (profile.photo) next.photo = profile.photo;
  else delete next.photo;
  validateArtist(next);
  Object.assign(artist, next);
  if (!next.photo) delete artist.photo;
}
