import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import type { CagedFigure } from "../../domain/cage";
import { prefersReducedMotion } from "../../shared/motion";
import { ModelBoundary } from "../BakedSpace";
// Feet at the origin and `height` metres tall, in the pose it was modelled in.
// Keeps the loaded scene as it came, bones included.
export function standFigure(scene: THREE.Object3D, height: number) {
  const figure = clone(scene);
  figure.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(figure);
  const scale = height / Math.max(0.01, box.max.y - box.min.y);
  const { x, z } = box.getCenter(new THREE.Vector3());
  figure.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    node.castShadow = true;
    // The bones take it out of the box it was measured in.
    node.frustumCulled = false;
  });
  const standing = new THREE.Group();
  figure.position.sub(new THREE.Vector3(x, box.min.y, z));
  standing.add(figure);
  standing.scale.setScalar(scale);
  return { standing, figure };
}
// The first animation of the file, over and over, starting in its first pose.
export function loopFirst(
  figure: THREE.Object3D,
  clips: THREE.AnimationClip[],
) {
  const mixer = new THREE.AnimationMixer(figure);
  if (clips.length) mixer.clipAction(clips[0]).play();
  mixer.update(0);
  return mixer;
}
function Figure({
  url,
  height,
  yaw = 0,
  active,
}: CagedFigure & { active: boolean }) {
  const { scene, animations } = useGLTF(url, false, true);
  const { standing, figure } = useMemo(
    () => standFigure(scene, height),
    [scene, height],
  );
  const mixer = useRef<THREE.AnimationMixer>(null);
  useEffect(() => {
    const playing = loopFirst(figure, animations);
    mixer.current = playing;
    return () => {
      mixer.current = null;
      playing.stopAllAction();
      playing.uncacheRoot(figure);
    };
  }, [figure, animations]);
  const [still] = useState(prefersReducedMotion);
  useFrame((_, delta) => {
    // Back from another tab, it goes on from where it was.
    if (active && !still) mixer.current?.update(Math.min(delta, 0.1));
  });
  return (
    <group rotation={[0, yaw, 0]}>
      <primitive object={standing} dispose={null} />
    </group>
  );
}
// A model with bones that moves by itself while the visitor is in the room. If
// it does not load, its place stays empty.
export default function AnimatedFigure(
  props: CagedFigure & { active: boolean },
) {
  return (
    <ModelBoundary fallback={null}>
      <Suspense fallback={null}>
        <Figure {...props} />
      </Suspense>
    </ModelBoundary>
  );
}
