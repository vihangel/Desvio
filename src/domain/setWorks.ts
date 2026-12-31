import type { Artwork, CollectionSnapshot, Placement } from "./entities";
import { MEMORY } from "./floorPlan";
import { selectArtworks } from "./selectors";
import { EMARANHADOS, PETALA, TRANS_FORMA_ACAO } from "./workIds";
// Works that are part of what the site builds, as the photographs that cover a
// wall, instead of hanging in one of a room's places. Whoever sees a list of
// works finds them there. One registered in the admin takes its place here.
const LINSCKER = "00000000-0000-4000-8000-000000000001";
const PETALA_ROOM = "00000000-0000-4000-8000-000000000012";
// Films kept on YouTube, so that they do not weigh on the museum.
const FILMS: Record<string, string> = {
  [EMARANHADOS]: "https://www.youtube.com/watch?v=4ZmIThuVkFo",
  [TRANS_FORMA_ACAO]: "https://www.youtube.com/watch?v=dtzYhxgc7s0",
};
export const filmOf = (work: Pick<Artwork, "id" | "videoUrl">) =>
  work.videoUrl ?? FILMS[work.id];
const placed = (
  recordId: string,
  roomId: string,
  position: Placement["position"],
  rotation: Placement["rotation"],
): Placement => ({
  id: recordId,
  recordId,
  mediaId: recordId,
  roomId,
  slotId: "",
  position,
  rotation,
  scale: [1, 1, 1],
});
const film: Artwork = {
  id: TRANS_FORMA_ACAO,
  title: "TRANS.FORMA.AÇÃO",
  author: "Linscker Marim, Lukk Pink e Paçoka",
  artistIds: [LINSCKER],
  year: 2021,
  room: Infinity,
  roomId: MEMORY,
  type: "video",
  image: "/art/linscker/trans-forma-acao.webp",
  videoUrl: FILMS[TRANS_FORMA_ACAO],
  kind: "Videoarte coletiva",
  description:
    "Três corpos queer em cena passam por estados de mudança, como uma borboleta em metamorfose, até um gesto de voo. A performance fala de gênero, das normas que pesam sobre o corpo e da liberdade de se reinventar. Síntese editorial a partir do texto que acompanha o vídeo.",
  alt: "Cena da videoarte: rosto coberto por uma camada branca que se solta em pedaços, sob luz rosa, com galhos ao fundo.",
  rights: "preview",
  attribution:
    "Concepção e direção: Lukk Pink. Criação, performance e figurino: Linscker, Lukk Pink e Paçoka. Captação e edição de imagens: Vitor Costa.",
  placement: placed(TRANS_FORMA_ACAO, MEMORY, [0, 0, 0], [0, 0, 0]),
};
const photographs: Artwork = {
  id: PETALA,
  title: "Pétala",
  author: "Linscker Marim",
  artistIds: [LINSCKER],
  year: null,
  room: 1,
  roomId: PETALA_ROOM,
  type: "image",
  image: "/art/linscker/petala/petala-1.webp",
  kind: "Foto performance",
  description:
    "Série de fotografias de uma performance: uma figura de rosto pintado de amarelo, com um coração roxo na boca e pétalas brancas na cabeça, se mistura a folhas e flores. O texto da artista sobre a obra ainda vai chegar.",
  alt: "Figura de rosto amarelo, coração roxo na boca e grandes pétalas brancas na cabeça, vestida de verde translúcido diante de um fundo amarelo, entre flores brancas.",
  rights: "preview",
  attribution: "Obra: Linscker Marim. Fotos cedidas pela artista.",
  // In front of the wall, looking at its middle.
  placement: placed(
    PETALA,
    PETALA_ROOM,
    [4.85, 1.8, -12],
    [0, -Math.PI / 2, 0],
  ),
};
const SET_WORKS = [photographs, film];
export const isSetWork = ({ id }: Pick<Artwork, "id">) =>
  SET_WORKS.some((w) => w.id === id);
// What the public sees, in lists and in the museum.
export function publicWorks(snapshot: CollectionSnapshot): Artwork[] {
  const works = selectArtworks(snapshot);
  // They come with the artist, and with the room they are in.
  const artists = new Set(snapshot.artists.map((a) => a.id));
  const spaces = new Set([MEMORY, ...snapshot.rooms.map((r) => r.id)]);
  return [
    ...works,
    ...SET_WORKS.filter(
      (own) =>
        spaces.has(own.roomId) &&
        own.artistIds.every((a) => artists.has(a)) &&
        !works.some((w) => w.id === own.id),
    ),
  ];
}
