import type { ExhibitionRoom, MediaAsset, Placement } from "./entities";
import { ROOM_DEPTH } from "./constants";
import { mountAt, placeOfSlot, scenographyFor } from "./scenography";
export interface Slot {
  id: string;
  type: MediaAsset["type"];
  position: Placement["position"];
  rotation: Placement["rotation"];
  // Only in rooms with a set of their own, where each place fits one work.
  scale?: Placement["scale"];
  presentation?: Placement["presentation"];
}
// Middle of the room first, then its corners.
const PEDESTALS: [number, number][] = [
  [0, 1.8],
  [0, -2.2],
  [-2.5, -2.2],
  [2.5, -2.2],
  [-2.5, 1.8],
  [2.5, 1.8],
  [-4, 4.7],
  [4, 4.7],
  [-4, -4.8],
  [4, -4.8],
];
const pedestalId = (i: number) =>
  i === 0 ? "pedestal-front" : i === 1 ? "pedestal-back" : `pedestal-${i}`;
export function roomSlots(room: ExhibitionRoom): Slot[] {
  const count = room.wallSlots ?? 3;
  const slots: Slot[] = Array.from({ length: count }, (_, i) => {
    const offset = count === 1 ? 0 : 3.2 - (6.4 * i) / (count - 1);
    return [
      {
        id: `wall-left-${i}`,
        type: "image" as const,
        position: [-4.71, 2, offset] as Placement["position"],
        rotation: [0, Math.PI / 2, 0] as Placement["rotation"],
      },
      {
        id: `wall-right-${i}`,
        type: "image" as const,
        position: [4.71, 2, offset] as Placement["position"],
        rotation: [0, -Math.PI / 2, 0] as Placement["rotation"],
      },
    ];
  }).flat();
  PEDESTALS.slice(0, room.pedestalSlots ?? 2).forEach(([x, z], i) =>
    slots.push({
      id: pedestalId(i),
      type: "model",
      position: [x, 0, z],
      rotation: [0, 0, 0],
    }),
  );
  const scenography = scenographyFor(room);
  const start = roomDepthOffset(room);
  return slots.map((slot) => {
    const place = placeOfSlot(scenography, slot.id);
    const placed = place
      ? { ...slot, ...mountAt(place, slot.type === "model") }
      : slot;
    const [x, y, z] = placed.position;
    return { ...placed, position: [x, y, start + z] };
  });
}
// The part of a slot that goes into a placement.
export const mountingOf = (
  slot: Slot,
  type: MediaAsset["type"],
): Pick<
  Placement,
  "slotId" | "position" | "rotation" | "presentation" | "scale"
> => ({
  slotId: slot.id,
  position: slot.position,
  rotation: slot.rotation,
  scale: slot.scale ?? [1, 1, 1],
  presentation: slot.presentation ?? (type !== "model" ? "frame" : "pedestal"),
});
export const slotLabel = (room: ExhibitionRoom, id: string) =>
  placeOfSlot(scenographyFor(room), id)?.work ??
  id
    .replace(/wall-left-(\d)/, (_, n) => `Parede esquerda · ${Number(n) + 1}`)
    .replace(/wall-right-(\d)/, (_, n) => `Parede direita · ${Number(n) + 1}`)
    .replace("pedestal-front", "Centro · frente")
    .replace("pedestal-back", "Centro · fundo")
    .replace(/pedestal-(\d)/, (_, n) => `Objeto · ${Number(n) + 1}`);
export function slotSupports(slot: Slot, type: MediaAsset["type"]) {
  return slot.type === (type === "video" ? "image" : type);
}
export function presentationFor(
  placement: Placement,
  type: MediaAsset["type"],
) {
  return placement.presentation ?? (type !== "model" ? "frame" : "pedestal");
}
// Placements store world coordinates; people edit depth relative to the room.
export const roomDepthOffset = (room: ExhibitionRoom) =>
  -room.order * ROOM_DEPTH;
