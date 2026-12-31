import { useMemo } from "react";
import * as THREE from "three";
import { evenLights, missingLights } from "../domain/evenLights";
import type { FloorPlan } from "../domain/floorPlan";
// Most lights do not reach most of what is seen: a wall is not made to work out
// what a lamp that is far from it adds, which is nothing.
const chunk = "lights_fragment_begin";
const direct =
  "RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );";
if (!THREE.ShaderChunk[chunk].includes(`if ( directLight.visible ) RE_Direct`))
  THREE.ShaderChunk[chunk] = THREE.ShaderChunk[chunk].replaceAll(
    direct,
    `if ( directLight.visible ) ${direct}`,
  );
// Dark lights that make up for those a space does not have (see
// domain/evenLights.ts).
export default function EvenLights({
  plan,
  current,
  shadows,
}: {
  plan: FloorPlan;
  current: string;
  shadows: boolean;
}) {
  const most = useMemo(() => evenLights(plan), [plan]);
  const missing = missingLights(plan, current);
  const some = (kind: keyof typeof most) =>
    Array.from({ length: most[kind] }, (_, i) => ({
      key: `${kind}-${i}`,
      visible: i < missing[kind],
      intensity: 0,
      distance: 0.1,
    }));
  return (
    <group name="even-lights">
      {some("spots").map(({ key, ...light }) => (
        <spotLight key={key} {...light} />
      ))}
      {some("points").map(({ key, ...light }) => (
        <pointLight key={key} {...light} />
      ))}
      {some("spotShadows").map(({ key, ...light }) => (
        <spotLight
          key={key}
          {...light}
          castShadow={shadows}
          shadow-mapSize={[8, 8]}
        />
      ))}
      {some("pointShadows").map(({ key, ...light }) => (
        <pointLight
          key={key}
          {...light}
          castShadow={shadows}
          shadow-mapSize={[8, 8]}
        />
      ))}
    </group>
  );
}
