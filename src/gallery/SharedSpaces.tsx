import { Text } from "@react-three/drei";
import { DOOR_WIDTH, type Space } from "../domain/floorPlan";
import { ABOUT_QUOTE } from "../shared/aboutMuseum";
import DoorWall from "./DoorWall";
import Wall from "./Wall";
const FLOOR = "#cdbfac";
const WALL = "#f4e8d5";
function Floor({ width, depth }: { width: number; depth: number }) {
  return (
    <mesh position={[0, -0.13, 0]}>
      <boxGeometry args={[width, 0.25, depth]} />
      <meshStandardMaterial color={FLOOR} />
    </mesh>
  );
}
function Skylight({ width, depth }: { width: number; depth: number }) {
  return (
    <mesh position={[0, 3.92, 0]} rotation={[Math.PI / 2, 0, 0]}>
      <planeGeometry args={[width, depth]} />
      <meshBasicMaterial color="#fffdf6" toneMapped={false} />
    </mesh>
  );
}
// A place to rest or, with the bookcase, the library. Its benches and plants
// come with the reception's.
export function Lounge({ space }: { space: Space }) {
  return (
    <group position={[space.x, 0, space.z]}>
      <Floor width={10} depth={12} />
      <Wall x={-5} y={2} z={0} w={0.2} h={4} d={12} color={WALL} />
      <Wall x={5} y={2} z={0} w={0.2} h={4} d={12} color={WALL} />
      <Wall x={0} y={4} z={0} w={10} h={0.14} d={11.9} color={WALL} />
      <DoorWall z={-5.94} color={WALL} />
      <DoorWall z={5.94} color={WALL} />
      <Skylight width={4} depth={7} />
    </group>
  );
}
// Links both wings at the far end of the museum.
export function Passage({ space }: { space: Space }) {
  const { width, depth } = space;
  const wing = width / 4;
  return (
    <group position={[space.x, 0, space.z]}>
      <Floor width={width} depth={depth} />
      <Wall
        x={-width / 2 + 0.1}
        y={2}
        z={0}
        w={0.2}
        h={4}
        d={depth}
        color={WALL}
      />
      <Wall
        x={width / 2 - 0.1}
        y={2}
        z={0}
        w={0.2}
        h={4}
        d={depth}
        color={WALL}
      />
      <Wall x={0} y={4} z={0} w={width} h={0.14} d={depth} color={WALL} />
      <Wall
        x={0}
        y={2}
        z={-depth / 2 + 0.05}
        w={width}
        h={4}
        d={0.1}
        color={WALL}
      />
      {[-wing, wing].map((x) => (
        <DoorWall
          key={x}
          x={x}
          z={depth / 2 - 0.06}
          width={width / 2}
          color={WALL}
        />
      ))}
      <Skylight width={width - DOOR_WIDTH} depth={0.9} />
      <Text
        position={[0, 1.9, -depth / 2 + 0.11]}
        fontSize={0.3}
        lineHeight={1.35}
        maxWidth={8.4}
        textAlign="center"
        color="#3a352f"
      >
        {ABOUT_QUOTE}
      </Text>
    </group>
  );
}
