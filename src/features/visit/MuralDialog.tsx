import { useState } from "react";
import { Heart, PenLine } from "lucide-react";
import {
  cleanName,
  signatureDate,
  SIGNATURE_LENGTH,
  type Mural,
  type SignResult,
} from "../../domain/mural";
import { mySignature } from "../../shared/mySignature";
import { useFormSubmit } from "../auth/useFormSubmit";
import VisitDialog from "./VisitDialog";
type First = { name: string; at: string };
// The names of who passed by, and a place to leave one's own.
export default function MuralDialog({
  mural: { signatures, total, mine },
  onSign,
  onErase,
  onDonate,
  onClose,
}: {
  mural: Mural;
  onSign: (name: string, another: boolean) => Promise<SignResult>;
  onErase: () => Promise<void>;
  onDonate: () => void;
  onClose: () => void;
}) {
  const [name, setName] = useState("");
  // Someone signed with this name before: is it the same person?
  const [known, setKnown] = useState<First | null>(null);
  const [before, setBefore] = useState<First | null>(mySignature.before);
  const { busy, error, setError, submit } = useFormSubmit(
    "Não deu para assinar. Tente de novo.",
  );
  const send = (another: boolean) =>
    submit(async () => {
      const result = await onSign(cleanName(name), another);
      if ("known" in result) setKnown(result.known);
      else if ("error" in result)
        setError("Muita gente assinando agora. Tente de novo mais tarde.");
      else setKnown(null);
    });
  const itIsMe = (first: First | null) => {
    mySignature.rememberBefore(first);
    setBefore(first);
    setKnown(null);
  };
  const form = () => {
    if (mine)
      return (
        <div className="signed">
          <p>
            <b>{mine.name}</b>, você assinou em {signatureDate(mine.at)}.
          </p>
          <p className="desk-note">
            {mine.status === "shown"
              ? "Seu nome está no mural."
              : mine.status === "pending"
                ? "Todo mundo passa a ver seu nome depois que a curadoria aprovar."
                : "A curadoria tirou seu nome do mural."}
          </p>
          <form onSubmit={submit(onErase)}>
            <button className="link-button" disabled={busy}>
              Apagar minha assinatura
            </button>
          </form>
        </div>
      );
    if (before)
      return (
        <div className="signed">
          <p>
            Que bom ver você de novo, <b>{before.name}</b>! Sua primeira
            assinatura, de {signatureDate(before.at)}, continua valendo.
          </p>
          <button className="link-button" onClick={() => itIsMe(null)}>
            Não sou {before.name}
          </button>
        </div>
      );
    if (known)
      return (
        <form className="signed" onSubmit={send(true)}>
          <p role="status">
            <b>{known.name}</b> já passou por aqui em {signatureDate(known.at)}.
            É você?
          </p>
          <button
            type="button"
            className="primary"
            onClick={() => itIsMe(known)}
          >
            Sim, sou eu
          </button>
          <button className="outline" disabled={busy}>
            {busy ? "Assinando…" : "Não, sou outra pessoa"}
          </button>
          <button
            type="button"
            className="link-button"
            onClick={() => setKnown(null)}
          >
            Escrever outro nome
          </button>
        </form>
      );
    return (
      <form onSubmit={send(false)}>
        <label>
          Seu nome ou apelido
          <input
            required
            autoComplete="name"
            maxLength={SIGNATURE_LENGTH}
            value={name}
            aria-describedby="mural-hint"
            onChange={(e) => setName(e.target.value)}
          />
          <small id="mural-hint">
            O nome e o dia ficam à vista de quem visita o museu, depois que a
            curadoria aprovar. Você pode apagar quando quiser.
          </small>
        </label>
        <button className="primary" disabled={busy || !cleanName(name)}>
          <PenLine size={17} aria-hidden="true" />{" "}
          {busy ? "Assinando…" : "Assinar o mural"}
        </button>
      </form>
    );
  };
  return (
    <VisitDialog
      label="Mural de assinaturas"
      className="modal-mural"
      onClose={onClose}
    >
      <small>RECEPÇÃO</small>
      <h2>Quem passou por aqui</h2>
      <p>
        Escreva seu nome na parede da recepção, junto com quem já visitou o
        museu.
      </p>
      {form()}
      {error && <p role="alert">{error}</p>}
      <p>
        <button className="outline" onClick={onDonate}>
          <Heart size={17} aria-hidden="true" /> Quero apoiar também
        </button>
      </p>
      {signatures.length ? (
        <>
          <h3>
            {total === 1 ? "1 assinatura" : `${total} assinaturas`}
            {total > signatures.length && `, as últimas ${signatures.length}`}
          </h3>
          <ul className="signatures">
            {signatures.map((s) => (
              <li key={s.id}>
                <b>{s.name}</b> <small>{signatureDate(s.at)}</small>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="desk-note">O mural está esperando os primeiros nomes.</p>
      )}
    </VisitDialog>
  );
}
