import { useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { routes } from "../../app/routes";
import {
  asked,
  given,
  type SurveyAnswers,
  type SurveyService,
} from "../../domain/survey";
import { useDialogFocus } from "../../shared/useDialogFocus";
import { visitMemory } from "../../shared/visitMemory";
import { useFormSubmit } from "../auth/useFormSubmit";
// The survey about who visits. Nothing in it has to be answered.
export default function SurveyDialog({
  service,
  onClose,
}: {
  service: SurveyService;
  onClose: () => void;
}) {
  const [answers, setAnswers] = useState<SurveyAnswers>({});
  const [agreed, setAgreed] = useState(false);
  const [sent, setSent] = useState(false);
  const { busy, error, submit } = useFormSubmit(
    "As respostas não foram enviadas. Tente de novo.",
  );
  const dialog = useDialogFocus<HTMLDivElement>(onClose);
  return createPortal(
    <div className="scrim" onClick={onClose}>
      <div
        ref={dialog}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="survey-title"
        className="modal modal-account modal-survey"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="dialog-toolbar">
          <button className="dismiss" onClick={onClose} aria-label="Fechar">
            <X />
          </button>
        </div>
        <div className="account">
          <small>PESQUISA DO MUSEU</small>
          {sent ? (
            <div role="status">
              <h2 id="survey-title">Agradecemos a participação!</h2>
              <p>
                Suas respostas ajudam o museu a mostrar quem passa por aqui.
              </p>
              <button className="primary" onClick={onClose}>
                Voltar ao museu
              </button>
            </div>
          ) : (
            <>
              <h2 id="survey-title">Quem visita o museu?</h2>
              <p>
                Leva um minuto. Responda só o que quiser. Não guardamos seu nome
                nem sua conta junto com as respostas.
              </p>
              <form
                onSubmit={submit(async () => {
                  if (!Object.keys(given(answers)).length)
                    throw new Error("Responda pelo menos uma pergunta.");
                  await service.send(answers);
                  visitMemory.keepAnswered();
                  setSent(true);
                })}
              >
                {asked(answers).map(({ id, label, options }) => (
                  <label key={id}>
                    {label}
                    <select
                      value={answers[id] ?? ""}
                      onChange={(e) =>
                        setAnswers({ ...answers, [id]: e.target.value })
                      }
                    >
                      <option value="">Prefiro não responder</option>
                      {options.map(([option, text]) => (
                        <option key={option} value={option}>
                          {text}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
                <label className="survey-consent">
                  <input
                    type="checkbox"
                    required
                    checked={agreed}
                    onChange={(e) => setAgreed(e.target.checked)}
                  />
                  <span>
                    Concordo que o museu use estas respostas, sempre somadas às
                    de outras pessoas, para conhecer seu público e em relatórios
                    e editais.
                  </span>
                </label>
                <button className="primary" disabled={busy}>
                  {busy ? "Enviando…" : "Enviar respostas"}
                </button>
              </form>
              {error && <p role="alert">{error}</p>}
              <p className="account-note">
                Como as respostas não têm nome, não dá para encontrar a sua
                depois de enviar, nem para apagar.{" "}
                <a href={routes.privacy} target="_blank" rel="noopener">
                  Ler a política de privacidade
                  <span className="sr-only"> (abre em nova aba)</span>
                </a>
              </p>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
