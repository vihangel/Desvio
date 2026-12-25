import { useEffect, type ReactNode } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import AppLink from "../../shared/AppLink";
import type { Page } from "../../app/routes";
import { references, type ReferenceId } from "../../shared/references";
const sections = [
  ["museu", "Que museu queremos ser"],
  ["virtual", "O que faz um museu ser virtual"],
  ["percurso", "Quem visita escolhe o caminho"],
  ["tres-dimensoes", "Por que 3D, e até onde"],
  ["caminhar", "Caminhar sem se perder"],
  ["interacao", "Interação humano-computador"],
  ["acessibilidade", "Acessibilidade desde o começo"],
  ["autoria", "Autoria, cuidado e participação"],
  ["limites", "O que ainda não sabemos"],
] as const;
type SectionId = (typeof sections)[number][0];
const heuristics = [
  [
    "Mostrar o que está acontecendo",
    "A sala atual fica indicada na tela. Na gestão, cada obra mostra se está publicada, em rascunho ou desativada.",
  ],
  [
    "Dar controle e saída",
    "Dá para pular a caminhada, encerrar a visita guiada quando quiser e fechar janelas com Esc.",
  ],
  [
    "Reconhecer em vez de lembrar",
    "A lista “Obras desta sala” e o menu de salas ficam à vista. Ninguém precisa decorar onde estava uma obra.",
  ],
  [
    "Servir a quem chega e a quem já conhece",
    "Teclado, mouse ou toque para andar. Quem já sabe o que procura usa “Ir até” e chega direto.",
  ],
  [
    "Evitar erros",
    "Sair de um formulário com alterações pede confirmação, e uma obra só é publicada com os campos obrigatórios preenchidos.",
  ],
];
function Cite({ id }: { id: ReferenceId }) {
  return (
    <a className="cite" href={`#ref-${id}`}>
      {references[id].short}
    </a>
  );
}
function Section({ id, children }: { id: SectionId; children: ReactNode }) {
  const index = sections.findIndex(([key]) => key === id);
  return (
    <section id={id} aria-labelledby={`${id}-titulo`}>
      <h2 id={`${id}-titulo`}>
        <span>{String(index + 1).padStart(2, "0")}</span> {sections[index][1]}
      </h2>
      {children}
    </section>
  );
}
// Separates what the sources say from what the project decided.
function Choice({ children }: { children: ReactNode }) {
  return (
    <div className="foundations-choice">
      <h3>No Desvio</h3>
      {children}
    </div>
  );
}
export default function FoundationsPage({ go }: { go: (page: Page) => void }) {
  // The article mounts after the browser looked for the address's #section.
  useEffect(() => {
    const id = location.hash.slice(1);
    if (id) document.getElementById(id)?.scrollIntoView();
  }, []);
  return (
    <main className="about foundations">
      <AppLink page="about" go={go} className="foundations-back">
        <ArrowLeft size={16} aria-hidden="true" /> Sobre o Desvio
      </AppLink>
      <div className="foundations-hero">
        <div className="eyebrow">EMBASAMENTO</div>
        <h1>
          Por que o Desvio é <em>assim</em>
        </h1>
        <p>
          As leituras sobre museus, espaços 3D, interação e acessibilidade que
          sustentam este site, e o que decidimos a partir delas.
        </p>
      </div>
      <div className="foundations-layout">
        <nav className="foundations-toc" aria-labelledby="sumario">
          <h2 id="sumario">Neste texto</h2>
          <ol>
            {sections.map(([id, title]) => (
              <li key={id}>
                <a href={`#${id}`}>{title}</a>
              </li>
            ))}
            <li>
              <a href="#referencias">Referências</a>
            </li>
          </ol>
        </nav>
        <article className="foundations-text">
          <section aria-labelledby="resumo">
            <h2 id="resumo" className="foundations-abstract-title">
              Resumo
            </h2>
            <p className="about-quote">
              O Desvio é um museu virtual de arte dissidente de Mato Grosso.
              Escolhemos um espaço 3D que se percorre a pé, mas nada essencial
              depende dele: toda obra também pode ser lida em lista.
            </p>
            <p>
              Este texto explica as escolhas do site. Cada parte apresenta o que
              dizem as fontes e, no quadro “No Desvio”, o que fizemos com isso.
              As fontes orientam as decisões, mas não provam que elas funcionam
              aqui: isso depende de testes com o público, que ainda vamos fazer.
            </p>
          </section>

          <Section id="museu">
            <p>
              A definição do <Cite id="icom" /> descreve o museu como
              instituição permanente, sem fins lucrativos e a serviço da
              sociedade. Pede que seja acessível e inclusivo, que promova a
              diversidade e que trabalhe com a participação das comunidades. É a
              referência que tomamos como horizonte.
            </p>
            <p>
              Essa inclusão não acontece sozinha. <Cite id="baptista" /> apontam
              a falta de debate sobre pessoas LGBT na museologia, reúnem
              experiências sobre identidade de gênero e defendem que o
              protagonismo LGBT pode ajudar a democratizar os museus. O dossiê
              apresentado por <Cite id="boita" /> mostra que esse campo existe e
              produz no Brasil.
            </p>
            <Choice>
              <p>
                O acervo é dedicado a produções dissidentes de Mato Grosso, e
                não uma seção dentro de um museu geral. A direção é de uma
                artista do próprio estado, e as pessoas artistas participam da
                montagem das suas salas.
              </p>
            </Choice>
          </Section>

          <Section id="virtual">
            <p>
              Não há uma definição única de museu virtual.{" "}
              <Cite id="schweibenz" /> percorre a história do termo e mostra que
              os nomes e os conceitos variam bastante. Para{" "}
              <Cite id="henriques" />, reproduzir obras catalogadas em um site
              não basta: o museu virtual faz da internet um espaço de interação
              com o público, por meio de ações museológicas. Ele também não
              precisa imitar um prédio nem ter uma sede física.
            </p>
            <Choice>
              <p>
                O Desvio nasce na internet e não copia um museu existente. O que
                o torna museu é o trabalho em volta das obras: curadoria, ficha
                e contexto, créditos, revisão antes de publicar e exposições
                montadas por quem cria.
              </p>
            </Choice>
          </Section>

          <Section id="percurso">
            <p>
              <Cite id="falk" /> acompanharam 217 visitantes de uma exposição de
              ciências. Interesse, conhecimento prévio, possibilidade de
              escolha, orientação e desenho da exposição influenciaram o que
              cada pessoa aprendeu, e nenhum fator explicou tudo sozinho.
            </p>
            <p>
              <Cite id="bitgood" /> revisa estudos sobre circulação em museus e
              propõe que quem visita pesa o que espera ganhar contra o custo em
              tempo e esforço. Para nós, isso quer dizer que um caminho longo ou
              confuso pode deixar obras sem visita.
            </p>
            <Choice>
              <p>Por isso há três formas de visitar, com as mesmas obras:</p>
              <ul>
                <li>
                  <b>Visita livre</b>, para explorar no próprio ritmo.
                </li>
                <li>
                  <b>Visita guiada</b>, para quem prefere um percurso pronto.
                </li>
                <li>
                  <b>Acervo</b>, uma lista para ir direto ao que interessa.
                </li>
              </ul>
            </Choice>
          </Section>

          <Section id="tres-dimensoes">
            <p>
              O espaço 3D permite mostrar o que uma lista não mostra: o tamanho
              de uma obra diante do corpo, a volta completa em uma escultura, a
              vizinhança entre trabalhos, a luz de uma sala. Esses elementos
              fazem parte da expografia, e queríamos que as pessoas artistas
              pudessem decidir sobre eles.
            </p>
            <p>
              Mas imitar a realidade não é o objetivo. <Cite id="shneiderman" />{" "}
              argumenta que uma interface 3D pode ser melhor que o mundo físico
              quando oferece navegação mais simples, visão geral e menos passos
              para chegar ao que se quer. E a <Cite id="europe" /> recomenda
              definir para que e para quem se digitaliza em 3D, antes de
              escolher a técnica.
            </p>
            <Choice>
              <ul>
                <li>
                  Andar é uma opção. “Ir até” leva direto a qualquer obra da
                  sala.
                </li>
                <li>
                  As salas têm um editor próprio, em que se posicionam obras e
                  se ajustam luzes e cores.
                </li>
                <li>
                  O museu abre no navegador, sem óculos de realidade virtual e
                  sem instalar nada, para não limitar a visita a quem tem
                  equipamento.
                </li>
                <li>
                  O 3D entra quando ajuda a ver a obra. Pinturas e vídeos
                  continuam planos.
                </li>
              </ul>
            </Choice>
          </Section>

          <Section id="caminhar">
            <p>
              Perder-se é um problema conhecido em mundos virtuais. No
              experimento de <Cite id="darken" />, pessoas sem pistas no
              ambiente ficaram desorientadas e tiveram muita dificuldade para
              completar a busca. <Cite id="bowman" /> observaram que saltar de
              um ponto a outro de forma instantânea está associado a mais
              desorientação. Já <Cite id="bederson" /> verificaram que animar a
              mudança de ponto de vista ajuda a lembrar como o espaço se
              organiza, sem deixar a tarefa mais lenta.
            </p>
            <p>
              O movimento, porém, pode fazer mal. <Cite id="laviola" /> descreve
              o enjoo causado por imagens em movimento enquanto o corpo está
              parado e avisa que não existe solução garantida. O{" "}
              <Cite id="xaur" /> recomenda evitar interações que provoquem enjoo
              e oferecer alternativas.
            </p>
            <Choice>
              <ul>
                <li>
                  A visita começa numa recepção com um mapa do museu, que mostra
                  onde a pessoa está. O mapa acompanha a visita em todas as
                  salas, também como lista.
                </li>
                <li>
                  Cada porta diz para onde leva. O nome do lugar atual aparece
                  na tela e é anunciado a leitores de tela.
                </li>
                <li>
                  Na visita guiada, um guia caminha até a próxima obra e a
                  câmera o acompanha. Assim se vê o trajeto, em vez de saltar
                  entre pontos.
                </li>
                <li>
                  “Pular caminhada” está sempre disponível. Se o aparelho pede
                  para reduzir movimento, a caminhada não acontece.
                </li>
              </ul>
              <p>
                “Ir até” é uma troca consciente: o salto pode desorientar, mas
                poupa tempo e esforço de quem já sabe o que procura.
              </p>
            </Choice>
          </Section>

          <Section id="interacao">
            <p>
              A área de interação humano-computador estuda como as pessoas usam
              sistemas e como projetá-los para elas. Partimos das dez
              heurísticas de <Cite id="nielsen" />, princípios gerais usados
              para projetar e avaliar interfaces. Estas cinco pesaram mais nas
              nossas decisões:
            </p>
            <dl className="foundations-heuristics">
              {heuristics.map(([principle, practice]) => (
                <div key={principle}>
                  <dt>{principle}</dt>
                  <dd>{practice}</dd>
                </div>
              ))}
            </dl>
          </Section>

          <Section id="acessibilidade">
            <p>
              No Brasil, o acesso à cultura em formato acessível é um direito
              previsto na <Cite id="lbi" />. Para o site, seguimos como
              referência as <Cite id="wcag" />, no nível AA. Para o espaço 3D,
              somamos o <Cite id="xaur" />, que pede ações possíveis em
              diferentes dispositivos e pontos de referência claros para se
              orientar.
            </p>
            <p>
              <Cite id="oliveira" /> avaliaram um tour virtual com pessoas
              surdas e encontraram 34 problemas de usabilidade e três de
              acessibilidade. Tradução em Libras, placas de orientação e ajuda
              durante o uso apoiaram a compreensão e a autonomia. O estudo
              mostra por que acessibilidade em visita virtual precisa ser
              testada com quem vai usar.
            </p>
            <Choice>
              <ul>
                <li>
                  O conteúdo de cada obra existe fora da cena 3D, em texto, com
                  descrição e créditos.
                </li>
                <li>Todo o museu pode ser percorrido só com o teclado.</li>
                <li>
                  Os vídeos do museu começam sem som, e as narrações têm
                  transcrição.
                </li>
                <li>
                  Um painel reúne tamanho do texto, alto contraste, leitura
                  facilitada, salas mais claras e tradução automática em Libras.
                </li>
              </ul>
            </Choice>
          </Section>

          <Section id="autoria">
            <p>
              <Cite id="simon" /> diferencia projetos em que o público contribui
              com algo já definido, colabora no processo ou cria junto desde o
              início. <Cite id="caswell" /> propõem que arquivos sejam guiados
              por uma ética do cuidado, com responsabilidade por quem criou, por
              quem é retratado, por quem usa e pela comunidade.
            </p>
            <p>
              Cuidado também está na forma de descrever. O <Cite id="tmdc" />{" "}
              reúne práticas para catalogar materiais de pessoas trans e de
              gênero diverso, com respeito à forma como cada uma se nomeia. E o{" "}
              <Cite id="spectrum" />, padrão de gestão de acervos, trata
              documentação, direitos e revisão como parte do trabalho do museu.
            </p>
            <Choice>
              <ul>
                <li>
                  Artistas podem ter conta própria para propor obras e montar a
                  sua sala.
                </li>
                <li>
                  A curadoria revisa antes de publicar, e o rascunho fica
                  separado do que o público vê.
                </li>
                <li>
                  Cada obra traz créditos de autoria e da mídia. Reproduções
                  dependem de autorização, e uma obra pode sair do ar sem ser
                  apagada.
                </li>
                <li>
                  Informações sobre identidade de gênero só devem entrar com o
                  consentimento da pessoa.
                </li>
              </ul>
            </Choice>
          </Section>

          <Section id="limites">
            <p>Este embasamento tem limites, e preferimos dizer quais são:</p>
            <ul>
              <li>
                Ainda não fizemos testes formais com visitantes. Não sabemos se
                a caminhada guiada ajuda as pessoas a se orientarem neste museu.
              </li>
              <li>
                Parte dos estudos sobre navegação usou outros equipamentos, e
                alguns têm mais de vinte anos. Servem como orientação, não como
                garantia.
              </li>
              <li>
                A tradução automática em Libras não substitui intérpretes nem a
                avaliação por pessoas surdas.
              </li>
              <li>
                A acessibilidade depende também do conteúdo: cada obra nova
                precisa de boa descrição e transcrição.
              </li>
            </ul>
            <p>
              O próximo passo é observar visitas reais, inclusive de pessoas com
              deficiência, e rever as escolhas a partir disso. Este texto muda
              junto com o museu.
            </p>
          </Section>

          <section id="referencias" aria-labelledby="referencias-titulo">
            <h2 id="referencias-titulo">Referências</h2>
            <p>Links conferidos em 22 de dezembro de 2026.</p>
            <ul className="foundations-references">
              {Object.entries(references).map(([id, ref]) => (
                <li key={id} id={`ref-${id}`} tabIndex={-1}>
                  {ref.authors} <cite>{ref.title}</cite> {ref.details}{" "}
                  <a href={ref.url} aria-label={`Abrir a fonte: ${ref.title}`}>
                    Abrir a fonte
                  </a>
                </li>
              ))}
            </ul>
          </section>
          <div className="foundations-next">
            <AppLink page="visit" go={go}>
              Entrar no museu <ArrowRight size={16} aria-hidden="true" />
            </AppLink>
            <AppLink page="catalog" go={go}>
              Ver o acervo <ArrowRight size={16} aria-hidden="true" />
            </AppLink>
          </div>
        </article>
      </div>
    </main>
  );
}
