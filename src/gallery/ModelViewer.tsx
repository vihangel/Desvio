import { OrbitControls } from "@react-three/drei";
import { Canvas, useThree } from "@react-three/fiber";
import {
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  type ComponentRef,
  type Ref,
} from "react";
import * as THREE from "three";
import type { ModelFormat } from "../domain/constants";
import type { Vector3 } from "../domain/entities";
import type { ViewerHandle } from "../shared/zoom";
import ImportedGLB from "./ImportedGLB";
const FOV = 35;
const NEAREST = 0.5;
const STEP = Math.PI / 12;
// Which way a work faces once placed, as an angle around the vertical, so it is
// first seen from the front and not from the side it turns to in the room.
export function facing(rotation: Vector3) {
  const front = new THREE.Vector3(0, 0, 1).applyEuler(
    new THREE.Euler(...rotation),
  );
  // Facing the ceiling or the floor: a model that was stood up.
  return Math.hypot(front.x, front.z) < 0.5 ? 0 : Math.atan2(front.x, front.z);
}
// From where a model of 1.5 m fits a view of this shape, with some room around.
export const wholeDistance = (aspect: number) =>
  0.84 / Math.tan(THREE.MathUtils.degToRad(FOV / 2)) / Math.min(1, aspect);
function View({ ref }: { ref?: Ref<ViewerHandle> }) {
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null);
  const { camera, size, invalidate } = useThree();
  const farthest = wholeDistance(size.width / size.height);
  const shown = useRef(0);
  // Seeing it large, or turning the phone, keeps the angle and the zoom.
  useLayoutEffect(() => {
    if (shown.current) camera.position.multiplyScalar(farthest / shown.current);
    else camera.position.setFromSphericalCoords(farthest, 1.45, 0.35);
    shown.current = farthest;
    controls.current?.update();
    invalidate();
  }, [camera, farthest, invalidate]);
  useImperativeHandle(ref, () => {
    const place = (change: (from: THREE.Spherical) => void) => {
      const { target } = controls.current!;
      const from = new THREE.Spherical().setFromVector3(
        camera.position.clone().sub(target),
      );
      change(from);
      from.makeSafe();
      camera.position.setFromSpherical(from).add(target);
      controls.current!.update();
      invalidate();
    };
    return {
      zoom: (factor) =>
        place((from) => {
          from.radius = THREE.MathUtils.clamp(
            from.radius / factor,
            NEAREST,
            farthest,
          );
        }),
      move: (right, down) =>
        place((from) => {
          from.theta -= right * STEP;
          from.phi -= down * STEP;
        }),
    };
  }, [camera, farthest, invalidate]);
  return (
    <OrbitControls
      ref={controls}
      zoomToCursor
      minDistance={NEAREST}
      maxDistance={farthest}
      // The nearer it is, the farther from the middle one may look.
      onChange={() => {
        const { target } = controls.current!;
        const near = 1 - camera.position.distanceTo(target) / farthest;
        const kept = target.clone().clampLength(0, Math.max(0, near));
        camera.position.add(kept).sub(target);
        target.copy(kept);
      }}
    />
  );
}
// Phones short of memory may take a scene away at any time.
function Watch({ onLost }: { onLost?: () => void }) {
  const canvas = useThree((state) => state.gl.domElement);
  useEffect(() => {
    if (!onLost) return;
    canvas.addEventListener("webglcontextlost", onLost);
    return () => canvas.removeEventListener("webglcontextlost", onLost);
  }, [canvas, onLost]);
  return null;
}
// Small screens with many pixels would only make phones work harder.
const sharpness = () =>
  window.matchMedia("(pointer: coarse)").matches ? 1.5 : 2;
// One work by itself, to be turned around and seen up close. It is drawn only
// when something changes.
export default function ModelViewer({
  url,
  format,
  rotation,
  onReady,
  onLost,
  ref,
}: {
  url: string;
  format?: ModelFormat;
  rotation: Vector3;
  onReady?: () => void;
  onLost?: () => void;
  ref?: Ref<ViewerHandle>;
}) {
  return (
    <Canvas
      frameloop="demand"
      dpr={[1, sharpness()]}
      camera={{ fov: FOV, near: 0.02, far: 40 }}
    >
      <ambientLight intensity={1.1} />
      <hemisphereLight intensity={0.9} />
      <directionalLight position={[2, 3, 4]} intensity={2} />
      <directionalLight position={[-3, 1, -4]} intensity={0.8} />
      <group rotation={[0, -facing(rotation), 0]}>
        <ImportedGLB
          url={url}
          format={format}
          rotation={rotation}
          centered
          original
          onReady={onReady}
        />
      </group>
      <View ref={ref} />
      <Watch onLost={onLost} />
    </Canvas>
  );
}
