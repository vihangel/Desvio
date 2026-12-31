import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  type ReactNode,
  type RefObject,
} from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import type { FloorPlan } from "../domain/floorPlan";
import { halfView, spacesInSight } from "../domain/sightlines";
import { preferences } from "../shared/preferences";
import { DETAIL, isPhone, useQuality } from "../shared/quality";
import { fewerPixels, Pace } from "./pace";
import { Rehearsal } from "./Rehearsal";
type Places = Map<THREE.Object3D, readonly string[]>;
const PlacesContext = createContext<RefObject<Places> | null>(null);
// What belongs to a space of the plan, or to the wall between two. It is only
// drawn while the space can be seen.
export function InSpace({
  ids,
  children,
}: {
  ids: readonly string[];
  children: ReactNode;
}) {
  const places = useContext(PlacesContext);
  const group = useRef<THREE.Group>(null);
  const key = ids.join();
  useLayoutEffect(() => {
    const own = group.current;
    const map = places?.current;
    if (!own || !map) return;
    map.set(own, key.split(","));
    return () => {
      map.delete(own);
    };
  }, [places, key]);
  return <group ref={group}>{children}</group>;
}
// Seconds between two drawings while the visitor stands still: enough for the
// video and the other people, and the phone does not heat up.
const RESTING = 1 / 24;
const SHADOWS = 1; // seconds between two drawings of what does not move
// Turning quickly, what is about to come into view is already there.
const MARGIN = 0.1;
// Draws the scene in place of react-three-fiber: only the spaces in sight, less
// often when nothing moves, and with less detail on devices that fall behind.
export default function Frames({
  plan,
  current,
  livelyShadows,
  settled,
  children,
}: {
  plan: FloorPlan;
  current: string;
  // Someone who casts a shadow is walking.
  livelyShadows: boolean;
  // The first space is there: time to prepare the others.
  settled: boolean;
  children: ReactNode;
}) {
  const places = useRef<Places>(new Map());
  const quality = useQuality();
  const { sharpness, shadows } = DETAIL[quality];
  const { gl, setDpr } = useThree();
  const dpr = useRef(1);
  const pace = useRef(new Pace());
  const rehearsal = useRef(new Rehearsal());
  const seenFrom = useRef(new THREE.Matrix4());
  const waited = useRef(Infinity);
  const shadowAge = useRef(Infinity);
  const angles = useRef(new THREE.Euler());
  useEffect(() => {
    dpr.current = Math.min(sharpness, Math.max(1, window.devicePixelRatio));
    setDpr(dpr.current);
    waited.current = Infinity;
  }, [sharpness, setDpr]);
  useEffect(() => {
    gl.shadowMap.autoUpdate = false;
    // Asking for errors makes the page wait for the graphics card.
    gl.debug.checkShaderErrors = import.meta.env.DEV;
    return () => {
      gl.shadowMap.autoUpdate = true;
    };
  }, [gl]);
  useEffect(() => {
    shadowAge.current = Infinity;
  }, [current, shadows]);
  useFrame(({ scene, camera, size, frameloop }, delta) => {
    camera.updateMatrixWorld();
    const moved = !seenFrom.current.equals(camera.matrixWorld);
    waited.current += delta;
    shadowAge.current += delta;
    // Behind a dialog it is only asked to draw when there is a reason to.
    if (
      isPhone &&
      !moved &&
      !rehearsal.current.busy &&
      frameloop === "always" &&
      waited.current < RESTING
    )
      return;
    if (moved && waited.current < 0.4) {
      const relief = pace.current.frame(
        delta,
        dpr.current,
        quality === "light",
      );
      if (relief === "pixels") {
        dpr.current = fewerPixels(dpr.current);
        setDpr(dpr.current);
      }
      // Kept for the next visits; the accessibility panel can undo it.
      if (relief === "light" && preferences.get().light === null)
        preferences.set({ light: true });
    }
    waited.current = 0;
    seenFrom.current.copy(camera.matrixWorld);
    const { x: pitch, y: yaw } = angles.current.setFromRotationMatrix(
      camera.matrixWorld,
      "YXZ",
    );
    const fov = THREE.MathUtils.degToRad(
      (camera as THREE.PerspectiveCamera).fov,
    );
    const seen = spacesInSight(plan, {
      x: camera.position.x,
      z: camera.position.z,
      yaw,
      half: halfView(fov, size.width / size.height, pitch) + MARGIN,
    });
    places.current.forEach((ids, group) => {
      const visible = ids.some((id) => seen.has(id));
      // What was out of sight has no shadow yet.
      if (visible && !group.visible) shadowAge.current = Infinity;
      group.visible = visible;
    });
    if (settled) rehearsal.current.step(gl, scene, camera);
    if (livelyShadows || shadowAge.current > SHADOWS) {
      shadowAge.current = 0;
      gl.shadowMap.needsUpdate = true;
    }
    gl.render(scene, camera);
  }, 1);
  return (
    <PlacesContext.Provider value={places}>{children}</PlacesContext.Provider>
  );
}
