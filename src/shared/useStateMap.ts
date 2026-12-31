import { useEffect, useState } from "react";
import MAP from "../assets/mato-grosso.json?url";
import type { StateMap } from "../domain/cities";
let loading: Promise<StateMap> | undefined;
const load = () =>
  (loading ??= fetch(MAP)
    .then((r) => {
      if (!r.ok) throw new Error("Mapa indisponível.");
      return r.json() as Promise<StateMap>;
    })
    .catch((e) => {
      loading = undefined;
      throw e;
    }));
// The drawing of the state; without it, the lists still have everyone.
export function useStateMap() {
  const [map, setMap] = useState<StateMap>();
  useEffect(() => {
    let active = true;
    load().then(
      (value) => active && setMap(value),
      () => {},
    );
    return () => {
      active = false;
    };
  }, []);
  return map;
}
