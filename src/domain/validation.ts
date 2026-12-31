import { validateBooks } from "./library";
import { youtubeId } from "./youtube";
import type {
  Artist,
  CollectionSnapshot,
  ExhibitionRoom,
  RecordDraft,
  Vector3,
} from "./entities";
import {
  roomDepthOffset,
  roomSlots,
  presentationFor,
  slotSupports,
} from "./slots";
import {
  LIGHT_KINDS,
  LIGHT_LIMITS,
  ROOM_BOUNDS,
  ROOM_SPACE,
  SCALE_LIMITS,
  UPLOAD_LIMITS,
  FLOORS,
} from "./constants";
import { isSessionUrl } from "./mediaUrls";
function safeSource(value: string, allowLocal = false): boolean {
  if (
    allowLocal &&
    (/^\/(?!\/)/.test(value) ||
      /^blob:/.test(value) ||
      /^data:image\/(png|jpeg|webp);base64,/.test(value))
  )
    return true;
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol);
  } catch {
    return false;
  }
}
export function validateRecord(
  draft: RecordDraft,
  snapshot: CollectionSnapshot,
): void {
  const { record, media, placement } = draft;
  if (!record.title.trim()) throw new Error("Informe um título.");
  if (
    record.year !== null &&
    (!Number.isInteger(record.year) || record.year < 0 || record.year > 9999)
  )
    throw new Error("Ano inválido.");
  if (!record.credits.length && !record.creditNote.trim())
    throw new Error("Informe a autoria.");
  if (
    record.credits.some(
      (c) => !snapshot.artists.some((a) => a.id === c.artistId),
    )
  )
    throw new Error("Artista inexistente.");
  if (record.source && !safeSource(record.source))
    throw new Error("A fonte deve ser uma URL HTTP ou HTTPS.");
  if (media.src && !safeSource(media.src, true))
    throw new Error("Endereço de mídia inválido.");
  if (media.type === "video" && !youtubeId(media.src ?? ""))
    throw new Error("Informe um link válido de vídeo do YouTube.");
  if (media.narration?.src && !safeSource(media.narration.src, true))
    throw new Error("Endereço de áudio inválido.");
  if (media.narration?.captions !== undefined)
    validateCaptions(media.narration.captions);
  if (media.type === "image" && !media.src && !media.path)
    throw new Error("Selecione uma imagem.");
  if (
    media.type === "model" &&
    !media.src &&
    !media.path &&
    !(media.rights === "demo" && record.kind === "Demonstração técnica")
  )
    throw new Error(
      "Envie o arquivo 3D (GLB, STL ou OBJ) e aguarde a confirmação antes de salvar.",
    );
  if (media.type === "image" && !media.alt.trim())
    throw new Error("Descreva a imagem para acessibilidade.");
  if (
    media.recordId !== record.id ||
    placement.recordId !== record.id ||
    placement.mediaId !== media.id
  )
    throw new Error("Vínculos de mídia inválidos.");
  const room = snapshot.rooms.find((r) => r.id === placement.roomId);
  const slot =
    room &&
    roomSlots(room).find(
      (s) => s.id === placement.slotId && slotSupports(s, media.type),
    );
  const presentation = presentationFor(placement, media.type);
  if (
    (media.type !== "model" && presentation !== "frame") ||
    (media.type === "model" && presentation === "frame")
  )
    throw new Error("Apresentação incompatível com a mídia.");
  if (!slot) throw new Error("Escolha um slot compatível com a mídia.");
  if (
    snapshot.placements.some(
      (p) =>
        p.recordId !== record.id &&
        p.roomId === placement.roomId &&
        p.slotId === placement.slotId,
    )
  )
    throw new Error("Este slot já está ocupado.");
  if (
    [...placement.position, ...placement.rotation, ...placement.scale].some(
      (n) => !Number.isFinite(n),
    )
  )
    throw new Error("Posicionamento inválido.");
  // One message per field, with the allowed range and the current value.
  const [x, y, z] = placement.position;
  const depth = z - roomDepthOffset(room!);
  const fmt = (n: number) =>
    n.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
  if (Math.abs(x) > ROOM_BOUNDS.side)
    throw new Error(
      `Lateral fora da sala: use de −${fmt(ROOM_BOUNDS.side)} a ${fmt(ROOM_BOUNDS.side)} m (está ${fmt(x)}).`,
    );
  if (y < ROOM_BOUNDS.minHeight || y > ROOM_BOUNDS.maxHeight)
    throw new Error(
      `Altura fora da sala: use de 0 a ${fmt(ROOM_BOUNDS.maxHeight)} m (está ${fmt(y)}).`,
    );
  if (Math.abs(depth) > ROOM_BOUNDS.depth)
    throw new Error(
      `Profundidade fora da sala: use de −${fmt(ROOM_BOUNDS.depth)} a ${fmt(ROOM_BOUNDS.depth)} m (está ${fmt(depth)}).`,
    );
  if (placement.scale.some((n) => n < SCALE_LIMITS.min || n > SCALE_LIMITS.max))
    throw new Error(
      `Tamanho deve ficar entre ${fmt(SCALE_LIMITS.min)} e ${fmt(SCALE_LIMITS.max)} (está ${fmt(placement.scale[0])}).`,
    );
}
export function validateExhibition(snapshot: CollectionSnapshot): void {
  const { exhibition } = snapshot;
  const orders = snapshot.rooms.map((r) => r.order).sort((a, b) => a - b);
  if (!orders.length || orders.some((order, i) => order !== i))
    throw new Error("Ordem de salas inválida.");
  if (
    snapshot.rooms.some((r) =>
      r.artistIds?.some((id) => !snapshot.artists.some((a) => a.id === id)),
    )
  )
    throw new Error("Artista da sala inexistente.");
  snapshot.rooms.forEach(validateRoomScene);
  if (!exhibition.title.trim())
    throw new Error("Informe o título da exposição.");
  const dates = [exhibition.beginsAt, exhibition.endsAt];
  if (
    dates.some(
      (d) =>
        d &&
        (!/^\d{4}-\d{2}-\d{2}$/.test(d) ||
          !Number.isFinite(Date.parse(d)) ||
          new Date(d).toISOString().slice(0, 10) !== d),
    )
  )
    throw new Error("Data inválida.");
  if (
    exhibition.beginsAt &&
    exhibition.endsAt &&
    exhibition.endsAt < exhibition.beginsAt
  )
    throw new Error("O encerramento deve ser posterior ao início.");
  validateBooks(exhibition.books);
}
// Rules for a work that is (or goes) live; drafts may be incomplete.
export function validateLiveRecord(
  draft: RecordDraft,
  snapshot: CollectionSnapshot,
): void {
  const { record, media } = draft;
  if (record.status !== "published") return;
  validateRecord(draft, snapshot);
  if (!record.description.trim())
    throw new Error(`Para publicar “${record.title}”, preencha a descrição.`);
  if (
    media.narration &&
    (!media.narration.authorized ||
      !media.narration.credits.trim() ||
      !media.authorization?.trim())
  )
    throw new Error("Registre autorização e créditos da narração do artista.");
  if (isSessionUrl(media.narration?.src))
    throw new Error(
      "Envie o áudio para armazenamento persistente antes de publicar.",
    );
  if (isSessionUrl(media.src))
    throw new Error(
      "Envie o arquivo 3D para armazenamento persistente antes de publicar.",
    );
  if (
    media.rights === "licensed" &&
    (!media.authorization?.trim() || !media.attribution.trim())
  )
    throw new Error("Registre autorização e créditos da mídia licenciada.");
  if (media.rights === "reference" && !record.source)
    throw new Error("Registros de pesquisa precisam de fonte documental.");
}
export function validatePublication(snapshot: CollectionSnapshot): void {
  validateExhibition(snapshot);
  for (const placement of snapshot.placements) {
    const record = snapshot.records.find((r) => r.id === placement.recordId);
    const media = snapshot.media.find((m) => m.id === placement.mediaId);
    if (!record || !media)
      throw new Error("A exposição contém vínculos incompletos.");
    validateLiveRecord({ record, media, placement }, snapshot);
  }
}
export const ARTIST_LINKS = 5;
export const safeLink = (url: string) =>
  /^https:/i.test(url) && safeSource(url);
