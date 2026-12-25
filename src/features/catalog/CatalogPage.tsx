import { Rotate3d } from "lucide-react";
import type { Artwork } from "../../domain/entities";
export default function CatalogPage({
  works,
  onSelect: open,
}: {
  works: Artwork[];
  onSelect: (work: Artwork) => void;
}) {
  return (
    <main className="admin public-collection">
      <div className="eyebrow">DESVIO · ACERVO TRANS DE MATO GROSSO</div>
      <h1>Acervo</h1>
      <p>
        Explore as obras, os registros curatoriais e suas fontes. Imagens de
        catálogo demonstram a montagem; painéis editoriais identificam os demais
        projetos.
      </p>
      <div className="public-work-grid">
        {works
          .filter((w) => w.rights !== "demo")
          .map((w) => (
            <button
              key={w.id}
              onClick={() => open(w)}
              className="public-work-card"
            >
              {w.image ? (
                <img src={w.image} alt={w.alt} />
              ) : w.poster ? (
                <span className="public-work-model">
                  <img src={w.poster} alt={w.alt} loading="lazy" />
                  <span className="public-work-3d">
                    <Rotate3d size={14} aria-hidden="true" /> 3D
                  </span>
                </span>
              ) : (
                w.modelUrl && (
                  <span className="public-work-model">
                    <Rotate3d size={36} strokeWidth={1.4} aria-hidden="true" />
                    Obra em 3D
                  </span>
                )
              )}
              <span className="public-work-copy">
                <small>
                  {w.kind || "Registro"} · {w.year ?? "Ano a confirmar"}
                </small>
                <b>{w.title}</b>
                <span>{w.author}</span>
                <span className="view-details">Conhecer registro ↗</span>
              </span>
            </button>
          ))}
      </div>
    </main>
  );
}
