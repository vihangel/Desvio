import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { visitMemory } from "../../shared/visitMemory";
// After a while in the museum, invites whoever is there, with or without an
// account, to answer the survey, and offers the account to who has none. Only
// once a month, and never over something open.
const AFTER = 180; // seconds
export default function VisitInvite({
  busy,
  signedIn,
  onAccount,
  onSurvey,
}: {
  // Something else has the visitor's attention.
  busy: boolean;
  // Undefined while it is not known.
  signedIn: boolean | undefined;
  onAccount?: () => void;
  onSurvey?: () => void;
}) {
  const [seconds, setSeconds] = useState(0);
  const [done, setDone] = useState(() => visitMemory.resting());
  const waiting = !done && seconds < AFTER;
  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(
      () => !document.hidden && setSeconds((s) => s + 1),
      1000,
    );
    return () => clearInterval(timer);
  }, [waiting]);
  const account = signedIn === false ? onAccount : undefined;
  const survey = visitMemory.answered() ? undefined : onSurvey;
  if (done || waiting || busy) return null;
  if (!account && !survey) return null;
  const close = (then?: () => void) => {
    // Who goes to sign in can still be asked about the survey next time.
    if (then !== account || !survey) visitMemory.rest();
    setDone(true);
    then?.();
  };
  return (
    <section className="visit-invite" aria-labelledby="visit-invite-title">
      <button
        className="visit-invite-close"
        aria-label="Fechar convite"
        onClick={() => close()}
      >
        <X size={20} aria-hidden="true" />
      </button>
      <h2 id="visit-invite-title">Que bom ter você aqui</h2>
      <p>
        {survey
          ? "Quer contar um pouco sobre você? A pesquisa leva um minuto, não pede nome e ajuda o museu a saber quem passa por aqui."
          : "Com uma conta, você pode usar um crachá com seu nome."}
      </p>
      <div>
        {survey && (
          <button className="primary" onClick={() => close(survey)}>
            Responder à pesquisa
          </button>
        )}
        {account && (
          <button
            className={survey ? "outline" : "primary"}
            onClick={() => close(account)}
          >
            Entrar ou criar conta
          </button>
        )}
        <button className="link-button" onClick={() => close()}>
          Agora não
        </button>
      </div>
    </section>
  );
}