export function validateArtist(artist: Artist): void {
  if (!artist.name.trim()) throw new Error("Informe o nome da pessoa artista.");
  if (artist.source && !safeSource(artist.source))
    throw new Error("A fonte deve ser uma URL HTTP ou HTTPS.");
  if (artist.photo?.src && !safeSource(artist.photo.src, true))
    throw new Error("Endereço da foto inválido.");
  if (/^http:/i.test(artist.photo?.src ?? ""))
    throw new Error("O link da foto deve começar com https://.");
  const { birthYear, links = [] } = artist;
  if (
    birthYear !== undefined &&
    (!Number.isInteger(birthYear) ||
      birthYear < 1900 ||
      birthYear > new Date().getFullYear())
  )
    throw new Error("Confira o ano de nascimento.");
  if (links.length > ARTIST_LINKS)
    throw new Error(`Use no máximo ${ARTIST_LINKS} links por pessoa.`);
  if (links.some(({ url }) => !safeLink(url)))
    throw new Error("Cada link da pessoa deve começar com https://.");
}
// Explains which works or rooms still point at the artist.
export function assertArtistUnused(
  snapshot: CollectionSnapshot,
  artistId: string,
): void {
  const works = snapshot.records.filter((r) =>
    r.credits.some((c) => c.artistId === artistId),
  );
  if (works.length)
    throw new Error(
      `Remova os créditos desta pessoa artista antes de excluí-la: ${works
        .map((w) => `“${w.title}”`)
        .join(", ")}.`,
    );
  const rooms = snapshot.rooms.filter((r) => r.artistIds?.includes(artistId));
  if (rooms.length)
    throw new Error(
      `Desvincule esta pessoa artista das salas antes de excluí-la: ${rooms
        .map((r) => r.name)
        .join(", ")}.`,
    );
}
// Minimal WebVTT check: header, size and at least one timed cue.
export function validateCaptions(text: string): void {
  if (text.length > UPLOAD_LIMITS.captions)
    throw new Error("Arquivo de legenda acima de 200 KB.");
  if (!/^\uFEFF?WEBVTT/.test(text))
    throw new Error("A legenda precisa ser um arquivo WebVTT (.vtt).");
  if (!/\d{2}:\d{2}(?::\d{2})?\.\d{3}\s+-->\s+/.test(text))
    throw new Error("A legenda não tem nenhum trecho com tempo.");
}
const COLOR = /^#[0-9a-f]{6}$/i;
const inside = (p: Vector3) =>
  p.every(Number.isFinite) &&
  Math.abs(p[0]) <= ROOM_SPACE.side &&
  p[1] >= 0 &&
  p[1] <= ROOM_SPACE.height &&
  Math.abs(p[2]) <= ROOM_SPACE.depth;
