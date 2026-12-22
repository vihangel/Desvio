import type { Artwork } from "../../domain/entities";
export default function TourPanel({
  current,
  index,
  total,
  walking,
  onOpen,
  onSkip,
  onNext,
}: {
  current?: Artwork;
  index: number;
  total: number;
  walking: boolean;
  onOpen: (art: Artwork) => void;
  onSkip: () => void;
  onNext: () => void;
}) {
  if (!current)
    return (
      <aside className="tour" aria-label="Visita guiada">
        <p>Nenhum registro disponível para a visita guiada.</p>
      </aside>
    );
  return (
    <aside className="tour" aria-label="Visita guiada">
      <small>
        VISITA GUIADA · {index + 1}/{total}
      </small>
      <h3>{current.title}</h3>
      <p>{current.author}</p>
      <p className="sr-only" role="status">
        {walking
          ? `Caminhando até ${current.title}.`
          : `Você está diante de ${current.title}.`}
      </p>
      <div className="actions">
        <button onClick={() => onOpen(current)}>Ver registro</button>
        {/* One button, so keyboard focus and repeated taps stay in place. */}
        <button onClick={walking ? onSkip : onNext}>
          {walking ? "Pular caminhada" : "Próxima →"}
        </button>
      </div>
    </aside>
  );
}
