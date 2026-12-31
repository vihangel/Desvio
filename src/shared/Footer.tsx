import type { Page } from "../app/routes";
import AppLink from "./AppLink";
const links: [Page, string][] = [
  ["calls", "Chamadas abertas"],
  ["rules", "Política do museu"],
  ["privacy", "Privacidade"],
];
export default function Footer({ go }: { go: (page: Page) => void }) {
  return (
    <footer className="site-footer">
      <p>Museu do Desvio · museu virtual de arte dissidente</p>
      <nav aria-label="Rodapé">
        {links.map(([page, label]) => (
          <AppLink key={page} page={page} go={go}>
            {label}
          </AppLink>
        ))}
      </nav>
    </footer>
  );
}
