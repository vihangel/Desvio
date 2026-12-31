// Works the museum builds something around, by their number in the collection.
const id = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
export const EMARANHADOS = id(101);
export const TRANS_FORMA_ACAO = id(104);
export const PETALA = id(1010);
