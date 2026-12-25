import type {
  CollectionSnapshot,
  ExhibitionRoom,
  RecordDraft,
  MediaAsset,
} from "./entities";
import { mountingOf, roomSlots, slotSupports } from "./slots";
// The places of a room where no work stands.
export const freeSlots = (snapshot: CollectionSnapshot, room: ExhibitionRoom) =>
  roomSlots(room).filter(
    (slot) =>
      !snapshot.placements.some(
        (p) => p.roomId === room.id && p.slotId === slot.id,
      ),
  );
// Starts in the given room, or in the first one with a free place.
export function newRecordDraft(
  snapshot: CollectionSnapshot,
  roomId?: string,
): RecordDraft {
  const available = snapshot.rooms
    .filter((room) => !roomId || room.id === roomId)
    .flatMap((room) =>
      freeSlots(snapshot, room).map((slot) => ({ room, slot })),
    );
  const location =
    available.find((x) => x.slot.type === "image") ?? available[0];
  if (!location)
    throw new Error(
      roomId
        ? "Esta sala está cheia. Aumente a capacidade em Dados da sala ou leve uma obra para outra sala."
        : "As salas estão cheias. Adicione uma sala ou libere uma posição.",
    );
  const { room, slot } = location;
  const id = crypto.randomUUID();
  const mediaId = crypto.randomUUID();
  return {
    record: {
      id,
      title: "Nova obra",
      year: new Date().getFullYear(),
      description: "",
      kind: "Obra",
      credits: [],
      creditNote: "Artista convidado",
      status: "draft",
    },
    media: {
      id: mediaId,
      recordId: id,
      type: slot.type,
      src: slot.type === "image" ? "/art/desvio-fios.svg" : undefined,
      alt:
        slot.type === "image" ? "Painel editorial demonstrativo" : "Objeto 3D",
      attribution: "Equipe Desvio",
      rights: "demo",
    },
    placement: {
      id: crypto.randomUUID(),
      recordId: id,
      mediaId,
      roomId: room.id,
      ...mountingOf(slot, slot.type),
    },
  };
}
export function placeRecordDraft(
  draft: RecordDraft,
  snapshot: CollectionSnapshot,
  roomId: string,
  slotId?: string,
  type: MediaAsset["type"] = draft.media.type,
): RecordDraft {
  const room = snapshot.rooms.find((r) => r.id === roomId);
  const slot =
    room &&
    roomSlots(room).find(
      (s) =>
        slotSupports(s, type) &&
        (!slotId || s.id === slotId) &&
        !snapshot.placements.some(
          (p) =>
            p.recordId !== draft.record.id &&
            p.roomId === roomId &&
            p.slotId === s.id,
        ),
    );
  if (!slot)
    throw new Error("Não há posição disponível para esta mídia na sala.");
  return {
    ...draft,
    media:
      type === draft.media.type
        ? draft.media
        : {
            ...draft.media,
            type,
            src: undefined,
            bucket: undefined,
            path: undefined,
            authorization: undefined,
            rights: "demo",
          },
    placement: {
      ...draft.placement,
      roomId,
      ...mountingOf(slot, type),
      // Only rooms with a set of their own decide the size of a work.
      scale: slot.scale ?? draft.placement.scale,
    },
  };
}
export function swapMountings(
  snapshot: CollectionSnapshot,
  firstId: string,
  secondId: string,
) {
  const a = snapshot.placements.find((p) => p.recordId === firstId);
  const b = snapshot.placements.find((p) => p.recordId === secondId);
  if (!a || !b || a.id === b.id)
    throw new Error("Escolha duas obras distintas.");
  if (
    snapshot.media.find((m) => m.id === a.mediaId)?.type !==
    snapshot.media.find((m) => m.id === b.mediaId)?.type
  )
    throw new Error("Troque obras do mesmo tipo de mídia.");
  const first = {
    roomId: a.roomId,
    slotId: a.slotId,
    position: a.position,
    rotation: a.rotation,
  };
  Object.assign(a, {
    roomId: b.roomId,
    slotId: b.slotId,
    position: b.position,
    rotation: b.rotation,
  });
  Object.assign(b, first);
}
