import type { GalleryNavigation, GuideState, VisitorState } from "./types";
import { useRef, useEffect } from "react";
import { useThree, useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mobileInput } from "./mobileControls";
import Walk, { eachStep, facingError, turnTowards } from "./Walk";
import { planPath, viewingSpot } from "./walkPath";
import {
  arrivalSpot,
  arrivalYaw,
  scatteredArrival,
  RECEPTION,
  spaceAt,
  spaceById,
  standingSpot,
  stepTo,
  type FloorPlan,
  type FloorPoint,
} from "../domain/floorPlan";
const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));
const EYE_HEIGHT = 1.7;
const STEP = 0.7; // metres covered by each step of the guided walk
export default function Player({
  enabled,
  onSpace,
  jumpTo,
  plan,
  visitor,
  guided,
  obstacles,
  guide,
  onArrive,
  shared = false,
}: {
  // There may be other people arriving at the same spot.
  shared?: boolean;
  guide: React.RefObject<GuideState>;
  guided: boolean;
  obstacles: FloorPoint[];
  onArrive: () => void;
  plan: FloorPlan;
  visitor: React.RefObject<VisitorState>;
  enabled: boolean;
  onSpace: (id: string) => void;
  jumpTo: GalleryNavigation;
}) {
  const { camera, gl } = useThree();
  const keys = useRef<Record<string, boolean>>({});
  const yaw = useRef(0),
    pitch = useRef(0);
  const look = useRef(false);
  const lastSpace = useRef("");
  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;
  const activePointer = useRef<number | null>(null);
  // The guided walk in progress; the visitor's own controls wait for it.
  const walk = useRef<{
    path: Walk;
    lookAt: [number, number, number];
  } | null>(null);
  const obstaclesRef = useRef(obstacles);
  obstaclesRef.current = obstacles;
  const planRef = useRef(plan);
  planRef.current = plan;
  const arrival = useRef((id: string) => {
    const space = spaceById(planRef.current, id);
    return shared
      ? scatteredArrival(planRef.current, space)
      : arrivalSpot(space);
  });
  let previousX = 0,
    previousY = 0;
  useEffect(() => {
    // Everyone comes in through the reception.
    const start = arrival.current(RECEPTION);
    camera.position.set(start.x, EYE_HEIGHT, start.z);
    camera.rotation.order = "YXZ";
    const kd = (e: KeyboardEvent) => {
      // Letters typed in a field are not steps.
      if (!enabledRef.current || isTyping(e.target)) return;
      if (
        [
          "KeyW",
          "KeyA",
          "KeyS",
          "KeyD",
          "ArrowUp",
          "ArrowDown",
          "ArrowLeft",
          "ArrowRight",
          "KeyQ",
          "KeyE",
        ].includes(e.code)
      ) {
        e.preventDefault();
        keys.current[e.code] = true;
      }
    };
    const ku = (e: KeyboardEvent) => {
      keys.current[e.code] = false;
    };
    const down = (e: PointerEvent) => {
      if (!enabledRef.current || walk.current) return;
      if (e.pointerType === "touch" && e.clientX < window.innerWidth * 0.42)
        return;
      if (e.target === gl.domElement) {
        look.current = true;
        activePointer.current = e.pointerId;
        previousX = e.clientX;
        previousY = e.clientY;
        gl.domElement.setPointerCapture?.(e.pointerId);
      }
    };
    const up = (e: PointerEvent) => {
      if (e.pointerId === activePointer.current) {
        look.current = false;
        activePointer.current = null;
      }
    };
    const move = (e: PointerEvent) => {
      if (!enabledRef.current || walk.current) return;
      if (!look.current || e.pointerId !== activePointer.current) return;
      const dx = e.clientX - previousX,
        dy = e.clientY - previousY;
      previousX = e.clientX;
      previousY = e.clientY;
      yaw.current -= dx * 0.004;
      pitch.current = THREE.MathUtils.clamp(
        pitch.current - dy * 0.004,
        -1.2,
        1.2,
      );
    };
    const blur = () => {
      keys.current = {};
      look.current = false;
      activePointer.current = null;
      mobileInput.forward = 0;
      mobileInput.strafe = 0;
    };
    window.addEventListener("blur", blur);
    window.addEventListener("keydown", kd);
    window.addEventListener("keyup", ku);
    gl.domElement.addEventListener("pointerdown", down);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    gl.domElement.addEventListener("pointermove", move);
    return () => {
      window.removeEventListener("blur", blur);
      window.removeEventListener("keydown", kd);
      window.removeEventListener("keyup", ku);
      gl.domElement.removeEventListener("pointerdown", down);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      gl.domElement.removeEventListener("pointermove", move);
    };
  }, [camera, gl]);
  useEffect(() => {
    walk.current = null;
    if (!jumpTo.focus) {
      const { x, z } = arrival.current(jumpTo.space);
      camera.position.set(x, EYE_HEIGHT, z);
      yaw.current = arrivalYaw(spaceById(planRef.current, jumpTo.space));
      pitch.current = 0;
      return;
    }
    const { lookAt, ...ideal } = viewingSpot(
      jumpTo.focus,
      obstaclesRef.current,
    );
    const spot = standingSpot(planRef.current, ideal);
    if (jumpTo.walk) {
      look.current = false;
      walk.current = {
        path: new Walk(
          planPath(
            planRef.current,
            { x: camera.position.x, z: camera.position.z },
            spot,
            obstaclesRef.current,
          ),
        ),
        lookAt,
      };
      return;
    }
    camera.position.set(spot.x, EYE_HEIGHT, spot.z);
    camera.lookAt(new THREE.Vector3(...lookAt));
    yaw.current = camera.rotation.y;
    pitch.current = camera.rotation.x;
  }, [camera, jumpTo.space, jumpTo.version, jumpTo.focus, jumpTo.walk]);
  // Leaving the guided visit halfway hands the controls back on the spot.
  useEffect(() => {
    if (!guided) walk.current = null;
  }, [guided]);
  // One frame of the guided walk: behind the guide and watching them, then
  // turning to the work on arrival.
  const stepWalk = (
    { path, lookAt }: NonNullable<typeof walk.current>,
    delta: number,
  ) => {
    const { x, z } = camera.position;
    const leader = guide.current;
    const following = leader.walking && path.remaining > 0.8;
    const [tx, ty, tz] = following ? [leader.x, 1.25, leader.z] : lookAt;
    const heading = Math.atan2(x - tx, z - tz);
    const tilt = Math.atan2(
      ty - EYE_HEIGHT,
      Math.max(1.5, Math.hypot(tx - x, tz - z)),
    );
    yaw.current = turnTowards(yaw.current, heading, delta);
    pitch.current = turnTowards(pitch.current, tilt, delta);
    // Lets the guide get ahead before following.
    const gap = Math.hypot(leader.x - x, leader.z - z);
    path.advance(
      delta,
      following ? THREE.MathUtils.clamp((gap - 2.4) / 1.2, 0.12, 1) : 1,
    );
    const here = path.pointAhead();
    camera.position.set(
      here.x,
      EYE_HEIGHT +
        Math.sin((path.travelled * 2 * Math.PI) / STEP) * 0.022 * path.effort,
      here.z,
    );
    camera.rotation.set(pitch.current, yaw.current, 0, "YXZ");
    if (
      path.arrived &&
      !following &&
      facingError(yaw.current, heading) < 0.02
    ) {
      walk.current = null;
      onArrive();
    }
  };
  useFrame((_, delta) => {
    if (!enabled) {
      keys.current = {};
      look.current = false;
      mobileInput.forward = 0;
      mobileInput.strafe = 0;
      return;
    }
    if (walk.current) {
      eachStep(delta, (part) => {
        if (walk.current) stepWalk(walk.current, part);
      });
    } else {
      camera.rotation.set(pitch.current, yaw.current, 0, "YXZ");
      const f = new THREE.Vector3();
      camera.getWorldDirection(f);
      f.y = 0;
      f.normalize();
      const s = new THREE.Vector3()
        .crossVectors(f, new THREE.Vector3(0, 1, 0))
        .normalize();
      const d = new THREE.Vector3();
      if (keys.current.KeyW || keys.current.ArrowUp) d.add(f);
      if (keys.current.KeyS || keys.current.ArrowDown) d.sub(f);
      if (keys.current.KeyA) d.sub(s);
      if (keys.current.KeyD) d.add(s);
      // Turning by keyboard: looking around without a mouse or touch screen.
      const turn =
        (keys.current.ArrowLeft || keys.current.KeyQ ? 1 : 0) -
        (keys.current.ArrowRight || keys.current.KeyE ? 1 : 0);
      if (turn) yaw.current += turn * Math.min(delta, 0.05) * 1.9;
      d.addScaledVector(f, mobileInput.forward);
      d.addScaledVector(s, mobileInput.strafe);
      if (d.lengthSq()) {
        d.normalize().multiplyScalar(Math.min(delta, 0.05) * 3.2);
        const { x, z } = stepTo(
          plan,
          camera.position,
          camera.position.clone().add(d),
        );
        camera.position.set(x, EYE_HEIGHT, z);
      }
      camera.position.y = EYE_HEIGHT;
    }
    const { x, z } = camera.position;
    visitor.current = { x, z, yaw: yaw.current };
    const { id } = spaceAt(plan, { x, z });
    if (lastSpace.current !== id) {
      lastSpace.current = id;
      onSpace(id);
    }
  });
  return null;
}
