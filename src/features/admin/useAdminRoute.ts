import { useCallback, useEffect, useRef, useState } from "react";
import { focusPageHeading } from "../../shared/pageFocus";
export type AdminSection =
  | "start"
  | "works"
  | "artists"
  | "rooms"
  | "library"
  | "messages"
  | "mural"
  | "preview"
  | "profile";
// `id` is "nova" for a new item, an id to edit, or undefined for the list.
// `view` opens a part of the item, such as the room's 3D editor ("montar").
interface AdminRoute {
  section: AdminSection;
  id?: string;
  view?: string;
  focus?: string;
}
const segments: Record<string, AdminSection> = {
  inicio: "start",
  obras: "works",
  artistas: "artists",
  salas: "rooms",
  biblioteca: "library",
  mensagens: "messages",
  mural: "mural",
  previa: "preview",
  perfil: "profile",
};
export const adminPath = (
  section: AdminSection,
  id?: string,
  view?: string,
) => {
  const name = Object.keys(segments).find((k) => segments[k] === section)!;
  return `/admin/${name}${id ? `/${id}` : ""}${id && view ? `/${view}` : ""}`;
};
export function parseAdminPath(pathname: string, search = ""): AdminRoute {
  const [, , name, id, view] = pathname.replace(/\/$/, "").split("/");
  // "/admin" opens the start page; unknown sections fall back to it too.
  const section = segments[name ?? ""] ?? "start";
  const focus = new URLSearchParams(search).get("obra") ?? undefined;
  const single =
    section !== "works" &&
    section !== "artists" &&
    section !== "rooms" &&
    section !== "library";
  return {
    section,
    id: single ? undefined : id,
    view: single ? undefined : view,
    focus,
  };
}
// Sub-navigation inside /admin. Leaving a form with unsaved changes asks
// first, including the browser back button.
export function useAdminRoute(canLeave: () => Promise<boolean>) {
  const [route, setRoute] = useState(() =>
    parseAdminPath(location.pathname, location.search),
  );
  const current = useRef(location.pathname + location.search);
  const guard = useRef(canLeave);
  guard.current = canLeave;
  useEffect(() => {
    const pop = async () => {
      if (!location.pathname.startsWith("/admin")) return;
      const target = location.pathname + location.search;
      if (!(await guard.current())) {
        history.pushState({}, "", current.current);
        return;
      }
      current.current = target;
      setRoute(parseAdminPath(location.pathname, location.search));
    };
    window.addEventListener("popstate", pop);
    return () => window.removeEventListener("popstate", pop);
  }, []);
  const go = useCallback(
    async (
      path: string,
      options: { replace?: boolean; force?: boolean } = {},
    ) => {
      if (!options.force && !(await guard.current())) return false;
      history[options.replace ? "replaceState" : "pushState"]({}, "", path);
      current.current = path;
      const url = new URL(path, location.origin);
      setRoute(parseAdminPath(url.pathname, url.search));
      window.scrollTo(0, 0);
      focusPageHeading();
      return true;
    },
    [],
  );
  return { route, go };
}
// Warns before closing the tab while something is unsaved.
export function useUnloadWarning(active: boolean) {
  useEffect(() => {
    if (!active) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [active]);
}
