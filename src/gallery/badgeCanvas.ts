import type { Badge, Look } from "../domain/badges";
// Draws a badge, both for the chest of a figure and to be seen up close.
const RED = "#ff4022";
const INK = "#111111";
const PAPER = "#f6f2e9";
const CARDS: Record<
  Look,
  { paper: string; ink: string; ribbon: string; photo?: string }
> = {
  linscker: {
    paper: PAPER,
    ink: INK,
    ribbon: INK,
    photo: "/equipe/linscker-marim-retrato.webp",
  },
  angel: {
    paper: INK,
    ink: PAPER,
    ribbon: RED,
    photo: "/equipe/vih-angel.webp",
  },
  museu: { paper: PAPER, ink: INK, ribbon: RED },
};
export const ribbonOf = ({ look }: Badge) => (look ? CARDS[look].ribbon : INK);
const WIDTH = 512;
export const badgeRatio = ({ look }: Badge) => (look ? 800 : 340) / WIDTH;
const picture = (src: string) =>
  new Promise<HTMLImageElement | null>((resolve) => {
    const image = new Image();
    image.onload = () => resolve(image);
    // The badge is still worth wearing without it.
    image.onerror = () => resolve(null);
    image.src = src;
  });
const SANS = "Inter, Arial, sans-serif";
// The largest size, up to `most`, at which the text fits on one line.
function fit(
  c: CanvasRenderingContext2D,
  text: string,
  font: (size: number) => string,
  most: number,
  room: number,
) {
  c.font = font(most);
  c.font = font(Math.min(most, (most * room) / c.measureText(text).width));
}
function wrapped(c: CanvasRenderingContext2D, text: string, room: number) {
  const lines: string[] = [];
  for (const word of text.split(" ")) {
    const longer = [lines.at(-1), word].filter(Boolean).join(" ");
    if (lines.length && c.measureText(longer).width <= room)
      lines[lines.length - 1] = longer;
    else lines.push(word);
  }
  return lines;
}
function teamCard(
  c: CanvasRenderingContext2D,
  badge: Badge & { look: Look },
  logo: HTMLImageElement | null,
  photo: HTMLImageElement | null,
) {
  const { paper, ink } = CARDS[badge.look];
  if (photo) {
    const size = WIDTH;
    c.drawImage(photo, 0, 120, size, size);
  } else {
    c.fillStyle = RED;
    c.fillRect(0, 130, WIDTH, 400);
    if (logo) {
      c.fillStyle = paper;
      c.fillRect(56, 210, 400, 190);
      c.drawImage(logo, 76, 242, 360, (360 * logo.height) / logo.width);
    }
  }
  c.fillStyle = paper;
  c.fillRect(0, 0, WIDTH, 130);
  c.beginPath();
  c.moveTo(0, 486);
  c.lineTo(WIDTH, 522);
  c.lineTo(WIDTH, 800);
  c.lineTo(0, 800);
  c.fill();
  c.fillStyle = RED;
  c.beginPath();
  c.moveTo(0, 474);
  c.lineTo(WIDTH, 510);
  c.lineTo(WIDTH, 538);
  c.lineTo(0, 502);
  c.fill();
  if (logo) c.drawImage(logo, 36, 48, (64 * logo.width) / logo.height, 64);
  c.fillStyle = ink;
  fit(c, badge.name, (n) => `${n}px Georgia, serif`, 62, WIDTH - 80);
  c.fillText(badge.name, 40, 606);
  c.font = `700 24px ${SANS}`;
  const lines = wrapped(c, badge.title ?? "", WIDTH - 116);
  const width = Math.max(...lines.map((l) => c.measureText(l).width));
  c.fillStyle = RED;
  c.fillRect(40, 630, width + 36, lines.length * 30 + 18);
  c.fillStyle = INK;
  lines.forEach((line, i) => c.fillText(line, 58, 661 + i * 30));
  c.fillStyle = ink;
  c.fillRect(40, 728, WIDTH - 80, 2);
  c.font = "25px Georgia, serif";
  const words = "Outras formas de ";
  c.fillText(words, 40, 768);
  const after = 40 + c.measureText(words).width;
  c.fillStyle = RED;
  c.font = "italic 25px Georgia, serif";
  c.fillText("existir.", after, 768);
}
function visitorCard(
  c: CanvasRenderingContext2D,
  { name }: Badge,
  color: string,
  logo: HTMLImageElement | null,
) {
  c.fillStyle = PAPER;
  c.fillRect(0, 0, WIDTH, 340);
  c.fillStyle = color;
  c.fillRect(0, 0, WIDTH, 84);
  c.fillStyle = "#fff";
  c.font = `700 30px ${SANS}`;
  c.textAlign = "center";
  c.fillText("VISITANTE", WIDTH / 2, 64);
  c.fillStyle = INK;
  fit(c, name, (n) => `${n}px Georgia, serif`, 74, WIDTH - 60);
  c.fillText(name, WIDTH / 2, 200);
  if (!logo) return;
  const width = (54 * logo.width) / logo.height;
  c.drawImage(logo, (WIDTH - width) / 2, 256, width, 54);
}
export async function drawBadge(badge: Badge, color: string) {
  const { look } = badge;
  const card = look && CARDS[look];
  const [logo, photo] = await Promise.all([
    picture(
      `/brand/desvio-logo${card?.paper === INK ? "-branco" : ""}-1200.png`,
    ),
    card?.photo ? picture(card.photo) : null,
  ]);
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = WIDTH * badgeRatio(badge);
  const c = canvas.getContext("2d");
  if (!c) return canvas;
  c.beginPath();
  c.roundRect(0, 0, canvas.width, canvas.height, 30);
  c.clip();
  if (look) teamCard(c, { ...badge, look }, logo, photo);
  else visitorCard(c, badge, color, logo);
  // The slot the ribbon goes through.
  c.globalCompositeOperation = "destination-out";
  c.beginPath();
  c.roundRect(WIDTH / 2 - 44, 14, 88, 16, 8);
  c.fill();
  return canvas;
}
