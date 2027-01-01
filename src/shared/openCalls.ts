import { MAP_HOW, MAP_INVITE, MAP_SIGN_UP } from "./artistMapTexts";
// The museum's calls, shown on their own page and in the reception of the 3D
// museum. Being in a list of the museum is not the same as having a work on
// show: each call says what it is for.
export interface OpenCall {
  title: string;
  // The place of the museum it is about.
  image: string;
  alt: string;
  // What to know before anything else.
  notice: string;
  text: string;
  asks: string[];
  form: string;
  action: string;
}
export const OPEN_CALLS: OpenCall[] = [
  {
    title: "Mapa de artistas trans de Mato Grosso",
    image: "/chamadas/mapa.webp",
    alt: "O mapa de Mato Grosso na parede da sala Memória do museu, com as cidades marcadas.",
    notice: MAP_INVITE,
    text: `${MAP_HOW} Quem visita o museu toca na sua cidade, vê o seu nome e conhece o seu trabalho pela apresentação e pelos links que você autorizar.`,
    asks: [
      "As chamadas para expor obras são divulgadas à parte.",
      "O mapa mostra a cidade, nunca o endereço, o CPF ou o telefone.",
      "A equipe lê cada cadastro antes de colocar no mapa.",
    ],
    form: MAP_SIGN_UP,
    action: "Fazer parte do mapa",
  },
  {
    title: "Biblioteca de pesquisadores trans",
    image: "/postais/biblioteca.webp",
    alt: "A biblioteca do museu, com estantes de livros.",
    notice: "Este cadastro é para pesquisas e textos, não para obras de arte.",
    text: "Para quem quer autorizar que sua produção acadêmica, como artigo, monografia, dissertação ou tese, faça parte da biblioteca do museu.",
    asks: [
      "O texto continua sendo seu.",
      "A equipe lê cada cadastro antes de colocar na biblioteca.",
    ],
    form: "https://forms.gle/C7hgyvAdvZdQu4oN9",
    action: "Cadastrar uma pesquisa",
  },
];
export const FORM_NOTE =
  "O formulário abre no Google e pede para entrar em uma conta Google, porque recebe arquivos.";
export const EXHIBITION_CALLS =
  "Chamadas para expor obras, com ou sem pagamento, e para oficinas vão aparecer aqui quando abrirem. Hoje não há nenhuma aberta.";
