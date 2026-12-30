import { fitImage } from "./imageDimensions";
import { Text, useTexture } from "@react-three/drei";
import { useMemo } from "react";
import * as THREE from "three";
import type { Artwork } from "../domain/entities";
import { preferences } from "../shared/preferences";
import { DETAIL, qualityFor } from "../shared/quality";
import { shrinkTexture } from "./textures";
import Surface from "./Surface";
export default function Painting({
  art,
  onSelect,
  densityScale = 1,
  titled = true,
}: {
  densityScale?: number;
  // Framed, with its title underneath; rooms with a set hang works bare and
  // have labels of their own.
  titled?: boolean;
  art: Artwork;
  onSelect: (a: Artwork) => void;
}) {
  const texture = useTexture(art.image!);
  // Before it is drawn for the first time.
  useMemo(
    () =>
      shrinkTexture(
        texture,
        DETAIL[qualityFor(preferences.get().light)].texture,
      ),
    [texture],
  );
  // three types `image` as unknown; textures from useTexture hold an image.
  const { width, height } = fitImage(texture.image as HTMLImageElement);
  return (
    <group
      position={art.placement.position}
      rotation={art.placement.rotation}
      scale={Math.min(...art.placement.scale) * densityScale}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(art);
      }}
    >
      <mesh position={[0, 0, -0.075]} castShadow>
        <boxGeometry
          args={
            titled
              ? [2.03, 2.52, 0.13]
              : [Math.abs(width) + 0.04, Math.abs(height) + 0.04, 0.13]
          }
        />
        <Surface color={titled ? "#8c715a" : "#f6e4e4"} />
      </mesh>
      <mesh position={[0, 0, 0.025]}>
        <planeGeometry args={[width, height]} />
        <meshBasicMaterial
          map={texture}
          transparent
          side={THREE.DoubleSide}
          toneMapped={false}
        />
      </mesh>
      {titled && (
        <Text
          fontSize={0.11}
          position={[0, -1.48, 0.09]}
          color="#413d37"
          maxWidth={2}
        >
          {art.title}
        </Text>
      )}
    </group>
  );
}
