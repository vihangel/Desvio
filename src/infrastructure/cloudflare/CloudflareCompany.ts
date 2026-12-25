import type { CompanyConnection, Person } from "../../domain/company";
type News =
  { people: unknown[] } | { people?: undefined; space: string; step: unknown };
const PING = 25000;
const LONGEST_WAIT = 60000;
// Carries the company over one connection to cloudflare/museum.js. When it
// drops, or the day's free share is over, the visit goes on alone meanwhile.
export class CloudflareCompany implements CompanyConnection {
  #address: string;
  #post: (message: object) => void = () => {};
  #here?: { space: string; onMessage: (message: unknown) => void };
  constructor(address: string) {
    this.#address = address;
  }
  museum(id: string, onPeople: (people: unknown[]) => void) {
    let person: Person | undefined;
    let socket: WebSocket;
    let left = false;
    let answered = true;
    let failures = 0;
    let retry: ReturnType<typeof setTimeout> | undefined;
    const post = (message: object) => {
      if (socket.readyState === WebSocket.OPEN)
        socket.send(JSON.stringify(message));
    };
    const open = () => {
      answered = true;
      const line = new WebSocket(
        `${this.#address}?id=${encodeURIComponent(id)}`,
      );
      socket = line;
      line.onopen = () => {
        if (person) post({ person });
        if (this.#here) post({ space: this.#here.space });
      };
      line.onmessage = ({ data }) => {
        if (left || line !== socket) return;
        failures = 0;
        answered = true;
        if (data === "pong") return;
        const news = JSON.parse(data) as News;
        if (news.people) onPeople(news.people);
        else if (news.space === this.#here?.space)
          this.#here.onMessage(news.step);
      };
      line.onclose = () => {
        if (line === socket) again();
      };
    };
    // Longer and longer, and not everyone at the same moment.
    const again = () => {
      if (left) return;
      const wait = Math.min(LONGEST_WAIT, 1000 * 2 ** failures++);
      clearTimeout(retry);
      retry = setTimeout(open, wait * (0.5 + Math.random() / 2));
    };
    const pulse = setInterval(() => {
      if (socket.readyState !== WebSocket.OPEN) return;
      if (answered) {
        answered = false;
        socket.send("ping");
        return;
      }
      // The connection died without a word.
      const dead = socket;
      dead.onclose = null;
      dead.close();
      again();
    }, PING);
    open();
    this.#post = post;
    return {
      show(next: Person) {
        person = next;
        post({ person });
      },
      leave() {
        left = true;
        clearTimeout(retry);
        clearInterval(pulse);
        socket.close();
      },
    };
  }
  space(space: string, onMessage: (message: unknown) => void) {
    const here = { space, onMessage };
    const post = this.#post;
    this.#here = here;
    post({ space });
    return {
      send: (step: object) => post({ step }),
      leave: () => {
        if (this.#here !== here) return;
        this.#here = undefined;
        post({ space: null });
      },
    };
  }
}
