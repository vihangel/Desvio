import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import {
  arrivalSpot,
  spaceById,
  type FloorPlan,
  type FloorPoint,
} from "../domain/floorPlan";
import type { GalleryNavigation, GuideState } from "./types";
import Figure, { type Stride } from "./Figure";
import Walk, { eachStep, guideEase, turnTowards } from "./Walk";
import { guidedPaths, guideSpot } from "./walkPath";
const INK = "#2b2724";
const ACCENT = "#ff3b1f";
// The figure that leads the guided visit: walks ahead to the next work and
// waits beside it, turned to the visitor.
export default function Guide({
  plan,
  state,
  jumpTo,
  obstacles,
  enabled,
}: {
  plan: FloorPlan;
  state: React.RefObject<GuideState>;
  jumpTo: GalleryNavigation;
  obstacles: FloorPoint[];
  enabled: boolean;
}) {
  const { camera } = useThree();
  const body = useRef<THREE.Group>(null);
  const stride = useRef<Stride>({ travelled: 0, effort: 0 });
  const walk = useRef<Walk | null>(null);
  const placed = useRef(false);
  const obstaclesRef = useRef(obstacles);
  obstaclesRef.current = obstacles;
  const planRef = useRef(plan);
  planRef.current = plan;
  useEffect(() => {
    const figure = body.current;
    if (!figure) return;
    const { focus } = jumpTo;
    const space = spaceById(planRef.current, jumpTo.space);
    if (!focus || !jumpTo.walk) {
      const spot = focus
        ? guideSpot(focus, space, plan)
        : { x: space.x + 1.2, z: arrivalSpot(space).z - 2.8 };
      figure.position.set(spot.x, 0, spot.z);
      walk.current = null;
      placed.current = true;
      state.current = { ...spot, walking: false, remaining: 0, behind: false };
      return;
    }
    // The visitor's own path comes from the same place, in Player.
    const { guide: path } = guidedPaths(
      planRef.current,
      { x: camera.position.x, z: camera.position.z, yaw: camera.rotation.y },
      placed.current ? { x: figure.position.x, z: figure.position.z } : null,
      focus,
      obstaclesRef.current,
    );
    const [{ x, z }] = path;
    figure.position.set(x, 0, z);
    placed.current = true;
    walk.current = new Walk(path);
    const { remaining } = walk.current;
    state.current = { x, z, walking: true, remaining, behind: false };
  }, [camera, jumpTo, state]);
  // Nobody to follow once the guide leaves the scene.
  useEffect(
    () => () => {
      state.current.walking = false;
    },
    [state],
  );
  const stepGuide = (figure: THREE.Group, delta: number) => {
    const { position } = figure;
    const path = walk.current;
    const target = new THREE.Vector3().copy(camera.position);
    if (path && !path.arrived) {
      // Waits up when the visitor falls behind.
      const away = Math.hypot(target.x - position.x, target.z - position.z);
      const { behind } = state.current;
      path.advance(delta, guideEase(away, behind));
      const { x, z } = path.pointAhead();
      position.set(x, 0, z);
      const { arrived, remaining } = path;
      state.current = { x, z, walking: !arrived, remaining, behind };
      if (path.remaining > 0.4) target.copy(path.pointAhead(0.4));
    }
    figure.rotation.y = turnTowards(
      figure.rotation.y,
      Math.atan2(target.x - position.x, target.z - position.z),
      delta * 2,
    );
  };
  useFrame((_, frame) => {
    const figure = body.current;
    if (!figure || !enabled) return;
    eachStep(frame, (delta) => stepGuide(figure, delta));
    // Never fills the visitor's view when both cross paths.
    figure.visible =
      Math.hypot(
        camera.position.x - figure.position.x,
        camera.position.z - figure.position.z,
      ) > 0.9;
    const { effort = 0, travelled = 0 } = walk.current ?? {};
    stride.current = { effort, travelled };
  });
  return (
    <group ref={body} rotation={[0, Math.PI, 0]}>
      {/* Red scarf: the project's accent, and the thread of its first works. */}
      <Figure stride={stride} color={INK} scarf={ACCENT} />
    </group>
  );
}
