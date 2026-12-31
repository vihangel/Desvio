import { ArrowRight } from "lucide-react";
import type { Page } from "../../app/routes";
import AppLink from "../../shared/AppLink";
import { EXHIBITION_CALLS } from "../../shared/openCalls";
import CallList from "./CallList";
export default function CallsPage({ go }: { go: (page: Page) => void }) {
  return (
    <main className="about calls">
      <section className="about-hero">
        <div className="eyebrow">PARTICIPE</div>
        <h1>
          Chamadas <em>abertas</em>
        </h1>
        <p>
          Dois cadastros estão recebendo respostas: um para o mapa de artistas,
          outro para a biblioteca.
        </p>
      </section>
      <CallList heading="h2" />
      <section className="calls-next">
        <h2>Quero expor no museu</h2>
        <p>{EXHIBITION_CALLS}</p>
        <AppLink page="rules" go={go} className="about-more">
          Como uma obra entra no museu{" "}
          <ArrowRight size={16} aria-hidden="true" />
        </AppLink>
      </section>
    </main>
  );
}
