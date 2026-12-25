// Donations go straight to the museum's Pix key, for whatever amount the person
// chooses in their own bank: the site charges nothing and sees no payment.
export interface PixAccount {
  // As the bank keeps it: only digits when it is a CNPJ.
  key: string;
  // How people read the key.
  shown: string;
  // Who receives, as the bank shows before paying.
  holder: string;
  city: string;
}
export const DONATION_PIX: PixAccount = {
  key: "48880592000100",
  shown: "48.880.592/0001-00",
  holder: "Neurocode Desenvolvimento e Tecnologia Ltda",
  city: "Cuiabá",
};
const field = (id: string, value: string) =>
  `${id}${String(value.length).padStart(2, "0")}${value}`;
const plain = (text: string, length: number) =>
  text
    .normalize("NFD")
    .replace(/[^\x20-\x7e]/g, "")
    .toUpperCase()
    .slice(0, length)
    .trim();
// CRC-16/CCITT-FALSE, which closes every Pix code.
export function crc16(text: string) {
  let crc = 0xffff;
  for (const letter of text) {
    crc ^= letter.charCodeAt(0) << 8;
    for (let bit = 0; bit < 8; bit++)
      crc = (crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}
// The "copia e cola" code, the same one inside the QR code: a fixed one, with
// no amount (Banco Central's BR Code manual).
export function pixCode({ key, holder, city }: PixAccount) {
  const code = [
    field("00", "01"),
    field("26", field("00", "br.gov.bcb.pix") + field("01", key)),
    field("52", "0000"),
    field("53", "986"),
    field("58", "BR"),
    field("59", plain(holder, 25)),
    field("60", plain(city, 15)),
    field("62", field("05", "***")),
    "6304",
  ].join("");
  return code + crc16(code);
}
