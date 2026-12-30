import { Component, Suspense, useMemo, type ReactNode } from "react";
import { useGLTF } from "@react-three/drei";
import type { ThreeElements } from "@react-three/fiber";
import * as THREE from "three";
import { planWalls, spaceById, type FloorPlan } from "../domain/floorPlan";
import { DETAIL, isPhone, qualityFor } from "../shared/quality";
import { preferences } from "../shared/preferences";
import Wall from "./Wall";
import Surface from "./Surface";
// Models made in Blender (tools/reception, tools/library, tools/memory), with
// the light already in their textures, and packed by tools/compact.mjs. Phones
// get the copies made by tools/lighten.mjs.
export const forDevice = (model: string, light: string) =>
  isPhone ? light : model;
export function useBakedModel(model: string) {
  const { scene } = useGLTF(model, false, true);
  return useMemo(() => {
    scene.traverse((node) => {
      // The textures hold final colours: no lights or tone curve on top.
      if (!(node instanceof THREE.Mesh)) return;
      const material = node.material as THREE.MeshBasicMaterial;
      material.toneMapped = false;
      // Keeps the floor sharp when seen at a low angle.
      if (material.map)
        material.map.anisotropy =
          DETAIL[qualityFor(preferences.get().light)].anisotropy;
    });
    return scene;
  }, [scene]);
}
useBakedModel.preload = (model: string) => useGLTF.preload(model, false, true);
// Something else in place of what failed to load.
export class ModelBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
// Bare walls and floor while the model loads, or if it never does: the visit
// goes on either way.
function Bare({
  plan,
  id,
  height,
}: {
  plan: FloorPlan;
  id: string;
  height: number;
}) {
  const space = spaceById(plan, id);
  const walls = planWalls({ ...plan, spaces: [space] });
  return (
    <>
      <mesh
        position={[space.x, -0.02, space.z]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <planeGeometry args={[space.width, space.depth]} />
        <Surface color="#d2c7b5" />
      </mesh>
      {walls.map(([a, b]) => (
        <group
          key={`${a.x}:${a.z}:${b.x}:${b.z}`}
          position={[(a.x + b.x) / 2, 0, (a.z + b.z) / 2]}
          rotation={[0, -Math.atan2(b.z - a.z, b.x - a.x), 0]}
        >
          <Wall
            x={0}
            y={height / 2}
            z={0}
            w={Math.hypot(b.x - a.x, b.z - a.z)}
            h={height}
            d={0.06}
          />
        </group>
      ))}
    </>
  );
}
// A space with a model of its own. Until `ready`, it is not even asked for.
export default function BakedSpace({
  ready = true,
  children,
  ...space
}: {
  plan: FloorPlan;
  id: string;
  height: number;
  ready?: boolean;
  children: ReactNode;
}) {
  const bare = <Bare {...space} />;
  if (!ready) return bare;
  return (
    <ModelBoundary fallback={bare}>
      <Suspense fallback={bare}>{children}</Suspense>
    </ModelBoundary>
  );
}
const SKY = (() => {
  const plane = new THREE.PlaneGeometry(1, 1);
  const sky = new THREE.Color("#fbfcfb");
  const ground = new THREE.Color("#c3cdb4");
  const colors = [sky, sky, ground, ground].flatMap((c) => c.toArray());
  plane.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  return plane;
})();
// What is seen through a window: daylight, and a hint of green below.
export const Daylight = (
  props: Pick<ThreeElements["mesh"], "position" | "rotation" | "scale">,
) => (
  <mesh geometry={SKY} {...props}>
    <meshBasicMaterial vertexColors toneMapped={false} />
  </mesh>
);
