import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import Surface from "./Surface";
import type { Look } from "../domain/badges";
import { OUTFITS, TeamHead } from "./teamLooks";
const STEP = 0.7; // metres covered by each step
// How far the figure has walked, and how much it is walking: 0 still, 1 full.
// `sitting` goes from 0, on their feet, to 1; `waving` from 0 to 1, with the
// hand up, which swings with `beat`.
export interface Stride {
  travelled: number;
  effort: number;
  sitting?: number;
  waving?: number;
  beat?: number;
}
// How much lower the body is when sitting.
export const SITTING_DROP = 0.33;
// One arm or leg, hanging from the point it swings around.
function Limb({
  joint,
  position,
  radius,
  length,
  color,
  shadow,
  children,
}: {
  children?: React.ReactNode;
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
        <Surface color={color} roughness={0.8} />
      </mesh>
      {children}
    </group>
  );
}
// A person: the guide, or someone else visiting. Looks towards +z.
export default function Figure({
  stride,
  color,
  scarf,
  shadow = true,
  look,
  children,
}: {
  stride: React.RefObject<Stride>;
  color: string;
  scarf: string;
  shadow?: boolean;
  // One of the team, with their own hair and clothes.
  look?: Look;
  // Worn on the body.
  children?: React.ReactNode;
}) {
  const outfit = look
    ? OUTFITS[look]
    : { skin: color, top: color, legs: color, collar: scarf };
  const body = useRef<THREE.Group>(null);
  const leftLeg = useRef<THREE.Group>(null);
  const rightLeg = useRef<THREE.Group>(null);
  const leftKnee = useRef<THREE.Group>(null);
  const rightKnee = useRef<THREE.Group>(null);
  const leftArm = useRef<THREE.Group>(null);
  const rightArm = useRef<THREE.Group>(null);
  useFrame(() => {
    const {
      effort,
      travelled,
      sitting = 0,
      waving = 0,
      beat = 0,
    } = stride.current;
    const phase = (travelled * Math.PI) / STEP;
    const swing = Math.sin(phase) * effort;
    if (body.current)
      body.current.position.y =
        Math.abs(Math.cos(phase)) * 0.03 * effort - SITTING_DROP * sitting;
    const bend = (sitting * Math.PI) / 2;
    if (leftLeg.current) leftLeg.current.rotation.x = swing * 0.55 - bend;
    if (rightLeg.current) rightLeg.current.rotation.x = -swing * 0.55 - bend;
    if (leftKnee.current) leftKnee.current.rotation.x = bend;
    if (rightKnee.current) rightKnee.current.rotation.x = bend;
    const rest = sitting * 0.7;
    if (leftArm.current) leftArm.current.rotation.x = -swing * 0.45 - rest;
    if (!rightArm.current) return;
    rightArm.current.rotation.x = (swing * 0.45 - rest) * (1 - waving);
    // Out to the side and up.
    rightArm.current.rotation.z = -(2.5 + Math.sin(beat) * 0.3) * waving;
  });
  return (
    <group ref={body}>
      <mesh position={[0, 1.5, 0]} castShadow={shadow}>
        <sphereGeometry args={[0.13, 24, 18]} />
        <Surface color={outfit.skin} roughness={0.8} />
      </mesh>
      <mesh
        position={[0, 1.35, 0]}
        rotation={[Math.PI / 2, 0, 0]}
        castShadow={shadow}
      >
        <torusGeometry args={[0.095, 0.042, 12, 24]} />
        <Surface color={outfit.collar} roughness={0.9} />
      </mesh>
      <mesh position={[0, 1.05, 0]} scale={[1, 1, 0.68]} castShadow={shadow}>
        <capsuleGeometry args={[0.18, 0.3, 6, 16]} />
        <Surface color={outfit.top} roughness={0.8} />
      </mesh>
      {(
        [
          [leftLeg, [0.09, 0.84, 0], 0.075, 0.49, leftKnee],
          [rightLeg, [-0.09, 0.84, 0], 0.075, 0.49, rightKnee],
          [leftArm, [0.225, 1.25, 0], 0.05, 0.6, null],
          [rightArm, [-0.225, 1.25, 0], 0.05, 0.6, null],
        ] as const
      ).map(([joint, position, radius, length, knee], i) => (
        <Limb
          key={i}
          joint={joint}
          position={[...position]}
          radius={radius}
          length={length}
          color={knee ? outfit.legs : outfit.top}
          shadow={shadow}
        >
          {knee && (
            <Limb
              joint={knee}
              // The two halves overlap by the roundness of the knee.
              position={[0, -0.34, 0]}
              radius={0.074}
              length={0.48}
              color={outfit.legs}
              shadow={shadow}
            />
          )}
        </Limb>
      ))}
      {look && <TeamHead look={look} />}
      {children}
    </group>
  );
}
