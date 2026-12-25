import {
  Suspense,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { useFrame } from "@react-three/fiber";
import { Text, useCursor, useTexture } from "@react-three/drei";
import * as THREE from "three";
import type { Artwork } from "../domain/entities";
import type { Space } from "../domain/floorPlan";
import { mediaPlayback } from "../shared/mediaPlayback";
import { prefersReducedMotion } from "../shared/motion";
import { preferences, usePreferences } from "../shared/preferences";
import { ModelBoundary } from "./BakedSpace";
// A short clip played over and over, silent until the visitor turns the sound
// on. Until it plays, or if the browser does not let it, the screen shows the
// images of the works.
const CLIP = {
  src: "/video/em-cartaz.mp4",
  credit:
    "Trecho de “Emaranhados Psíquicos”, de Linscker Marim.\nImagens: Vitor Costa. Trilha sonora: Alma Miranda.",
};
const SCREEN = { width: 5.6, height: 3.15 };
const INK = "#1c1a18";
const RED = "#b3260f";
const EACH = 6; // seconds on each image
const FADE = 1.2;
const MOST = 5;
// How visible an image is, `t` seconds into the whole round.
export function slideOpacity(t: number, index: number, count: number) {
  if (count < 2) return 1;
  const round = count * EACH;
  // Seconds from the middle of the time this image has, either way.
  const away = Math.abs(
    ((((t - (index + 0.5) * EACH) % round) + round * 1.5) % round) - round / 2,
  );
  return THREE.MathUtils.clamp((EACH / 2 + FADE / 2 - away) / FADE, 0, 1);
}
function Slides({ images }: { images: string[] }) {
  const textures = useTexture(images);
  const materials = useRef<(THREE.MeshBasicMaterial | null)[]>([]);
  const [still] = useState(prefersReducedMotion);
  const time = useRef(EACH / 2);
  useFrame((_, delta) => {
    if (still) return;
    time.current += Math.min(delta, 0.1);
    materials.current.forEach((material, i) => {
      if (material)
        material.opacity = slideOpacity(time.current, i, images.length);
    });
  });
  return textures.map((texture, i) => {
    const { width, height } = texture.image as HTMLImageElement;
    const scale = Math.min(SCREEN.width / width, SCREEN.height / height);
    return (
      <mesh key={images[i]} position={[0, 0, 0.004 + i * 0.001]}>
        <planeGeometry args={[width * scale, height * scale]} />
        <meshBasicMaterial
          ref={(material) => {
            materials.current[i] = material;
          }}
          map={texture}
          transparent
          opacity={i ? 0 : 1}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
    );
  });
}
const gestures = ["click", "keydown"] as const;
function SoundSwitch() {
  const { sound } = usePreferences();
  const [hovered, setHovered] = useState(false);
  useCursor(hovered);
  return (
    <group
      position={[SCREEN.width / 2, -SCREEN.height / 2 - 0.16, 0]}
      onPointerOver={(e) => {
        e.stopPropagation();
        if (e.pointerType === "mouse") setHovered(true);
      }}
      onPointerOut={() => setHovered(false)}
      onClick={(e) => {
        if (e.delta > 4) return;
        e.stopPropagation();
        preferences.set({ sound: !sound });
      }}
    >
      <mesh position={[-0.55, -0.08, 0]} visible={false}>
        <planeGeometry args={[1.2, 0.42]} />
      </mesh>
      <Text
        anchorX="right"
        anchorY="top"
        fontSize={0.16}
        color={hovered ? INK : RED}
      >
        {sound ? "Desligar som" : "Ligar o som"}
      </Text>
    </group>
  );
}
function Clip({ src, playing }: { src: string; playing: boolean }) {
  const [texture, setTexture] = useState<THREE.VideoTexture | null>(null);
  const [started, setStarted] = useState(false);
  // Any other video or narration the visitor plays comes first.
  const busy =
    useSyncExternalStore(mediaPlayback.subscribe, mediaPlayback.current) !==
    null;
  useEffect(() => {
    const video = document.createElement("video");
    Object.assign(video, { src, muted: true, loop: true, playsInline: true });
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
  }, [src]);
  useEffect(() => {
    const video = texture?.image as HTMLVideoElement | undefined;
    if (!video || !playing || busy) return;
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
        <planeGeometry args={[SCREEN.width, SCREEN.height]} />
        <meshBasicMaterial map={texture} toneMapped={false} />
      </mesh>
    )
  );
}
// The exhibition of the first room, on the wall the reception's benches face.
// It follows the rooms and works the curators publish.
export default function NowShowing({
  space,
  works,
  here,
  onGoTo,
}: {
  space: Space;
  works: Artwork[];
  // The visitor is in the reception.
  here: boolean;
  onGoTo: (space: string) => void;
}) {
  const [hovered, setHovered] = useState(false);
  const [stopped, setStopped] = useState(prefersReducedMotion);
  useCursor(hovered);
  const room = space.room!;
  const images = works
    .flatMap(({ image }) => image ?? [])
    .filter((image, i, all) => all.indexOf(image) === i)
    .slice(0, MOST);
  return (
    <>
      <group position={[-1.85, 2.45, 0]}>
        <mesh position={[0, 0, -0.04]}>
          <boxGeometry
            args={[SCREEN.width + 0.14, SCREEN.height + 0.14, 0.08]}
          />
          <meshBasicMaterial color={INK} toneMapped={false} />
        </mesh>
        <mesh
          position={[0, 0, 0.002]}
          onClick={(e) => {
            // Whoever minds the movement can stop it.
            if (e.delta > 4) return;
            e.stopPropagation();
            setStopped(!stopped);
          }}
        >
          <planeGeometry args={[SCREEN.width, SCREEN.height]} />
          <meshBasicMaterial color="#26221f" toneMapped={false} />
        </mesh>
        {images.length > 0 && (
          <ModelBoundary fallback={null}>
            <Suspense fallback={null}>
              <Slides images={images} />
            </Suspense>
          </ModelBoundary>
        )}
        <Clip src={CLIP.src} playing={here && !stopped} />
        <Text
          position={[-SCREEN.width / 2, -SCREEN.height / 2 - 0.17, 0]}
          anchorX="left"
          anchorY="top"
          fontSize={0.12}
          lineHeight={1.4}
          color="#4c453e"
        >
          {CLIP.credit}
        </Text>
        <SoundSwitch />
      </group>
      <group
        position={[1.45, 3.75, 0.01]}
        onPointerOver={(e) => {
          e.stopPropagation();
          if (e.pointerType === "mouse") setHovered(true);
        }}
        onPointerOut={() => setHovered(false)}
        onClick={(e) => {
          // Dragging to look around is not a click.
          if (e.delta > 4) return;
          e.stopPropagation();
          onGoTo(space.id);
        }}
      >
        <mesh position={[1.6, -1.3, 0]} visible={false}>
          <planeGeometry args={[3.4, 2.8]} />
        </mesh>
        <Text
          anchorX="left"
          anchorY="top"
          fontSize={0.17}
          letterSpacing={0.14}
          color={RED}
        >
          EM CARTAZ
        </Text>
        <Text
          position={[0, -0.4, 0]}
          anchorX="left"
          anchorY="top"
          fontSize={0.42}
          lineHeight={1.12}
          maxWidth={3.3}
          color={INK}
        >
          {room.name}
        </Text>
        <Text
          position={[0, -1.62, 0]}
          anchorX="left"
          anchorY="top"
          fontSize={0.19}
          lineHeight={1.35}
          maxWidth={3.2}
          color="#4c453e"
        >
          {room.subtitle}
        </Text>
        <Text
          position={[0, -2.45, 0]}
          anchorX="left"
          anchorY="top"
          fontSize={0.2}
          color={hovered ? RED : INK}
        >
          {`Entrar na sala ${room.order + 1}  →`}
        </Text>
      </group>
    </>
  );
}
