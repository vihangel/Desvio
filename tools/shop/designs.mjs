// The art printed on what the shop shows: posters, prints and cards. The
// Blender scripts put them on the pieces (tools/reception, tools/shop).
//
//   node tools/shop/designs.mjs folder
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
const [folder] = process.argv.slice(2);
if (!folder) throw new Error("Diga em que pasta gravar.");
await mkdir(folder, { recursive: true });
const embedded = async (path) =>
  `data:image/png;base64,${(await sharp(path).png().toBuffer()).toString("base64")}`;
const work = (name) =>
  sharp(`public/art/linscker/${name}.webp`)
    .trim()
    .resize(1100, 1100, { fit: "inside" })
    .png()
    .toBuffer({ resolveWithObject: true });
const [gaze, made] = await Promise.all(
  ["olhar-de-retorno", "todafeitaelaeperfeita"].map(work),
);
const href = ({ data }) => `data:image/png;base64,${data.toString("base64")}`;
const symbol = await embedded("public/brand/desvio-simbolo-512.png");
const logo = await embedded("public/brand/desvio-logo-1200.png");
const logoSize = await sharp("public/brand/desvio-logo-1200.png").metadata();
const logoHeight = (width) => (width * logoSize.height) / logoSize.width;
// Centred on x, y and not larger than the box.
const placed = (image, x, y, width, height) => {
  const { info } = image;
  const scale = Math.min(width / info.width, height / info.height);
  const [w, h] = [info.width * scale, info.height * scale];
  return `<image href="${href(image)}" x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}"/>`;
};
const draw = (name, width, height, body, background) =>
  sharp(
    Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${
        background
          ? `<rect width="${width}" height="${height}" fill="${background}"/>`
          : ""
      }${body}</svg>`,
    ),
    { unlimited: true },
  )
    .png()
    .toFile(join(folder, `${name}.png`));
const text = (x, y, size, color, body, extra = "") =>
  `<text x="${x}" y="${y}" font-size="${size}" fill="${color}" font-family="Georgia, serif" ${extra}>${body}</text>`;
const small = (x, y, color, body, extra = "") =>
  `<text x="${x}" y="${y}" font-size="23" letter-spacing="3" fill="${color}" font-family="Arial, sans-serif" font-weight="700" ${extra}>${body}</text>`;
// Threads that leave their line and come back to it, for the exhibition.
const threads = Array.from({ length: 13 }, (_, i) => {
  const x = 90 + i * 68;
  const away = 230 * Math.sin(i * 1.7) + 60;
  const color = ["#e0311a", "#f2b8b0", "#fbf6ec", "#e9a23b"][i % 4];
  return `<path d="M${x} -20C${x} 300 ${x + away} 330 ${x + away * 0.7} 560S${x - away} 760 ${x - away * 0.4} 980 ${x} 1180 ${x} 1440" fill="none" stroke="${color}" stroke-width="${i % 3 ? 7 : 15}" stroke-linecap="round"/>`;
}).join("");
const W = 1000;
const H = 1414;
await Promise.all([
  draw(
    "poster-olhar",
    W,
    H,
    `${placed(gaze, 500, 590, 800, 920)}
    ${text(70, 1225, 92, "#fff1ec", "Olhar de Retorno")}
    ${small(74, 1290, "#fff1ec", "LINSCKER")}
    ${small(930, 1290, "#fff1ec", "MUSEU DO DESVIO", 'text-anchor="end"')}`,
    "#8d1f52",
  ),
  draw(
    "poster-todafeita",
    W,
    H,
    `${placed(made, 500, 580, 820, 960)}
    ${text(70, 1225, 58, "#1c1a18", "TODAFEITAELAÉPERFEITA?")}
    ${small(74, 1290, "#1c1a18", "LINSCKER")}
    ${small(930, 1290, "#1c1a18", "MUSEU DO DESVIO", 'text-anchor="end"')}`,
    "#e9a23b",
  ),
  draw(
    "poster-fios",
    W,
    H,
    `${threads}
    <rect x="0" y="1010" width="${W}" height="404" fill="#14606a"/>
    ${text(70, 1135, 110, "#fbf6ec", "Fios e")}
    ${text(70, 1245, 110, "#fbf6ec", "dissidências")}
    ${small(74, 1325, "#fbf6ec", "MUSEU DO DESVIO")}`,
    "#14606a",
  ),
  draw(
    "poster-museu",
    W,
    H,
    `<image href="${symbol}" x="130" y="210" width="740" height="740"/>
    <image href="${logo}" x="74" y="1190" width="430" height="${logoHeight(430)}"/>`,
    "#f6efe2",
  ),
  // Prints for cloth and mugs, with nothing behind them.
  draw(
    "estampa-logo",
    1200,
    Math.round(logoHeight(1200)),
    `<image href="${logo}" width="1200" height="${logoHeight(1200)}"/>`,
  ),
  draw(
    "estampa-simbolo",
    512,
    512,
    `<image href="${symbol}" width="512" height="512"/>`,
  ),
  draw(
    "estampa-simbolo-branco",
    512,
    512,
    `<image href="${await embedded("public/brand/desvio-simbolo-branco-512.png")}" width="512" height="512"/>`,
  ),
  draw("estampa-olhar", 1000, 1100, placed(gaze, 500, 550, 1000, 1100)),
  draw("estampa-todafeita", 1000, 1100, placed(made, 500, 550, 1000, 1100)),
]);
// Cards: works on a plain colour.
const card = (name, image, color) =>
  draw(name, 1080, 760, placed(image, 540, 380, 980, 700), color);
await Promise.all([
  card("cartao-olhar", gaze, "#f2b8b0"),
  card("cartao-todafeita", made, "#14606a"),
]);
// Whole pieces of cloth, seams included: what is cut here is sewn and laid on
// a table by tools/shop/photos.py. Half of each outline, in metres.
const SHIRT = {
  neck: 0.095,
  drop: 0.1,
  side: [
    [0.235, -0.045],
    [0.4, -0.225],
    [0.315, -0.31],
    [0.262, -0.235],
    [0.268, -0.72],
  ],
};
const BAG = { width: 0.38, height: 0.42 };
await writeFile(
  join(folder, "outlines.json"),
  JSON.stringify({ shirt: SHIRT, bag: BAG }),
);
const PIXELS = 2400;
const shirt = (name, color, seam, print, box) => {
  const at = ([x, y]) => `${(x + 0.45) * PIXELS} ${(0.03 - y) * PIXELS}`;
  const line = (points, width = 3) =>
    [1, -1]
      .map(
        (side) =>
          `<path d="M${points.map(([x, y]) => at([x * side, y])).join("L")}" fill="none" stroke="${seam}" stroke-width="${width}"/>`,
      )
      .join("");
  const collar = (grow, width) =>
    `<path d="M${at([-0.095 - grow, 0.01])}Q${at([-0.075, -SHIRT.drop - grow])} ${at([0, -SHIRT.drop - grow])}T${at([0.095 + grow, 0.01])}" fill="none" stroke="${seam}" stroke-width="${width}"/>`;
  const [shoulder, out, inside, armpit, hem] = SHIRT.side;
  const inwards = ([x, y], [dx, dy]) => [x + dx, y + dy];
  const [cx, cy, w] = box;
  return draw(
    name,
    0.9 * PIXELS,
    0.78 * PIXELS,
    `${line([shoulder, [0.222, -0.13], armpit], 4)}
    ${line([inwards(out, [-0.014, 0.014]), inwards(inside, [-0.014, 0.014])])}
    ${line([inwards(hem, [0, 0.022]), [0, hem[1] + 0.022]])}
    ${collar(0.018, 4)}
    <image href="${href(print)}" x="${(cx + 0.45 - w / 2) * PIXELS}" y="${(0.03 - cy) * PIXELS - (w * PIXELS * print.info.height) / print.info.width / 2}" width="${w * PIXELS}" height="${(w * PIXELS * print.info.height) / print.info.width}"/>`,
    color,
  );
};
const bagCloth = (name, color, seam, print, w) =>
  draw(
    name,
    BAG.width * PIXELS,
    BAG.height * PIXELS,
    `<path d="M0 ${0.03 * PIXELS}H${BAG.width * PIXELS}" stroke="${seam}" stroke-width="4"/>
    <image href="${href(print)}" x="${(BAG.width / 2 - w / 2) * PIXELS}" y="${0.235 * PIXELS - (w * PIXELS * print.info.height) / print.info.width / 2}" width="${w * PIXELS}" height="${(w * PIXELS * print.info.height) / print.info.width}"/>`,
    color,
  );
const flat = async (path) =>
  sharp(path).png().toBuffer({ resolveWithObject: true });
const [mark, sign, whiteSign] = await Promise.all(
  ["logo-1200", "simbolo-512", "simbolo-branco-512"].map((name) =>
    flat(`public/brand/desvio-${name}.png`),
  ),
);
const CLOTH = "#efe7d8";
const CLOTH_SEAM = "#cfc3ae";
await Promise.all([
  shirt("camiseta-marca", CLOTH, CLOTH_SEAM, mark, [0, -0.25, 0.27]),
  shirt("camiseta-simbolo", "#1d1c1e", "#38363a", whiteSign, [0, -0.3, 0.24]),
  shirt("camiseta-obra", "#f2b8b0", "#d8968c", gaze, [0, -0.34, 0.25]),
  bagCloth("ecobag-simbolo", CLOTH, CLOTH_SEAM, sign, 0.22),
  bagCloth("ecobag-obra", CLOTH, CLOTH_SEAM, made, 0.17),
  // The back of a card.
  draw(
    "cartao-verso",
    1080,
    760,
    `<path d="M540 90V670M620 400H980M620 480H980M620 560H980" stroke="#b9ad9c" stroke-width="4"/>
    <rect x="850" y="90" width="140" height="170" fill="none" stroke="#b9ad9c" stroke-width="4"/>
    <image href="${logo}" x="90" y="90" width="300" height="${logoHeight(300)}"/>`,
    "#fbf6ec",
  ),
]);
