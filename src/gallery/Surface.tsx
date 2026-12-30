import type { ThreeElements } from "@react-three/fiber";
import { useQuality } from "../shared/quality";
// The material of nearly everything the lights reach. Where the device is weak,
// one that costs a fraction, without shine or relief.
export default function Surface({
  roughness,
  metalness,
  bumpMap,
  bumpScale,
  ...look
}: Pick<
  ThreeElements["meshStandardMaterial"],
  | "color"
  | "map"
  | "vertexColors"
  | "side"
  | "transparent"
  | "opacity"
  | "depthWrite"
  | "wireframe"
  | "emissive"
  | "emissiveIntensity"
  | "forceSinglePass"
  | "roughness"
  | "metalness"
  | "bumpMap"
  | "bumpScale"
>) {
  if (useQuality() === "light") return <meshLambertMaterial {...look} />;
  // Only what is given: three complains of properties set to undefined.
  const given = Object.fromEntries(
    Object.entries({ roughness, metalness, bumpMap, bumpScale }).filter(
      ([, value]) => value !== undefined,
    ),
  );
  return <meshStandardMaterial {...look} {...given} />;
}
