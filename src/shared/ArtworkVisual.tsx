import {
  Component,
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { Maximize2, Minimize2, ZoomIn, ZoomOut } from "lucide-react";
import type { Artwork } from "../domain/entities";
import type { Photo } from "./artworkPhotos";
import type { ViewerHandle } from "./zoom";
import ZoomableImage from "./ZoomableImage";
const ZOOM = 1.4;
const PATIENCE = 30; // seconds for a model to load
type Stage = "loading" | "ready" | "failed";
// Without 3D in the browser, or without the file, there is still a picture.
class ModelBoundary extends Component<
  { children: ReactNode; onFail: () => void },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onFail();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}
// The work itself, to be looked at closely: a picture to zoom into, or a model
// to turn around as well. Photographs of it take its place when chosen; all of
// them stay there, one over the other, so that nothing loads or moves again.
export default function ArtworkVisual({
  work,
  photos = [],
  photo = null,
  expanded,
  onExpand,
}: {
  work: Artwork;
  photos?: Photo[];
  photo?: Photo | null;
  expanded: boolean;
  onExpand: (expanded: boolean) => void;
}) {
  const workViewer = useRef<ViewerHandle>(null);
  const photoViewer = useRef<ViewerHandle>(null);
  const [loaded, setLoaded] = useState<ReadonlySet<Photo>>(new Set());
  // What was on show stays until the chosen photograph can take its place.
  const [shown, setShown] = useState<Photo | null>(null);
  if (shown !== photo && (!photo || loaded.has(photo))) setShown(photo);
  const viewer = shown ? photoViewer : workViewer;
  const [stage, setStage] = useState<Stage>("loading");
  const [attempt, setAttempt] = useState(0);
  // Asked for again at each attempt: a part that failed to load is not kept.
  const ModelViewer = useMemo(
    () => lazy(() => import("../gallery/ModelViewer")),
    [attempt],
  );
  const ready = useCallback(() => setStage("ready"), []);
  const fail = useCallback(() => setStage("failed"), []);
  const waiting = !!work.modelUrl && stage === "loading";
  useEffect(() => {
    if (!waiting) return;
    const timer = window.setTimeout(fail, PATIENCE * 1000);
    return () => window.clearTimeout(timer);
  }, [waiting, attempt, fail]);
  const { modelUrl, image, poster } = work;
  if (!modelUrl && !image) return <span>◈</span>;
  const keys = (e: KeyboardEvent) => {
    if (e.target !== e.currentTarget) return;
    const act = {
      ArrowLeft: () => viewer.current?.move(-1, 0),
      ArrowRight: () => viewer.current?.move(1, 0),
      ArrowUp: () => viewer.current?.move(0, -1),
      ArrowDown: () => viewer.current?.move(0, 1),
      "+": () => viewer.current?.zoom(ZOOM),
      "=": () => viewer.current?.zoom(ZOOM),
      "-": () => viewer.current?.zoom(1 / ZOOM),
    }[e.key];
    if (!act) return;
    e.preventDefault();
    act();
  };
  return (
    <>
      <div
        className={`${modelUrl ? "viewer3d" : "viewer2d"}${photos.length ? " viewer-album" : ""}`}
        role="group"
        tabIndex={0}
        aria-label={
          modelUrl && !shown
            ? `Modelo 3D. ${work.alt} Setas giram, mais e menos aproximam.`
            : "Imagem da obra. Mais e menos aproximam, setas deslocam."
        }
        onKeyDown={keys}
      >
        <div className="viewer-work" data-shown={!shown}>
          {modelUrl ? (
            <>
              {stage !== "ready" &&
                (poster ? (
                  <img src={poster} alt="" />
                ) : (
                  <p className="visual-note">
                    {stage === "loading"
                      ? "Carregando a obra…"
                      : "Não foi possível mostrar o modelo 3D."}
                  </p>
                ))}
              {stage !== "failed" && (
                <div className="model-stage" data-stage={stage}>
                  <ModelBoundary key={attempt} onFail={fail}>
                    <Suspense fallback={null}>
                      <ModelViewer
                        ref={workViewer}
                        url={modelUrl}
                        format={work.modelFormat}
                        rotation={work.placement.rotation}
                        onReady={ready}
                        onLost={fail}
                      />
                    </Suspense>
                  </ModelBoundary>
                </div>
              )}
            </>
          ) : (
            <ZoomableImage ref={workViewer} src={image!} alt={work.alt} />
          )}
        </div>
        {photos.map((p) => (
          <ZoomableImage
            key={p.src}
            ref={p === shown ? photoViewer : undefined}
            src={p.src}
            alt={p.alt}
            shown={p === shown}
            onReady={() => setLoaded((all) => new Set(all).add(p))}
          />
        ))}
      </div>
      <div className="visual-tools">
        {modelUrl && !shown && (
          <span role="status">
            {
              {
                loading: "Carregando o 3D…",
                ready: "Arraste para girar",
                failed: "O 3D não abriu.",
              }[stage]
            }
          </span>
        )}
        {stage === "failed" && !shown ? (
          <button
            className="visual-retry"
            onClick={() => {
              setStage("loading");
              setAttempt(attempt + 1);
            }}
          >
            Tentar de novo
          </button>
        ) : (
          <>
            <button
              onClick={() => viewer.current?.zoom(1 / ZOOM)}
              aria-label="Afastar"
            >
              <ZoomOut size={20} aria-hidden="true" />
            </button>
            <button
              onClick={() => viewer.current?.zoom(ZOOM)}
              aria-label="Aproximar"
            >
              <ZoomIn size={20} aria-hidden="true" />
            </button>
          </>
        )}
        <button
          onClick={() => onExpand(!expanded)}
          aria-label={expanded ? "Sair da tela cheia" : "Ver em tela cheia"}
          title={expanded ? "Sair da tela cheia" : "Ver em tela cheia"}
        >
          {expanded ? (
            <Minimize2 size={20} aria-hidden="true" />
          ) : (
            <Maximize2 size={20} aria-hidden="true" />
          )}
        </button>
      </div>
    </>
  );
}
