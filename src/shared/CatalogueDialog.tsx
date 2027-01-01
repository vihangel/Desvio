import { useEffect, useRef, useState, type PointerEvent } from "react";
import { createPortal } from "react-dom";
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Maximize2,
  Minimize2,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  CATALOGUE,
  CATALOGUE_SECTIONS,
  cataloguePage,
  sectionAt,
} from "./exhibitionCatalogue";
import { useDialogFocus } from "./useDialogFocus";
import { useFullScreen } from "./useFullScreen";
import type { ViewerHandle } from "./zoom";
import ZoomableImage from "./ZoomableImage";
const SWIPE = 50; // pixels to the side that turn the page
// The catalogue of the exhibition, one page at a time.
export default function CatalogueDialog({
  initialPage = 1,
  onClose,
}: {
  initialPage?: number;
  onClose: () => void;
}) {
  const [page, setPage] = useState(initialPage);
  const viewer = useRef<ViewerHandle>(null);
  // The page alone, on the whole screen.
  const [full, setFull] = useFullScreen();
  const back = () => (full ? setFull(false) : onClose());
  const dialog = useDialogFocus<HTMLDivElement>(back);
  const section = sectionAt(page);
  const turn = (by: number) =>
    setPage((p) => Math.min(CATALOGUE.pages, Math.max(1, p + by)));
  useEffect(() => {
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const key = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLSelectElement) return;
      if (e.key === "ArrowLeft") turn(-1);
      if (e.key === "ArrowRight") turn(1);
    };
    window.addEventListener("keydown", key);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", key);
    };
  }, []);
  // The pages on both sides are ready when asked for.
  useEffect(() => {
    for (const next of [page + 1, page - 1])
      if (next >= 1 && next <= CATALOGUE.pages)
        new Image().src = cataloguePage(next);
  }, [page]);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const start = (e: PointerEvent<HTMLElement>) => {
    // A second finger, or a page seen up close, is not a swipe.
    touch.current =
      e.isPrimary && !e.currentTarget.querySelector("[data-zoomed]")
        ? { x: e.clientX, y: e.clientY }
        : null;
  };
  const end = (e: PointerEvent<HTMLElement>) => {
    const from = touch.current;
    touch.current = null;
    if (!from || e.currentTarget.querySelector("[data-zoomed]")) return;
    const across = e.clientX - from.x;
    if (
      Math.abs(across) > SWIPE &&
      Math.abs(across) > 1.5 * Math.abs(e.clientY - from.y)
    )
      turn(across < 0 ? 1 : -1);
  };
  return createPortal(
    <div className="scrim" onClick={back}>
      <div
        ref={dialog}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="catalogue-title"
        className={`modal modal-catalogue${full ? " modal-expanded" : ""}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="dialog-toolbar">
          <button
            className="dismiss"
            onClick={back}
            aria-label={full ? "Sair da tela cheia" : "Fechar"}
          >
            <X />
          </button>
        </div>
        <div className="catalogue">
          <div className="catalogue-heading">
            <small>CATÁLOGO DA EXPOSIÇÃO</small>
            <h2 id="catalogue-title">{CATALOGUE.title}</h2>
          </div>
          <div
            className="catalogue-page"
            style={{ aspectRatio: `${CATALOGUE.width} / ${CATALOGUE.height}` }}
            onPointerDown={start}
            onPointerUp={end}
            onPointerCancel={() => (touch.current = null)}
          >
            <ZoomableImage
              // The page stays until the next one can be painted.
              ref={viewer}
              src={cataloguePage(page)}
              alt={`Página ${page} do catálogo: ${section.title}. O texto está em “Ler em texto”.`}
            />
          </div>
          <div className="catalogue-tools">
            <button
              onClick={() => turn(-1)}
              disabled={page === 1}
              aria-label="Página anterior"
            >
              <ChevronLeft aria-hidden="true" />
            </button>
            <p role="status">
              <span className="sr-only">
                {section.title}, página {page} de {CATALOGUE.pages}
              </span>
              <span aria-hidden="true">
                {page} / {CATALOGUE.pages}
              </span>
            </p>
            <button
              onClick={() => turn(1)}
              disabled={page === CATALOGUE.pages}
              aria-label="Próxima página"
            >
              <ChevronRight aria-hidden="true" />
            </button>
            <label>
              <span className="sr-only">Ir para</span>
              <select
                value={section.page}
                onChange={(e) => setPage(Number(e.target.value))}
              >
                {CATALOGUE_SECTIONS.map((s) => (
                  <option key={s.page} value={s.page}>
                    {s.title}
                  </option>
                ))}
              </select>
            </label>
            <button
              onClick={() => viewer.current?.zoom(1 / 1.5)}
              aria-label="Afastar"
            >
              <ZoomOut size={20} aria-hidden="true" />
            </button>
            <button
              onClick={() => viewer.current?.zoom(1.5)}
              aria-label="Aproximar"
            >
              <ZoomIn size={20} aria-hidden="true" />
            </button>
            <button
              className="full-screen"
              onClick={() => setFull(!full)}
              aria-label={full ? "Sair da tela cheia" : "Ver em tela cheia"}
              title={full ? "Sair da tela cheia" : "Ver em tela cheia"}
            >
              {full ? (
                <Minimize2 size={20} aria-hidden="true" />
              ) : (
                <Maximize2 size={20} aria-hidden="true" />
              )}
            </button>
          </div>
          <details>
            <summary>Ler em texto: {section.title}</summary>
            {section.text.map((p) => (
              <p key={p.slice(0, 40)}>{p}</p>
            ))}
          </details>
          <a
            className="source-link"
            href={CATALOGUE.original}
            target="_blank"
            rel="noopener noreferrer"
          >
            Abrir o arquivo original no Google Drive{" "}
            <ExternalLink size={15} aria-hidden="true" />
            <span className="sr-only"> (abre em nova aba)</span>
          </a>
        </div>
      </div>
    </div>,
    document.body,
  );
}
