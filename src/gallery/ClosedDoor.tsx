import { Text } from "@react-three/drei";
import { DOOR_HEIGHT, DOOR_WIDTH, type Door } from "../domain/floorPlan";
import { STEEL } from "./DoorSigns";
import Surface from "./Surface";
// What the next space sees of a room walled up at its far end: a shut door that
// says where to go in.
export default function ClosedDoor({
  door,
  name,
}: {
  door: Door;
  name: string;
}) {
  const leaf = DOOR_WIDTH / 2 - 0.05;
  const text = { color: "#f6f1e7", textAlign: "center" as const };
  return (
    <group position={[door.x, 0, door.z]} rotation={[0, Math.PI, 0]}>
      {[-1, 1].map((side) => (
        <group key={side} position={[side * (leaf / 2 + 0.01), 0, 0]}>
          <mesh position={[0, DOOR_HEIGHT / 2, 0]}>
            <boxGeometry args={[leaf, DOOR_HEIGHT - 0.02, 0.16]} />
            <Surface color="#3a3b3d" roughness={0.7} />
          </mesh>
          <mesh position={[-side * (leaf / 2 - 0.12), 1.1, 0.1]}>
            <boxGeometry args={[0.03, 0.5, 0.05]} />
            <Surface color="#b9b2a6" roughness={0.4} />
          </mesh>
        </group>
      ))}
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          position={[side * (DOOR_WIDTH / 2), DOOR_HEIGHT / 2, 0]}
        >
          <boxGeometry args={[0.07, DOOR_HEIGHT, 0.26]} />
          <Surface color={STEEL} roughness={0.6} />
        </mesh>
      ))}
      <mesh position={[0, DOOR_HEIGHT + 0.2, 0]}>
        <boxGeometry args={[DOOR_WIDTH + 0.07, 0.4, 0.26]} />
        <Surface color={STEEL} roughness={0.6} />
      </mesh>
      <Text
        {...text}
        position={[0, DOOR_HEIGHT + 0.2, 0.14]}
        fontSize={0.17}
        letterSpacing={0.04}
        maxWidth={DOOR_WIDTH - 0.1}
      >
        {name.toUpperCase()}
      </Text>
      <Text {...text} position={[0, 1.75, 0.09]} fontSize={0.13}>
        {"A entrada desta sala\né pela recepção"}
      </Text>
    </group>
  );
}
