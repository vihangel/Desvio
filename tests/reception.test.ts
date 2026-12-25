import { existsSync } from "node:fs";
import { expect, it } from "vitest";
import {
  arrivalSpot,
  canStand,
  floorPlan,
  RECEPTION,
  scatteredArrival,
  spaceAt,
  spaceById,
} from "../src/domain/floorPlan";
import {
  POSTCARD_DESK,
  SHOP_WALL,
  SIGNATURE_WALL,
} from "../src/domain/frontWall";
import { crc16, DONATION_PIX, pixCode } from "../src/domain/pix";
import { qrCode } from "../src/domain/qrCode";
import {
  interestLink,
  SHOP_CONTACT,
  SHOP_ITEMS,
  SHOP_SHELVES,
  shopPrice,
} from "../src/domain/shop";
import {
  lines,
  SPACE_SCENES,
  workScenes,
} from "../src/features/visit/postcard";
it("has a picture of everything on the shelves, and every shelf in use", () => {
  const photos = SHOP_ITEMS.flatMap((item) => item.photos);
  for (const { image, alt, label } of photos) {
    expect(existsSync(`public${image}`), image).toBe(true);
    expect(alt).toBeTruthy();
    expect(label).toBeTruthy();
  }
  expect(new Set(photos.map((p) => p.image)).size).toBe(photos.length);
  for (const { value } of SHOP_SHELVES)
    expect(SHOP_ITEMS.some((item) => item.shelf === value)).toBe(true);
  for (const { image } of SPACE_SCENES)
    expect(existsSync(`public${image}`), image).toBe(true);
});
it("writes the message for whoever wants something", () => {
  const item = (id: string) => SHOP_ITEMS.find((i) => i.id === id)!;
  const shirt = item("camiseta");
  const whatsapp = new URL(
    interestLink(shirt, shirt.photos[1], { whatsapp: "5565000" }),
  );
  expect(whatsapp.origin + whatsapp.pathname).toBe("https://wa.me/5565000");
  const text = whatsapp.searchParams.get("text");
  expect(text).toContain(`“Camiseta” (${shirt.photos[1].label})`);
  expect(text).toContain(shopPrice(shirt));
  const original = item("original");
  const email = new URL(
    interestLink(original, original.photos[0], { email: "a@b.test" }),
  );
  expect(email.pathname).toBe("a@b.test");
  expect(email.searchParams.get("body")).toContain(
    "interesse em “Obras originais”, que vi",
  );
  expect(shopPrice(original)).toBe("A combinar");
  // Brazilian mobile number, as wa.me wants it.
  expect(SHOP_CONTACT).toEqual({
    whatsapp: expect.stringMatching(/^55\d{2}9\d{8}$/),
  });
});
it("writes a Pix code that banks accept", () => {
  // The example of the CRC's own specification.
  expect(crc16("123456789")).toBe("29B1");
  const code = pixCode(DONATION_PIX);
  const fields = new Map<string, string>();
  for (let at = 0; at < code.length;) {
    const length = Number(code.slice(at + 2, at + 4));
    fields.set(code.slice(at, at + 2), code.slice(at + 4, at + 4 + length));
    at += 4 + length;
  }
  expect(fields.get("26")).toBe(`0014br.gov.bcb.pix0114${DONATION_PIX.key}`);
  expect(fields.get("59")).toBe("NEUROCODE DESENVOLVIMENTO");
  expect(fields.get("60")).toBe("CUIABA");
  // No amount: whoever gives chooses it.
  expect(fields.has("54")).toBe(false);
  expect(fields.get("63")).toBe(crc16(code.slice(0, -4)));
  expect(DONATION_PIX.shown.replace(/\D/g, "")).toBe(DONATION_PIX.key);
});
it("draws QR codes of the right size, with their corners", () => {
  const corner = [
    "1111111",
    "1000001",
    "1011101",
    "1011101",
    "1011101",
    "1000001",
    "1111111",
  ];
  for (const [text, size] of [
    ["Desvio", 21],
    [pixCode(DONATION_PIX), 49],
    ["x".repeat(213), 57],
  ] as const) {
    const rows = qrCode(text).map((row) => row.map(Number).join(""));
    expect(rows).toHaveLength(size);
    expect(rows.slice(0, 7).map((r) => r.slice(0, 7))).toEqual(corner);
    expect(rows.slice(0, 7).map((r) => r.slice(-7))).toEqual(corner);
    expect(rows.slice(-7).map((r) => r.slice(0, 7))).toEqual(corner);
  }
  expect(() => qrCode("x".repeat(214))).toThrow();
});
it("offers every work with a picture for the postcard, once", () => {
  const work = { id: "1", title: "Obra", author: "Artista", image: "/a.webp" };
  expect(
    workScenes([
      work,
      work,
      { ...work, id: "2", image: undefined, poster: "/b.webp" },
      { ...work, id: "3", image: undefined },
      { ...work, id: "4", image: "/art/desvio-fios.svg" },
    ]),
  ).toEqual([
    { id: "1", label: "Obra", image: "/a.webp", credit: "Obra · Artista" },
    { id: "2", label: "Obra", image: "/b.webp", credit: "Obra · Artista" },
  ]);
});
it("breaks the message of a postcard to fit, without losing any of it", () => {
  const measure = (text: string) => text.length;
  expect(lines("Vem ver o museu comigo", 10, measure)).toEqual([
    "Vem ver o",
    "museu",
    "comigo",
  ]);
  const long = "a".repeat(25);
  expect(lines(`oi ${long}`, 10, measure).join("")).toBe(`oi${long}`);
  expect(lines("   ", 10, measure)).toEqual([]);
});
it("keeps the counter out of the way of whoever arrives", () => {
  const plan = floorPlan([]);
  const reception = spaceById(plan, RECEPTION);
  expect(canStand(plan, arrivalSpot(reception))).toBe(true);
  for (const random of [0, 0.5, 0.999])
    expect(
      canStand(
        plan,
        scatteredArrival(plan, reception, () => random),
      ),
    ).toBe(true);
  const desk = SIGNATURE_WALL.x - POSTCARD_DESK.x;
  expect(canStand(plan, { x: desk, z: 20 })).toBe(false);
  expect(canStand(plan, { x: desk, z: 19 })).toBe(true);
});
it("lets people into the shop, up to its shelves", () => {
  const plan = floorPlan([]);
  const { x, z } = SHOP_WALL;
  for (const away of [1.2, 2, 2.6, 3.5])
    expect(canStand(plan, { x, z: z - away }), `${away} m`).toBe(true);
  expect(canStand(plan, { x, z: z - 0.6 })).toBe(false);
  // Its walls, and the glass doors beside it.
  for (const x of [3, 9.8, 0])
    expect(canStand(plan, { x, z: 21.5 })).toBe(false);
  // It is part of the reception.
  expect(spaceAt(plan, { x, z: z - 1.2 }).id).toBe(RECEPTION);
});
