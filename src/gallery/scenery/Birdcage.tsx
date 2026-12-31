import { Suspense, useEffect, useMemo } from "react";
import { Line } from "@react-three/drei";
import type { Cage } from "../../domain/cage";
import type { Artwork } from "../../domain/entities";
import { albumOf } from "../../shared/artworkPhotos";
import { ModelBoundary } from "../BakedSpace";
import AnimatedFigure from "./AnimatedFigure";
import { cageGeometry } from "./cageGeometry";
import Surface from "../Surface";
import { Print } from "./PhotoWall";
// The cage and who is in it. Call inside a group at the room's centre.
export default function Birdcage({
  cage,
  active,
  onSelect,
  works,
}: {
  cage: Cage;
  works: Artwork[];
  onSelect?: (work: Artwork) => void;
  // The visitor is in the room.
  active: boolean;
}) {
  const geometry = useMemo(() => cageGeometry(cage), [cage]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const work = works.find((w) => w.id === cage.prints?.work);
  return (
    <group position={[cage.x, 0, cage.z]}>
      <mesh geometry={geometry} castShadow receiveShadow>
        <Surface vertexColors metalness={0.35} roughness={0.42} />
      </mesh>
      {cage.figure && (
        <group position={[0, cage.floor, 0]}>
          <AnimatedFigure {...cage.figure} active={active} />
        </group>
      )}
      {cage.prints && (
        <Prints
          {...cage.prints}
          top={cage.top}
          onOpen={
            work && onSelect
              ? () => {
                  onSelect(work);
                }
              : undefined
          }
        />
      )}
    </group>
  );
}
// Photographs in the cage, each hung from where the bars meet.
function Prints({
  work,
  photos,
  top,
  onOpen,
}: NonNullable<Cage["prints"]> & { top: number; onOpen?: () => void }) {
  const album = albumOf(work);
  return photos.map(({ photo, x, y, z, yaw, height }) => (
    <group key={photo}>
      <Line
        points={[
          [x, y + height / 2, z],
          [0, top, 0],
        ]}
        color="#8a6f5c"
        lineWidth={1.2}
      />
      <group
        position={[x, y, z]}
        onClick={(e) => {
          if (!onOpen || e.delta > 4) return;
          e.stopPropagation();
          onOpen();
        }}
      >
        {[0, Math.PI].map((side) => (
          <group key={side} rotation={[0, yaw + side, 0]}>
            <group position={[0, 0, 0.003]}>
              <ModelBoundary fallback={null}>
                <Suspense fallback={null}>
                  <Print
                    src={album!.photos[photo - 1].src.replace(
                      /\.webp$/,
                      "-parede.webp",
                    )}
                    width={(height * 2) / 3}
                    height={height}
                  />
                </Suspense>
              </ModelBoundary>
            </group>
          </group>
        ))}
      </group>
    </group>
  ));
}
