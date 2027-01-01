import { Suspense, useMemo } from "react";
import * as THREE from "three";
import { RoundedBox, Text } from "@react-three/drei";
import type { Artwork } from "../../domain/entities";
import type { PhotoWall as Layout, WallPhoto } from "../../domain/photoWall";
import { albumOf } from "../../shared/artworkPhotos";
import { preferences } from "../../shared/preferences";
import { DETAIL, qualityFor } from "../../shared/quality";
import { ModelBoundary } from "../BakedSpace";
import { shrinkTexture } from "../textures";
import Surface from "../Surface";
import { usePicture } from "../usePicture";
import Garden from "./Garden";
// The colours of the photographs: leaves, backdrop and petals.
const LEAF = "#17593a";
const SUN = "#f4cb2e";
const PETAL = "#fffdf6";
// One photograph, printed to the edges.
function Print({
  src,
  width,
  height,
}: Record<"src", string> & { width: number; height: number }) {
  const texture = usePicture(src);
  useMemo(
    () =>
      shrinkTexture(
        texture,
        DETAIL[qualityFor(preferences.get().light)].texture,
      ),
    [texture],
  );
  return (
    <mesh>
      <planeGeometry args={[width, height]} />
      <meshBasicMaterial map={texture} toneMapped={false} />
    </mesh>
  );
}
// Large ones deserve the whole file; the others, the copy made for the wall.
const fileOf = (src: string, { height }: WallPhoto) =>
  height > 2 ? src : src.replace(/\.webp$/, "-parede.webp");
