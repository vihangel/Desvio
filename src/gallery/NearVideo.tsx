import { useEffect, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import type { Artwork } from "../domain/entities";
import YouTubeVideo from "../shared/YouTubeVideo";
const PIXELS = 640;
const toward = new THREE.Vector3();
const place = new THREE.Vector3();
const normal = new THREE.Vector3();
const view = new THREE.Vector3();
// A video on a screen of the museum, which plays while the visitor faces it.
// `children` is what the screen shows until then.
export default function NearVideo({
  art,
  width = 1.6,
  enabled,
  onVideoFocus,
  children,
}: {
  art: Artwork;
  width?: number;
  enabled: boolean;
  onVideoFocus: (art: Artwork, focused: boolean) => void;
  children?: React.ReactNode;
}) {
  const [focused, setFocused] = useState(false);
  const [visited, setVisited] = useState(false);
  const [started, setStarted] = useState(false);
  const group = useRef<THREE.Group>(null);
  const state = useRef(false);
  const elapsed = useRef(0);
  const artwork = useRef(art);
  artwork.current = art;
  useEffect(
    () => () => onVideoFocus(artwork.current, false),
    [art.id, onVideoFocus],
  );
  useFrame(({ camera }, delta) => {
    elapsed.current += delta;
    if (elapsed.current < 0.2 || !group.current) return;
    elapsed.current = 0;
    group.current.getWorldPosition(place);
    group.current.getWorldDirection(normal);
    toward.copy(place).sub(camera.position);
    const distance = toward.length();
    toward.normalize();
    const next =
      enabled &&
      distance < 5 &&
      camera.getWorldDirection(view).dot(toward) > 0.94 &&
      -normal.dot(toward) > 0.6;
    if (next === state.current) return;
    state.current = next;
    setFocused(next);
    onVideoFocus(artwork.current, next);
    if (next) setVisited(true);
  });
  return (
    <group ref={group}>
      {/* Hidden while a dialog is open: drei puts Html above everything by
          default, which made the scene player cover the dialog's player. */}
      {visited && enabled && (
        <Html
          transform
          occlude
          zIndexRange={[1, 0]}
          distanceFactor={(width * 400) / PIXELS}
          // Until it plays, if it ever does, the screen shows its picture.
          style={{ pointerEvents: "none", opacity: started ? 1 : 0 }}
        >
          <div className="scene-video-preview" inert style={{ width: PIXELS }}>
            <YouTubeVideo
              url={art.videoUrl!}
              title={art.title}
              active={focused}
              onPlay={() => setStarted(true)}
            />
          </div>
        </Html>
      )}
      {!(visited && enabled && started) && children}
    </group>
  );
}
