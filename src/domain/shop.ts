import type { WallSpot } from "./frontWall";
// The museum's shop. For now it only shows things: nothing is charged on the site,
// and whoever likes something says so to the museum.
export type ShopShelf = "museum" | "copies" | "originals";
export interface ShopItem {
  id: string;
  name: string;
  shelf: ShopShelf;
  text: string;
  image: string;
  alt: string;
  spot: WallSpot;
}
export const SHOP_SHELVES: {
  value: ShopShelf;
  label: string;
  goesTo: string;
}[] = [
  {
    value: "museum",
    label: "Do museu",
    goesTo: "O valor ajuda a manter o museu.",
  },
  {
    value: "copies",
    label: "Miniaturas e reproduções",
    goesTo:
      "O valor é dividido entre artista e museu, e cada peça só é feita com autorização de quem criou a obra.",
  },
  {
    value: "originals",
    label: "Obras originais",
    goesTo:
      "O valor vai para a pessoa artista, com a parte do museu combinada antes.",
  },
];
export const SHOP_ITEMS: ShopItem[] = [
  {
    id: "camiseta",
    name: "Camiseta",
    shelf: "museum",
    text: "Camiseta com a marca do museu ou uma estampa própria.",
    image: "/shop/camiseta.webp",
    alt: "Duas camisetas num cabideiro: uma clara com a marca Desvio, outra preta com um quadrado vermelho.",
    spot: { x: -2.5, y: 1.42, width: 1.1, height: 0.86, depth: 0.5 },
  },
  {
    id: "ecobag",
    name: "Ecobag",
    shelf: "museum",
    text: "Sacola de pano para levar livros, zines e compras.",
    image: "/shop/ecobag.webp",
    alt: "Sacola de pano clara com um quadrado magenta, pendurada pelas alças.",
    spot: { x: -1.84, y: 1.42, width: 0.36, height: 0.94, depth: 0.52 },
  },
  {
    id: "caneca",
    name: "Caneca",
    shelf: "museum",
    text: "Caneca de cerâmica nas cores do museu.",
    image: "/shop/caneca.webp",
    alt: "Canecas coloridas em uma prateleira de madeira.",
    spot: { x: -0.67, y: 1.63, width: 1.2, height: 0.22, depth: 0.42 },
  },
  {
    id: "postais",
    name: "Cartões-postais",
    shelf: "museum",
    text: "Cartões impressos para guardar ou mandar pelo correio.",
    image: "/shop/postais.webp",
    alt: "Fila de cartões coloridos em uma prateleira.",
    spot: { x: 0.71, y: 1.66, width: 1.24, height: 0.26, depth: 0.42 },
  },
  {
    id: "miniatura",
    name: "Miniaturas em 3D",
    shelf: "copies",
    text: "Peças pequenas impressas em 3D, inspiradas nas obras do museu. As que estão na prateleira são só um exemplo de tamanho e acabamento.",
    image: "/shop/miniatura.webp",
    alt: "Miniaturas sobre bases pretas: a marca do museu e um emaranhado vermelho.",
    spot: { x: 0, y: 1.17, width: 2.6, height: 0.38, depth: 0.42 },
  },
  {
    id: "poster",
    name: "Pôsteres e reproduções",
    shelf: "copies",
    text: "Impressões de obras e cartazes das exposições, em papel de qualidade.",
    image: "/shop/poster.webp",
    alt: "Pôster com a marca Desvio em uma moldura preta.",
    spot: { x: -0.75, y: 2.43, width: 0.6, height: 0.68, depth: 0.3 },
  },
  {
    id: "original",
    name: "Obras originais",
    shelf: "originals",
    text: "Quando uma pessoa artista quiser vender uma obra, ela aparece aqui. A moldura está esperando a primeira.",
    image: "/shop/original.webp",
    alt: "Moldura dourada vazia na parede da lojinha.",
    spot: { x: 2.22, y: 2.01, width: 0.86, height: 1.14, depth: 0.12 },
  },
];
export const DONATION_BOX: WallSpot = {
  x: 2.89,
  y: 1.15,
  width: 0.4,
  height: 0.36,
  depth: 0.5,
};
// Where who wants something writes to: a WhatsApp number (digits only, with
// country and area code) or an e-mail. Everyone who visits can see it.
export type ShopContact = { whatsapp: string } | { email: string };
export const SHOP_CONTACT: ShopContact | undefined = undefined;
// The museum's Pix key, to be shown to whoever wants to help.
export const DONATION_PIX: string | undefined = undefined;
export const interestMessage = (name: string) =>
  `Olá! Vi “${name}” na lojinha do Museu do Desvio e tenho interesse.`;
export function interestLink(name: string, contact: ShopContact) {
  const text = encodeURIComponent(interestMessage(name));
  return "whatsapp" in contact
    ? `https://wa.me/${contact.whatsapp}?text=${text}`
    : `mailto:${contact.email}?subject=${encodeURIComponent(`Lojinha: ${name}`)}&body=${text}`;
}
