import type { GalleryNavigation, GuideState, VisitorState } from "./types";
import { useRef, useEffect } from "react";
import type { Seat } from "../domain/libraryLayout";
import { prefersReducedMotion } from "../shared/motion";
import { useThree, useFrame } from "@react-three/fiber";
import * as THREE from "three";
import {
  mobileInput,
  releaseStick,
  settle,
  slowSpin,
  spinAfter,
  TOUCH_LOOK,
} from "./mobileControls";
import Walk, {
  eachStep,
  facingError,
  isGuideBehind,
  turnTowards,
  visitorEase,
} from "./Walk";
import { guidedPaths, viewingSpot, type Obstacle } from "./walkPath";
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
} from "../domain/floorPlan";
const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));
const EYE_HEIGHT = 1.7;
const SITTING_DOWN = 0.7; // seconds, and the same to stand up
const STEP = 0.7; // metres covered by each step of the guided walk
const PACE = 3.2; // metres per second
const TURN = 1.9; // radians per second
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
  seat,
  onStand,
}: {
  // Where the visitor is sitting; asking to walk stands them up.
  seat: Seat | null;
  onStand: () => void;
  // There may be other people arriving at the same spot.
  shared?: boolean;
  guide: React.RefObject<GuideState>;
  guided: boolean;
  obstacles: Obstacle[];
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
  // The on-screen stick, eased, and the turn left over from a finger's swipe.
  const stick = useRef({ forward: 0, turn: 0 });
  const spin = useRef(0);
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
  const sitting = useRef<Seat | null>(null);
  // Sitting down or standing up.
  const glide = useRef<{
    from: THREE.Vector3;
    to: THREE.Vector3;
    turn?: { from: number; by: number };
    done: number;
  } | null>(null);
  let previousX = 0,
    previousY = 0,
    movedAt = 0,
    speed = 0;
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
      // Another finger on the screen does not take over from the first.
      if (e.pointerType === "touch" && look.current) return;
      if (e.target === gl.domElement) {
        look.current = true;
        activePointer.current = e.pointerId;
        previousX = e.clientX;
        previousY = e.clientY;
        movedAt = e.timeStamp;
        speed = 0;
        spin.current = 0;
        gl.domElement.setPointerCapture?.(e.pointerId);
      }
    };
    const up = (e: PointerEvent) => {
      if (e.pointerId === activePointer.current) {
        look.current = false;
        activePointer.current = null;
        if (
          e.type === "pointerup" &&
          e.pointerType === "touch" &&
          !walk.current &&
          !prefersReducedMotion()
        )
          spin.current = spinAfter(speed, e.timeStamp - movedAt);
      }
    };
    const move = (e: PointerEvent) => {
      if (!enabledRef.current || walk.current) return;
      if (!look.current || e.pointerId !== activePointer.current) return;
      const dx = e.clientX - previousX,
        dy = e.clientY - previousY;
      previousX = e.clientX;
      previousY = e.clientY;
      const touch = e.pointerType === "touch";
      const turned = -dx * (touch ? TOUCH_LOOK.yaw : 0.004);
      yaw.current += turned;
      const elapsed = Math.max(1, e.timeStamp - movedAt) / 1000;
      speed += (turned / elapsed - speed) * Math.min(1, elapsed * 25);
      movedAt = e.timeStamp;
      pitch.current = THREE.MathUtils.clamp(
        pitch.current - dy * (touch ? TOUCH_LOOK.pitch : 0.004),
        -1.2,
        1.2,
      );
    };
    const blur = () => {
      keys.current = {};
      look.current = false;
      activePointer.current = null;
      releaseStick();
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
  // Before the effect below: going somewhere else wins over standing up.
  useEffect(() => {
    const before = sitting.current;
    sitting.current = seat;
    if (!seat && !before) return;
    walk.current = null;
    const from = camera.position.clone();
    const to = seat
      ? new THREE.Vector3(seat.x, seat.eye, seat.z)
      : new THREE.Vector3(before!.exit.x, EYE_HEIGHT, before!.exit.z);
    glide.current = {
      from,
      to,
      turn: seat
        ? {
            from: yaw.current,
            by: Math.atan2(
              Math.sin(seat.yaw - yaw.current),
              Math.cos(seat.yaw - yaw.current),
            ),
          }
        : undefined,
      done: prefersReducedMotion() ? 1 : 0,
    };
  }, [camera, seat]);
  useEffect(() => {
    walk.current = null;
    spin.current = 0;
    if (glide.current && !sitting.current) {
      camera.position.copy(glide.current.to);
      glide.current = null;
    }
    if (!jumpTo.focus) {
      const { x, z } = arrival.current(jumpTo.space);
      camera.position.set(x, EYE_HEIGHT, z);
      yaw.current = arrivalYaw(spaceById(planRef.current, jumpTo.space), {
        x,
        z,
      });
      pitch.current = 0;
      return;
    }
    if (jumpTo.walk) {
      const { visitor: path, lookAt } = guidedPaths(
        planRef.current,
        { x: camera.position.x, z: camera.position.z, yaw: yaw.current },
        null,
        jumpTo.focus,
        obstaclesRef.current,
      );
      look.current = false;
      walk.current = { path: new Walk(path), lookAt };
      return;
    }
    const { lookAt, ...ideal } = viewingSpot(
      jumpTo.focus,
      obstaclesRef.current,
      planRef.current,
    );
    const spot = standingSpot(planRef.current, ideal);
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
    leader.behind =
      following && isGuideBehind(leader.remaining, path.remaining);
    const gap = Math.hypot(leader.x - x, leader.z - z);
    path.advance(delta, following ? visitorEase(gap, leader.behind) : 1);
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
      releaseStick();
      stick.current = { forward: 0, turn: 0 };
      spin.current = 0;
      return;
    }
    if (glide.current || walk.current) {
      stick.current = { forward: 0, turn: 0 };
      spin.current = 0;
    }
    if (glide.current) {
      const { from, to, turn } = glide.current;
      glide.current.done = Math.min(
        1,
        glide.current.done + Math.min(delta, 0.05) / SITTING_DOWN,
      );
      const { done } = glide.current;
      const share = done * done * (3 - 2 * done);
      camera.position.lerpVectors(from, to, share);
      if (turn) {
        yaw.current = turn.from + turn.by * share;
        pitch.current *= 1 - share;
      }
      camera.rotation.set(pitch.current, yaw.current, 0, "YXZ");
      if (done === 1) glide.current = null;
    } else if (walk.current) {
      eachStep(delta, (part) => {
        if (walk.current) stepWalk(walk.current, part);
      });
    } else {
      const time = Math.min(delta, 0.05);
      const { forward, turn: steer } = stick.current;
      stick.current = {
        forward: settle(forward, mobileInput.forward, time),
        turn: settle(steer, mobileInput.turn, time),
      };
      // Turning by keyboard: looking around without a mouse or touch screen.
      const turn =
        (keys.current.ArrowLeft || keys.current.KeyQ ? 1 : 0) -
        (keys.current.ArrowRight || keys.current.KeyE ? 1 : 0);
      if (stick.current.turn) spin.current = 0;
      yaw.current += ((turn - stick.current.turn) * TURN + spin.current) * time;
      spin.current = slowSpin(spin.current, time);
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
      d.normalize().addScaledVector(f, stick.current.forward);
      if (sitting.current) {
        if (d.lengthSq()) onStand();
      } else if (d.lengthSq()) {
        d.clampLength(0, 1).multiplyScalar(time * PACE);
        const { x, z } = stepTo(
          plan,
          camera.position,
          camera.position.clone().add(d),
        );
        camera.position.set(x, EYE_HEIGHT, z);
      }
      camera.position.y = sitting.current?.eye ?? EYE_HEIGHT;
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
