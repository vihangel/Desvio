import type { Space } from "../domain/floorPlan";
import DoorWall from "./DoorWall";
import Wall from "./Wall";
import Surface from "./Surface";
const FLOOR = "#cdbfac";
const WALL = "#f4e8d5";
function Floor({ width, depth }: { width: number; depth: number }) {
  return (
    <mesh position={[0, -0.13, 0]}>
      <boxGeometry args={[width, 0.25, depth]} />
      <Surface color={FLOOR} />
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
// A place to rest. Its benches and plants come with the reception's.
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
