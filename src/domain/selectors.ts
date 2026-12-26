import type { Artwork, CollectionSnapshot, RecordDraft } from "./entities";
// The museum's own models have a picture beside them, made by tools/posters.py.
export const posterOf = (model: string) =>
  /^\/art\/.+\.glb$/.test(model) ? model.replace(/glb$/, "webp") : undefined;
// The site's own drawings, that stand for works without a photograph.
const STAND_IN = /^\/art\/[^/]+\.svg$/;
// The picture of the work itself, when there is one.
export function pictureOf({
  image,
  poster,
}: Pick<Artwork, "image" | "poster">): string | undefined {
  const picture = image ?? poster;
  return picture && !STAND_IN.test(picture) ? picture : undefined;
}
export function selectArtworks(snapshot: CollectionSnapshot): Artwork[] {
  return snapshot.placements.flatMap((placement) => {
    const record = snapshot.records.find((r) => r.id === placement.recordId);
    const media = snapshot.media.find((m) => m.id === placement.mediaId);
    const room = snapshot.rooms.find((r) => r.id === placement.roomId);
    if (!record || !media || !room || record.status === "archived") return [];
    const names = record.credits
      .map((c) => snapshot.artists.find((a) => a.id === c.artistId)?.name)
      .filter(Boolean);
    return [
      {
        ...record,
        author: [...names, record.creditNote].filter(Boolean).join(" e "),
        artistIds: record.credits.map((c) => c.artistId),
        room: room.order,
        roomId: room.id,
        type: media.type,
        image: media.type === "image" ? media.src : undefined,
        modelFormat: media.modelFormat,
        narration: media.narration,
        videoUrl: media.type === "video" ? media.src : undefined,
        modelUrl: media.type === "model" ? media.src : undefined,
        poster:
          media.type === "model" && media.src ? posterOf(media.src) : undefined,
        rights: media.rights,
        attribution: media.attribution,
        alt: media.alt,
        placement,
      },
    ];
  });
}
export function selectRecordDraft(
  snapshot: CollectionSnapshot,
  id: string,
): RecordDraft {
  const record = snapshot.records.find((r) => r.id === id);
  const media = snapshot.media.find((m) => m.recordId === id);
  const placement = snapshot.placements.find((p) => p.recordId === id);
  if (!record || !media || !placement) throw new Error("Registro incompleto.");
  return structuredClone({ record, media, placement });
}
