import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
const STEP = 0.7; // metres covered by each step
// How far the figure has walked, and how much it is walking: 0 still, 1 full.
export interface Stride {
  travelled: number;
  effort: number;
}
// One arm or leg, hanging from the point it swings around.
function Limb({
  joint,
  position,
  radius,
  length,
  color,
  shadow,
}: {
  joint: React.RefObject<THREE.Group | null>;
  position: [number, number, number];
  radius: number;
  length: number;
  color: string;
  shadow: boolean;
}) {
  return (
    <group ref={joint} position={position}>
      <mesh position={[0, -length / 2, 0]} castShadow={shadow}>
        <capsuleGeometry args={[radius, length - radius * 2, 4, 10]} />
        <meshStandardMaterial color={color} roughness={0.8} />
      </mesh>
    </group>
  );
}
// A person: the guide, or someone else visiting. Looks towards +z.
export default function Figure({
  stride,
  color,
  scarf,
  shadow = true,
}: {
  stride: React.RefObject<Stride>;
  color: string;
  scarf: string;
  shadow?: boolean;
}) {
  const body = useRef<THREE.Group>(null);
  const leftLeg = useRef<THREE.Group>(null);
  const rightLeg = useRef<THREE.Group>(null);
  const leftArm = useRef<THREE.Group>(null);
  const rightArm = useRef<THREE.Group>(null);
  useFrame(() => {
    const { effort, travelled } = stride.current;
    const phase = (travelled * Math.PI) / STEP;
    const swing = Math.sin(phase) * effort;
    if (body.current)
      body.current.position.y = Math.abs(Math.cos(phase)) * 0.03 * effort;
    if (leftLeg.current) leftLeg.current.rotation.x = swing * 0.55;
    if (rightLeg.current) rightLeg.current.rotation.x = -swing * 0.55;
    if (leftArm.current) leftArm.current.rotation.x = -swing * 0.45;
    if (rightArm.current) rightArm.current.rotation.x = swing * 0.45;
  });
  return (
    <group ref={body}>
      <mesh position={[0, 1.5, 0]} castShadow={shadow}>
        <sphereGeometry args={[0.13, 24, 18]} />
        <meshStandardMaterial color={color} roughness={0.8} />
      </mesh>
      <mesh
        position={[0, 1.35, 0]}
        rotation={[Math.PI / 2, 0, 0]}
        castShadow={shadow}
      >
        <torusGeometry args={[0.095, 0.042, 12, 24]} />
        <meshStandardMaterial color={scarf} roughness={0.9} />
      </mesh>
      <mesh position={[0, 1.05, 0]} scale={[1, 1, 0.68]} castShadow={shadow}>
        <capsuleGeometry args={[0.18, 0.3, 6, 16]} />
        <meshStandardMaterial color={color} roughness={0.8} />
      </mesh>
      {(
        [
          [leftLeg, [0.09, 0.84, 0], 0.075, 0.82],
          [rightLeg, [-0.09, 0.84, 0], 0.075, 0.82],
          [leftArm, [0.225, 1.25, 0], 0.05, 0.6],
          [rightArm, [-0.225, 1.25, 0], 0.05, 0.6],
        ] as const
      ).map(([joint, position, radius, length], i) => (
        <Limb
          key={i}
          joint={joint}
          position={[...position]}
          radius={radius}
          length={length}
          color={color}
          shadow={shadow}
        />
      ))}
    </group>
  );
}
