import type { Artwork, ExhibitionRoom } from "../../domain/entities";
import type { FloorPoint } from "../../domain/floorPlan";
import { scenographyFor } from "../../domain/scenography";
import { photoWallIn } from "../../domain/photoWall";
import EntreFios from "./EntreFios";
import PhotoWall from "./PhotoWall";
// What is built around the works of a room: the set of the exhibition it
// recreates, or a wall of photographs. Call inside a group at the room's centre;
// `origin` is where the works count from.
export default function RoomSet({
  room,
  works,
  origin,
  inMuseum = true,
  active = false,
  onReadTexts,
  onCatalogue,
  onSelect,
}: {
  room: ExhibitionRoom;
  works: Artwork[];
  origin: FloorPoint;
  inMuseum?: boolean;
  // The visitor is in the room: what moves by itself may move.
  active?: boolean;
  onReadTexts?: () => void;
  onCatalogue?: () => void;
  onSelect?: (work: Artwork) => void;
}) {
  const scenography = scenographyFor(room);
  const wall = photoWallIn(room);
  if (wall)
    return (
      <PhotoWall
        wall={wall}
        work={works.find((w) => w.id === wall.work)}
        alone={works.every((w) => w.id === wall.work)}
        onSelect={active ? onSelect : undefined}
      />
    );
  return scenography ? (
    <EntreFios
      room={room}
      scenography={scenography}
      works={works}
      origin={origin}
      inMuseum={inMuseum}
      onReadTexts={onReadTexts}
      onCatalogue={onCatalogue}
      active={active}
    />
  ) : null;
}
