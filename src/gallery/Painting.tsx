import { fitImage } from "./imageDimensions";
import { Text, useTexture } from "@react-three/drei";
import * as THREE from "three";
import type { Artwork } from "../domain/entities";
export default function Painting({
  art,
  onSelect,
  densityScale = 1,
  titled = true,
}: {
  densityScale?: number;
  // Its title underneath; some rooms have labels of their own.
  titled?: boolean;
  art: Artwork;
  onSelect: (a: Artwork) => void;
}) {
  const texture = useTexture(art.image!);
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
        <boxGeometry args={[2.03, 2.52, 0.13]} />
        <meshStandardMaterial color="#8c715a" />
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
