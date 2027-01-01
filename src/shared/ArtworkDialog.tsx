import ArtistNarration from "./ArtistNarration";
import YouTubeVideo from "./YouTubeVideo";
import { mediaPlayback } from "./mediaPlayback";
import { useEffect, useState } from "react";
import ArtworkVisual from "./ArtworkVisual";
import { useDialogFocus } from "./useDialogFocus";
import { useFullScreen } from "./useFullScreen";
import { createPortal } from "react-dom";
import { BookOpen, X, Pause, Volume2 } from "lucide-react";
import type { Artwork, TechnicalDetails } from "../domain/entities";
import { filmOf } from "../domain/setWorks";
import { albumOf, type Album, type Photo } from "./artworkPhotos";
import { useNarration } from "./useNarration";
function TechnicalDetailsList({ details }: { details: TechnicalDetails }) {
  const rows = [
    ["Técnica", details.technique],
    ["Dimensões da obra", details.dimensions],
    ["Materiais", details.materials],
  ].filter(([, value]) => value);
  return rows.length ? (
    <dl className="technical-details">
      {rows.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  ) : null;
}
// The work as the museum shows it, and photographs of it, to choose from.
function PhotoStrip({
  work,
  film,
  album: { photos, credit },
  shown,
  onShow,
}: {
  work: Artwork;
  film: boolean;
  album: Album;
  shown: Photo | null;
  onShow: (photo: Photo | null) => void;
}) {
  const own = work.poster ?? work.image;
  return (
    <div className="photo-strip">
      <h4 id="photo-strip-title">Fotos da obra</h4>
      <ul aria-labelledby="photo-strip-title">
        <li>
          <button
            aria-pressed={!shown}
            aria-label={
              film
                ? "Ver o vídeo"
                : work.modelUrl
                  ? "Ver a obra em 3D"
                  : "Ver a imagem principal"
            }
            onClick={() => onShow(null)}
          >
            {own && <img src={own} alt="" />}
            {(film || work.modelUrl) && <span>{film ? "Vídeo" : "3D"}</span>}
          </button>
        </li>
        {photos.map((photo, i) => (
          <li key={photo.src}>
            <button
              aria-pressed={shown === photo}
              aria-label={`Foto ${i + 1} de ${photos.length}: ${photo.alt}`}
              onClick={() => onShow(photo)}
            >
              <img src={photo.mini} alt="" />
            </button>
          </li>
        ))}
      </ul>
      <p>{credit}</p>
    </div>
  );
}
export default function ArtworkDialog({
  selected,
  onClose: close,
  onCatalogue,
}: {
  selected: Artwork;
  onClose: () => void;
  // Opens the exhibition's catalogue at a page.
  onCatalogue?: (page: number) => void;
}) {
  const album = albumOf(selected.id);
  const film = filmOf(selected);
  const [photo, setPhoto] = useState<Photo | null>(null);
  const { speaking, toggle } = useNarration();
  // The work alone, on the whole screen.
  const [expanded, setExpanded] = useFullScreen();
  const back = () => (expanded ? setExpanded(false) : close());
  const dialog = useDialogFocus<HTMLDivElement>(back);
  useEffect(() => {
    mediaPlayback.stopAll();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);
  return createPortal(
    <div className="scrim" onClick={back}>
      <div
        ref={dialog}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={selected.title}
        className={`modal${film ? " modal-video" : ""}${expanded ? " modal-expanded" : ""}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="dialog-toolbar">
          <button
            className="dismiss"
            onClick={back}
            aria-label={expanded ? "Sair da tela cheia" : "Fechar"}
          >
            <X />
          </button>
        </div>
        <div className="dialog-content">
          <div className="visual">
            {film && !photo ? (
              <YouTubeVideo
                url={film}
                title={selected.title}
                poster={selected.poster ?? selected.image}
                autoplay
              />
            ) : (
              <ArtworkVisual
                work={selected}
                photos={album?.photos}
                photo={photo}
                expanded={expanded}
                onExpand={setExpanded}
              />
            )}
            {album && !expanded && (
              <PhotoStrip
                work={selected}
                film={!!film}
                album={album}
                shown={photo}
                onShow={setPhoto}
              />
            )}
          </div>
          <div className="description">
            <small>
              {[selected.kind || "Obra", selected.year]
                .filter(Boolean)
                .join(" · ")}
            </small>
            <h2>{selected.title}</h2>
            <h3>{selected.author}</h3>
            <p>{selected.description}</p>
            {selected.technicalDetails && (
              <TechnicalDetailsList details={selected.technicalDetails} />
            )}
            {selected.rights === "preview" && (
              <>
                <p className="rights-note">
                  {selected.modelUrl
                    ? "O modelo 3D desta obra"
                    : selected.videoUrl
                      ? "O vídeo desta obra"
                      : "A imagem desta obra"}{" "}
                  ainda espera o registro da autorização de quem a criou.
                </p>
                <p className="media-attribution">{selected.attribution}</p>
              </>
            )}

            {selected.narration && (
              <ArtistNarration audio={selected.narration} />
            )}
            <button
              className="primary"
              onClick={() =>
                toggle(selected.title + ". " + selected.description)
              }
            >
              {speaking ? <Pause size={16} /> : <Volume2 size={16} />}{" "}
              {speaking ? "Parar de ouvir" : "Ouvir a descrição"}
            </button>
            <p className="disclaimer">
              Lida pela voz do seu aparelho. Não é a voz de quem criou a obra.
            </p>
            {album?.page && onCatalogue && (
              <button
                className="outline open-catalogue"
                onClick={() => onCatalogue(album.page!)}
              >
                <BookOpen size={17} aria-hidden="true" /> Ver no catálogo da
                exposição
              </button>
            )}
            {selected.rights === "reference" && (
              <p className="rights-note">
                A imagem é uma ilustração do museu, no lugar da obra: ainda não
                temos uma foto dela.
              </p>
            )}
            {selected.source && (
              <a
                className="source-link"
                href={selected.source}
                target="_blank"
                rel="noopener noreferrer"
              >
                Ver a fonte ↗
                <span className="sr-only"> (abre em nova aba)</span>
              </a>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
