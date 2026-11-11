import { useState } from "react";
import type { GalleryNavigation } from "./types";
import type { Artwork, ExhibitionRoom } from "../domain/entities";
import { roomAmbience } from "../domain/lighting";
import { ROOM_DEPTH } from "../domain/constants";
import Corridor from "./Corridor";
import Player from "./Player";
import RoomLights from "./RoomLights";
import RoomShell from "./RoomShell";
import RoomWorks from "./RoomWorks";
import SceneLighting from "./SceneLighting";
export default function Scene({
  onSelect,
  onVideoFocus,
  onRoom,
  enabled,
  works,
  jumpTo,
  rooms,
  brightRooms = false,
}: {
  onSelect: (a: Artwork) => void;
  onVideoFocus: (art: Artwork, focused: boolean) => void;
  onRoom: (r: number) => void;
  enabled: boolean;
  works: Artwork[];
  rooms: ExhibitionRoom[];
  jumpTo: GalleryNavigation;
  brightRooms?: boolean;
}) {
  const [current, setCurrent] = useState(jumpTo.room);
  const here = rooms.find((r) => r.order === current) ?? rooms[0];
  return (
    <>
      <color attach="background" args={["#dfdad0"]} />
      <SceneLighting
        level={here ? roomAmbience(here).ambient : 1}
        minimum={brightRooms ? 0.8 : 0}
      />
      <Player
        roomCount={rooms.length}
        enabled={enabled}
        onRoom={(room) => {
          setCurrent(room);
          onRoom(room);
        }}
        jumpTo={jumpTo}
      />
      {rooms.map((room) => {
        // Only the room in view and its neighbours keep their lights on;
        // only the room in view casts shadows.
        const distance = Math.abs(room.order - current);
        return (
          <group key={room.id}>
            <group position={[0, 0, -room.order * ROOM_DEPTH]}>
              <RoomShell room={room} />
              <RoomLights
                room={room}
                lit={distance <= 1}
                shadows={distance === 0}
              />
            </group>
            <RoomWorks
              room={room}
              works={works.filter((a) => a.roomId === room.id)}
              enabled={enabled}
              onSelect={onSelect}
              onVideoFocus={onVideoFocus}
            />
          </group>
        );
      })}
      <Corridor roomCount={rooms.length} />
    </>
  );
}
