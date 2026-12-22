export type Artist = {
  id: string;
  name: string;
  location: string;
  bio: string;
  source: string;
};
export type Artwork = {
  id: string;
  title: string;
  author: string;
  year: number | null;
  room: number;
  type: "image" | "model";
  image?: string;
  modelUrl?: string;
  description: string;
  source?: string;
  kind?: string;
  rights?: "reference" | "demo" | "licensed";
};
export const artists: Artist[] = [
  {
    id: "linscker",
    name: "Linscker Marim",
    location: "Rondonópolis, MT",
    bio: "Artista visual, pesquisadora e professora com trabalhos em moda, arte têxtil, performance e audiovisual. Idealizou Entre Fios & Tramas, financiada em 2024 pela FARM e pelo Instituto Precisa Ser.",
    source: "https://panorama.labfront.com.br/os-artistas/",
  },
  {
    id: "sol",
    name: "O Sol Ferreira",
    location: "Cuiabá e Várzea Grande, MT",
    bio: "Multiartista transmasculino de Mato Grosso. Sua produção cruza artes visuais, literatura, performance, memória e território.",
    source:
      "https://www.hnt.com.br/cuiabanalia/exposicao-homem-fruta-homem-mato-destaca-trajetoria-de-o-sol-ferreira-na-ufmt/510752",
  },
];
export const rooms = [
  {
    name: "Fios e dissidências",
    subtitle: "Linscker · corpo, moda e audiovisual",
  },
  {
    name: "Corpo e território",
    subtitle: "O Sol · memória, natureza e identidade",
  },
  {
    name: "Arquivos em movimento",
    subtitle: "Videoartes, pesquisa e documentação",
  },
];
// Position of each original work in the first catalogue. Their UUIDs come from
// it and are shared with the database, so removed works keep their number.
export const ORIGINAL_ORDER = [
  "fios",
  "emaranhados",
  "manga",
  "homem",
  "transformacao",
  "cara",
  "estudo",
];
export const artworks: Artwork[] = [
  {
    id: "fios",
    title: "Entre Fios & Tramas: TRANSgressões de Gênero",
    author: "Linscker Marim",
    year: 2024,
    room: 0,
    type: "image",
    image: "/art/desvio-fios.svg",
    description:
      "Exposição individual realizada em 2024, com financiamento da FARM e do Instituto Precisa Ser. Pesquisa moda, memória e dissidência de gênero.",
    source: "https://panorama.labfront.com.br/os-artistas/",
    kind: "Exposição",
    rights: "reference",
  },
  {
    id: "emaranhados",
    title: "Emaranhados Psíquicos",
    author: "Linscker Marim",
    year: 2024,
    room: 0,
    type: "image",
    image: "/art/desvio-emaranhados.svg",
    description:
      "Videoarte de 2024 listada no catálogo Panorama 7, cujo texto aborda as relações entre ego, id e superego.",
    source: "https://panorama.labfront.com.br/obras-2026/",
    kind: "Videoarte",
    rights: "reference",
  },
  {
    id: "transformacao",
    title: "Trans•forma•ação",
    author: "Linscker Marim e coletivo",
    year: null,
    room: 2,
    type: "image",
    image: "/art/desvio-transformacao.svg",
    description:
      "Videoarte coletiva com mais três artistas de Rondonópolis, selecionada para o 26º Salão Jovem Arte de Cuiabá. Ano de criação a confirmar.",
    source: "https://panorama.labfront.com.br/os-artistas/",
    kind: "Videoarte coletiva",
    rights: "reference",
  },
  {
    id: "estudo",
    title: "Estudo tridimensional do Desvio",
    author: "Equipe Desvio",
    year: 2026,
    room: 2,
    type: "model",
    description:
      "Escultura procedural apenas para teste técnico. Não representa obra das pessoas artistas documentadas.",
    kind: "Demonstração técnica",
    rights: "demo",
  },
];
export const exhibition = {
  title: "Corpos, fios e territórios",
  subtitle: "Acervo Trans de Mato Grosso",
  status: "research",
  notice:
    "Prévia curatorial independente. Painéis editoriais sem reproduzir obras originais.",
};
