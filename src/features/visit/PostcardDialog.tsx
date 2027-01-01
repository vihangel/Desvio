import { useEffect, useMemo, useState } from "react";
import { Download, Share2 } from "lucide-react";
import type { Artwork } from "../../domain/entities";
import { SIGNATURE_LENGTH } from "../../domain/mural";
import CopyButton from "./CopyButton";
import {
  drawPostcard,
  MESSAGE_LENGTH,
  SPACE_SCENES,
  workScenes,
} from "./postcard";
import VisitDialog from "./VisitDialog";
const FILE = "cartao-museu-do-desvio.jpg";
// A postcard stamped with the day of the visit, to keep or to call a friend.
export default function PostcardDialog({
  visited,
  spaces,
  works,
  name = "",
  onClose,
}: {
  // How many spaces of the museum the visitor has been in, and how many it has.
  visited: number;
  spaces: number;
  works: Artwork[];
  name?: string;
  onClose: () => void;
}) {
  const [scene, setScene] = useState(SPACE_SCENES[0]);
  const [message, setMessage] = useState("");
  const [from, setFrom] = useState(name);
  const [at] = useState(() => new Date());
  const [card, setCard] = useState<{ file: File; url: string } | null>(null);
  const [problem, setProblem] = useState("");
  const complete = visited >= spaces;
  const choices = useMemo(
    () => [
      { title: "Obras", scenes: workScenes(works) },
      { title: "Espaços do museu", scenes: SPACE_SCENES },
    ],
    [works],
  );
  useEffect(() => {
    let current = true;
    // Not at every letter.
    const timer = setTimeout(() => {
      drawPostcard({ scene, message, from: from.trim(), complete, at }).then(
        (blob) => {
          if (!current) return;
          setProblem("");
          setCard({
            file: new File([blob], FILE, { type: blob.type }),
            url: URL.createObjectURL(blob),
          });
        },
        (error: Error) => current && setProblem(error.message),
      );
    }, 250);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [scene, message, from, complete, at]);
  useEffect(() => () => void (card && URL.revokeObjectURL(card.url)), [card]);
  const address = `${location.origin}/museu`;
  const invitation = `Passei pelo Museu do Desvio e lembrei de você. Vem visitar: ${address}`;
  const canShare = !!card && !!navigator.canShare?.({ files: [card.file] });
  const share = () =>
    navigator
      .share({ files: [card!.file], text: invitation })
      .catch((error: Error) => {
        // Closing the phone's share sheet is not a failure.
        if (error.name !== "AbortError")
          setProblem("Não deu para compartilhar. Baixe a imagem e envie.");
      });
  return (
    <VisitDialog
      label="Cartão-postal"
      className="modal-postcard"
      onClose={onClose}
    >
      <small>RECEPÇÃO</small>
      <h2>Mande um cartão-postal</h2>
      <p>
        {complete
          ? "Você passou por todos os espaços: seu carimbo é o de visita completa."
          : `O carimbo leva o dia de hoje. Passe por todos os espaços do museu para ganhar o de visita completa (${visited} de ${spaces}).`}
      </p>
      <div className="postcard-desk">
        <div className="postcard-card">
          <div className="postcard-picture">
            {card ? (
              <img
                src={card.url}
                alt={`Cartão-postal do museu com o carimbo ${complete ? "de visita completa" : "“Passei por aqui”"}.`}
              />
            ) : (
              <span role="status">Preparando o cartão…</span>
            )}
          </div>
        </div>
        <div className="postcard-choices">
          {" "}
          {choices.map(
            ({ title, scenes }) =>
              !!scenes.length && (
                <fieldset key={title} className="postcard-scenes">
                  <legend>{title}</legend>
                  {scenes.map((choice) => (
                    <label
                      key={choice.id}
                      className={scene.id === choice.id ? "selected" : ""}
                    >
                      <input
                        type="radio"
                        name="postcard-scene"
                        checked={scene.id === choice.id}
                        onChange={() => setScene(choice)}
                      />
                      <img src={choice.image} alt="" loading="lazy" />
                      <span>{choice.label}</span>
                    </label>
                  ))}
                </fieldset>
              ),
          )}
        </div>
        <div className="postcard-send">
          <form onSubmit={(e) => e.preventDefault()}>
            <label>
              Recado (opcional)
              <input
                maxLength={MESSAGE_LENGTH}
                value={message}
                placeholder="Passei por aqui e lembrei de você."
                onChange={(e) => setMessage(e.target.value)}
              />
            </label>
            <label>
              Seu nome (opcional)
              <input
                maxLength={SIGNATURE_LENGTH}
                value={from}
                onChange={(e) => setFrom(e.target.value)}
              />
            </label>
          </form>{" "}
          {problem && <p role="alert">{problem}</p>}
          <div className="desk-actions">
            {canShare && (
              <button className="primary" onClick={() => void share()}>
                <Share2 size={17} aria-hidden="true" /> Enviar para alguém
              </button>
            )}
            {card && (
              <a
                className={canShare ? "outline" : "primary"}
                href={card.url}
                download={FILE}
              >
                <Download size={17} aria-hidden="true" /> Baixar a imagem
              </a>
            )}
            {!canShare && (
              <CopyButton text={invitation} label="Copiar o convite" />
            )}
          </div>
          <p className="desk-note">
            É uma lembrança da visita, sem carga horária. O cartão é feito no
            seu aparelho: o museu não guarda o recado nem o nome.
          </p>
        </div>
      </div>
    </VisitDialog>
  );
}
