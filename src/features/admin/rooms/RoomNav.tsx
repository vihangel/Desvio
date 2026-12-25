export type RoomPage = "obras" | "montar" | "dados";
const pages: [RoomPage, string][] = [
  ["obras", "Obras da sala"],
  ["montar", "Montar em 3D"],
  ["dados", "Dados da sala"],
];
// The three things to do in a room, always in the same place.
export default function RoomNav({
  current,
  onOpen,
}: {
  current: RoomPage;
  onOpen: (page: RoomPage) => void;
}) {
  return (
    <nav className="form-tabs" aria-label="Partes da sala">
      {pages.map(([page, label]) => (
        <button
          type="button"
          key={page}
          aria-current={page === current ? "page" : undefined}
          onClick={() => onOpen(page)}
        >
          {label}
        </button>
      ))}
    </nav>
  );
}
