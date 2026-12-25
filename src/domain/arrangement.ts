import type { ExhibitionRoom, MediaType, Placement } from "./entities";
import { mountAt, placeOf, scenographyFor } from "./scenography";
import {
  mountingOf,
  roomDepthOffset,
  roomSlots,
  slotSupports,
  type Slot,
} from "./slots";
type Mounting = ReturnType<typeof mountingOf>;
// Hangs a room's works as in the exhibition its set recreates. Works that were
// not in it take the places left over. A place is a position, not a slot: when
// the room has fewer slots than works on show, any free one will do.
export function arrangeAsExhibited(
  room: ExhibitionRoom,
  works: { id: string; title: string; type: MediaType; slotId: string }[],
): Map<Placement["id"], Mounting> {
  const result = new Map<string, Mounting>();
  const scenography = scenographyFor(room);
  if (!scenography) return result;
  const free = new Map(roomSlots(room).map((s) => [s.id, s]));
  const take = (type: MediaType, wanted?: string): Slot | undefined => {
    const fits = (s?: Slot) => !!s && slotSupports(s, type);
    const preferred = free.get(wanted ?? "");
    const slot = fits(preferred) ? preferred : [...free.values()].find(fits);
    if (slot) free.delete(slot.id);
    return slot;
  };
  const known = works.flatMap((work) => {
    const place = placeOf(scenography, work.title);
    // A second work of the same name goes with the others.
    return place ? [{ work, place }] : [];
  });
  const shown = known.filter(
    (k, i) => known.findIndex((other) => other.place === k.place) === i,
  );
  // First those whose own slot exists, so no one else is given it.
  const wanted = ({ work, place }: (typeof shown)[number]) =>
    work.type === "model" ? place.object : place.frame;
  shown
    .sort(
      (a, b) =>
        Number(free.has(wanted(b) ?? "")) - Number(free.has(wanted(a) ?? "")),
    )
    .forEach((entry) => {
      const { work, place } = entry;
      const slot = take(work.type, wanted(entry));
      if (!slot) return;
      const mount = mountAt(place, work.type === "model");
      const [x, y, z] = mount.position;
      result.set(work.id, {
        ...mount,
        slotId: slot.id,
        position: [x, y, z + roomDepthOffset(room)],
      });
    });
  works
    .filter((work) => !shown.some((s) => s.work === work))
    .forEach((work) => {
      const slot = take(work.type, work.slotId);
      if (slot) result.set(work.id, mountingOf(slot, work.type));
    });
  return result;
}
