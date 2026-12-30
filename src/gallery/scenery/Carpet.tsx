import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { DETAIL, useQuality } from "../../shared/quality";
import { carpetPile, pile } from "./carpetPile";
// Long, soft pile: a flat ground and, above it, the same tufts cut at
// several heights. Phones draw fewer cuts.
export default function Carpet({
  width,
  depth,
  color,
}: {
  width: number;
  depth: number;
  color: string;
}) {
  const { carpetLayers } = DETAIL[useQuality()];
  const built = useMemo(
    () => ({ geometry: carpetPile(width, depth, carpetLayers), ...pile() }),
    [width, depth, carpetLayers],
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
