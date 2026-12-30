import { Text } from "@react-three/drei";
import {
  DOOR_HEIGHT,
  DOOR_WIDTH,
  RECEPTION,
  spaceById,
  type Door,
  type FloorPlan,
  type Space,
} from "../domain/floorPlan";
import Surface from "./Surface";
import { InSpace } from "./Frames";
export const STEEL = "#2c2d2f";
const label = ({ name, room }: Space) =>
  (room ? `${room.order + 1} · ${name}` : name).toUpperCase();
// A steel frame around a doorway, over the joint between two walls.
function Frame({ door }: { door: Door }) {
  const half = DOOR_WIDTH / 2;
  return (
    <group position={[door.x, 0, door.z]}>
      {[-half, half].map((x) => (
        <mesh key={x} position={[x, DOOR_HEIGHT / 2, 0]}>
          <boxGeometry args={[0.07, DOOR_HEIGHT, 0.26]} />
          <Surface color={STEEL} roughness={0.6} />
        </mesh>
      ))}
      <mesh position={[0, DOOR_HEIGHT + 0.2, 0]}>
        <boxGeometry args={[DOOR_WIDTH + 0.07, 0.4, 0.26]} />
        <Surface color={STEEL} roughness={0.6} />
      </mesh>
    </group>
  );
}
// Over each doorway, on both sides, the name of where it leads.
export default function DoorSigns({ plan }: { plan: FloorPlan }) {
  return (
    <>
      {plan.doors.map((door) => {
        const spaces = door.between.map((id) => spaceById(plan, id));
        const fromReception = door.between.includes(RECEPTION);
        return (
          <InSpace key={`${door.x}:${door.z}`} ids={door.between}>
            <Frame door={door} />
            {spaces.map((here, i) => {
              const side = Math.sign(here.z - door.z);
              // The reception's own beam, in the model, is a little thicker.
              const out = here.id === RECEPTION ? 0.21 : 0.14;
              return (
                <Text
                  key={here.id}
                  position={[
                    door.x,
                    DOOR_HEIGHT + (fromReception ? 0.24 : 0.2),
                    door.z + side * out,
                  ]}
                  rotation={[0, side > 0 ? 0 : Math.PI, 0]}
                  fontSize={0.17}
                  letterSpacing={0.04}
                  maxWidth={DOOR_WIDTH - 0.1}
                  textAlign="center"
                  color="#f6f1e7"
                >
                  {label(spaces[1 - i])}
                </Text>
              );
            })}
          </InSpace>
        );
      })}
    </>
  );
}
