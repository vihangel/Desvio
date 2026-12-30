import { useEffect } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { connected, type FloorPlan } from "../domain/floorPlan";
import { DETAIL, useQuality } from "../shared/quality";
import { lightsName } from "./RoomLights";
import { whenIdle } from "./turns";
// Every set of lights needs its own version of each material, which the
// graphics card takes a while to prepare. This has them ready for the spaces
// next to the visitor, so that going through a door does not freeze the visit.
export default function Rehearsal({
  plan,
  current,
  ready,
}: {
  plan: FloorPlan;
  current: string;
  ready: boolean;
}) {
  const { gl, scene, camera } = useThree();
  const { shadows } = DETAIL[useQuality()];
  useEffect(() => {
    if (!ready) return;
    const next = plan.spaces
      .map((s) => s.id)
      .filter((id) => id !== current && connected(plan, id, current));
    let stopped = false;
    let cancel = () => {};
    const rehearse = async () => {
      const space = next.shift();
      if (!space || stopped) return;
      const restore: (() => void)[] = [];
      for (const { id, room } of plan.spaces) {
        const lights = room && scene.getObjectByName(lightsName(id));
        if (!lights) continue;
        const { visible } = lights;
        restore.push(() => (lights.visible = visible));
        lights.visible = connected(plan, id, space);
        lights.traverse((light) => {
          if (!(light instanceof THREE.Light)) return;
          const { castShadow } = light;
          restore.push(() => (light.castShadow = castShadow));
          light.castShadow =
            shadows && id === space && light.userData.shadow === true;
        });
      }
      const done = gl.compileAsync(scene, camera);
      // The lights were only looked at while the call was being made.
      restore.forEach((undo) => undo());
      await done.catch(() => {});
      if (!stopped) cancel = whenIdle(rehearse);
    };
    // After the room's own things have come.
    const id = setTimeout(() => {
      cancel = whenIdle(rehearse);
    }, 1500);
    return () => {
      stopped = true;
      clearTimeout(id);
      cancel();
    };
  }, [plan, current, ready, shadows, gl, scene, camera]);
  return null;
}
