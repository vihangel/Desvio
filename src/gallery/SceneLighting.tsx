import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
// General light shared by the whole museum. It casts no shadows (every room has
// a ceiling); shadows come from the rooms' own spots. It follows the general level of
// the room being visited (1 = the original gallery), easing between rooms.
export default function SceneLighting({
  level,
  minimum = 0,
}: {
  level: number;
  // Visitors who need more light can keep rooms from getting too dark.
  minimum?: number;
}) {
  const ambient = useRef<THREE.AmbientLight>(null);
  const sky = useRef<THREE.HemisphereLight>(null);
  const sun = useRef<THREE.DirectionalLight>(null);
  const target = Math.max(level, minimum);
  const current = useRef(target);
  useFrame((_, delta) => {
    current.current = THREE.MathUtils.damp(current.current, target, 4, delta);
    const k = current.current;
    if (ambient.current) ambient.current.intensity = 1.1 * k;
    if (sky.current) sky.current.intensity = 1.1 * k;
    if (sun.current) sun.current.intensity = 1.8 * k;
  });
  return (
    <>
      <ambientLight ref={ambient} intensity={1.1 * target} />
      <hemisphereLight ref={sky} intensity={1.1 * target} />
      <directionalLight
        ref={sun}
        position={[3, 7, 2]}
        intensity={1.8 * target}
      />
    </>
  );
}
