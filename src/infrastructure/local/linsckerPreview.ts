import type {
  CollectionSnapshot,
  MediaAsset,
  TechnicalDetails,
} from "../../domain/entities";
import { placeOf, scenographyFor } from "../../domain/scenography";
import { mountingOf, roomSlots } from "../../domain/slots";
import { seedId } from "./seed";
interface Sample {
  // Its page on the exhibition's site, unless it has none there.
  number: number;
  unlisted?: boolean;
  title: string;
  year: number | null;
  kind?: string;
  // A picture, or a 3D model.
  image?: string;
  model?: string;
  description: string;
  alt: string;
  // Who made what is shown, when it is neither of the two usual cases below.
  attribution?: string;
  technicalDetails: TechnicalDetails;
}
const samples: Sample[] = [
  {
    number: 3,
    title: "Além das Amarras",
    year: 2024,
    model: "/art/linscker/alem-das-amarras.glb",
    description:
      "A obra tensiona normas de gênero na moda ao transformar o espartilho em uma composição que rompe com a ideia de um corpo ideal. Síntese editorial a partir do texto da artista no catálogo da exposição.",
    alt: "Figura em pé, em tamanho de gente e de pernas afastadas, coberta por malha rosa da cabeça aos pés, com olhos contornados por pérolas rosa-claro e boca de contas magenta. Veste um espartilho de cetim rosa com abas largas na cintura, onde apoia as mãos, babados rígidos nos braços e sapatos vermelhos. Cordões vermelhos, roxos e rosa se cruzam sobre o espartilho e pendem quase até o chão.",
    attribution:
      "Obra: Linscker Marim, Entre Fios & Tramas — TRANSgressões de Gênero. Reconstituição 3D aproximada, feita pela equipe do museu a partir de fotos da obra vestida, sem a genitália de tecido que aparece nelas; não é o arquivo da artista.",
    technicalDetails: {
      technique: "Mista",
      dimensions: "59 × 111 cm",
      materials:
        "Tecido, linha de costura, fibra siliconada, linha de bordado e apliques.",
    },
  },
  {
    number: 1,
    title: "A Neca da Boneca",
    year: 2023,
    model: "/art/linscker/a-neca-da-boneca.glb",
    description:
      "A artista parte de lembranças de infância para construir uma boneca travesti e refletir sobre representação, identidade e pertencimento. Síntese editorial a partir do texto da artista no catálogo da exposição.",
    alt: "Boneca de tecido rosa em tamanho de gente, no ar e de bruços. A cabeça é uma almofada oval, com olhos contornados por pérolas rosa-claro e boca de contas magenta, voltada para o chão. Um braço desce reto até a mão aberta, o outro se curva para baixo da barriga, a cintura é franzida, do quadril pende a genitália de tecido, um cilindro costurado, e as pernas se esticam para trás, com os pés caídos.",
    attribution:
      "Obra: Linscker Marim, Entre Fios & Tramas — TRANSgressões de Gênero. Reconstituição 3D aproximada, feita pela equipe do museu a partir de fotos da exposição, com a genitália de tecido simplificada; não é o arquivo da artista.",
    technicalDetails: {
      technique: "Mista",
      dimensions: "175 × 182 cm",
      materials:
        "Tecido, linha de costura, linha de bordado, fios de macramê e aplicações em pérolas.",
    },
  },
  {
    number: 2,
    title: "Retificada",
    year: 2023,
    model: "/art/linscker/retificada.glb",
    description:
      "A peça aborda o reconhecimento da identidade trans por meio da retificação de documentos e questiona o papel da validação social. Síntese editorial a partir do texto da artista no catálogo da exposição.",
    alt: "Certidão de nascimento bordada em tecido rosa, contornada por pérolas claras presas com linha. No alto, “República Federativa do Brasil” em arco sobre uma flor lilás; no meio, “Certidão de Nascimento” em roxo. Nas linhas em vermelho e rosa, o nome Linscker Marim aparece bordado mais forte que o resto.",
    technicalDetails: {
      technique: "Mista",
      dimensions: "33 × 24 cm",
      materials:
        "Tecido, folha de acetato, linha de bordado, caneta esferográfica com tinta à base d’água, linha de costura e apliques.",
    },
  },
  {
    number: 4,
    title: "Olhar de Retorno",
    year: 2023,
    model: "/art/linscker/olhar-de-retorno.glb",
    description:
      "Um rosto em relevo, percorrido por linhas de bordado, devolve o olhar de quem o observa. A obra parte da procura da artista por alguém em quem se reconhecer e trata o ver e o ser visto como uma troca. Síntese editorial a partir do texto da artista no catálogo da exposição.",
    alt: "Relevo de um rosto rosa percorrido por linhas vermelhas, com uma abertura em forma de amêndoa na testa, sobre base oval magenta contornada por contas e renda rosa.",
    technicalDetails: {
      technique: "Mista",
      dimensions: "37 × 33 cm",
      materials:
        "Base em MDF, tecido, gesso, tinta spray, linha de bordar, renda e aplicações em pérola.",
    },
  },
  {
    number: 5,
    title: "TODAFEITAELAÉPERFEITA?",
    year: 2023,
    model: "/art/linscker/todafeitaelaeperfeita.glb",
    description:
      "Retrato em uma tela de retalhos costurados, com cabelos de linha, maquiagem marcada e colar. A obra aborda a pressão estética sobre corpos trans e questiona a busca por validação externa. Síntese editorial a partir do texto da artista no catálogo da exposição.",
    alt: "Tela vertical de retalhos vermelhos, roxos e laranja, com o rosto de uma figura feminina de longos cabelos de linha rosa, olhos maquiados, lábios escuros, colar de contas e decote bordô.",
    technicalDetails: {
      technique: "Mista",
      dimensions: "40 × 20 cm",
      materials:
        "Tinta acrílica sobre tela, tecido, algodão, linha de bordar e apliques.",
    },
  },
  {
    number: 8,
    title: "Anatomicamente Estigmatizada",
    year: 2024,
    model: "/art/linscker/anatomicamente-estigmatizada.glb",
    description:
      "Máscara de retalhos com ornamento de cabeça em tecido vermelho, bordado e cercado de tule. Os elementos genitais esculpidos no rosto tornam visível a redução das pessoas trans à sua anatomia e questionam os estigmas que a acompanham. Síntese editorial a partir do texto da artista no catálogo da exposição.",
    alt: "Máscara de retalhos em tons de rosa, com dois pênis esculpidos na testa e uma vulva no lugar da boca, sob um ornamento vermelho com linhas brancas e contas rosas, contornado por um babado claro.",
    technicalDetails: {
      technique: "Mista",
      dimensions: "52 × 56 cm",
      materials:
        "Tecido, atadura gessada, goma para tecido, algodão, tinta acrílica, linha de bordado e apliques.",
    },
  },
  {
    number: 7,
    title: "Balaio de Bubu",
    year: 2023,
    model: "/art/linscker/balaio-de-bubu.glb",
    description:
      "Sobre a tela de uma peneira, oito vulvas de tecido, cada uma com formas e tons próprios, foram costuradas à mão e arrematadas com uma conta. A obra questiona a ideia de que a cirurgia de redesignação seria o capítulo final e obrigatório da vida de uma mulher trans e a defende como escolha pessoal. Síntese editorial a partir do texto da artista no catálogo da exposição.",
    alt: "Peneira redonda com o aro forrado de tecidos vermelhos, corais e bege. Na tela rosa estão costuradas oito vulvas de tecido, de formatos e tons diferentes, cada uma com uma conta rosa-clara. Na borda de cima, “Balaio de Bubu” está escrito com miçangas vermelhas.",
    attribution:
      "Obra: Linscker Marim, Entre Fios & Tramas — TRANSgressões de Gênero. Modelo 3D fornecido e ajustado pela equipe do museu, que refez a inscrição em miçangas a partir de uma foto da obra; autoria do modelo não informada.",
    technicalDetails: {
      technique: "Mista",
      dimensions: "30 × 30 cm",
      materials:
        "Peneira de aço, tinta spray, tecido, linha de bordar e miçangas.",
    },
  },
  {
    number: 6,
    title: "Aquendada",
    year: 2023,
    model: "/art/linscker/aquendada.glb",
    description:
      "Uma genitália modelada e pintada, sobre uma base redonda, fica coberta por um tule rosa transparente e amarrada com um laço. No pajubá, aquendar é esconder: entre travestis, comprimir a genitália para disfarçar o volume. Ao cobrir com um véu o que continua à vista, a obra pergunta quem esconde, e de quem. Síntese editorial a partir do texto da artista no catálogo da exposição.",
    alt: "Peça alta e estreita: sobre uma base redonda rosa, com contas magenta e pompons de tecido em volta, dois volumes lisos em tons de bege e rosa aparecem através de um tule rosa transparente. O tule é preso por um laço cor de pêssego com uma flor e se abre para cima como uma taça, com renda na borda.",
    attribution:
      "Obra: Linscker Marim, Entre Fios & Tramas — TRANSgressões de Gênero. Reconstituição 3D aproximada, feita pela equipe do museu a partir de fotos da obra, com a genitália modelada simplificada em volumes lisos; não é o arquivo da artista.",
    technicalDetails: {
      technique: "Mista",
      dimensions: "22 × 22 × 60 cm",
      materials:
        "Base em MDF, massa para escultura, tinta acrílica, tule, renda, linha de bordado e apliques.",
    },
  },
  {
    // Neither the site nor the wall texts mention it: the year, the technique
    // and the materials are still to be confirmed with the artist.
    number: 9,
    unlisted: true,
    attribution:
      "Obra: Linscker Marim, Entre Fios & Tramas — TRANSgressões de Gênero. Imagem: arquivo de impressão fornecido pela equipe do museu. Crédito fotográfico não informado.",
    title: "Brincando de boNECA",
    year: null,
    kind: "Fotoperformance",
    image: "/art/linscker/brincando-de-boneca.jpg",
    description:
      "Montagem de fotografias em que a mesma figura, vestida de malha rosa da cabeça aos pés, com máscara e genitália de tecido, se repete dez vezes. Em ponte, de pernas para o ar, deitada ou apoiada nos braços, ela muda de pose como uma boneca nas mãos de quem brinca. Descrição editorial a partir da imagem.",
    alt: "Dez recortes fotográficos de uma figura coberta por malha rosa, com contas em volta dos olhos e sobre a boca e genitália de tecido, em poses acrobáticas, deitada ou apoiada nos braços, sobre fundo rosa-claro.",
    technicalDetails: {
      technique: "",
      dimensions: "60 × 100 cm",
      materials: "",
    },
  },
];
// The reliefs hang at the fourth to eighth places for objects, and the
// photographs at the last one on the left wall.
const OBJECTS = 8;
const PICTURES = 6;
// The photographs have their room to themselves, as in the museum: "Trans•forma•ação" left it,
// and the study in 3D was only ever in the sample.
const REMOVED = [seedId(104), seedId(106)];
// The exhibition and its video had only a drawing in their place.
const PICTURES_FOUND: Record<string, Partial<MediaAsset>> = {
  [seedId(100)]: {
    src: "/art/linscker/entre-fios-e-tramas.webp",
    rights: "preview",
    alt: "Cartaz da exposição: por uma abertura oval em um tecido rosa, vê-se de perto um rosto de malha com olhos contornados por contas. No alto, o título Entre Fios & Tramas, TRANSgressões de Gênero; embaixo, as marcas FARM, Instituto Precisa Ser e Cria.",
    attribution:
      "Cartaz da exposição Entre Fios & Tramas — TRANSgressões de Gênero, de Linscker Marim. Identidade visual: Vih Angel, segundo a ficha técnica do catálogo.",
  },
  [seedId(101)]: {
    src: "/art/linscker/emaranhados-psiquicos.webp",
    rights: "preview",
    alt: "Cena da videoarte: de perfil, uma figura de malha rosa que cobre a cabeça, com olhos contornados por pérolas e boca de contas magenta, ergue uma seringa e olha para ela.",
    attribution:
      "Cena da videoarte Emaranhados Psíquicos, de Linscker Marim. Imagens: Vitor Costa (captura e edição) e Alice Anayumi (direção fotográfica), segundo a ficha técnica do catálogo.",
  },
};
// Non-persistent overlay. Public seed, drafts and editorial approval are untouched.
export function createLinsckerPreview(
  base: CollectionSnapshot,
): CollectionSnapshot {
  const snapshot = structuredClone(base);
  const artist = snapshot.artists.find((a) => a.id === seedId(1));
  const room = snapshot.rooms.find((r) => r.id === seedId(10));
  if (!artist || !room)
    throw new Error("A sala e o cadastro de Linscker não estão disponíveis.");
  for (const record of snapshot.records)
    if (REMOVED.includes(record.id)) record.status = "archived";
  for (const media of snapshot.media)
    Object.assign(media, PICTURES_FOUND[media.recordId]);
  const missingSamples = samples.filter(
    (sample) =>
      !snapshot.records.some(
        (record) => record.id === seedId(1000 + sample.number),
      ),
  );
  if (missingSamples.some((sample) => sample.model))
    room.pedestalSlots = Math.max(room.pedestalSlots ?? 2, OBJECTS);
  if (missingSamples.length)
    room.wallSlots = Math.max(room.wallSlots ?? 3, PICTURES);
  const available = roomSlots(room).filter(
    (s) =>
      !snapshot.placements.some(
        (p) => p.roomId === room.id && p.slotId === s.id,
      ),
  );
  missingSamples.forEach((sample) => {
    const id = seedId(1000 + sample.number),
      mediaId = seedId(1100 + sample.number);
    const type = sample.model ? "model" : "image";
    // The place it had in the exhibition, or the next free one.
    const place = placeOf(scenographyFor(room)!, sample.title);
    const wanted = sample.model ? place?.object : place?.frame;
    const slot =
      available.find((s) => s.id === wanted) ??
      available.find((s) => s.type === type);
    if (!slot)
      throw new Error("A sala de Linscker não tem lugar livre para a prévia.");
    available.splice(available.indexOf(slot), 1);
    snapshot.records.push({
      id,
      title: sample.title,
      year: sample.year,
      description: sample.description,
      kind: sample.kind ?? "Obra têxtil",
      credits: [{ artistId: artist.id, role: "artista" }],
      creditNote: "",
      status: "draft",
      ...(!sample.unlisted && {
        source: `https://www.transgressoesdegenero.com/obras/${sample.number}/`,
      }),
      technicalDetails: sample.technicalDetails,
    });
    snapshot.media.push({
      id: mediaId,
      recordId: id,
      type,
      ...(sample.model && { modelFormat: "glb" as const }),
      src: sample.model ?? sample.image,
      alt: sample.alt,
      rights: "preview",
      attribution:
        sample.attribution ??
        (sample.model
          ? "Obra: Linscker Marim, Entre Fios & Tramas — TRANSgressões de Gênero. Modelo 3D fornecido pela equipe do museu; autoria do modelo não informada."
          : "Obra: Linscker Marim. Imagem: catálogo Entre Fios & Tramas — TRANSgressões de Gênero. Crédito fotográfico não informado na página de origem."),
    });
    snapshot.placements.push({
      id: seedId(1200 + sample.number),
      recordId: id,
      mediaId,
      roomId: room.id,
      ...mountingOf(slot, type),
    });
  });
  return snapshot;
}
