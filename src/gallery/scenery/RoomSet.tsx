import type { Artwork, ExhibitionRoom } from "../../domain/entities";
import type { FloorPoint } from "../../domain/floorPlan";
import { scenographyFor } from "../../domain/scenography";
import EntreFios from "./EntreFios";
// What is built around the works of a room that recreates an exhibition. Call
// inside a group at the room's centre; `origin` is where the works count from.
export default function RoomSet({
  room,
  works,
  origin,
  inMuseum = true,
  onReadTexts,
}: {
  room: ExhibitionRoom;
  works: Artwork[];
  origin: FloorPoint;
  inMuseum?: boolean;
  onReadTexts?: () => void;
}) {
  const scenography = scenographyFor(room);
  return scenography ? (
    <EntreFios
      room={room}
      scenography={scenography}
      works={works}
      origin={origin}
      inMuseum={inMuseum}
      onReadTexts={onReadTexts}
    />
  ) : null;
}
