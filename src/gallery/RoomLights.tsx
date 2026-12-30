import { useMemo } from "react";
import * as THREE from "three";
import type { ExhibitionRoom, RoomLight } from "../domain/entities";
import { roomLights } from "../domain/lighting";
import { scenographyFor } from "../domain/scenography";
// The fixture people see on the ceiling; it does not light anything.
function Fixture({ light }: { light: RoomLight }) {
  const [x, , z] = light.position;
  return light.kind === "point" ? (
    <mesh position={[x, 3.92, z]} rotation={[Math.PI / 2, 0, 0]}>
      <planeGeometry args={[1.5, 1]} />
      <meshBasicMaterial color="#fff7e8" />
    </mesh>
  ) : (
    <mesh position={[x, 3.88, z]}>
      <cylinderGeometry args={[0.12, 0.16, 0.18, 16]} />
      <meshBasicMaterial color="#3b3530" />
    </mesh>
  );
}
function Spot({ light, shadows }: { light: RoomLight; shadows: boolean }) {
  const target = useMemo(() => new THREE.Object3D(), []);
  target.position.fromArray(light.target ?? [0, 0, 0]);
  return (
    <>
      <primitive object={target} />
      <spotLight
        position={light.position}
        target={target}
        color={light.color}
        intensity={light.intensity}
        distance={light.distance}
        angle={light.angle ?? Math.PI / 6}
        penumbra={light.penumbra ?? 0.4}
        castShadow={shadows && !!light.castShadow}
        userData={{ shadow: !!light.castShadow }}
      />
    </>
  );
}
// Which group holds the lights of a room.
export const lightsName = (roomId: string) => `lights:${roomId}`;
// A room's own lights. Call inside a group placed at the room's centre.
export default function RoomLights({
  room,
  lit = true,
  shadows = true,
}: {
  room: ExhibitionRoom;
  // Rooms far from the visitor keep their fixtures but switch the lights off.
  lit?: boolean;
  shadows?: boolean;
}) {
  // Under an open roof there is no ceiling to hold a light panel.
  const open = !!scenographyFor(room);
  return (
    <>
      {roomLights(room).map((light) => (
        <group key={light.id}>
          {light.position[1] > 3.3 && !(open && light.kind === "point") && (
            <Fixture light={light} />
          )}
        </group>
      ))}
      <group name={lightsName(room.id)} visible={lit}>
        {roomLights(room).map((light) =>
          light.kind === "spot" ? (
            <Spot key={light.id} light={light} shadows={shadows} />
          ) : (
            <pointLight
              key={light.id}
              position={light.position}
              color={light.color}
              intensity={light.intensity}
              distance={light.distance}
              castShadow={shadows && !!light.castShadow}
              userData={{ shadow: !!light.castShadow }}
            />
          ),
        )}
      </group>
    </>
  );
}
