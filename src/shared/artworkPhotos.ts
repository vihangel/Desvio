// Photographs of the works of "Entre Fios & Tramas", besides the one the museum
// shows in the room. Made from the artist's own files, in public/art/linscker/
// fotos, where each has a small square version beside it.
export interface Photo {
  src: string;
  mini: string;
  alt: string;
}
export interface Album {
  credit: string;
  // Where the exhibition's catalogue talks about the work.
  page?: number;
  photos: Photo[];
}
// As the exhibition's catalogue lists them.
const CREDITS = {
  estudio:
    "Fotos: Vitor Costa (captura e edição) e Alice Anayumi (direção fotográfica), segundo o catálogo da exposição.",
  video:
    "Cenas da videoarte e cartaz. Imagens: Vitor Costa e Alice Anayumi; identidade visual: Vih Angel, segundo o catálogo da exposição.",
  exposicao: "Fotos da exposição, em 2024. Autoria não informada.",
  petala: "Fotos cedidas por Linscker Marim. Autoria não informada.",
};
const album = (
  name: string,
  credit: keyof typeof CREDITS,
  photos: Record<number, string>,
  page?: number,
): Album => ({
  credit: CREDITS[credit],
  page,
  photos: Object.entries(photos).map(([number, alt]) => ({
    src: `/art/linscker/fotos/${name}-${number}.webp`,
    mini: `/art/linscker/fotos/${name}-${number}-mini.webp`,
    alt,
  })),
});
const record = (number: number) =>
  `00000000-0000-4000-8000-${String(number).padStart(12, "0")}`;
// In a folder of their own, numbered as on the wall (see domain/photoWall).
const petala = [
  "Em pé diante do fundo amarelo, a figura traz as duas folhas verdes cruzadas sobre o corpo.",
  "De corpo inteiro, com as folhas verdes ao lado do rosto e flores brancas no chão.",
  "Meio corpo, com o rosto apoiado entre duas folhas verdes.",
  "O rosto inclinado, com uma folha verde encostada na bochecha.",
  "De perto, uma folha verde cobre metade do rosto amarelo.",
  "Os braços abertos, com as folhas verdes estendidas para a frente.",
  "Em uma cadeira, com uma grande flor branca no colo.",
  "A mesma cena mais de perto, com a flor branca diante do corpo.",
  "Detalhe da flor branca no colo, com a boca de coração roxo no alto.",
  "Detalhe da barra de babados do vestido verde, sobre flores brancas.",
  "No chão, apoiada em um braço, entre flores e uma folha verde.",
  "De perto, a cabeça deitada para o lado, com uma folha verde à frente.",
];
const ALBUMS: Record<string, Album> = {
  [record(1010)]: {
    credit: CREDITS.petala,
    photos: petala.map((alt, i) => ({
      src: `/art/linscker/petala/petala-${i + 1}.webp`,
      mini: `/art/linscker/petala/petala-${i + 1}-mini.webp`,
      alt,
    })),
  },
  [record(1001)]: album(
    "a-neca-da-boneca",
    "estudio",
    {
      1: "A boneca de tecido rosa estendida no chão branco, com braços e pernas abertos.",
      2: "A boneca deitada no chão com uma mão na cabeça e a outra na cintura.",
      3: "Detalhe da cabeça da boneca, com olhos de pérolas rosa-claro e boca de contas magenta, sobre uma maca vermelha.",
    },
    14,
  ),
  [record(1002)]: album(
    "retificada",
    "estudio",
    {
      1: "A certidão bordada, inteira, contornada por pérolas.",
      2: "A certidão bordada vista de lado, com as pérolas presas por linha na borda.",
    },
    18,
  ),
  [record(1003)]: album(
    "alem-das-amarras",
    "estudio",
    {
      1: "A obra vestida: malha rosa, espartilho de cetim com babados nos braços, cordões vermelhos e roxos e genitália de tecido.",
      2: "A obra vestida, de corpo inteiro, com sapatos vermelhos de salto.",
      3: "A figura de espartilho ergue uma tesoura e segura pelos fios a obra Aquendada, coberta de tule.",
    },
    20,
  ),
  [record(1004)]: album(
    "olhar-de-retorno",
    "estudio",
    {
      1: "O rosto em relevo de frente, sobre a base oval magenta contornada por renda.",
      2: "Detalhe do rosto: linhas vermelhas sobre a pele rosa e a abertura na testa.",
      3: "Uma figura de máscara e malha rosa segura o relevo diante do próprio rosto.",
    },
    22,
  ),
  [record(1005)]: album(
    "todafeitaelaeperfeita",
    "estudio",
    {
      1: "A tela inteira, com os cabelos de linha rosa caindo pelos lados.",
      2: "Detalhe do olho maquiado, da sobrancelha brilhante e dos cabelos de linha com uma flor.",
      3: "Um pé de sapato vermelho pisa na parte de cima da tela, em pé no chão.",
    },
    24,
  ),
  [record(1006)]: album(
    "aquendada",
    "estudio",
    {
      1: "A peça suspensa por fios, com o tule aberto no alto.",
      2: "Detalhe da base: a genitália modelada, coberta pelo tule e pelo laço cor de pêssego.",
      3: "A figura de espartilho segura a peça pelos fios, com uma tesoura na outra mão.",
    },
    26,
  ),
  [record(1007)]: album(
    "balaio-de-bubu",
    "estudio",
    {
      1: "A peneira de frente, com as oito vulvas de tecido.",
      2: "Detalhe da borda, com o nome da obra escrito em miçangas vermelhas.",
      3: "Na videoarte, a figura de malha rosa segura a peneira ao lado do rosto.",
    },
    28,
  ),
  [record(1008)]: album(
    "anatomicamente-estigmatizada",
    "estudio",
    {
      1: "A máscara de frente, com o ornamento vermelho e o tule em volta.",
      2: "A máscara deitada, vista de lado, com os elementos esculpidos na testa.",
      3: "Na videoarte, a figura veste a máscara e a segura com as duas mãos.",
    },
    30,
  ),
  [record(1009)]: album(
    "brincando-de-boneca",
    "estudio",
    {
      1: "A figura de malha rosa equilibrada no chão, com uma perna para o alto.",
      2: "A figura deitada, apoiada nos braços, olhando para quem vê.",
      3: "Retrato da figura com a mão no queixo, olhos de pérolas e boca de contas.",
    },
    16,
  ),
  [record(101)]: album(
    "emaranhados-psiquicos",
    "video",
    {
      1: "Uma figura leva uma bandeja até outra, deitada em uma maca vermelha; as duas vestem malha rosa com genitália de tecido.",
      3: "A figura de espartilho e máscara vermelha leva as mãos ao rosto.",
      4: "Duas figuras de espartilho, frente e costas, em um estúdio claro.",
      5: "Cartaz da videoarte: a figura de malha rosa olha para uma seringa, ao lado do título.",
    },
    32,
  ),
  [record(100)]: album(
    "entre-fios",
    "exposicao",
    {
      1: "A sala da exposição em 2024, com tules, as obras nas paredes e a boneca suspensa por fios.",
      2: "O título da exposição escrito à mão na parede da entrada.",
    },
    1,
  ),
};
export const albumOf = (recordId: string): Album | undefined =>
  ALBUMS[recordId];
