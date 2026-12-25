import { Text } from "@react-three/drei";
import type { ExhibitionRoom } from "../domain/entities";
import { roomAmbience } from "../domain/lighting";
import DoorWall from "./DoorWall";
import Wall from "./Wall";
// Floor, walls and ceiling of a room, in room coordinates. The editor looks
// from above: no ceiling or end walls, and the room's name instead of the
// signs over the doors.
export default function RoomShell({
  room,
  inMuseum = true,
}: {
  room: ExhibitionRoom;
  inMuseum?: boolean;
}) {
  const { wallColor, floorColor } = roomAmbience(room);
  return (
    <>
      <mesh position={[0, -0.13, 0]} receiveShadow>
        <boxGeometry args={[10, 0.25, 12]} />
        <meshStandardMaterial color={floorColor} />
      </mesh>
      <Wall x={-5} y={2} z={0} w={0.2} h={4} d={12} color={wallColor} />
      <Wall x={5} y={2} z={0} w={0.2} h={4} d={12} color={wallColor} />
      {inMuseum ? (
        <>
          <Wall x={0} y={4} z={0} w={10} h={0.14} d={11.9} color={wallColor} />
          <DoorWall z={-5.94} color={wallColor} />
          <DoorWall z={5.94} color={wallColor} />
        </>
      ) : (
        <Text position={[0, 3, -5.75]} fontSize={0.3} color="#585047">
          {room.name.toUpperCase()}
        </Text>
      )}
    </>
  );
}
