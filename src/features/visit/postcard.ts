import type { Artwork } from "../../domain/entities";
import { signatureDate } from "../../domain/mural";
// Draws the souvenir of a visit: a postcard with the museum's stamp on it.
export interface Scene {
  id: string;
  label: string;
  image: string;
  // Only for works: they are shown whole, with their name.
  credit?: string;
}
export const SPACE_SCENES: Scene[] = [
  { id: "recepcao", label: "Recepção" },
  { id: "lojinha", label: "Lojinha" },
  { id: "sala", label: "Sala 1" },
  { id: "biblioteca", label: "Biblioteca" },
  { id: "memoria", label: "Memória" },
].map((scene) => ({ ...scene, image: `/postais/${scene.id}.webp` }));
// The site's own drawings, that stand for works without a photograph.
const STAND_IN = /^\/art\/[^/]+\.svg$/;
// Every work with a picture of it, each one once.
export const workScenes = (
  works: Pick<Artwork, "id" | "title" | "author" | "image" | "poster">[],
): Scene[] =>
  works.flatMap(({ id, title, author, image, poster }, i) => {
    const picture = image ?? poster;
    if (
      !picture ||
      STAND_IN.test(picture) ||
      works.findIndex((w) => w.id === id) !== i
    )
      return [];
    return {
      id,
      label: title,
      image: picture,
      credit: [title, author].filter(Boolean).join(" · "),
    };
  });
export const MESSAGE_LENGTH = 120;
export interface Postcard {
  scene: Scene;
  message: string;
  from: string;
  // Every space of the museum was visited.
  complete: boolean;
  at: Date;
}
const WIDTH = 1500;
const HEIGHT = 1000;
const MARGIN = 40;
const PICTURE = { width: WIDTH - MARGIN * 2, height: 640 };
const PAPER = "#fbf6ec";
const INK = "#1c1a18";
const RED = "#b3260f";
export function lines(
  text: string,
  width: number,
  measure: (text: string) => number,
) {
  const result: string[] = [];
  let line = "";
  for (let word of text.trim().split(/\s+/).filter(Boolean)) {
    // A word that does not fit on a line of its own is cut.
    while (measure(word) > width) {
      if (line) result.push(line);
      line = "";
      let fits = 1;
      while (measure(word.slice(0, fits + 1)) <= width) fits++;
      result.push(word.slice(0, fits));
      word = word.slice(fits);
    }
    const longer = line ? `${line} ${word}` : word;
    if (measure(longer) > width) {
      result.push(line);
      line = word;
    } else line = longer;
  }
  return line ? [...result, line] : result;
}
function around(
  context: CanvasRenderingContext2D,
  text: string,
  radius: number,
  middle: number,
  inwards = false,
) {
  const width = context.measureText(text).width;
  const side = inwards ? -1 : 1;
  let angle = middle - (side * width) / radius / 2;
  for (const letter of text) {
    const step = context.measureText(letter).width / radius;
    angle += (side * step) / 2;
    context.save();
    context.rotate(angle);
    context.translate(0, -radius);
    if (inwards) context.rotate(Math.PI);
    context.fillText(letter, 0, 0);
    context.restore();
    angle += (side * step) / 2;
  }
}
function stamp(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  { complete, at }: Postcard,
) {
  context.save();
  context.translate(x, y);
  context.rotate(-0.2);
  context.scale(0.82, 0.82);
  context.globalAlpha = 0.88;
  context.strokeStyle = context.fillStyle = RED;
  context.textAlign = "center";
  context.textBaseline = "middle";
  for (const [radius, width] of [
    [168, 9],
    [116, 4],
  ]) {
    context.lineWidth = width;
    context.beginPath();
    context.arc(0, 0, radius, 0, Math.PI * 2);
    context.stroke();
  }
  context.font = "700 29px Arial, sans-serif";
  around(context, "MUSEU DO DESVIO", 142, 0);
  around(
    context,
    complete ? "VISITA COMPLETA" : "PASSEI POR AQUI",
    142,
    Math.PI,
    true,
  );
  context.font = "700 31px Arial, sans-serif";
  context.fillText(signatureDate(at.toISOString()), 0, 4);
  context.lineWidth = 3;
  for (const line of [-28, 34]) {
    context.beginPath();
    context.moveTo(-88, line);
    context.lineTo(88, line);
    context.stroke();
  }
  context.restore();
}
const load = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    // Pictures sent through the admin are kept on another address.
    image.crossOrigin = "anonymous";
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("A imagem do cartão não carregou."));
    image.src = src;
  });
