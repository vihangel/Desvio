import type { WallSpot } from "./frontWall";
// The museum's shop. For now it only shows things: nothing is charged on the site,
// and whoever likes something says so to the museum.
export type ShopShelf = "museum" | "copies" | "originals";
export interface ShopPhoto {
  image: string;
  alt: string;
  // Which one it is, when the piece comes in more than one way.
  label: string;
}
export interface ShopItem {
  id: string;
  name: string;
  shelf: ShopShelf;
  text: string;
  // In reais. The values are only a starting point: the museum confirms them.
  price?: number;
  photos: [ShopPhoto, ...ShopPhoto[]];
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
const photo = (file: string, label: string, alt: string): ShopPhoto => ({
  image: `/shop/${file}.webp`,
  label,
  alt,
});
export const SHOP_ITEMS: ShopItem[] = [
  {
    id: "camiseta",
    name: "Camiseta",
    shelf: "museum",
    text: "Camiseta de algodão com a marca do museu ou a estampa de uma obra.",
    price: 70,
    photos: [
      photo(
        "camiseta",
        "Com a marca",
        "Camiseta clara estendida, com a marca Desvio no peito.",
      ),
      photo(
        "camiseta-simbolo",
        "Preta, com o símbolo",
        "Camiseta preta estendida, com o símbolo do museu grande no peito.",
      ),
      photo(
        "camiseta-obra",
        "Olhar de Retorno",
        "Camiseta rosa estendida, com a obra Olhar de Retorno estampada.",
      ),
    ],
    spot: { x: -2.4, y: 1.42, width: 1.36, height: 0.86, depth: 0.5 },
  },
  {
    id: "ecobag",
    name: "Ecobag",
    shelf: "museum",
    text: "Sacola de pano para levar livros, zines e compras.",
    price: 45,
    photos: [
      photo(
        "ecobag",
        "Com o símbolo",
        "Sacola de pano clara com o símbolo do museu.",
      ),
      photo(
        "ecobag-obra",
        "TODAFEITAELAÉPERFEITA?",
        "Sacola de pano clara com a obra TODAFEITAELAÉPERFEITA? estampada.",
      ),
    ],
    spot: {
      x: 3.23,
      y: 1.42,
      width: 0.14,
      height: 0.98,
      depth: 1.6,
      from: 0.75,
    },
  },
  {
    id: "caneca",
    name: "Caneca",
    shelf: "museum",
    text: "Caneca de cerâmica com a marca do museu, a estampa de uma obra ou uma cor só.",
    price: 45,
    photos: [
      photo(
        "caneca",
        "Com a marca",
        "Duas canecas: uma clara com a marca Desvio e uma preta com o símbolo do museu.",
      ),
      photo(
        "caneca-obra",
        "Olhar de Retorno",
        "Caneca clara com a obra Olhar de Retorno estampada.",
      ),
      photo(
        "caneca-cores",
        "Uma cor só",
        "Cinco canecas em fila: vermelha, clara, preta, ocre e verde-petróleo.",
      ),
    ],
    spot: { x: -0.67, y: 1.63, width: 1.2, height: 0.22, depth: 0.42 },
  },
  {
    id: "postais",
    name: "Cartões-postais",
    shelf: "museum",
    text: "Jogo de cinco cartões impressos, com obras e espaços do museu, para guardar ou mandar pelo correio.",
    price: 20,
    photos: [
      photo(
        "postais",
        "Jogo de cinco",
        "Cartões-postais espalhados na mesa, com obras e espaços do museu, e o verso de um deles.",
      ),
    ],
    spot: { x: 0.71, y: 1.65, width: 1.3, height: 0.22, depth: 0.42 },
  },
  {
    id: "miniatura",
    name: "Miniaturas em 3D",
    shelf: "copies",
    text: "Obras do museu em tamanho pequeno, impressas em 3D a partir do mesmo modelo que está nas salas, sobre uma base preta.",
    price: 90,
    photos: [
      photo(
        "miniatura-olhar",
        "Olhar de Retorno",
        "Miniatura da obra Olhar de Retorno sobre uma base preta.",
      ),
      photo(
        "miniatura-todafeita",
        "TODAFEITAELAÉPERFEITA?",
        "Miniatura da obra TODAFEITAELAÉPERFEITA? sobre uma base preta.",
      ),
      photo(
        "miniatura-marca",
        "Marca do museu",
        "Miniatura da marca Desvio, em pé sobre uma base preta.",
      ),
    ],
    spot: { x: 0, y: 1.17, width: 2.6, height: 0.4, depth: 0.42 },
  },
  {
    id: "poster",
    name: "Pôsteres",
    shelf: "copies",
    text: "Pôster no tamanho A2, impresso em papel encorpado. Vai sem a moldura.",
    price: 60,
    photos: [
      photo(
        "poster-museu",
        "Museu do Desvio",
        "Pôster claro com o símbolo do museu, emoldurado e apoiado na parede.",
      ),
      photo(
        "poster-fios",
        "Fios e dissidências",
        "Pôster verde-petróleo com fios coloridos que saem do caminho, da exposição Fios e dissidências.",
      ),
      photo(
        "poster-olhar",
        "Olhar de Retorno",
        "Pôster magenta com a obra Olhar de Retorno.",
      ),
      photo(
        "poster-todafeita",
        "TODAFEITAELAÉPERFEITA?",
        "Pôster ocre com a obra TODAFEITAELAÉPERFEITA?.",
      ),
    ],
    spot: { x: -3.24, y: 1.4, width: 0.1, height: 1.8, depth: 1.32, from: 1 },
  },
  {
    id: "original",
    name: "Obras originais",
    shelf: "originals",
    text: "Quando uma pessoa artista quiser vender uma obra, ela aparece aqui. A moldura está esperando a primeira.",
    photos: [
      photo(
        "original",
        "Moldura à espera",
        "Moldura dourada fina e vazia numa parede rosa.",
      ),
    ],
    spot: { x: 2.22, y: 2.01, width: 0.8, height: 1.08, depth: 0.08 },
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
export const SHOP_CONTACT: ShopContact | undefined = {
  whatsapp: "5565992328339",
};
const REAIS = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  maximumFractionDigits: 0,
});
export const shopPrice = ({ price }: ShopItem) =>
  price === undefined ? "A combinar" : REAIS.format(price);
const written = (contact: ShopContact, subject: string, message: string) => {
  const text = encodeURIComponent(message);
  return "whatsapp" in contact
    ? `https://wa.me/${contact.whatsapp}?text=${text}`
    : `mailto:${contact.email}?subject=${encodeURIComponent(subject)}&body=${text}`;
};
// To write to the museum about anything else.
export const contactLink = (message: string) =>
  SHOP_CONTACT && written(SHOP_CONTACT, "Museu do Desvio", message);
export const interestMessage = (item: ShopItem, { label }: ShopPhoto) => {
  const which = item.photos.length > 1 ? ` (${label})` : "";
  const price =
    item.price === undefined
      ? ""
      : `, no valor simbólico de ${shopPrice(item)}`;
  return `Olá! Tenho interesse em “${item.name}”${which}, que vi na lojinha do Museu do Desvio${price}.`;
};
export function interestLink(
  item: ShopItem,
  photo: ShopPhoto,
  contact: ShopContact,
) {
  return written(
    contact,
    `Lojinha: ${item.name}`,
    interestMessage(item, photo),
  );
}
