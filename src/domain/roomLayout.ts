import type {
  CollectionSnapshot,
  Placement,
  RoomAmbience,
  RoomLight,
} from "./entities";
import { validateRecord, validateRoomScene } from "./validation";
// Everything the room editor changes at once: the room's lights and colours,
// and where its works stand. Works keep their status: arranging a room is not
// editing a work.
export interface RoomLayout {
  roomId: string;
  lights: RoomLight[];
  ambience: RoomAmbience;
  placements: Pick<
    Placement,
    "id" | "slotId" | "position" | "rotation" | "scale" | "presentation"
  >[];
}
export function applyRoomLayout(
  snapshot: CollectionSnapshot,
  layout: RoomLayout,
) {
  const room = snapshot.rooms.find((r) => r.id === layout.roomId);
  if (!room) throw new Error("Sala inexistente.");
  room.lights = layout.lights;
  room.ambience = layout.ambience;
  validateRoomScene(room);
  for (const change of layout.placements) {
    const placement = snapshot.placements.find((p) => p.id === change.id);
    if (!placement || placement.roomId !== room.id)
      throw new Error("Só dá para mover obras desta sala.");
    Object.assign(placement, {
      slotId: change.slotId,
      position: change.position,
      rotation: change.rotation,
      scale: change.scale,
      presentation: change.presentation ?? placement.presentation,
    });
  }
  for (const placement of snapshot.placements.filter(
    (p) => p.roomId === room.id,
  )) {
    const record = snapshot.records.find((r) => r.id === placement.recordId);
    const media = snapshot.media.find((m) => m.id === placement.mediaId);
    if (!record || !media) throw new Error("Vínculo inválido.");
    validateRecord({ record, media, placement }, snapshot);
  }
}
