import {
  ArrowRight,
  Compass,
  Footprints,
  Library,
  MessageCircle,
  Scale,
  Sprout,
} from "lucide-react";
import AppLink from "../../shared/AppLink";
import type { Page } from "../../app/routes";
import { ABOUT_INTRO, ABOUT_QUOTE } from "../../shared/aboutMuseum";
import { references, type ReferenceId } from "../../shared/references";
// Institutional page outlined in docs/ROADMAP.md (M5). The wording follows
// the roadmap's base text and still awaits editorial approval.
// What the readings brought, in one sentence each. The full text, with what
// was decided from them, is in FoundationsPage.
const foundations: [title: string, text: string, sources: ReferenceId[]][] = [
  [
    "Museologia LGBT+",
    "Falta debate sobre pessoas LGBT nos museus, e o protagonismo delas pode ajudar a torná-los mais democráticos.",
    ["baptista", "boita"],
  ],
  [
    "Museu virtual",
    "Colocar obras em um site não basta: um museu virtual cria interação com o público e não precisa imitar um prédio.",
    ["henriques", "schweibenz"],
  ],
  [
    "Percurso de visita",
    "Interesse, escolha e orientação influenciam o que cada pessoa leva da visita. Por isso há mais de um jeito de visitar.",
    ["falk", "bitgood"],
  ],
  [
    "Espaço 3D",
    "É fácil se perder em mundos virtuais. Pistas no ambiente e um trajeto que se vê ajudam a entender o espaço.",
    ["darken", "bowman", "bederson"],
  ],
  [
    "Acessibilidade",
    "O acesso à cultura em formato acessível é um direito, e precisa ser pensado desde o começo.",
    ["lbi", "wcag", "oliveira"],
  ],
  [
    "Autoria e cuidado",
    "Quem guarda um acervo tem responsabilidade por quem criou, por quem é retratado e pela comunidade.",
    ["caswell", "tmdc"],
  ],
];
const residency = [
  ["Sala própria", "Cada pessoa residente tem uma sala no museu."],
  ["Autoria da expografia", "A pessoa artista decide como montar a sala."],
  ["Revisão curatorial", "A curadoria acompanha e revisa as propostas."],
  ["Arquivo histórico", "Exposições anteriores ficam registradas."],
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
          <div className="eyebrow">SOBRE O MUSEU</div>
          <h1>
            Sobre o <em>Desvio</em>
          </h1>
          <p>{ABOUT_INTRO}</p>
        </div>
      </section>
      <div className="about-strip" aria-hidden="true">
        <img src="/art/desvio-fios.svg" alt="" />
        <img src="/art/desvio-emaranhados.svg" alt="" />
        <img src="/art/desvio-transformacao.svg" alt="" />
      </div>

      <section className="about-row" id="o-que-e">
        <h2>
          <span>01</span> O que é o Desvio?
        </h2>
        <div>
          <p className="about-quote">{ABOUT_QUOTE}</p>
          <p>
            O acervo combina obras em duas e três dimensões, exposições
            temporárias e novas linguagens imersivas, respeitando autoria,
            contexto, acessibilidade e direitos de reprodução.
          </p>
          <p>
            Mais do que copiar salas físicas, o Desvio quer permitir contemplar
            obras em 2D, experienciar objetos 3D e acessar narrativas de forma
            mais acessível a todos.
          </p>
        </div>
      </section>

      <section className="about-row" id="por-que">
        <h2>
          <span>02</span> Por que um acervo de arte dissidente?
        </h2>
        <div>
          <p>
            Para guardar memória, fazer circular e abrir espaço para
            experimentação e preservação de produções que costumam ficar fora
            dos circuitos tradicionais.
          </p>
        </div>
      </section>

      <section className="about-row" id="embasamento">
        <h2>
          <span>03</span> O que sustenta o Desvio
        </h2>
        <div>
          <p>
            As escolhas do museu, da visita em 3D à acessibilidade, partem de{" "}
            {Object.keys(references).length} leituras sobre museologia, arquivos
            e interação. Estas são as ideias principais:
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
          <span>04</span> Quem constrói
        </h2>
        <div>
          <ul className="about-people">
            <li>
              <span aria-hidden="true">LM</span>
              <b>Linscker Marim</b>
              <small>Direção</small>
            </li>
            <li>
              <span aria-hidden="true">VA</span>
              <b>Vih Angel</b>
              <small>Codireção e desenvolvimento</small>
            </li>
          </ul>
        </div>
      </section>

      <section className="about-band" id="residencias">
        <div className="about-band-inner">
          <div className="eyebrow">05 · RESIDÊNCIAS</div>
          <h2>Uma sala para cada pessoa residente</h2>
          <ol>
            {residency.map(([title, text]) => (
              <li key={title}>
                <b>{title}</b>
                <span>{text}</span>
              </li>
            ))}
          </ol>
          <p>
            As condições de cada residência são combinadas diretamente com a
            equipe e publicadas em uma política própria.
          </p>
        </div>
      </section>

      <section className="about-visit" id="visitar">
        <h2>
          <span>06</span> Como visitar
        </h2>
        <div className="about-cards">
          <button className="about-card" onClick={() => onVisit(false)}>
            <Footprints size={22} aria-hidden="true" />
            <b>Visita livre</b>
            <span>
              Caminhe pelas salas do Museu 3D no seu ritmo, pelo teclado ou
              pelos controles na tela do celular.
            </span>
            <em>
              Entrar no museu <ArrowRight size={15} aria-hidden="true" />
            </em>
          </button>
          <button className="about-card" onClick={() => onVisit(true)}>
            <Compass size={22} aria-hidden="true" />
            <b>Visita guiada</b>
            <span>Siga um percurso pelas obras, com a ficha de cada uma.</span>
            <em>
              Começar a visita <ArrowRight size={15} aria-hidden="true" />
            </em>
          </button>
          <button className="about-card" onClick={onCollection}>
            <Library size={22} aria-hidden="true" />
            <b>Acervo</b>
            <span>
              Veja as obras em lista, com descrições, créditos e fontes, sem
              precisar da visita 3D.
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
            Propostas artísticas, parcerias, sugestões e pedidos de correção são
            bem-vindos. Os canais oficiais de contato estão sendo definidos pela
            equipe e serão publicados aqui.
          </p>
        </article>
        <article id="direitos">
          <Scale size={22} aria-hidden="true" />
          <h2>Direitos e ética</h2>
          <p>
            Cada obra traz créditos de autoria e da mídia. Reproduções e versões
            digitais só são publicadas com autorização, e imagens de catálogo
            usadas na montagem são identificadas como tal. Pedidos de correção
            ou retirada são atendidos pela equipe.
          </p>
        </article>
        <article id="transparencia">
          <Sprout size={22} aria-hidden="true" />
          <h2>Etapas e transparência</h2>
          <p>
            O Desvio está em construção. Nesta etapa, não há financiamento e o
            trabalho é voluntário. Eventuais editais futuros serão comunicados
            aqui.
          </p>
        </article>
      </section>
    </main>
  );
}
