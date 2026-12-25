import { isOnAir } from "../../../domain/publication";
import { canEditRecord } from "../../../domain/access";
import type { AdminContext } from "./types";
type Task = {
  text: string;
  action: string;
  onClick: () => void;
  done?: boolean;
};
function TaskList({ title, tasks }: { title: string; tasks: Task[] }) {
  return (
    <section className="form-section">
      <h2>{title}</h2>
      <ul className="task-list">
        {tasks.map((task) => (
          <li key={task.text} className={task.done ? "done" : undefined}>
            <span>
              {task.done && <span className="sr-only">Feito: </span>}
              {task.text}
            </span>
            <button type="button" className="outline" onClick={task.onClick}>
              {task.action}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
const plural = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;
// The first screen after signing in: what needs attention now.
export function StartScreen({ admin }: { admin: AdminContext }) {
  const { state, view, access, curator, open } = admin;
  const records = view.records.filter((r) =>
    canEditRecord(access, state.draft, r.id),
  );
  const toReview = records.filter((r) => r.reviewRequested);
  const returned = records.filter((r) => r.reviewNote && !r.reviewRequested);
  const noDescription = records.filter(
    (r) => r.status !== "archived" && !r.description.trim(),
  );
  if (curator) {
    const tasks: Task[] = [
      ...toReview.map((r) => ({
        text: `“${r.title}” foi enviada para revisão.`,
        action: "Revisar",
        onClick: () => open("works", r.id),
      })),
      ...noDescription.slice(0, 5).map((r) => ({
        text: `“${r.title}” está sem descrição (obrigatória para publicar).`,
        action: "Completar",
        onClick: () => open("works", r.id),
      })),
    ];
    return (
      <div className="start-page">
        <h1>Início</h1>
        <p className="section-description">
          {isOnAir(state.draft)
            ? "A exposição está no ar."
            : "A exposição está fora do ar: o site não mostra nenhuma obra."}{" "}
          {plural(
            state.draft.records.filter((r) => r.status === "published").length,
            "obra publicada",
            "obras publicadas",
          )}
          , {plural(state.draft.rooms.length, "sala", "salas")} e{" "}
          {plural(
            state.draft.artists.length,
            "pessoa artista",
            "pessoas artistas",
          )}
          .
        </p>
        {tasks.length ? (
          <TaskList title="Para fazer agora" tasks={tasks} />
        ) : (
          <p className="callout">Nada pendente. Tudo revisado.</p>
        )}
        <TaskList
          title="Atalhos"
          tasks={[
            {
              text: "Cadastrar uma obra nova.",
              action: "Nova obra",
              onClick: () => open("works", "nova"),
            },
            {
              text: "Mudar a luz e a posição das obras de uma sala.",
              action: "Salas",
              onClick: () => open("rooms"),
            },
            {
              text: "Escolher os livros da biblioteca do museu.",
              action: "Biblioteca",
              onClick: () => open("library"),
            },
            {
              text: "Ligar a conversa entre visitantes, esconder mensagens e bloquear pessoas.",
              action: "Mensagens",
              onClick: () => open("messages"),
            },
            {
              text: "Ver o museu como visitante, com rascunhos.",
              action: "Prévia 3D",
              onClick: () => open("preview"),
            },
          ]}
        />
      </div>
    );
  }
  const me =
    access.kind === "artist"
      ? state.draft.artists.find((a) => a.id === access.artistId)
      : undefined;
  const rooms = view.rooms;
  const steps: Task[] = [
    {
      text: me?.bio.trim()
        ? "Seu perfil está preenchido."
        : "Escreva sua biografia e coloque uma foto.",
      action: "Perfil",
      onClick: () => open("profile"),
      done: !!me?.bio.trim() && !!me?.photo,
    },
    {
      text: rooms.length
        ? `Você cuida de ${plural(rooms.length, "sala", "salas")}: ${rooms.map((r) => r.name).join(", ")}.`
        : "Nenhuma sala está vinculada a você ainda. Peça à curadoria.",
      action: "Suas salas",
      onClick: () => open("rooms"),
      done: rooms.length > 0,
    },
    {
      text: records.length
        ? `Há ${plural(records.length, "obra", "obras")} nas suas salas.`
        : "Cadastre sua primeira obra.",
      action: records.length ? "Obras" : "Nova obra",
      onClick: () => (records.length ? open("works") : open("works", "nova")),
      done: records.length > 0,
    },
    ...rooms.map((room) => ({
      text: `Monte “${room.name}”: posição das obras, luz e cor das paredes.`,
      action: "Montar",
      onClick: () => open("rooms", room.id, "montar"),
      done: !!room.lights,
    })),
  ];
  return (
    <div className="start-page">
      <h1>Olá{me ? `, ${me.name}` : ""}</h1>
      <p className="section-description">
        Por aqui você cadastra suas obras e organiza suas salas. Obras novas ou
        editadas passam pela curadoria antes de aparecer no site; a montagem da
        sala aparece na hora.
      </p>
      {(returned.length > 0 || toReview.length > 0) && (
        <TaskList
          title="Retorno da curadoria"
          tasks={[
            ...returned.map((r) => ({
              text: `“${r.title}” voltou com um comentário: ${r.reviewNote}`,
              action: "Ajustar",
              onClick: () => open("works", r.id),
            })),
            ...toReview.map((r) => ({
              text: `“${r.title}” está com a curadoria.`,
              action: "Ver",
              onClick: () => open("works", r.id),
              done: true,
            })),
          ]}
        />
      )}
      <TaskList title="Passo a passo" tasks={steps} />
    </div>
  );
}