// A flower seen from the front, one metre across.
function Flower() {
  return (
    <group>
      {Array.from({ length: 9 }, (_, i) => (
        <group key={i} rotation={[0, 0, (i * Math.PI * 2) / 9]}>
          <mesh position={[0, 0.3, 0.001 * (i % 3)]} scale={[0.42, 1, 1]}>
            <circleGeometry args={[0.22, 24]} />
            <meshBasicMaterial
              color={i % 2 ? PETAL : "#f1eadb"}
              toneMapped={false}
            />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 0, 0.004]}>
        <circleGeometry args={[0.1, 24]} />
        <meshBasicMaterial color={SUN} toneMapped={false} />
      </mesh>
    </group>
  );
}
// The white edge around each photograph.
const FRAME = 0.05;
const LONGEST = 230;
// What fits on the wall: the first sentence. The rest is in the work's sheet.
const opening = (text: string) => {
  const first = text.split(/(?<=[.!?])\s/)[0];
  return first.length > LONGEST
    ? `${first.slice(0, first.lastIndexOf(" ", LONGEST))}…`
    : first;
};
// Large enough to be read from the entrance.
function TitlePanel({
  wall: { panel, x },
  work,
}: {
  wall: Layout;
  work?: Artwork;
}) {
  const { from, end, until, bottom, height } = panel;
  const width = x - from;
  const side = until - end;
  const middle = bottom + height / 2;
  const left = -width / 2 + 0.26;
  return (
    <>
      <group position={[from + width / 2, middle, end]}>
        <mesh>
          <planeGeometry args={[width, height]} />
          <meshBasicMaterial color={LEAF} toneMapped={false} />
        </mesh>
        {work && (
          <group position={[left, 0, 0.01]}>
            <Text
              anchorX="left"
              anchorY="top"
              position={[-0.03, 1.5, 0]}
              fontSize={0.78}
              maxWidth={width - 0.4}
              color={SUN}
            >
              {work.title}
            </Text>
            <mesh position={[0.35, 0.42, 0]}>
              <planeGeometry args={[0.7, 0.03]} />
              <meshBasicMaterial color={SUN} toneMapped={false} />
            </mesh>
            <Text
              anchorX="left"
              anchorY="top"
              position={[0, 0.27, 0]}
              fontSize={0.17}
              lineHeight={1.4}
              color={PETAL}
            >
              {`${work.author}\n${[work.kind, work.year].filter(Boolean).join(" · ")}`}
            </Text>
            <Text
              anchorX="left"
              anchorY="top"
              position={[0, -0.36, 0]}
              fontSize={0.118}
              lineHeight={1.45}
              maxWidth={width - 0.5}
              color={PETAL}
            >
              {opening(work.description)}
            </Text>
            <Text
              anchorX="left"
              anchorY="bottom"
              position={[0, -1.56, 0]}
              fontSize={0.12}
              color={SUN}
            >
              Toque para saber mais
            </Text>
          </group>
        )}
      </group>
      <group
        position={[x, middle, end + side / 2]}
        rotation={[0, -Math.PI / 2, 0]}
      >
        <mesh>
          <planeGeometry args={[side, height]} />
          <meshBasicMaterial color={LEAF} toneMapped={false} />
        </mesh>
        <group position={[0, 0.1, 0.006]} scale={1.3}>
          <Flower />
        </group>
      </group>
    </>
  );
}
// On the floor, as if they had fallen from the photographs: where each one is,
// how it is turned and its size.
const FALLEN = [
  [4.3, -2.9, 0.4, 1],
  [3.7, -2.2, 2.1, 0.8],
  [4.5, -1.5, 1.2, 1.1],
  [3.2, -1.1, 3.3, 0.7],
  [4.1, -0.3, 5.1, 0.9],
  [4.5, 0.6, 0.2, 1],
  [3.5, 0.9, 4.2, 0.8],
  [2.6, 0.2, 2.7, 0.7],
  [4.2, 1.8, 1.7, 1.1],
  [3.8, 2.7, 3.9, 0.8],
  [4.5, 3.4, 0.9, 1],
  [2.9, 2.1, 5.6, 0.7],
];
// A rug in the shape of a flower.
const RUG = new THREE.Shape(
  Array.from({ length: 128 }, (_, i) => {
    const turn = (i * Math.PI * 2) / 128;
    const away = 1.5 + 0.45 * Math.sqrt(Math.abs(Math.cos(turn * 4)));
    return new THREE.Vector2(Math.cos(turn) * away, Math.sin(turn) * away);
  }),
);
function Bench({ bench: { x, z, width, depth } }: { bench: Layout["bench"] }) {
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0.25, 0.016, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <shapeGeometry args={[RUG, 1]} />
        <Surface color={PETAL} roughness={1} />
      </mesh>
      {/* Its shade on the rug. */}
      <mesh
        position={[0, 0.02, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        scale={[width * 0.72, depth * 0.56, 1]}
      >
        <circleGeometry args={[1, 40]} />
        <meshBasicMaterial color="#4a4636" transparent opacity={0.28} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[0, 0.15, side * (depth / 2 - 0.35)]}>
          <boxGeometry args={[width - 0.14, 0.3, 0.08]} />
          <Surface color="#8a5f3c" roughness={0.7} />
        </mesh>
      ))}
      <mesh position={[0, 0.305, 0]}>
        <boxGeometry args={[width - 0.04, 0.05, depth - 0.06]} />
        <Surface color="#9c6d46" roughness={0.7} />
      </mesh>
      {[-1, 0, 1].map((n) => (
        <RoundedBox
          key={n}
          args={[width, 0.15, depth / 3 - 0.02]}
          radius={0.055}
          smoothness={3}
          position={[0, 0.4, (n * depth) / 3]}
        >
          <Surface color="#7d5cc0" roughness={0.95} />
        </RoundedBox>
      ))}
    </group>
  );
}
export default function PhotoWall({
  wall,
  work,
  alone,
  onSelect,
}: {
  wall: Layout;
  work?: Artwork;
  // Without other works, the whole room is its set.
  alone: boolean;
  onSelect?: (work: Artwork) => void;
}) {
  const album = albumOf(wall.work);
  if (!album) return null;
  const hang = (photo: WallPhoto) => (
    <group key={photo.photo} position={[photo.along, photo.y, 0]}>
      <mesh position={[0, 0, -0.008]}>
        <planeGeometry args={[photo.width + FRAME, photo.height + FRAME]} />
        <meshBasicMaterial color={PETAL} toneMapped={false} />
      </mesh>
      <ModelBoundary fallback={null}>
        <Suspense fallback={null}>
          <Print
            src={fileOf(album.photos[photo.photo - 1].src, photo)}
            width={photo.width}
            height={photo.height}
          />
        </Suspense>
      </ModelBoundary>
    </group>
  );
  return (
    <>
      <group
        onClick={(e) => {
          // Dragging to look around is not a click.
          if (!work || !onSelect || e.delta > 4) return;
          e.stopPropagation();
          onSelect(work);
        }}
      >
        <TitlePanel wall={wall} work={work} />
        <group position={[wall.x, 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
          {wall.photos.map(hang)}
        </group>
        {alone && (
          <group position={[-4.74, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
            {wall.opposite.map(hang)}
          </group>
        )}
      </group>
      <Garden wall={alone} />
      <Bench bench={wall.bench} />
      {FALLEN.map(([x, z, turn, size]) => (
        <mesh
          key={`${x}:${z}`}
          position={[x, 0.014, z]}
          rotation={[-Math.PI / 2, 0, turn]}
          scale={[0.07 * size, 0.15 * size, 1]}
        >
          <circleGeometry args={[1, 18]} />
          <Surface color={PETAL} roughness={0.9} />
        </mesh>
      ))}
    </>
  );
}
