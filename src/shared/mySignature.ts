import { newVisit } from "../domain/chat";
// What this browser remembers of the signature on the wall: the secret that
// takes it off, or that the person had already signed somewhere else.
const SECRET = "desvio:mural:secret";
const BEFORE = "desvio:mural:before";
let secret: string | undefined;
const stored = (key: string) => {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
};
const store = (key: string, value: string) => {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Private mode or blocked storage: remembered for this visit only.
  }
};
export const mySignature = {
  secret: () => (secret ??= stored(SECRET) ?? newVisit()),
  keep: () => store(SECRET, mySignature.secret()),
  // The first signature of this person, made in another browser.
  before(): { name: string; at: string } | null {
    try {
      return JSON.parse(stored(BEFORE) ?? "null");
    } catch {
      return null;
    }
  },
  rememberBefore: (first: { name: string; at: string } | null) =>
    store(BEFORE, JSON.stringify(first)),
};
