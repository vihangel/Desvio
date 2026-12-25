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
// to turn around as well.
export default function ArtworkVisual({
  work,
  expanded,
  onExpand,
}: {
  work: Artwork;
  expanded: boolean;
  onExpand: (expanded: boolean) => void;
}) {
  const viewer = useRef<ViewerHandle>(null);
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
        className={modelUrl ? "viewer3d" : "viewer2d"}
        role="group"
        tabIndex={0}
        aria-label={
          modelUrl
            ? `Modelo 3D. ${work.alt} Setas giram, mais e menos aproximam.`
            : "Imagem da obra. Mais e menos aproximam, setas deslocam."
        }
        onKeyDown={keys}
      >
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
                      ref={viewer}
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
          <ZoomableImage ref={viewer} src={image!} alt={work.alt} />
        )}
      </div>
      <div className="visual-tools">
        {modelUrl && (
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
        {stage === "failed" ? (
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
          aria-label={expanded ? "Voltar à ficha" : "Ver a obra grande"}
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
