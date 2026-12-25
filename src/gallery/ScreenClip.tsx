import { useEffect, useState, useSyncExternalStore } from "react";
import * as THREE from "three";
import CLIP_FILE from "../assets/em-cartaz.mp4";
import { mediaPlayback } from "../shared/mediaPlayback";
import { preferences } from "../shared/preferences";
// A short clip played over and over, silent until the visitor turns the sound
// on.
export const CLIP = {
  credit:
    "Trecho de “Emaranhados Psíquicos”, de Linscker Marim.\nImagens: Vitor Costa. Trilha sonora: Alma Miranda.",
};
// Those who asked the browser to save data keep the images.
const savesData = () =>
  (navigator as { connection?: { saveData?: boolean } }).connection
    ?.saveData === true;
const gestures = ["click", "keydown"] as const;
export default function ScreenClip({
  width,
  height,
  playing,
}: {
  width: number;
  height: number;
  playing: boolean;
}) {
  const [texture, setTexture] = useState<THREE.VideoTexture | null>(null);
  const [started, setStarted] = useState(false);
  // Any other video or narration the visitor plays comes first.
  const busy =
    useSyncExternalStore(mediaPlayback.subscribe, mediaPlayback.current) !==
    null;
  useEffect(() => {
    const video = document.createElement("video");
    Object.assign(video, {
      muted: true,
      loop: true,
      playsInline: true,
    });
    video.addEventListener("playing", () => setStarted(true), { once: true });
    const own = new THREE.VideoTexture(video);
    own.colorSpace = THREE.SRGBColorSpace;
    setTexture(own);
    return () => {
      video.pause();
      video.removeAttribute("src");
      video.load();
      own.dispose();
    };
  }, []);
  useEffect(() => {
    const video = texture?.image as HTMLVideoElement | undefined;
    if (!video || !playing || busy || savesData()) return;
    // Only asked for once someone is here to watch it.
    if (!video.src) video.src = CLIP_FILE;
    const play = () => {
      if (document.hidden) return video.pause();
      video.muted = !preferences.get().sound;
      video.play().catch((error: DOMException) => {
        // Sound left on in an earlier visit waits for the first click or key.
        if (error.name !== "NotAllowedError" || video.muted) return;
        video.muted = true;
        video.play().catch(() => {}); // The images stay.
        gestures.forEach((name) =>
          document.addEventListener(name, play, { once: true }),
        );
      });
    };
    play();
    // Right in the click that turns the sound on, as phones require.
    const unsubscribe = preferences.subscribe(play);
    document.addEventListener("visibilitychange", play);
    return () => {
      unsubscribe();
      document.removeEventListener("visibilitychange", play);
      gestures.forEach((name) => document.removeEventListener(name, play));
      video.pause();
    };
  }, [texture, playing, busy]);
  return (
    texture &&
    started && (
      <mesh position={[0, 0, 0.012]}>
        <planeGeometry args={[width, height]} />
        <meshBasicMaterial map={texture} toneMapped={false} />
      </mesh>
    )
  );
}
