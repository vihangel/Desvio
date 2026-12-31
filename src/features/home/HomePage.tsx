import { ArrowRight, Compass, Footprints } from "lucide-react";
import type { CollectionSnapshot } from "../../domain/entities";
import { exhibitedArtists } from "../../domain/artistMap";
import { pictureOf } from "../../domain/selectors";
import { publicWorks } from "../../domain/setWorks";
import ArtistIntro from "../../shared/ArtistIntro";
const count = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;
export default function HomePage({
  snapshot,
  onVisit,
  onCollection,
  onArtists,
}: {
  snapshot: CollectionSnapshot;
  onVisit: (guided: boolean) => void;
  onCollection: () => void;
  onArtists: () => void;
}) {
  const { exhibition, rooms } = snapshot;
  const artists = exhibitedArtists(snapshot.artists);
  const works = publicWorks(snapshot).filter((w) => w.rights !== "demo");
  const shown = works.filter(pictureOf).slice(0, 3);
  return (
    <main className="home">
      <section className="home-hero">
        <div>
          <div className="eyebrow">MUSEU VIRTUAL DE ARTE DISSIDENTE</div>
          <h1>
            Outras formas
            <br />
            de <em>existir.</em>
          </h1>
          <p>
            Arte trans de Mato Grosso em um museu que se percorre pelo
            navegador, de graça. O acervo está em construção e começa com
            Linscker Marim.
          </p>
          <div className="actions">
            <button className="primary" onClick={() => onVisit(false)}>
              <Footprints size={18} aria-hidden="true" /> Entrar no museu{" "}
              <ArrowRight size={17} aria-hidden="true" />
            </button>
            <button className="outline" onClick={() => onVisit(true)}>
              <Compass size={18} aria-hidden="true" /> Fazer a visita guiada
            </button>
          </div>
        </div>
        <img
          src="/postais/recepcao.webp"
          alt="Recepção do museu em 3D: a marca Desvio na parede do fundo, com a entrada das salas dos dois lados e plantas junto à janela."
        />
      </section>
      <section className="feature">
        <div>
          <small>EM EXPOSIÇÃO</small>
          <h2>{exhibition.title}</h2>
          {exhibition.subtitle && (
            <p className="feature-subtitle">{exhibition.subtitle}</p>
          )}
          <p>
            Ande pelas salas, chegue perto das obras, gire as peças em 3D e leia
            a ficha de cada uma.
          </p>
          <span>
            {count(rooms.length, "sala", "salas")} ·{" "}
            {count(artists.length, "artista", "artistas")} ·{" "}
            {count(works.length, "obra", "obras")}
          </span>
          <button className="text-link" onClick={onCollection}>
            Ver todas as obras <ArrowRight size={16} aria-hidden="true" />
          </button>
        </div>
        <div className="triptych">
          {shown.map((work) => (
            <img key={work.id} src={pictureOf(work)} alt={work.alt} />
          ))}
        </div>
      </section>
      <div className="artist-grid">
        {artists.map((artist) => (
          <ArtistIntro key={artist.id} artist={artist}>
            <button className="text-link" onClick={onArtists}>
              Ver a trajetória e as obras{" "}
              <ArrowRight size={16} aria-hidden="true" />
            </button>
          </ArtistIntro>
        ))}
      </div>
      {exhibition.notice && (
        <p className="curatorial-warning">{exhibition.notice}</p>
      )}
    </main>
  );
}
