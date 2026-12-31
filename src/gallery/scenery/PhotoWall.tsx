import { Suspense, useMemo } from "react";
import { Text } from "@react-three/drei";
import type { Artwork } from "../../domain/entities";
import type { PhotoWall as Layout, WallPhoto } from "../../domain/photoWall";
import { albumOf } from "../../shared/artworkPhotos";
import { preferences } from "../../shared/preferences";
import { DETAIL, qualityFor } from "../../shared/quality";
import { ModelBoundary } from "../BakedSpace";
import { shrinkTexture } from "../textures";
import { usePicture } from "../usePicture";
const INK = "#1c1a18";
const SOFT = "#4c453e";
// One photograph, printed to the edges.
export function Print({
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
export default function PhotoWall({
  wall,
  work,
  onSelect,
}: {
  wall: Layout;
  work?: Artwork;
  onSelect?: (work: Artwork) => void;
}) {
  const album = albumOf(wall.work);
  if (!album) return null;
  return (
    <group
      position={[wall.x, 0, 0]}
      rotation={[0, -Math.PI / 2, 0]}
      onClick={(e) => {
        // Dragging to look around is not a click.
        if (!work || !onSelect || e.delta > 4) return;
        e.stopPropagation();
        onSelect(work);
      }}
    >
      {wall.photos.map((photo) => (
        <group key={photo.photo} position={[photo.along, photo.y, 0]}>
          <mesh position={[0, 0, -0.008]}>
            <planeGeometry args={[photo.width, photo.height]} />
            <meshBasicMaterial color="#e3b91f" toneMapped={false} />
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
      ))}
      {work && (
        <group position={[wall.title, 1.95, 0]}>
          <Text anchorX="right" anchorY="bottom" fontSize={0.24} color={INK}>
            {work.title}
          </Text>
          <Text
            anchorX="right"
            anchorY="top"
            position={[0, -0.05, 0]}
            fontSize={0.075}
            lineHeight={1.5}
            textAlign="right"
            color={SOFT}
          >
            {`${work.author}\n${work.kind}`}
          </Text>
        </group>
      )}
    </group>
  );
}
