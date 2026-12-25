import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { carpetPile, pile } from "./carpetPile";
// Long, soft pile: a flat ground and, above it, the same tufts cut at
// several heights. Phones draw fewer cuts.
const LAYERS = window.matchMedia("(pointer: coarse)").matches ? 6 : 14;
export default function Carpet({
  width,
  depth,
  color,
}: {
  width: number;
  depth: number;
  color: string;
}) {
  const built = useMemo(
    () => ({ geometry: carpetPile(width, depth, LAYERS), ...pile() }),
    [width, depth],
  );
  useEffect(
    () => () => {
      built.geometry.dispose();
      built.tufts.dispose();
      built.patches.dispose();
    },
    [built],
  );
  return (
    <mesh geometry={built.geometry} receiveShadow>
      <meshLambertMaterial
        color={color}
        vertexColors
        map={built.patches}
        alphaMap={built.tufts}
        alphaTest={0.5}
      />
    </mesh>
  );
}
