import { Component, Suspense, useMemo, type ReactNode } from "react";
import { Text, useGLTF } from "@react-three/drei";
import * as THREE from "three";
import {
  planWalls,
  RECEPTION,
  RECEPTION_SPACE,
  type FloorPlan,
} from "../domain/floorPlan";
import { ABOUT_FACTS, ABOUT_INTRO } from "../shared/aboutMuseum";
import MuseumMap from "./MuseumMap";
import type { VisitorState } from "./types";
import Wall from "./Wall";
// Made by tools/reception/build.py, with the light already in its textures.
const MODEL = "/models/recepcao.glb";
const FURNITURE = ["bench", "planter", "plants"];
const { left, right, front, back, corner, height } = RECEPTION_SPACE;
function ReceptionModel({ plan }: { plan: FloorPlan }) {
  const { scene } = useGLTF(MODEL, false, false);
  const { hall, furniture } = useMemo(() => {
    scene.traverse((node) => {
      // The textures hold final colours: no lights or tone curve on top.
      if (!(node instanceof THREE.Mesh)) return;
      const material = node.material as THREE.MeshBasicMaterial;
      material.toneMapped = false;
      // Keeps the floor sharp when seen at a low angle.
      if (material.map) material.map.anisotropy = 8;
    });
    const parts = (furnished: boolean) =>
      scene.children.filter((c) => FURNITURE.includes(c.name) === furnished);
    return { hall: parts(false), furniture: parts(true) };
  }, [scene]);
  return (
    <>
      {hall.map((part) => (
        <primitive key={part.name} object={part.clone()} />
      ))}
      {plan.furniture.map(({ shift }) => (
        <group key={`${shift.x}:${shift.z}`} position={[shift.x, 0, shift.z]}>
          {furniture.map((part) => (
            <primitive key={part.name} object={part.clone()} />
          ))}
        </group>
      ))}
    </>
  );
}
useGLTF.preload(MODEL, false, false);
// Bare walls and floor while the model loads, or if it never does: the visit
// goes on either way.
function BareReception({ plan }: { plan: FloorPlan }) {
  const walls = planWalls({
    ...plan,
    spaces: plan.spaces.filter((s) => s.id === RECEPTION),
  });
  return (
    <>
      <mesh
        position={[(left + right) / 2, -0.02, (front + back) / 2]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <planeGeometry args={[right - left, front - back]} />
        <meshStandardMaterial color="#d2c7b5" />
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
class ModelBoundary extends Component<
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
// Daylight and a hint of garden outside the glass.
function Outside() {
  const geometry = useMemo(() => {
    const plane = new THREE.PlaneGeometry(1, 1);
    const sky = new THREE.Color("#fbfcfb");
    const ground = new THREE.Color("#c3cdb4");
    const colors = [sky, sky, ground, ground].flatMap((c) => c.toArray());
    plane.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    return plane;
  }, []);
  const daylight = <meshBasicMaterial vertexColors toneMapped={false} />;
  return (
    <>
      <mesh
        geometry={geometry}
        position={[left - 1.6, 3, 13.3]}
        rotation={[0, Math.PI / 2, 0]}
        scale={[15, 7, 1]}
      >
        {daylight}
      </mesh>
      <mesh
        geometry={geometry}
        position={[left - 1, 3, back + 0.05]}
        scale={[2, 7, 1]}
      >
        {daylight}
      </mesh>
      <mesh
        geometry={geometry}
        position={[0, 2, front + 1]}
        rotation={[0, Math.PI, 0]}
        scale={[9, 6, 1]}
      >
        {daylight}
      </mesh>
      <mesh
        position={[0, height + 0.88, back + 0.85]}
        rotation={[Math.PI / 2, 0, 0]}
      >
        <planeGeometry args={[6.8, 1.7]} />
        <meshBasicMaterial color="#fffefa" toneMapped={false} />
      </mesh>
    </>
  );
}
// The plaque under the museum's name, with the opening of the "Sobre" page.
function AboutPlaque({ onOpen }: { onOpen?: () => void }) {
  const ink = "#1c1a18";
  const top = 0.72;
  return (
    <group
      position={[0, 1.635, back + 0.218]}
      onClick={(e) => {
        if (!onOpen || e.delta > 4) return;
        e.stopPropagation();
        onOpen();
      }}
    >
      <mesh visible={false}>
        <planeGeometry args={[4.7, 1.83]} />
      </mesh>
      <Text
        position={[-2.12, top, 0]}
        anchorX="left"
        anchorY="top"
        fontSize={0.12}
        letterSpacing={0.12}
        color="#b3260f"
      >
        SOBRE O MUSEU
      </Text>
      <Text
        position={[-2.12, top - 0.24, 0]}
        anchorX="left"
        anchorY="top"
        fontSize={0.155}
        lineHeight={1.35}
        maxWidth={4.25}
        color={ink}
      >
        {ABOUT_INTRO}
      </Text>
      <mesh position={[0, top - 1.02, 0]}>
        <planeGeometry args={[4.24, 0.008]} />
        <meshBasicMaterial color="#b9b0a3" toneMapped={false} />
      </mesh>
      {ABOUT_FACTS.map(([label, value], i) => (
        <group key={label} position={[-2.12 + i * 1.45, top - 1.1, 0]}>
          <Text
            anchorX="left"
            anchorY="top"
            fontSize={0.07}
            letterSpacing={0.1}
            color="#6b6259"
          >
            {label.toUpperCase()}
          </Text>
          <Text
            position={[0, -0.12, 0]}
            anchorX="left"
            anchorY="top"
            fontSize={0.085}
            lineHeight={1.3}
            maxWidth={1.3}
            color={ink}
          >
            {value}
          </Text>
        </group>
      ))}
    </group>
  );
}
// The museum's fixed entrance hall: name, "Sobre" and map. Artists and
// curators do not edit it; the map follows the rooms they create.
export default function Reception({
  plan,
  visitor,
  onGoTo,
  onAbout,
}: {
  plan: FloorPlan;
  visitor: React.RefObject<VisitorState>;
  onGoTo: (space: string) => void;
  onAbout?: () => void;
}) {
  const bare = <BareReception plan={plan} />;
  const wall = (corner + right) / 2;
  return (
    <>
      <ModelBoundary fallback={bare}>
        <Suspense fallback={bare}>
          <ReceptionModel plan={plan} />
        </Suspense>
      </ModelBoundary>
      <Outside />
      <AboutPlaque onOpen={onAbout} />
      <group
        position={[wall, 0, back + wall - corner]}
        rotation={[0, -Math.PI / 4, 0]}
      >
        <MuseumMap plan={plan} visitor={visitor} onGoTo={onGoTo} />
      </group>
    </>
  );
}
