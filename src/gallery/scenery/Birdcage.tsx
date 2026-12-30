import { useEffect, useMemo } from "react";
import type { Cage } from "../../domain/cage";
import AnimatedFigure from "./AnimatedFigure";
import { cageGeometry } from "./cageGeometry";
import Surface from "../Surface";
// The cage and who is in it. Call inside a group at the room's centre.
export default function Birdcage({
  cage,
  active,
}: {
  cage: Cage;
  // The visitor is in the room.
  active: boolean;
}) {
  const geometry = useMemo(() => cageGeometry(cage), [cage]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <group position={[cage.x, 0, cage.z]}>
      <mesh geometry={geometry} castShadow receiveShadow>
        <Surface vertexColors metalness={0.35} roughness={0.42} />
      </mesh>
      {cage.figure && (
        <group position={[0, cage.floor, 0]}>
          <AnimatedFigure {...cage.figure} active={active} />
        </group>
      )}
    </group>
  );
}
