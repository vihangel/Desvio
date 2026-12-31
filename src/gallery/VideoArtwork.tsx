import { Text } from "@react-three/drei";
import type { Artwork } from "../domain/entities";
import NearVideo from "./NearVideo";
import Surface from "./Surface";
export default function VideoArtwork({
  art,
  enabled,
  onSelect,
  onVideoFocus,
}: {
  onVideoFocus: (art: Artwork, focused: boolean) => void;
  art: Artwork;
  enabled: boolean;
  onSelect: (art: Artwork) => void;
}) {
  return (
    <group
      position={art.placement.position}
      rotation={art.placement.rotation}
      scale={Math.min(...art.placement.scale)}
    >
      <mesh
        position={[0, 0, -0.075]}
        onClick={(e) => {
          e.stopPropagation();
          onSelect(art);
        }}
      >
        <boxGeometry args={[2.1, 1.5, 0.13]} />
        <Surface color="#161616" />
      </mesh>
      <group position={[0, 0, 0.035]}>
        <NearVideo art={art} enabled={enabled} onVideoFocus={onVideoFocus}>
          <Text
            fontSize={0.16}
            maxWidth={1.8}
            textAlign="center"
            color="#fff"
            onClick={() => onSelect(art)}
          >
            Vídeo · aproxime-se de frente
          </Text>
        </NearVideo>
      </group>
      <Text
        position={[0, -1, 0]}
        fontSize={0.11}
        maxWidth={2}
        color="#413d37"
        onClick={() => onSelect(art)}
      >
        {art.title}
      </Text>
    </group>
  );
}
