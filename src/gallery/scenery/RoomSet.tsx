import type { Artwork, ExhibitionRoom } from "../../domain/entities";
import { cageIn } from "../../domain/cage";
import type { FloorPoint } from "../../domain/floorPlan";
import { scenographyFor } from "../../domain/scenography";
import { photoWallIn } from "../../domain/photoWall";
import Birdcage from "./Birdcage";
import EntreFios from "./EntreFios";
import PhotoWall from "./PhotoWall";
// What is built around the works of a room: the set of the exhibition it
// recreates, or its cage and the wall of photographs. Call inside a group at the room's centre; `origin` is
// where the works count from.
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
  const cage = cageIn(room);
  const wall = photoWallIn(room);
  const open = active ? onSelect : undefined;
  if (cage || wall)
    return (
      <>
        {cage && (
          <Birdcage cage={cage} works={works} active={active} onSelect={open} />
        )}
        {wall && (
          <PhotoWall
            wall={wall}
            work={works.find((w) => w.id === wall.work)}
            onSelect={open}
          />
        )}
      </>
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
