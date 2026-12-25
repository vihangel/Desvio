import {
  Component,
  lazy,
  Suspense,
  useRef,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { Maximize2, Minimize2, ZoomIn, ZoomOut } from "lucide-react";
import type { Artwork } from "../domain/entities";
import type { ViewerHandle } from "./zoom";
import ZoomableImage from "./ZoomableImage";
const ModelViewer = lazy(() => import("../gallery/ModelViewer"));
const ZOOM = 1.4;
// Without 3D in the browser, or without the file, the text is still there.
class ModelBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <p className="visual-note" role="status">
        Não foi possível mostrar o modelo 3D.
      </p>
    ) : (
      this.props.children
    );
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
  const { modelUrl, image } = work;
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
          <ModelBoundary>
            <Suspense
              fallback={<p className="visual-note">Carregando a obra…</p>}
            >
              <ModelViewer
                ref={viewer}
                url={modelUrl}
                format={work.modelFormat}
                rotation={work.placement.rotation}
              />
            </Suspense>
          </ModelBoundary>
        ) : (
          <ZoomableImage ref={viewer} src={image!} alt={work.alt} />
        )}
      </div>
      <div className="visual-tools">
        {modelUrl && <span aria-hidden="true">Arraste para girar</span>}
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
