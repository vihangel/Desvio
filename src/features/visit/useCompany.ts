import { useCallback, useEffect, useRef, useState } from "react";
import { newVisit, visitorId } from "../../domain/chat";
import {
  animalName,
  type CompanyConnection,
  type Other,
  type Person,
} from "../../domain/company";
import { CompanySession, type CompanyState } from "../../domain/companySession";
import type { VisitorState } from "../../gallery/types";
// Drawn anew each time the site is opened, and kept nowhere.
export const VISIT = newVisit();
// Hashing needs a secure address; elsewhere any id does.
const identity = visitorId(VISIT).catch(() => newVisit().slice(24));
let self: Person | undefined;
// How long the notice of a wave stays.
const NOTICE = 5000;
const NOBODY = new Map<string, Other>();
// Puts the visitor in the company of whoever else is in the museum. Without a
// connection, or visiting alone, it returns nothing.
export function useCompany(
  connection: CompanyConnection | undefined,
  alone: boolean,
  here: string,
  visitor: React.RefObject<VisitorState>,
) {
  const [state, setState] = useState<CompanyState | null>(null);
  const others = useRef<ReadonlyMap<string, Other>>(NOBODY);
  // Who has just waved, the last one at the end, and what became of the
  // visitor's own wave.
  const [waves, setWaves] = useState<Person[]>([]);
  const [waved, setWaved] = useState("");
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  // Again for the same person: the notice lasts from then on.
  const later = useCallback((id: string, clear: () => void) => {
    clearTimeout(timers.current.get(id));
    timers.current.set(id, setTimeout(clear, NOTICE));
  }, []);
  const session = useRef<CompanySession | null>(null);
  const space = useRef(here);
  space.current = here;
  useEffect(() => {
    if (!connection || alone) return;
    let over = false;
    const enter = async () => {
      if (session.current || document.hidden) return;
      const id = await identity;
      // Things may have changed meanwhile.
      if (over || session.current || document.hidden) return;
      const next = new CompanySession({
        connection,
        id,
        self,
        space: space.current,
        whereabouts: () => visitor.current,
        onChange: (changed) => {
          self = changed.self ?? self;
          setState(changed);
        },
        onWave: (person) => {
          const others = (list: Person[]) =>
            list.filter((p) => p.id !== person.id);
          setWaves((list) => [...others(list), person]);
          later(person.id, () => setWaves(others));
        },
      });
      session.current = next;
      others.current = next.others;
    };
    const leave = () => {
      session.current?.leave();
      session.current = null;
      others.current = NOBODY;
      setState(null);
      timers.current.forEach(clearTimeout);
      timers.current.clear();
      setWaves([]);
      setWaved("");
    };
    // Nobody is behind a hidden tab: it leaves, and comes back when seen.
    const visibility = () => (document.hidden ? leave() : void enter());
    void enter();
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("pagehide", leave);
    window.addEventListener("pageshow", enter);
    return () => {
      over = true;
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("pagehide", leave);
      window.removeEventListener("pageshow", enter);
      leave();
    };
  }, [connection, alone, visitor, later]);
  useEffect(() => session.current?.moveTo(here), [here]);
  // At one person in the same space or, without them, at everyone there.
  const wave = useCallback(
    (to?: Person) => {
      const answer = session.current?.wave(to?.id) ?? "nobody";
      setWaved(
        {
          waved: `Você acenou para ${to ? animalName(to) : "quem está aqui"}`,
          soon: "Espere um pouco para acenar de novo",
          nobody: "Não há ninguém aqui para ver seu aceno",
        }[answer],
      );
      later("", () => setWaved(""));
    },
    [later],
  );
  return { state, others, waves, waved, wave };
}
