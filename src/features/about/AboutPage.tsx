import {
  ArrowRight,
  ArrowUpRight,
  Compass,
  Footprints,
  Library,
  MessageCircle,
  Scale,
  Sprout,
} from "lucide-react";
import AppLink from "../../shared/AppLink";
import type { Page } from "../../app/routes";
import {
  ABOUT_COLLECTION,
  ABOUT_INTRO,
  ABOUT_QUOTE,
  RESIDENCY,
} from "../../shared/aboutMuseum";
import { references, type ReferenceId } from "../../shared/references";
interface Member {
  name: string;
  role: string;
  // In public/equipe.
  photo: string;
  alt: string;
  links: { label: string; url: string }[];
}
const team: Member[] = [
  {
    name: "Linscker Marim",
    role: "Direção",
    photo: "linscker-marim-retrato",
    alt: "Retrato de Linscker Marim de frente, com cabelo preto cacheado e longo, argolas e blusa amarela de gola alta.",
    links: [],
  },
  {
    name: "Vih Angel",
    role: "Codireção e desenvolvimento",
    photo: "vih-angel",
    alt: "Retrato de Vih Angel, de camisa escura, sorrindo e olhando para o lado.",
    links: [
      { label: "Instagram", url: "https://www.instagram.com/vih.angel" },
      { label: "Site", url: "https://www.vihangel.com.br" },
    ],
  },
];
// Institutional page outlined in docs/ROADMAP.md (M5). The wording follows
// the roadmap's base text and still awaits editorial approval.
// What the readings brought, in one sentence each. The full text, with what
// was decided from them, is in FoundationsPage.
const foundations: [title: string, text: string, sources: ReferenceId[]][] = [
  [
    "Museologia LGBT+",
    "Os museus ainda falam pouco sobre pessoas LGBT. Quando elas estão à frente, o museu pode ficar mais democrático.",
    ["baptista", "boita"],
  ],
  [
    "Museu virtual",
    "Colocar obras em um site não basta. Um museu virtual cria troca com o público e não precisa imitar um prédio.",
    ["henriques", "schweibenz"],
  ],
  [
    "Percurso de visita",
    "Cada pessoa aproveita a visita de um modo, conforme o interesse e a liberdade de escolher. Por isso há mais de um jeito de visitar.",
    ["falk", "bitgood"],
  ],
  [
    "Espaço 3D",
    "É fácil se perder em mundos virtuais. Placas, mapa e um caminho visível ajudam a se localizar.",
    ["darken", "bowman", "bederson"],
  ],
  [
    "Acessibilidade",
    "Ter acesso à cultura é um direito. A acessibilidade precisa ser pensada desde o começo.",
    ["lbi", "wcag", "oliveira"],
  ],
  [
    "Autoria e cuidado",
    "Quem guarda um acervo tem responsabilidade com quem criou, com quem aparece nas obras e com a comunidade.",
    ["caswell", "tmdc"],
  ],
];
export default function AboutPage({
  onVisit,
  onCollection,
  go,
}: {
  onVisit: (guided?: boolean) => void;
  onCollection: () => void;
  go: (page: Page) => void;
}) {
  return (
    <main className="about">
      <section className="about-hero">
        <div>
          <div className="eyebrow">QUEM SOMOS</div>
          <h1>
            Sobre o <em>Desvio</em>
          </h1>
          <p>{ABOUT_INTRO}</p>
        </div>
      </section>
      <div className="about-strip" aria-hidden="true">
        <img src="/postais/recepcao.webp" alt="" />
        <img src="/postais/sala.webp" alt="" />
        <img src="/postais/biblioteca.webp" alt="" />
      </div>

      <section className="about-row" id="o-que-e">
        <h2>
          <span>01</span> O que é o Desvio?
        </h2>
        <div>
          <p className="about-quote">{ABOUT_QUOTE}</p>
          <p>{ABOUT_COLLECTION}</p>
          <p>
            Não queremos copiar um museu de prédio. Aqui dá para ver uma obra de
            perto, girar uma peça em 3D, ouvir a descrição e voltar quando
            quiser, de qualquer lugar.
          </p>
          <h3 id="por-que">Por que arte dissidente?</h3>
          <p>
            Porque muita coisa feita por pessoas dissidentes fica fora dos
            museus e se perde. O Desvio guarda essa memória, faz as obras
            circularem e abre espaço para experimentar.
          </p>
        </div>
      </section>

      <section className="about-row" id="embasamento">
        <h2>
          <span>02</span> No que o Desvio se apoia
        </h2>
        <div>
          <p>
            As escolhas do museu, da visita em 3D à acessibilidade, vêm de{" "}
            {Object.keys(references).length} leituras sobre museus, arquivos e
            uso de tecnologia. As ideias principais:
          </p>
          <dl className="about-foundations">
            {foundations.map(([title, text, sources]) => (
              <div key={title}>
                <dt>{title}</dt>
                <dd>
                  {text}
                  <small>
                    {sources.map((id, i) => (
                      <span key={id}>
                        {i > 0 && " · "}
                        <a
                          href={references[id].url}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {references[id].short}
                          <span className="sr-only"> (abre em nova aba)</span>
                        </a>
                      </span>
                    ))}
                  </small>
                </dd>
              </div>
            ))}
          </dl>
          <AppLink page="foundations" go={go} className="about-more">
            Ler o texto completo, com todas as referências{" "}
            <ArrowRight size={16} aria-hidden="true" />
          </AppLink>
        </div>
      </section>

      <section className="about-row" id="quem">
        <h2>
          <span>03</span> Quem faz
        </h2>
        <div>
          <ul className="about-people">
            {team.map(({ name, role, photo, alt, links }) => (
              <li key={name}>
                <img
                  src={`/equipe/${photo}.webp`}
                  alt={alt}
                  width={480}
                  height={480}
                  loading="lazy"
                />
                <div>
                  <b>{name}</b>
                  <small>{role}</small>
                  {links.map(({ label, url }) => (
                    <a
                      key={url}
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {label}
                      <ArrowUpRight size={15} aria-hidden="true" />
                      <span className="sr-only">
                        {" "}
                        de {name} (abre em nova aba)
                      </span>
                    </a>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="about-band" id="residencias">
        <div className="about-band-inner">
          <div className="eyebrow">04 · RESIDÊNCIAS</div>
          <h2>Uma sala para cada artista residente</h2>
          <ol>
            {RESIDENCY.map(([title, text]) => (
              <li key={title}>
                <b>{title}</b>
                <span>{text}</span>
              </li>
            ))}
          </ol>
          <p>
            As condições são combinadas entre artista e equipe, por escrito. As
            regras gerais estão na{" "}
            <AppLink page="rules" go={go}>
              política do museu
            </AppLink>
            .
          </p>
        </div>
      </section>

      <section className="about-visit" id="visitar">
        <h2>
          <span>05</span> Como visitar
        </h2>
        <div className="about-cards">
          <button className="about-card" onClick={() => onVisit(false)}>
            <Footprints size={22} aria-hidden="true" />
            <b>Visita livre</b>
            <span>
              Ande pelas salas no seu ritmo, com o teclado, o mouse ou os
              controles na tela do celular.
            </span>
            <em>
              Entrar no museu <ArrowRight size={15} aria-hidden="true" />
            </em>
          </button>
          <button className="about-card" onClick={() => onVisit(true)}>
            <Compass size={22} aria-hidden="true" />
            <b>Visita guiada</b>
            <span>
              Um guia leva você de obra em obra, com a ficha de cada uma à mão.
            </span>
            <em>
              Começar a visita <ArrowRight size={15} aria-hidden="true" />
            </em>
          </button>
          <button className="about-card" onClick={onCollection}>
            <Library size={22} aria-hidden="true" />
            <b>Acervo</b>
            <span>
              Prefere uma lista? Veja todas as obras, com descrição e créditos,
              sem entrar no 3D.
            </span>
            <em>
              Ver o acervo <ArrowRight size={15} aria-hidden="true" />
            </em>
          </button>
        </div>
      </section>

      <section className="about-closing">
        <article id="participar">
          <MessageCircle size={22} aria-hidden="true" />
          <h2>Como participar</h2>
          <p>
            Há cadastros abertos para o mapa de artistas e para a biblioteca de
            pesquisas. Quando houver chamada para expor, ela aparece no mesmo
            lugar.
          </p>
          <AppLink page="calls" go={go} className="about-more">
            Ver as chamadas <ArrowRight size={16} aria-hidden="true" />
          </AppLink>
        </article>
        <article id="direitos">
          <Scale size={22} aria-hidden="true" />
          <h2>Direitos e cuidado</h2>
          <p>
            Cada obra traz o crédito de quem a criou. Quando a autorização para
            mostrar uma imagem ou um modelo 3D ainda não foi registrada, a ficha
            avisa. A equipe corrige ou retira uma obra quando a pessoa artista
            pede.
          </p>
          <AppLink page="rules" go={go} className="about-more">
            Ler a política do museu <ArrowRight size={16} aria-hidden="true" />
          </AppLink>
        </article>
        <article id="transparencia">
          <Sprout size={22} aria-hidden="true" />
          <h2>Em que pé estamos</h2>
          <p>
            O Desvio está em construção, feito com trabalho voluntário e ainda
            sem financiamento. Quem quiser ajudar encontra o Pix do museu na
            lojinha, na recepção do Museu 3D.
          </p>
        </article>
      </section>
    </main>
  );
}
