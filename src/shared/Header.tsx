import { useEffect, useState } from "react";
import { Accessibility, UserRound } from "lucide-react";
import type { Page } from "../app/routes";
import AccessibilityPanel from "./AccessibilityPanel";
import AppLink from "./AppLink";
const items: [Page, string][] = [
  ["home", "Início"],
  ["visit", "Museu 3D"],
  ["catalog", "Acervo"],
  ["artists", "Artistas"],
  ["calls", "Chamadas"],
  ["about", "Sobre"],
];
// On phones only "Museu 3D" stays visible; the rest opens under "Menu".
export default function Header({
  go,
  current,
  account,
}: {
  go: (page: Page) => void;
  current?: Page | "not_found";
  // Entering, or the account of whoever did. Without it, there are none.
  account?: { name?: string; signedIn: boolean; onOpen: () => void };
}) {
  const [open, setOpen] = useState(false);
  const [panel, setPanel] = useState(false);
  useEffect(() => setOpen(false), [current]);
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [open]);
  return (
    <header>
      <AppLink page="home" go={go} className="brand">
        <img
          src="/brand/desvio-logo.svg"
          alt="Desvio — início"
          width={132}
          height={45}
        />
        <small aria-hidden="true">MUSEU VIRTUAL</small>
      </AppLink>
      <nav aria-label="Navegação principal">
        <AppLink page="visit" go={go} current={current} className="nav-visit">
          Museu 3D
        </AppLink>
        <button
          className="nav-toggle"
          aria-expanded={open}
          aria-controls="main-menu"
          onClick={() => setOpen(!open)}
        >
          {open ? "Fechar" : "Menu"}
        </button>
        <ul id="main-menu" className={open ? "nav-items open" : "nav-items"}>
          {items.map(([page, label]) => (
            <li
              key={page}
              className={page === "visit" ? "nav-desktop-only" : undefined}
            >
              <AppLink page={page} go={go} current={current}>
                {label}
              </AppLink>
            </li>
          ))}
        </ul>
      </nav>
      {account && (
        <button
          className="account-button"
          aria-haspopup="dialog"
          aria-label={account.signedIn ? "Sua conta" : "Entrar"}
          data-signed-in={account.signedIn}
          onClick={account.onOpen}
        >
          <UserRound size={20} aria-hidden="true" />
          <span>
            {account.signedIn
              ? (account.name?.split(" ")[0] ?? "Sua conta")
              : "Entrar"}
          </span>
        </button>
      )}
      <button
        className="a11y-button"
        aria-label="Acessibilidade"
        title="Acessibilidade"
        aria-haspopup="dialog"
        onClick={() => setPanel(true)}
      >
        <Accessibility size={22} aria-hidden="true" />
      </button>
      {panel && <AccessibilityPanel onClose={() => setPanel(false)} />}
    </header>
  );
}
