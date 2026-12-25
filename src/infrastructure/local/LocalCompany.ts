import type { CompanyConnection, Person } from "../../domain/company";
type Message =
  | { kind: "who" }
  | { kind: "here"; person: Person }
  | { kind: "left"; id: string }
  | { kind: "space"; space: string; payload: unknown };
const NAME = "desvio:company";
// The demo has no server: the company is the other tabs of this browser.
export class LocalCompany implements CompanyConnection {
  museum(id: string, onPeople: (people: unknown[]) => void) {
    const line = new BroadcastChannel(NAME);
    const people = new Map<string, Person>();
    let self: Person | undefined;
    let ready = false;
    const post = (message: Message) => line.postMessage(message);
    const tell = () => ready && onPeople([...people.values()]);
    line.onmessage = ({ data }: MessageEvent<Message>) => {
      if (data.kind === "who" && self) post({ kind: "here", person: self });
      if (data.kind === "here") people.set(data.person.id, data.person);
      if (data.kind === "left") people.delete(data.id);
      if (data.kind === "here" || data.kind === "left") tell();
    };
    post({ kind: "who" });
    // Gives the other tabs a moment to answer.
    const arrival = setTimeout(() => {
      ready = true;
      tell();
    }, 200);
    return {
      show(person: Person) {
        self = person;
        post({ kind: "here", person });
      },
      leave() {
        clearTimeout(arrival);
        post({ kind: "left", id });
        line.close();
      },
    };
  }
  space(space: string, onMessage: (message: unknown) => void) {
    const line = new BroadcastChannel(NAME);
    line.onmessage = ({ data }: MessageEvent<Message>) => {
      if (data.kind === "space" && data.space === space)
        onMessage(data.payload);
    };
    return {
      send: (payload: unknown) =>
        line.postMessage({ kind: "space", space, payload } satisfies Message),
      leave: () => line.close(),
    };
  }
}
