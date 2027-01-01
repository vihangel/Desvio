import { useEffect, useMemo, useState } from "react";
import { useCursor } from "@react-three/drei";
import * as THREE from "three";
import type { Badge } from "../domain/badges";
import { badgeRatio, drawBadge, ribbonOf } from "./badgeCanvas";
import Surface from "./Surface";
const WIDTH = 0.19;
const HOOK = new THREE.Vector3(0, 1.13, 0.15);
// From behind the neck to the card, on one side.
const strap = (side: number) =>
  new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.07, 1.37, -0.09),
      new THREE.Vector3(side * 0.13, 1.36, 0.01),
      new THREE.Vector3(side * 0.105, 1.28, 0.115),
      HOOK,
    ]),
    16,
    0.011,
    5,
  );
// A badge hanging from the neck of a figure, which opens when touched.
export default function WornBadge({
  badge,
  color,
  onOpen,
}: {
  badge: Badge;
  color: string;
  onOpen?: () => void;
}) {
  const [texture, setTexture] = useState<THREE.Texture | null>(null);
  const [hovered, setHovered] = useState(false);
  useCursor(hovered && !!onOpen);
  const { name, title, look } = badge;
  useEffect(() => {
    let current = true;
    let drawn: THREE.Texture | undefined;
    void drawBadge({ name, title, look }, color).then((canvas) => {
      if (!current) return;
      drawn = new THREE.CanvasTexture(canvas);
      drawn.colorSpace = THREE.SRGBColorSpace;
      drawn.anisotropy = 8;
      setTexture(drawn);
    });
    return () => {
      current = false;
      drawn?.dispose();
      setTexture(null);
    };
  }, [name, title, look, color]);
  const straps = useMemo(() => [strap(-1), strap(1)], []);
  useEffect(() => () => straps.forEach((s) => s.dispose()), [straps]);
  const height = WIDTH * badgeRatio(badge);
  return (
    <group>
      {straps.map((geometry, i) => (
        <mesh key={i} geometry={geometry}>
          <Surface color={ribbonOf(badge)} roughness={0.9} />
        </mesh>
      ))}
      {texture && (
        <mesh
          position={[0, HOOK.y - height / 2, HOOK.z + 0.006]}
          onPointerOver={(e) => {
            e.stopPropagation();
            if (e.pointerType === "mouse") setHovered(true);
          }}
          onPointerOut={() => setHovered(false)}
          onClick={(e) => {
            // Dragging to look around is not a click.
            if (!onOpen || e.delta > 4) return;
            e.stopPropagation();
            onOpen();
          }}
        >
          <planeGeometry args={[WIDTH, height]} />
          <meshBasicMaterial
            map={texture}
            transparent
            side={THREE.DoubleSide}
            toneMapped={false}
          />
        </mesh>
      )}
    </group>
  );
}
