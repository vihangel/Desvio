import { signatureDate } from "../../domain/mural";
// Draws the souvenir of a visit: a postcard with the museum's stamp on it.
export const SCENES = [
  { id: "recepcao", label: "Recepção" },
  { id: "lojinha", label: "Lojinha" },
  { id: "biblioteca", label: "Biblioteca" },
  { id: "memoria", label: "Memória" },
] as const;
export type SceneId = (typeof SCENES)[number]["id"];
export const sceneImage = (id: SceneId) => `/postais/${id}.webp`;
export const MESSAGE_LENGTH = 120;
export interface Postcard {
  scene: SceneId;
  message: string;
  from: string;
  // Every space of the museum was visited.
  complete: boolean;
  at: Date;
}
const WIDTH = 1500;
const HEIGHT = 1000;
const PICTURE = 900;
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
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("A imagem do cartão não carregou."));
    image.src = src;
  });
export async function drawPostcard(card: Postcard): Promise<Blob> {
  const [picture, logo] = await Promise.all([
    load(sceneImage(card.scene)),
    load("/brand/desvio-logo.svg"),
  ]);
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const context = canvas.getContext("2d")!;
  context.fillStyle = PAPER;
  context.fillRect(0, 0, WIDTH, HEIGHT);
  const margin = 44;
  const box = { width: PICTURE - margin, height: HEIGHT - margin * 2 };
  const scale = Math.max(
    box.width / picture.width,
    box.height / picture.height,
  );
  const crop = { width: box.width / scale, height: box.height / scale };
  context.drawImage(
    picture,
    (picture.width - crop.width) / 2,
    (picture.height - crop.height) / 2,
    crop.width,
    crop.height,
    margin,
    margin,
    box.width,
    box.height,
  );
  const left = PICTURE + 50;
  const width = WIDTH - left - margin;
  context.drawImage(logo, left, 60, 300, (300 * logo.height) / logo.width);
  context.fillStyle = INK;
  context.textBaseline = "alphabetic";
  context.font = "italic 42px Georgia, serif";
  const text = lines(
    card.message || "Passei por aqui e lembrei de você.",
    width,
    (t) => context.measureText(t).width,
  ).slice(0, 7);
  text.forEach((line, i) => context.fillText(line, left, 270 + i * 56));
  if (card.from) {
    context.font = "700 32px Arial, sans-serif";
    context.fillText(card.from, left, 270 + text.length * 56 + 24, width);
  }
  stamp(context, WIDTH - 230, HEIGHT - 235, card);
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) =>
        blob ? resolve(blob) : reject(new Error("O cartão não ficou pronto.")),
      "image/jpeg",
      0.9,
    ),
  );
}
