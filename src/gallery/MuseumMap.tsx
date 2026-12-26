import { useMemo, useRef } from "react";
import { Line, Text } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import {
  mapMark,
  markedSpaces,
  planBounds,
  planRoutes,
  spaceAt,
  planWalls,
  SHOP_COLOR,
  SHOP_OUTLINE,
  spaceColor,
  type FloorPlan,
  type Space,
  type FloorPoint,
} from "../domain/floorPlan";
import type { VisitorState } from "./types";
// The board on the reception's slanted wall: 3.9 × 2.6 m, 2.05 m up.
const LEFT = -1.75;
const TOP = 1.12;
const DRAWING = { top: 0.72, bottom: -1.05, width: 1.75 };
const INK = "#1c1a18";
const RED = "#e0311a";
const ignorePointer = () => null;
const flat = (color: string) => (
  <meshBasicMaterial color={color} toneMapped={false} />
);
// Tip at the origin, where the visitor stands.
const pin = (() => {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(0.052, 0.088);
  shape.absarc(0, 0.12, 0.062, -0.55, Math.PI + 0.55, false);
  shape.lineTo(0, 0);
  shape.holes.push(new THREE.Path().absarc(0, 0.12, 0.024, 0, Math.PI * 2));
  return shape;
})();
const arrowHead = new THREE.Shape([
  new THREE.Vector2(0.034, 0),
  new THREE.Vector2(-0.022, 0.028),
  new THREE.Vector2(-0.022, -0.028),
]);
// The museum's floor plan, drawn from the rooms that exist, with a pin where
// the visitor is. Rooms and names take the visitor there.
export default function MuseumMap({
  plan,
  visitor,
  onGoTo,
}: {
  plan: FloorPlan;
  visitor: React.RefObject<VisitorState>;
  onGoTo: (space: string) => void;
}) {
  const marker = useRef<THREE.Group>(null);
  const drawing = useMemo(() => {
    const { minX, maxX, minZ, maxZ } = planBounds(plan);
    const scale = Math.min(
      DRAWING.width / (maxX - minX),
      (DRAWING.top - DRAWING.bottom) / (maxZ - minZ),
    );
    // Up on the map is further into the museum.
    const at = ({ x, z }: FloorPoint): [number, number] => [
      LEFT + (x - minX) * scale,
      DRAWING.top - (z - minZ) * scale,
    ];
    const point = (p: FloorPoint, layer: number): [number, number, number] => [
      ...at(p),
      layer,
    ];
    const routes = planRoutes(plan);
    return {
      at,
      scale,
      width: (maxX - minX) * scale,
      shapes: plan.spaces.map((space) => ({
        space,
        shape: new THREE.Shape(
          space.outline.map((p) => new THREE.Vector2(...at(p))),
        ),
      })),
      shop: new THREE.Shape(
        SHOP_OUTLINE.map((p) => new THREE.Vector2(...at(p))),
      ),
      walls: planWalls(plan).flatMap(([a, b]) => [
        point(a, 0.008),
        point(b, 0.008),
      ]),
      routes: routes.map((route) => route.map((p) => point(p, 0.006))),
      arrows: routes.flatMap((route) =>
        route.slice(1).flatMap((p, i) => {
          const [ax, ay] = at(route[i]);
          const [bx, by] = at(p);
          // Not on the short turns, where they would run into each other.
          if (Math.hypot(bx - ax, by - ay) < 0.1) return [];
          return {
            position: [(ax + bx) / 2, (ay + by) / 2, 0.007] as const,
            angle: Math.atan2(by - ay, bx - ax),
          };
        }),
      ),
    };
  }, [plan]);
  const { at } = drawing;
  const walled = (space: Space) =>
    plan.partitions.some((wall) => spaceAt(plan, wall) === space);
  useFrame(() => {
    const [x, y] = at(visitor.current);
    marker.current?.position.set(x, y, 0.012);
  });
  const places = markedSpaces(plan);
  const go =
    (id: string) => (e: { delta: number; stopPropagation(): void }) => {
      // Dragging to look around is not a click.
      if (e.delta > 4) return;
      e.stopPropagation();
      onGoTo(id);
    };
  const list = LEFT + drawing.width + 0.3;
  const listWidth = 1.78 - list;
  const row = Math.min(
    0.36,
    (DRAWING.top - DRAWING.bottom - 0.42) / places.length,
  );
  const size = Math.min(0.12, row * 0.4);
  return (
    <group position={[0, 2.05, 0.078]}>
      <Text
        position={[LEFT, TOP, 0]}
        anchorX="left"
        anchorY="top"
        fontSize={0.17}
        letterSpacing={0.03}
        color={INK}
      >
        MAPA DO MUSEU
      </Text>
      <Text
        position={[1.78, TOP - 0.05, 0]}
        anchorX="right"
        anchorY="top"
        fontSize={0.085}
        letterSpacing={0.14}
        color="#6b6259"
      >
        ORIENTAÇÃO
      </Text>
      {drawing.shapes.map(({ space, shape }) => (
        <group key={space.id}>
          <mesh position={[0, 0, 0.004]} onClick={go(space.id)}>
            <shapeGeometry args={[shape]} />
            {flat(spaceColor(space))}
          </mesh>
          {/* Beside the route, which runs through the middle of the rooms, or
              along the left of one with a wall in front of its entrance. */}
          {mapMark(space) && (
            <Text
              position={[
                ...at({
                  x:
                    space.x +
                    (space.kind === "library" ? 0 : walled(space) ? 1 : -2.9),
                  z: space.z - (walled(space) ? 1.6 : 0),
                }),
                0.01,
              ]}
              fontSize={Math.min(0.16, 5 * drawing.scale)}
              color={INK}
              raycast={ignorePointer}
            >
              {mapMark(space)}
            </Text>
          )}
        </group>
      ))}
      <mesh position={[0, 0, 0.004]}>
        <shapeGeometry args={[drawing.shop]} />
        {flat(SHOP_COLOR)}
      </mesh>
      {drawing.routes.map((points, i) => (
        <Line
          key={i}
          points={points}
          color={RED}
          worldUnits
          lineWidth={0.012}
          dashed
          dashSize={0.035}
          gapSize={0.025}
          toneMapped={false}
          raycast={ignorePointer}
        />
      ))}
      {drawing.arrows.map(({ position, angle }, i) => (
        <mesh
          key={i}
          position={position}
          rotation={[0, 0, angle]}
          raycast={ignorePointer}
        >
          <shapeGeometry args={[arrowHead]} />
          {flat(RED)}
        </mesh>
      ))}
      <Line
        points={drawing.walls}
        segments
        color={INK}
        worldUnits
        lineWidth={0.018}
        toneMapped={false}
        raycast={ignorePointer}
      />
      {places.map((space, i) => (
        <group
          key={space.id}
          position={[list, DRAWING.top - i * row, 0]}
          onClick={go(space.id)}
        >
          <mesh position={[listWidth / 2, -row / 2, 0]} visible={false}>
            <planeGeometry args={[listWidth, row]} />
          </mesh>
          <Text
            anchorX="left"
            anchorY="top"
            fontSize={size}
            color={INK}
            maxWidth={listWidth}
            whiteSpace="nowrap"
          >
            {`${mapMark(space)}   ${space.name}`}
          </Text>
          <Text
            position={[size * 1.55, -size * 1.4, 0]}
            anchorX="left"
            anchorY="top"
            fontSize={size * 0.66}
            maxWidth={listWidth - size * 1.55}
            color="#6b6259"
          >
            {space.room?.subtitle ?? ""}
          </Text>
        </group>
      ))}
      <group position={[list + 0.05, DRAWING.bottom, 0.004]}>
        <mesh>
          <shapeGeometry args={[pin]} />
          {flat(RED)}
        </mesh>
        <Text
          position={[0.13, 0.09, 0]}
          anchorX="left"
          fontSize={0.085}
          letterSpacing={0.05}
          color="#b3260f"
        >
          VOCÊ ESTÁ AQUI
        </Text>
      </group>
      <group ref={marker}>
        <mesh raycast={ignorePointer}>
          <shapeGeometry args={[pin]} />
          {flat(RED)}
        </mesh>
      </group>
    </group>
  );
}
