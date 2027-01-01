import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Look } from "../domain/badges";
import Surface from "./Surface";
// What makes the figures of the team their own.
export interface Outfit {
  skin: string;
  top: string;
  legs: string;
  collar: string;
}
export const OUTFITS: Record<Look, Outfit> = {
  linscker: {
    skin: "#e0a582",
    top: "#e9a91c",
    legs: "#1f1c1b",
    collar: "#e9a91c",
  },
  angel: {
    skin: "#dfa585",
    top: "#12343f",
    legs: "#3a3f4b",
    collar: "#12343f",
  },
  museu: {
    skin: "#f6f2e9",
    top: "#151413",
    legs: "#151413",
    collar: "#ff4022",
  },
};
type Ball = [x: number, y: number, z: number, radius: number];
const HEAD = 1.5;
// Long and curly: around the head but for the face, and down to the shoulders.
const CURLS: Ball[] = [
  ...Array.from({ length: 46 }, (_, i): Ball => {
    const y = 1 - (i / 45) * 1.5;
    const turn = i * 2.39996;
    const around = Math.sqrt(Math.max(0, 1 - y * y));
    return [
      Math.sin(turn) * around * 0.135,
      y * 0.14,
      Math.cos(turn) * around * 0.135,
      0.046 + (i % 3) * 0.006,
    ];
  }).filter(([, y, z]) => z < 0.045 || y > 0.085),
  ...Array.from({ length: 22 }, (_, i): Ball => {
    const angle = Math.PI * (0.02 + (i % 11) / 10.4);
    return [
      Math.cos(angle) * 0.165,
      -0.09 - Math.floor(i / 11) * 0.075,
      -Math.sin(angle) * 0.13 + 0.035,
      0.052 - Math.floor(i / 11) * 0.006,
    ];
  }),
];
// Short, fuller on top.
const CROP: Ball[] = Array.from({ length: 34 }, (_, i): Ball => {
  const y = 1 - (i / 33) * 1.05;
  const turn = i * 2.39996;
  const around = Math.sqrt(Math.max(0, 1 - y * y));
  return [
    Math.sin(turn) * around * 0.117,
    y * 0.122 + 0.006,
    Math.cos(turn) * around * 0.117,
    0.03 + Math.max(0, y) * 0.014,
  ];
}).filter(([, y, z]) => z < 0.03 || y > 0.085);
function Hair({ balls, color }: { balls: Ball[]; color: string }) {
  const geometry = useMemo(() => {
    const parts = balls.map(([x, y, z, radius]) =>
      new THREE.IcosahedronGeometry(radius, 2).translate(x, y, z),
    );
    const merged = mergeGeometries(parts);
    parts.forEach((p) => p.dispose());
    return merged;
  }, [balls]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh geometry={geometry}>
      <Surface color={color} roughness={0.95} />
    </mesh>
  );
}
const Eyes = () =>
  [-1, 1].map((side) => (
    <mesh key={side} position={[side * 0.045, 0.012, 0.121]}>
      <sphereGeometry args={[0.012, 10, 8]} />
      <Surface color="#1c1a18" roughness={0.4} />
    </mesh>
  ));
export function TeamHead({ look }: { look: Look }) {
  return (
    <group position={[0, HEAD, 0]}>
      <Eyes />
      {look === "linscker" && (
        <>
          <Hair balls={CURLS} color="#2b1d18" />
          {[-1, 1].map((side) => (
            <mesh
              key={side}
              position={[side * 0.118, -0.075, 0.07]}
              rotation={[0, side * 0.9, 0]}
            >
              <torusGeometry args={[0.026, 0.004, 8, 20]} />
              <Surface color="#d9b25a" roughness={0.3} metalness={0.6} />
            </mesh>
          ))}
        </>
      )}
      {look === "angel" && (
        <>
          <Hair balls={CROP} color="#2f231d" />
          {[-1, 1].map((side) => (
            <mesh
              key={side}
              position={[side * 0.022, -0.035, 0.124]}
              rotation={[0, 0, Math.PI / 2 + side * 0.3]}
            >
              <capsuleGeometry args={[0.009, 0.03, 4, 8]} />
              <Surface color="#4a3226" roughness={0.9} />
            </mesh>
          ))}
        </>
      )}
      {look === "museu" && (
        // The museum's diagonal, as a beret.
        <mesh
          position={[0.015, 0.105, 0]}
          rotation={[0, 0, -0.32]}
          scale={[1, 0.32, 1]}
        >
          <sphereGeometry args={[0.155, 24, 16]} />
          <Surface color="#ff4022" roughness={0.9} />
        </mesh>
      )}
    </group>
  );
}