const between = (n: unknown, { min, max }: { min: number; max: number }) =>
  typeof n === "number" && Number.isFinite(n) && n >= min && n <= max;
// Lights and colours of a room. Mirrors desvio_private.validate_room_scene.
export function validateRoomScene(room: ExhibitionRoom): void {
  const lights = room.lights ?? [];
  if (lights.length > LIGHT_LIMITS.perRoom)
    throw new Error(
      `Use no máximo ${LIGHT_LIMITS.perRoom} luzes por sala, para a visita continuar leve no celular.`,
    );
  if (lights.filter((l) => l.castShadow).length > LIGHT_LIMITS.shadows)
    throw new Error(
      `No máximo ${LIGHT_LIMITS.shadows} luzes da sala podem fazer sombra.`,
    );
  for (const light of lights) {
    if (!LIGHT_KINDS.includes(light.kind))
      throw new Error("Tipo de luz inválido.");
    if (!COLOR.test(light.color)) throw new Error("Cor de luz inválida.");
    if (!between(light.intensity, LIGHT_LIMITS.intensity))
      throw new Error(
        `Intensidade da luz entre ${LIGHT_LIMITS.intensity.min} e ${LIGHT_LIMITS.intensity.max}.`,
      );
    if (!between(light.distance, LIGHT_LIMITS.distance))
      throw new Error(
        `Alcance da luz entre ${LIGHT_LIMITS.distance.min} e ${LIGHT_LIMITS.distance.max} m.`,
      );
    if (!inside(light.position) || (light.target && !inside(light.target)))
      throw new Error("Mantenha as luzes dentro da sala.");
    if (light.kind === "spot") {
      const degrees = ((light.angle ?? 0) * 180) / Math.PI;
      if (!between(Math.round(degrees), LIGHT_LIMITS.angle))
        throw new Error(
          `Abertura do foco entre ${LIGHT_LIMITS.angle.min}° e ${LIGHT_LIMITS.angle.max}°.`,
        );
      if (
        light.penumbra !== undefined &&
        !between(light.penumbra, { min: 0, max: 1 })
      )
        throw new Error("Suavidade do foco entre 0 e 1.");
    }
  }
  const ambience = room.ambience;
  if (ambience) {
    if (!COLOR.test(ambience.wallColor) || !COLOR.test(ambience.floorColor))
      throw new Error("Cor de parede ou piso inválida.");
    if (ambience.floor && !FLOORS.includes(ambience.floor))
      throw new Error("Tipo de piso inválido.");
    if (!between(ambience.ambient, LIGHT_LIMITS.ambient))
      throw new Error(
        `Luz geral entre ${LIGHT_LIMITS.ambient.min} e ${LIGHT_LIMITS.ambient.max}.`,
      );
  }
}
