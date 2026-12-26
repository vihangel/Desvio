import { ENTRE_FIOS_TEXTS } from "./entreFiosTexts";
// The catalogue of "Entre Fios & Tramas: TRANSgressões de Gênero", as the artist
// published it: a picture of each page, in public/art/linscker/catalogo, and
// the words in them, for whoever cannot read a picture.
export const CATALOGUE = {
  title: "Entre Fios & Tramas: TRANSgressões de Gênero",
  pages: 38,
  // Every page is an A5 lying down.
  width: 1500,
  height: 1058,
  // The file the exhibition's own site offers.
  original:
    "https://drive.google.com/file/d/1NWVLKEM6fVyVHsSsuXmcNPemUq0Fi5eW/view",
};
export interface CatalogueSection {
  // Its first page; it goes on until the next one starts.
  page: number;
  title: string;
  recordId?: string;
  text: string[];
}
const wall = (title: string) =>
  ENTRE_FIOS_TEXTS.find((t) => t.title === title)!.paragraphs;
const record = (number: number) =>
  `00000000-0000-4000-8000-${String(number).padStart(12, "0")}`;
export const CATALOGUE_SECTIONS: CatalogueSection[] = [
  {
    page: 1,
    title: "Capa",
    text: [
      "Capa de retalhos roxos, vermelhos e rosa, com uma flor bordada. Depois, um bordado de fios e contas e o título da exposição dentro de um círculo de contas.",
    ],
  },
  {
    page: 4,
    title: "Linscker Marim",
    text: [
      "Retrato da artista sob um tule rosa, com contas e linhas sobre o rosto.",
      "“Que você possa mergulhar nas narrativas entrelaçadas criadas de maneira singular e que minha arte se torne uma linha para reflexões profundas sobre identidade e liberdade.” Linscker Marim",
    ],
  },
  { page: 6, title: "Apresentação", text: wall("Apresentação") },
  { page: 8, title: "Subversão de gênero", text: wall("Subversão de gênero") },
  { page: 10, title: "Mundo rosa", text: wall("Mundo rosa") },
  { page: 13, title: "Obras", text: ["Abertura da parte das obras."] },
  {
    page: 14,
    title: "A Neca da Boneca",
    recordId: record(1001),
    text: [
      "Técnica mista. 175 × 182 cm. Tecido, linha de costura, linha de bordado, fios de macramê e aplicações em pérolas. 2023.",
      "Ao reviver memórias de minha infância lembro-me de aos 7-8 anos, ir à casa de uma vizinha e passar horas brincando com suas bonecas Polly. Claro que ao sair de casa, carregava comigo meus brinquedos pois como poderia eu, brincar com bonecas? Fazer isso escondido dos meus pais era libertador ao mesmo tempo que arriscado. E se eu fosse pega? E se uma das bonecas quebrasse em minhas mãos? E se aquela boneca fosse minha? E se eu fosse a boneca? E se ela fosse eu?",
      "Criar uma boneca travesti é como adicionar uma nova cor a uma paleta de tons já existente. É como reconhecer a necessidade de inclusão e diversidade em um mundo onde a representatividade é fundamental. Assim como diferentes bonecas representam uma variedade de culturas, profissões e estilos, uma boneca travesti mostra-se como um passo importante para refletir a diversidade de identidades de gênero na sociedade. É uma oportunidade de oferecer visibilidade e validação para crianças trans e suas identidades, permitindo que se vejam representadas e aceitas desde cedo. Criar uma boneca travesti é mais do que uma simples peça de brinquedo; é um ato de reconhecimento e celebração da pluralidade de identidades de gênero, promovendo a aceitação e a compreensão da diversidade humana desde a infância.",
      "Ao reviver suas memórias, na sua infância, quais foram suas válvulas de escape para ser quem você realmente é?",
    ],
  },
  {
    page: 16,
    title: "Brincando de boNECA",
    recordId: record(1009),
    text: [
      "Fotoperformance.",
      "Dez fotografias da mesma figura, vestida de malha rosa da cabeça aos pés, em poses acrobáticas, deitada ou apoiada nos braços.",
    ],
  },
  {
    page: 18,
    title: "Retificada",
    recordId: record(1002),
    text: [
      "Técnica mista. 33 × 24 cm. Tecido, folha de acetato, linha de bordado, linha de costura, caneta esferográfica com tinta à base d’água e apliques. 2023.",
      "A retificação do nome e gênero na certidão de nascimento é uma etapa crucial para pessoas trans, pois representa o reconhecimento legal e a validação de suas identidades.",
      "Este processo não apenas reflete a auto identificação de gênero das pessoas trans, mas também promove sua inclusão e respeito na sociedade. Ter documentos que correspondam à identidade de gênero vivida é fundamental para acessar serviços básicos, emprego, saúde e educação sem discriminação. Além disso, a retificação traz um impacto significativo na saúde mental, reduzindo a ansiedade, depressão e os efeitos negativos decorrentes da incongruência entre a identidade de gênero e a documentação oficial. Assim, a retificação de nome e gênero na certidão de nascimento não é apenas um ato legal, mas também um ato de respeito, dignidade e reconhecimento da existência das pessoas trans.",
      "A sua existência é validada pela sociedade ao qual você está inserida?",
    ],
  },
  {
    page: 20,
    title: "Além das Amarras",
    recordId: record(1003),
    text: [
      "Técnica mista. 59 × 111 cm. Tecido, linha de costura, fibra siliconada, linha de bordado e apliques. 2024.",
      "A imposição de preceitos binários na moda reflete uma visão limitada e restritiva, que perpetua estereótipos de gênero. Ao insistir em categorias rígidas, essa abordagem nega a diversidade e complexidade das identidades de gênero. A moda, quando adere a esses padrões, contribui para a marginalização de indivíduos que não se encaixam nesses moldes predefinidos, limitando a expressão pessoal e reforçando normas arcaicas.",
      "O espartilho, historicamente utilizado para moldar corpos femininos conforme padrões estéticos, é um exemplo emblemático dessa imposição. Ao forçar uma silhueta “ideal”, o espartilho não apenas é fisicamente desconfortável, mas também simboliza a opressão das mulheres ao longo da história. Ele representa uma tentativa de controlar e restringir o corpo feminino, subjugando a liberdade e autonomia das mulheres.",
      "Nossa sociedade evoluiu, reconhecendo a diversidade de formas, tamanhos e identidades de gênero. A moda, como forma de expressão, deve se libertar desses preceitos binários e abraçar uma abordagem inclusiva, promovendo a aceitação e celebração da individualidade. Ao apresentar as expressões transgêneras em um espartilho não conformista, a artista busca desconstruir concepções ultrapassadas na moda promovendo reflexões acerca de uma cultura mais igualitária e respeitosa com a variedade de experiências humanas.",
      "Você é aquilo que você veste, ou o que você veste é aquilo que você é?",
    ],
  },
  {
    page: 22,
    title: "Olhar de Retorno",
    recordId: record(1004),
    text: [
      "Técnica mista. 37 × 33 cm. Base em MDF, tecido, gesso, tinta spray, linha de bordar, renda e aplicações em pérola. 2023.",
      "Durante a infância, buscava nos outros algo semelhante para validar minha existência, mas, infelizmente, os olhares que me retornavam destacavam sempre o quanto eu era percebida como diferente. Com o tempo, esses olhares passaram a rotular essas diferenças, resultando em contínuos processos de violência psicológica. Agora, compreendendo-me como travesti, percebo os olhares que se dirigem ao meu corpo ao transitar por diferentes espaços. Alguns desses olhares continuam a me violentar mas sei que em algum lugar, alguém me observa, podendo reconhecer e validar sua própria existência através da minha jornada.",
      "Observar o outro e a si mesma, além de ser observada pelo outro, é como uma dança de espelhos em constante movimento. Quando olhamos para alguém, é como se estivéssemos diante de um espelho refletindo não apenas a pessoa à nossa frente, mas também partes de nós mesmas. Esse olhar de retorno nos mostra não apenas a imagem do outro, mas também nos revela aspectos de nossa própria essência e maneira de enxergar o mundo. É como se, ao observar alguém, recebêssemos de volta um reflexo que revela tanto sobre nós mesmas quanto sobre o outro. Da mesma forma, ser observada pelo outro cria um eco de reflexões mútuas, onde nossas ações, pensamentos e emoções são espelhadas e interpretadas por aqueles que nos observam, criando um ciclo interminável de troca de percepções e autoconhecimento.",
      "O que você vê, quando retorna o olhar para si?",
    ],
  },
  {
    page: 24,
    title: "TODAFEITAELAÉPERFEITA?!",
    recordId: record(1005),
    text: [
      "Técnica mista. 40 × 20 cm. Tinta acrílica sobre tela, tecido, algodão, linha de bordar e apliques. 2023.",
      "Em um mundo baseado em percepções binárias de gênero, ao reivindicar-se enquanto pessoa trans estamos sujeitas a imposições sociais para nos encaixarmos novamente em um padrão idealizado de gênero. A pressão estética que recai sobre corpos trans, faz com que vivamos constantes crises de disforia por nos vermos distantes destes ideais. O sentimento de insatisfação e rejeição do próprio corpo faz com que muitas pessoas recorram a procedimentos indevidos, na busca por se adequar a estes padrões.",
      "Comparar a recorrência excessiva a procedimentos cirúrgicos para buscar validação enquanto pessoa cis por uma pessoa trans é como tentar corrigir uma página de um livro cujo enredo já está perfeitamente escrito. É como se alguém tentasse incessantemente editar uma história que já é completa e autêntica, buscando constantemente modificar detalhes, na esperança de se adequar a uma narrativa predefinida. Assim como um texto bem escrito não precisa de revisões excessivas, a identidade de gênero de uma pessoa trans não deveria ser submetida a uma série interminável de procedimentos cirúrgicos na busca por uma validação externa ou por se encaixar em estereótipos de gênero. A busca por conformidade excessiva pode obscurecer a verdadeira essência e a autenticidade da identidade, enquanto a aceitação e celebração da diversidade de identidades de gênero são essenciais para uma compreensão mais ampla e inclusiva da humanidade.",
      "O desejo de mudança sobre o seu corpo parte de você, ou de uma imposição do outro?",
    ],
  },
  {
    page: 26,
    title: "Aquendada",
    recordId: record(1006),
    text: [
      "Técnica mista. 22 × 22 × 60 cm. Base em MDF, massa para escultura, tinta acrílica, tule, renda, linha de bordado e apliques. 2023.",
      "Do pajubá, aquendar, significa esconder. Prática comum entre travesti, aquendar a neca - esconder o pau - consiste no ato de comprimir a genitália afim de anular o volume e causar a impressão visual de ser uma buceta.",
      "Ao nos referirmos a corpos que performam as trans feminilidades que estão aquendadas, pressupomos que estes corpos possuem um pau que está “escondido”. Esconder algo que todo mundo já sabe é como um segredo aberto, onde mesmo que não seja explicitamente mencionado, sua presença é tão evidente quanto a luz do sol em um dia claro. É como guardar um elefante em uma sala pequena; por mais que se tente ignorar, sua presença é inegável e óbvia para todos ao redor. Da mesma forma, esconder algo já conhecido por todos pode ser como tentar silenciar uma verdade que se expressa por si só – travestis biologicamente possuem pau – tornando-se um exercício fútil de dissimulação em um ambiente onde a verdade já é amplamente reconhecida.",
      "Quem esconde, esconde de quem?",
    ],
  },
  {
    page: 28,
    title: "Balaio de Bubu",
    recordId: record(1007),
    text: [
      "Técnica mista. 30 × 30 cm. Peneira de aço, tinta spray, tecido, linha de bordar e miçangas. 2023.",
      "Imagine que a cirurgia de redesignação de gênero para uma mulher trans seja comparável a um capítulo final em um livro que muitos insistem em considerar como obrigatório para validar toda a narrativa. É como se a sociedade visse essa cirurgia como a última página que deve ser alcançada para validar a jornada de uma mulher trans, ignorando ou minimizando toda a história anterior, repleta de vivências, desafios e sentimentos que compõem sua identidade. No entanto, focar apenas na cirurgia de redesignação como o ápice da transição de gênero é semelhante a julgar um livro apenas por sua conclusão, sem apreciar ou entender a complexidade e a riqueza de cada capítulo anterior. A real necessidade da cirurgia de redesignação de gênero para uma mulher trans deve ser vista como uma escolha pessoal, não como um marco final que define sua identidade, respeitando-se o direito de cada indivíduo de expressar e viver sua identidade de gênero da maneira que se sente mais autêntico e confortável.",
      "A quem se deve a redesignação?",
    ],
  },
  {
    page: 30,
    title: "Anatomicamente Estigmatizada",
    recordId: record(1008),
    text: [
      "Técnica mista. 52 × 56 × 13 cm. Tecido, atadura gessada, goma para tecido, algodão, tinta acrílica, linha de bordado e apliques. 2024.",
      "O reducionismo genitalista é uma abordagem que simplifica a identidade de gênero para se basear exclusivamente em características genitais. No contexto dos corpos trans, essa perspectiva limitada desconsidera a complexidade das experiências transgênero, focando apenas na anatomia física. É crucial reconhecer que a identidade de gênero vai além dos órgãos genitais, abrangendo aspectos psicológicos, sociais e culturais. Ao adotar uma visão mais abrangente, podemos promover uma compreensão mais inclusiva e respeitosa das diversas identidades de gênero existentes.",
      "Para além disso, a exotificação e objetificação de corpos trans são manifestações prejudiciais de preconceito que perpetuam estigmas e desrespeitam a dignidade das pessoas transgênero. Ao exotificar, essas pessoas são tratadas como “diferentes” de maneira sensacionalista, reforçando estereótipos prejudiciais. A objetificação, por sua vez, reduz as pessoas trans a meros objetos de desejo, ignorando suas identidades e contribuindo para um ambiente hostil. É imperativo reconhecer a individualidade e a diversidade das experiências trans, promovendo um respeito genuíno pela autodeterminação e pela dignidade de cada indivíduo. Essa conscientização é essencial para combater o preconceito e criar sociedades mais inclusivas e respeitosas.",
      "Quais estigmas recaem sobre o seu corpo?",
    ],
  },
  {
    page: 32,
    title: "Emaranhados Psíquicos",
    recordId: record(101),
    text: wall("Vídeo arte · Emaranhados Psíquicos"),
  },
  {
    page: 36,
    title: "Ficha técnica",
    text: [
      "Obras e concepção geral: Linscker Marim.",
      "Captura e edição de imagens: Vitor Costa.",
      "Direção fotográfica: Alice Anayumi.",
      "Identidade visual: Vih Angel.",
      "Desenvolvedora web: Sofia Sartori.",
      "Figurinista: Renan Giordane.",
      "Trilha sonora e sonoplastia: Alma Miranda.",
      "Acessibilidade: Isabela Tomazoni.",
      "Comunicação: Samanda Diwake.",
      "Realização: FARM e Instituto Precisa Ser.",
    ],
  },
];
export const cataloguePage = (page: number) =>
  `/art/linscker/catalogo/${String(page).padStart(2, "0")}.webp`;
export const sectionAt = (page: number): CatalogueSection =>
  CATALOGUE_SECTIONS.filter((s) => s.page <= page).at(-1) ??
  CATALOGUE_SECTIONS[0];
