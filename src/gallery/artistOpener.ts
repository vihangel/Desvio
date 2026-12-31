import { createContext } from "react";
import type { Artist } from "../domain/entities";
// Opens the card of an artist. The page around the scene provides it.
export const ArtistOpener = createContext<
  ((artist: Artist) => void) | undefined
>(undefined);
