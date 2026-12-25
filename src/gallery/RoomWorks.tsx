import { Suspense } from "react";
import { Html } from "@react-three/drei";
import type { Artwork, ExhibitionRoom } from "../domain/entities";
import AssetBoundary from "./AssetBoundary";
import Painting from "./Painting";
import Sculpture from "./Sculpture";
import VideoArtwork from "./VideoArtwork";
// The works of one room, where their placements say: the editor passes them as
// stored, the museum already moved to its floor plan.
export default function RoomWorks({
  room,
  works,
  enabled,
  onSelect,
  onVideoFocus,
}: {
  room: ExhibitionRoom;
  works: Artwork[];
  enabled: boolean;
  onSelect: (art: Artwork) => void;
  onVideoFocus: (art: Artwork, focused: boolean) => void;
}) {
  return (
    <>
      {works.map((a) => (
        <AssetBoundary
          key={a.id + ":" + (a.image || a.modelUrl || "")}
          position={a.placement.position}
        >
          <Suspense
            fallback={
              <Html position={a.placement.position}>
                <span>Carregando…</span>
              </Html>
            }
          >
            {a.type === "video" && a.videoUrl ? (
              <VideoArtwork
                art={a}
                onVideoFocus={onVideoFocus}
                enabled={enabled}
                onSelect={onSelect}
              />
            ) : a.type === "image" && a.image ? (
              <Painting
                art={a}
                onSelect={onSelect}
                densityScale={Math.min(1, 3 / (room.wallSlots ?? 3))}
              />
            ) : (
              <Sculpture art={a} onClick={() => onSelect(a)} />
            )}
          </Suspense>
        </AssetBoundary>
      ))}
    </>
  );
}
