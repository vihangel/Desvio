import { Canvas, useThree } from "@react-three/fiber";
import { Suspense, useCallback, useEffect, useState } from "react";
import { DETAIL, qualityFor } from "../shared/quality";
import { preferences } from "../shared/preferences";
import Scene, { type SceneProps } from "./Scene";
function ResponsiveCamera() {
  const { camera, size } = useThree();
  useEffect(() => {
    if ("fov" in camera) {
      camera.fov =
        (2 *
          Math.atan(
            Math.tan((50 * Math.PI) / 360) /
              Math.min(1, size.width / size.height),
          ) *
          180) /
        Math.PI;
      camera.updateProjectionMatrix();
    }
  }, [camera, size.width, size.height]);
  return null;
}

// Mounted with the scene, once everything it waits for has loaded.
function Ready({ onReady }: { onReady: () => void }) {
  useEffect(onReady, [onReady]);
  return null;
}

export default function Gallery(props: SceneProps) {
  // Chosen once: after that, Frames looks after it.
  const [quality] = useState(() => qualityFor(preferences.get().light));
  const [ready, setReady] = useState(false);
  const onReady = useCallback(() => {
    setReady(true);
    // What shows a work up close, so that it opens at once when asked for.
    import("./ModelViewer").catch(() => {});
  }, []);
  return (
    <>
      <Canvas
        dpr={[1, DETAIL[quality].sharpness]}
        // Behind a work's sheet it stands still: phones cannot draw both.
        frameloop={props.enabled ? "always" : "demand"}
        style={{ touchAction: "none" }}
        shadows
        camera={{ fov: 50, near: 0.1, far: 65 }}
      >
        <ResponsiveCamera />
        <Suspense fallback={null}>
          <Scene {...props} />
          <Ready onReady={onReady} />
        </Suspense>
      </Canvas>
      {!ready && <p className="scene-loading">Carregando museu…</p>}
    </>
  );
}
