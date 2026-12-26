import type { Artwork, ExhibitionRoom } from "../../domain/entities";
import { cageIn } from "../../domain/cage";
import type { FloorPoint } from "../../domain/floorPlan";
import { scenographyFor } from "../../domain/scenography";
import Birdcage from "./Birdcage";
import EntreFios from "./EntreFios";
// What is built around the works of a room: the set of the exhibition it
// recreates, or its cage. Call inside a group at the room's centre; `origin` is
// where the works count from.
export default function RoomSet({
  room,
  works,
  origin,
  inMuseum = true,
  active = false,
  onReadTexts,
  onCatalogue,
}: {
  room: ExhibitionRoom;
  works: Artwork[];
  origin: FloorPoint;
  inMuseum?: boolean;
  // The visitor is in the room: what moves by itself may move.
  active?: boolean;
  onReadTexts?: () => void;
  onCatalogue?: () => void;
}) {
  const scenography = scenographyFor(room);
  const cage = cageIn(room);
  if (cage) return <Birdcage cage={cage} active={active} />;
  return scenography ? (
    <EntreFios
      room={room}
      scenography={scenography}
      works={works}
      origin={origin}
      inMuseum={inMuseum}
      onReadTexts={onReadTexts}
      onCatalogue={onCatalogue}
    />
  ) : null;
}
