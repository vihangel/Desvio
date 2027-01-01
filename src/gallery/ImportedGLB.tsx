import { STLLoader } from "three/examples/jsm/loaders/STLLoader.js";
import { OBJLoader } from "three/examples/jsm/loaders/OBJLoader.js";
import { useThree } from "@react-three/fiber";
import { preferences } from "../shared/preferences";
import { DETAIL, isPhone, qualityFor } from "../shared/quality";
import { shrinkTexture, texturesOf } from "./textures";
import { sendPictures } from "./Rehearsal";
import { takeTurn } from "./turns";
import type { ModelFormat } from "../domain/constants";
import type { Vector3 } from "../domain/entities";
import { useEffect, useMemo, useState } from "react";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import * as THREE from "three";
import Surface from "./Surface";
function disposeModel(model: THREE.Object3D) {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  model.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    geometries.add(node.geometry);
    (Array.isArray(node.material) ? node.material : [node.material]).forEach(
      (material) => {
        materials.add(material);
        Object.values(material).forEach((value) => {
          if (value instanceof THREE.Texture) textures.add(value);
        });
      },
    );
  });
  geometries.forEach((g) => g.dispose());
  materials.forEach((m) => m.dispose());
  textures.forEach((t) => t.dispose());
}
// Fits a model so it rests on its base: rotated around its own center, then
// re-centred and set down at y = 0, about 1.5 m on its longest side.
export function fitModel(model: THREE.Object3D, rotation: Vector3 = [0, 0, 0]) {
  const oriented = new THREE.Group();
  oriented.rotation.set(...rotation);
  // A shallow clone (shared geometry and materials) keeps the loaded model
  // untouched, so fitting again never empties a group already on screen.
  oriented.add(model.clone());
  oriented.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(oriented);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const fitted = new THREE.Group();
  oriented.position.set(-center.x, -box.min.y, -center.z);
  fitted.add(oriented);
  // Kept apart from `scale`, which the renderer overwrites with the final size.
  fitted.userData.fit = 1.5 / Math.max(0.01, size.x, size.y, size.z);
  fitted.userData.height = size.y;
  fitted.scale.setScalar(fitted.userData.fit);
  return fitted;
}
// Until 25 December 2026 browsers were told to keep the museum's models for days
// without asking again. Another address leaves those old copies behind.
export const currentAddress = (url: string) =>
  url.startsWith("/art/") ? `${url}?v=2` : url;
// The copy phones walk by, made by tools/lighten.mjs. Works uploaded through the
// panel do not have one.
export const lightAddress = (url: string) =>
  /^\/art\/.+\.glb$/.test(url) ? url.replace(/\.glb$/, ".leve.glb") : null;
// Less to keep in memory and to draw, for a model seen from a few steps away.
function lighten(model: THREE.Object3D) {
  const quality = qualityFor(preferences.get().light);
  const { texture, anisotropy } = DETAIL[quality];
  const plain = new Map<THREE.Material, THREE.Material>();
  const matte = (material: THREE.Material) => {
    if (!(material instanceof THREE.MeshStandardMaterial)) return material;
    const made =
      plain.get(material) ??
      new THREE.MeshLambertMaterial({
        color: material.color,
        map: material.map,
        vertexColors: material.vertexColors,
        side: material.side,
        transparent: material.transparent,
        opacity: material.opacity,
        alphaTest: material.alphaTest,
        depthWrite: material.depthWrite,
      });
    if (!plain.has(material)) {
      plain.set(material, made);
      for (const unused of texturesOf(material))
        if (unused !== material.map) unused.dispose();
      material.dispose();
    }
    return made;
  };
  model.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    if (quality === "light")
      node.material = Array.isArray(node.material)
        ? node.material.map(matte)
        : matte(node.material);
    for (const material of [node.material].flat())
      for (const map of texturesOf(material)) {
        shrinkTexture(map, texture);
        map.anisotropy = anisotropy;
      }
  });
}
export default function ImportedGLB({
  url,
  baseHeight = 1.04,
  format = "glb",
  rotation = [0, 0, 0],
  scale = 1,
  centered = false,
  original = false,
  onReady,
}: {
  url: string;
  format?: ModelFormat;
  baseHeight?: number;
  rotation?: Vector3;
  scale?: number;
  // Its middle at the origin, instead of standing on its base.
  centered?: boolean;
  // To be seen up close: the file as it is, at once.
  original?: boolean;
  onReady?: () => void;
}) {
  const [model, setModel] = useState<THREE.Object3D | null>(null);
  const [failed, setFailed] = useState(false);
  const { gl, scene, camera } = useThree();
  useEffect(() => {
    let mounted = true;
    let owned: THREE.Object3D | undefined;
    setModel(null);
    setFailed(false);
    const loaded = (loadedModel: THREE.Object3D) => {
      if (!mounted) {
        disposeModel(loadedModel);
        return;
      }
      owned = loadedModel;
      if (original) return setModel(loadedModel);
      lighten(loadedModel);
      // Ready to be drawn before it appears, so that nobody's step is held.
      const prepared = gl.compileAsync(loadedModel, camera, scene);
      const show = () => {
        if (mounted) setModel(loadedModel);
      };
      return prepared
        .then(() => sendPictures(gl, loadedModel, () => mounted))
        .then(show, show);
    };
    const failed = () => {
      if (mounted) setFailed(true);
    };
    const load = async () => {
      if (format === "stl") {
        const geometry = await new STLLoader().loadAsync(url);
        geometry.computeVertexNormals();
        return new THREE.Group().add(
          new THREE.Mesh(
            geometry,
            new THREE.MeshStandardMaterial({
              color: "#b67f5c",
              roughness: 0.65,
            }),
          ),
        );
      }
      if (format === "obj") return new OBJLoader().loadAsync(url);
      // Uploaded models are stored with Meshopt compression.
      const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
      const light = isPhone && !original ? lightAddress(url) : null;
      const whole = () => loader.loadAsync(currentAddress(url));
      const gltf = await (light
        ? loader.loadAsync(light).catch(whole)
        : whole());
      return gltf.scene;
    };
    const job = async () => {
      if (!mounted) return;
      try {
        await loaded(await load());
      } catch {
        failed();
      }
    };
    const { together } = DETAIL[qualityFor(preferences.get().light)];
    const giveUp = original ? void job() : takeTurn(job, together);
    return () => {
      mounted = false;
      giveUp?.();
      if (owned) disposeModel(owned);
    };
  }, [url, format, original, gl, scene, camera]);
  // Orientation changes only re-fit the loaded model; nothing is downloaded.
  const [rx, ry, rz] = rotation;
  const fitted = useMemo(
    () => (model ? fitModel(model, [rx, ry, rz]) : null),
    [model, rx, ry, rz],
  );
  useEffect(() => {
    if (fitted) onReady?.();
  }, [fitted, onReady]);
  if (failed) throw new Error("Falha ao carregar GLB.");
  const size = fitted ? (fitted.userData.fit as number) * scale : 1;
  return fitted ? (
    <primitive
      object={fitted}
      position={[
        0,
        centered ? (-fitted.userData.height * size) / 2 : baseHeight,
        0,
      ]}
      scale={size}
      dispose={null}
    />
  ) : (
    <mesh position={[0, centered ? 0 : baseHeight + 0.5, 0]}>
      <icosahedronGeometry args={[0.43, 1]} />
      <Surface color="#a6a69c" wireframe />
    </mesh>
  );
}
