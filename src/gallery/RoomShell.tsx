import { useEffect, useMemo } from "react";
import { Text } from "@react-three/drei";
import type { ExhibitionRoom } from "../domain/entities";
import { roomAmbience, roomFloor } from "../domain/lighting";
import { scenographyFor } from "../domain/scenography";
import ClosedDoor from "./ClosedDoor";
import DoorWall from "./DoorWall";
import Carpet from "./scenery/Carpet";
import { herringbone } from "./scenery/textures";
import Wall from "./Wall";
import Surface from "./Surface";
// Floor, walls and ceiling of a room, in room coordinates. The editor looks
// from above: no ceiling or end walls, and the room's name instead of the
// signs over the doors. A room with a set has its own roof.
export default function RoomShell({
  room,
  inMuseum = true,
  bare = false,
}: {
  room: ExhibitionRoom;
  inMuseum?: boolean;
  // Still far away: without what takes time to make.
  bare?: boolean;
}) {
  const { wallColor, floorColor } = roomAmbience(room);
  const set = scenographyFor(room);
  const staged = !!set;
  // Works hang on it, a little further in than a wall with a doorway.
  const end = set?.closedEnd ? (
    <Wall x={0} y={2} z={-5.87} w={10} h={4} d={0.14} color={wallColor} />
  ) : (
    <DoorWall z={-5.94} color={wallColor} />
  );
  const floor = roomFloor(room);
  const bricks = useMemo(
    () => (floor === "bricks" && !bare ? herringbone(10, 12) : null),
    [floor, bare],
  );
  useEffect(() => () => bricks?.dispose(), [bricks]);
  return (
    <>
      <mesh position={[0, -0.13, 0]} receiveShadow>
        <boxGeometry args={[10, 0.25, 12]} />
        {/* A map cannot be added to a material already in use. */}
        <Surface key={`${floor}:${bare}`} color={floorColor} map={bricks} />
      </mesh>
      {floor === "plush" && !bare && (
        <Carpet width={9.8} depth={12} color={floorColor} />
      )}
      <Wall x={-5} y={2} z={0} w={0.2} h={4} d={12} color={wallColor} />
      <Wall x={5} y={2} z={0} w={0.2} h={4} d={12} color={wallColor} />
      {inMuseum ? (
        <>
          {!staged && (
            <Wall
              x={0}
              y={4}
              z={0}
              w={10}
              h={0.14}
              d={11.9}
              color={wallColor}
            />
          )}
          {end}
          {set?.closedEnd && <ClosedDoor name={room.name} />}
          <DoorWall z={5.94} color={wallColor} />
        </>
      ) : staged ? (
        // Its texts are on this wall.
        end
      ) : (
        <Text position={[0, 3, -5.75]} fontSize={0.3} color="#585047">
          {room.name.toUpperCase()}
        </Text>
      )}
    </>
  );
}
