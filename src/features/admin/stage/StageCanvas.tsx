import { useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { Line, OrbitControls, TransformControls } from "@react-three/drei";
import * as THREE from "three";
import type {
  Artwork,
  ExhibitionRoom,
  MediaType,
  RoomLight,
} from "../../../domain/entities";
import { ROOM_DEPTH } from "../../../domain/constants";
import { roomSlots, slotSupports } from "../../../domain/slots";
import RoomLights from "../../../gallery/RoomLights";
import RoomShell from "../../../gallery/RoomShell";
import RoomWorks from "../../../gallery/RoomWorks";
import RoomSet from "../../../gallery/scenery/RoomSet";
import SceneLighting from "../../../gallery/SceneLighting";
import type { StageLayout } from "./useStageLayout";
export type GizmoMode = "translate" | "rotate" | "scale";
const noop = () => {};
// A light as the editor shows it: a small bulb (and the spot's aim line).
function LightMarker({
  light,
  selected,
  onSelect,
}: {
  light: RoomLight;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <>
      <mesh
        position={light.position}
        onClick={(e) => {
          e.stopPropagation();
          onSelect();
        }}
      >
        <sphereGeometry args={[selected ? 0.2 : 0.14, 16, 16]} />
        <meshBasicMaterial color={selected ? "#c0392b" : light.color} />
      </mesh>
      {light.kind === "spot" && light.target && (
        <Line
          points={[light.position, light.target]}
          color={selected ? "#c0392b" : "#8a7f73"}
          dashed
          dashSize={0.15}
          gapSize={0.1}
        />
      )}
    </>
  );
}
// The room in 3D, seen from outside, where works and lights are picked and
// moved. Everything here can also be done from the panel.
export default function StageCanvas({
  room,
  works,
  stage,
  mediaTypes,
  mode,
  advanced,
}: {
  room: ExhibitionRoom;
  works: Artwork[];
  stage: StageLayout;
  mediaTypes: Record<string, MediaType>;
  mode: GizmoMode;
  advanced: boolean;
}) {
  const { layout, selection, select } = stage;
  const helper = useRef<THREE.Group>(null);
  const [dragging, setDragging] = useState(false);
  const centre = -room.order * ROOM_DEPTH;
  // Narrow screens see less of the room sideways: start farther away.
  const [far] = useState(
    () => typeof window !== "undefined" && window.innerWidth < 700,
  );
  const shown = { ...room, lights: layout.lights, ambience: layout.ambience };
  const placed = works.map((art) => {
    const placement = layout.placements.find((p) => p.id === art.placement.id);
    return placement
      ? { ...art, placement: { ...art.placement, ...placement } }
      : art;
  });
  const work =
    selection?.kind === "work"
      ? layout.placements.find((p) => p.id === selection.id)
      : undefined;
  const light =
    selection?.kind === "light"
      ? layout.lights.find((l) => l.id === selection.id)
      : undefined;
  const type = work ? mediaTypes[work.id] : undefined;
  const onWall = type === "image" || type === "video";
  // Simple mode hides the moves that rarely make sense: a framed work slides
  // along its wall, an object along the floor.
  const axes =
    advanced || mode !== "translate"
      ? { x: true, y: true, z: true }
      : work
        ? onWall
          ? { x: false, y: true, z: true }
          : { x: true, y: false, z: true }
        : { x: true, y: true, z: true };
  const onGizmoChange = () => {
    const object = helper.current;
    if (!object) return;
    const position = object.position.toArray() as [number, number, number];
    if (work) {
      stage.updatePlacement(
        work.id,
        mode === "rotate"
          ? {
              rotation: object.rotation.toArray().slice(0, 3) as [
                number,
                number,
                number,
              ],
            }
          : mode === "scale"
            ? {
                scale: [object.scale.x, object.scale.x, object.scale.x],
              }
            : { position },
        true,
      );
    } else if (light) {
      stage.updateLight(light.id, { position }, true);
    }
  };
  const target = work ?? light;
  return (
    <Canvas
      shadows
      dpr={[1, 1.5]}
      camera={{
        fov: 50,
        near: 0.1,
        far: 80,
        position: far ? [0, 15, centre + 20] : [0, 9, centre + 13],
      }}
      onPointerMissed={() => {
        if (!dragging) select(null);
      }}
    >
      <color attach="background" args={["#cfc9bf"]} />
      <SceneLighting level={layout.ambience.ambient} />
      <OrbitControls
        makeDefault
        target={[0, 1.2, centre]}
        maxPolarAngle={Math.PI / 2.05}
        minDistance={3}
        maxDistance={30}
      />
      <group position={[0, 0, centre]}>
        <RoomShell room={shown} inMuseum={false} />
        <RoomSet
          room={shown}
          works={placed}
          origin={{ x: 0, z: centre }}
          inMuseum={false}
        />
        <RoomLights room={shown} />
        {layout.lights.map((l) => (
          <LightMarker
            key={l.id}
            light={l}
            selected={light?.id === l.id}
            onSelect={() => select({ kind: "light", id: l.id })}
          />
        ))}
        {light && <group ref={helper} position={light.position} />}
      </group>
      <RoomWorks
        room={room}
        works={placed}
        enabled={false}
        onSelect={(art) => select({ kind: "work", id: art.placement.id })}
        onVideoFocus={noop}
      />
      {work && (
        <group
          ref={helper}
          position={work.position}
          rotation={work.rotation}
          scale={work.scale[0]}
        />
      )}
      {/* Simple mode: suggested positions for the selected work. */}
      {work &&
        !advanced &&
        roomSlots(room)
          .filter((slot) => type && slotSupports(slot, type))
          .map((slot) => (
            <mesh
              key={slot.id}
              position={slot.position}
              rotation={slot.rotation}
              onClick={(e) => {
                e.stopPropagation();
                stage.moveToSlot(work.id, slot.id);
              }}
            >
              {slot.type === "image" ? (
                <planeGeometry args={[0.5, 0.5]} />
              ) : (
                <ringGeometry args={[0.35, 0.5, 32]} />
              )}
              <meshBasicMaterial
                color={slot.id === work.slotId ? "#c0392b" : "#2c6e8f"}
                transparent
                opacity={0.65}
                side={THREE.DoubleSide}
              />
            </mesh>
          ))}
      {target && (
        <TransformControls
          object={helper as React.RefObject<THREE.Object3D>}
          mode={light ? "translate" : mode}
          showX={axes.x}
          showY={axes.y}
          showZ={axes.z}
          onMouseDown={() => {
            setDragging(true);
            stage.begin();
          }}
          onMouseUp={() => setTimeout(() => setDragging(false), 0)}
          onObjectChange={onGizmoChange}
        />
      )}
    </Canvas>
  );
}