// What goes around a work that does not fill the card: the colour at the edge
// of its own picture, or a soft pink when it has nothing behind it.
function backdropOf(picture: HTMLImageElement) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const context = canvas.getContext("2d")!;
  const { width, height } = picture;
  context.drawImage(picture, 0, height / 2, width / 50, 1, 0, 0, 1, 1);
  const [r, g, b, alpha] = context.getImageData(0, 0, 1, 1).data;
  return alpha > 250 ? `rgb(${r} ${g} ${b})` : "#f2c9c2";
}
export async function drawPostcard(card: Postcard): Promise<Blob> {
  const [picture, logo] = await Promise.all([
    load(card.scene.image),
    load("/brand/desvio-logo.svg"),
  ]);
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const context = canvas.getContext("2d")!;
  context.fillStyle = PAPER;
  context.fillRect(0, 0, WIDTH, HEIGHT);
  const { width, height } = PICTURE;
  const across = width / picture.width;
  const down = height / picture.height;
  const whole = !!card.scene.credit;
  // A photograph of a space fills the card; a work is never cut.
  const scale = whole ? Math.min(across, down) : Math.max(across, down);
  context.save();
  context.beginPath();
  context.rect(MARGIN, MARGIN, width, height);
  context.clip();
  if (whole) {
    context.fillStyle = backdropOf(picture);
    context.fillRect(MARGIN, MARGIN, width, height);
  }
  context.drawImage(
    picture,
    MARGIN + (width - picture.width * scale) / 2,
    MARGIN + (height - picture.height * scale) / 2,
    picture.width * scale,
    picture.height * scale,
  );
  context.restore();
  const top = MARGIN + height;
  const logoWidth = 230;
  context.drawImage(
    logo,
    MARGIN,
    top + 48,
    logoWidth,
    (logoWidth * logo.height) / logo.width,
  );
  const left = 340;
  const room = WIDTH - left - 370;
  context.textBaseline = "alphabetic";
  context.fillStyle = "#6b6259";
  context.font = "500 26px Arial, sans-serif";
  context.fillText(
    card.scene.credit ?? `Museu do Desvio · ${card.scene.label}`,
    left,
    top + 58,
    room,
  );
  context.fillStyle = INK;
  const written = (size: number) => {
    context.font = `italic ${size}px Georgia, serif`;
    return lines(
      card.message || "Passei por aqui e lembrei de você.",
      room,
      (t) => context.measureText(t).width,
    );
  };
  // Smaller letters for a long message.
  let size = 50;
  let text = written(size);
  if (text.length > 2) text = written((size = 38)).slice(0, 4);
  const step = size * 1.25;
  text.forEach((line, i) =>
    context.fillText(line, left, top + 78 + size + i * step),
  );
  if (card.from) {
    context.font = "700 30px Arial, sans-serif";
    context.fillText(
      card.from,
      left,
      top + 78 + size + text.length * step - (text.length > 3 ? 8 : 0),
      room,
    );
  }
  stamp(context, WIDTH - 200, top + 160, card);
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) =>
        blob ? resolve(blob) : reject(new Error("O cartão não ficou pronto.")),
      "image/jpeg",
      0.9,
    ),
  );
}
