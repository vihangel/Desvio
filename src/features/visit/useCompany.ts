import { useEffect, useRef, useState } from "react";
import type { CompanyConnection, Other, Person } from "../../domain/company";
import { CompanySession, type CompanyState } from "../../domain/companySession";
import type { VisitorState } from "../../gallery/types";
// Drawn anew each time the site is opened, and kept nowhere.
const ID = Array.from(crypto.getRandomValues(new Uint8Array(12)), (byte) =>
  byte.toString(16).padStart(2, "0"),
).join("");
let self: Person | undefined;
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
  const session = useRef<CompanySession | null>(null);
  const space = useRef(here);
  space.current = here;
  useEffect(() => {
    if (!connection || alone) return;
    const enter = () => {
      if (session.current || document.hidden) return;
      const next = new CompanySession({
        connection,
        id: ID,
        self,
        space: space.current,
        whereabouts: () => visitor.current,
        onChange: (changed) => {
          self = changed.self ?? self;
          setState(changed);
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
    };
    // Nobody is behind a hidden tab: it leaves, and comes back when seen.
    const visibility = () => (document.hidden ? leave() : enter());
    enter();
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("pagehide", leave);
    window.addEventListener("pageshow", enter);
    return () => {
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("pagehide", leave);
      window.removeEventListener("pageshow", enter);
      leave();
    };
  }, [connection, alone, visitor]);
  useEffect(() => session.current?.moveTo(here), [here]);
  return { state, others };
}
