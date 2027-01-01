import { useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import {
  NAME_LENGTH,
  PASSWORD_LENGTH,
  type ChatAccounts,
  type ChatMember,
} from "../../domain/chat";
import { routes } from "../../app/routes";
import { useDialogFocus } from "../../shared/useDialogFocus";
import { visitMemory } from "../../shared/visitMemory";
import { useFormSubmit } from "../auth/useFormSubmit";
type Form = "create" | "enter";
// The account of whoever visits: creating it, entering, leaving, erasing. The
// team enters through here too.
export default function AccountDialog({
  accounts,
  member,
  initialForm = "create",
  staff = false,
  onAdmin,
  onSurvey,
  onClose,
}: {
  accounts: ChatAccounts;
  member: ChatMember | null;
  initialForm?: Form;
  // Whether the account opens the admin; undefined while that is not known.
  staff?: boolean;
  onAdmin?: () => void;
  onSurvey?: () => void;
  onClose: () => void;
}) {
  const [form, setForm] = useState<Form>(initialForm);
  const [name, setName] = useState("");
  const [email, setEmail] = useState(visitMemory.email);
  const [password, setPassword] = useState("");
  const [erasing, setErasing] = useState(false);
  const [naming, setNaming] = useState(false);
  const { busy, error, setError, submit } = useFormSubmit(
    "Não deu certo. Tente de novo.",
  );
  const dialog = useDialogFocus<HTMLDivElement>(onClose);
  const change = (next: Form) => {
    setForm(next);
    setPassword("");
    setError("");
  };
  const nameField = (
    <label>
      Seu nome
      <input
        autoComplete="name"
        required
        minLength={2}
        maxLength={NAME_LENGTH}
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
    </label>
  );
  const content = () => {
    if (member && !member.name && staff === undefined)
      return (
        <h2 id="account-title" role="status">
          Entrando…
        </h2>
      );
    if (member && (member.name || (staff && !naming)))
      return (
        <>
          <h2 id="account-title">{member.name ?? "Você entrou"}</h2>
          <p>
            {member.email}
            {member.blocked && ". A curadoria bloqueou suas mensagens."}
          </p>
          {erasing ? (
            <form
              onSubmit={submit(async () => {
                await accounts.erase();
                visitMemory.forgetEmail();
                onClose();
              })}
            >
              <p>
                Seu nome, seu e-mail e suas mensagens serão apagados do museu.
                Não dá para desfazer.
              </p>
              <button className="danger-outline" disabled={busy}>
                {busy ? "Apagando…" : "Apagar minha conta"}
              </button>
              <button
                type="button"
                className="link-button"
                onClick={() => setErasing(false)}
              >
                Voltar
              </button>
            </form>
          ) : (
            <form
              onSubmit={submit(async () => {
                await accounts.exit();
                visitMemory.forgetEmail();
                onClose();
              })}
            >
              {staff && onAdmin && (
                <button type="button" className="primary" onClick={onAdmin}>
                  Abrir o admin
                </button>
              )}
              {!member.name && (
                <button
                  type="button"
                  className="outline"
                  onClick={() => setNaming(true)}
                >
                  Pôr meu nome para conversar
                </button>
              )}
              {onSurvey && (
                <button type="button" className="outline" onClick={onSurvey}>
                  Responder à pesquisa do museu
                </button>
              )}
              <button className="outline" disabled={busy}>
                Sair da conta
              </button>
              {member.name && (
                <button
                  type="button"
                  className="link-button"
                  onClick={() => setErasing(true)}
                >
                  Apagar minha conta
                </button>
              )}
            </form>
          )}
        </>
      );
    // Already in, with an account that never wrote here.
    if (member)
      return (
        <>
          <h2 id="account-title">Como você se chama?</h2>
          <p>
            Você já entrou com {member.email}. Seu nome só aparece no museu se
            você escolher mostrar o crachá. O e-mail, só a curadoria vê.
          </p>
          <form
            onSubmit={submit(async () => {
              await accounts.rename(name);
              onClose();
            })}
          >
            {nameField}
            <button className="primary" disabled={busy}>
              {busy ? "Salvando…" : "Continuar"}
            </button>
          </form>
        </>
      );
    const creating = form === "create";
    return (
      <>
        <h2 id="account-title">
          {creating ? "Crie sua conta do museu" : "Entre na sua conta"}
        </h2>
        <p>
          {creating
            ? "Com ela, você pode usar um crachá com seu nome. Ele só aparece para quem está no museu se você quiser."
            : "Use o e-mail e a senha da sua conta."}
        </p>
        <form
          onSubmit={submit(async () => {
            if (creating) {
              await accounts.create({ name, email, password });
              visitMemory.keepEmail(email);
            } else {
              await accounts.enter(email, password);
              visitMemory.keepEmail(email);
              // Without a name yet, it asks for it before closing.
              if (!(await accounts.current())?.name) return;
            }
            onClose();
          })}
        >
          {creating && nameField}
          <label>
            E-mail
            <input
              type="email"
              autoComplete={creating ? "email" : "username"}
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <label>
            Senha
            <input
              type="password"
              autoComplete={creating ? "new-password" : "current-password"}
              required
              minLength={creating ? PASSWORD_LENGTH : undefined}
              aria-describedby="password-hint"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <small id="password-hint">
              {creating
                ? `Pelo menos ${PASSWORD_LENGTH} letras ou números.`
                : "Esqueceu a senha? Peça à curadoria para apagar a conta e crie outra."}
            </small>
          </label>
          <button className="primary" disabled={busy}>
            {busy
              ? creating
                ? "Criando…"
                : "Entrando…"
              : creating
                ? "Criar conta"
                : "Entrar"}
          </button>
          <button
            type="button"
            className="link-button"
            onClick={() => change(creating ? "enter" : "create")}
          >
            {creating ? "Já tenho conta" : "Criar uma conta"}
          </button>
        </form>
        {creating && (
          <p className="account-note">
            O museu guarda seu nome e seu e-mail enquanto a conta existir. A
            curadoria vê os dois, para cuidar de quem usa o museu. Você pode
            apagar a conta quando quiser.{" "}
            <a href={routes.privacy} target="_blank" rel="noopener">
              Ler a política de privacidade
              <span className="sr-only"> (abre em nova aba)</span>
            </a>
          </p>
        )}
      </>
    );
  };
  return createPortal(
    <div className="scrim" onClick={onClose}>
      <div
        ref={dialog}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="account-title"
        className="modal modal-account"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="dialog-toolbar">
          <button className="dismiss" onClick={onClose} aria-label="Fechar">
            <X />
          </button>
        </div>
        <div className="account">
          <small>SUA CONTA</small>
          {content()}
          {error && <p role="alert">{error}</p>}
        </div>
      </div>
    </div>,
    document.body,
  );
}
