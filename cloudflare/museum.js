// The meeting point of the people in the museum: relays who is there and the
// steps of those in the same space. Nothing is stored, and no text goes
// through; what people write goes only through the chat.
// Publish: see docs/ARQUITETURA.md, "Várias pessoas no museu".
const SITES = [
  /^https:\/\/desvio-six\.vercel\.app$/,
  // The site running on the computer of whoever works on it.
  /^http:\/\/localhost:\d+$/,
];
const MOST = 60;
const LONGEST = 400;
// Messages a visit may send in a second, on average, and at once.
const RATE = 5;
const BURST = 25;
// The site says "ping" every 25 seconds; without it, someone lost their
// connection and did not say goodbye.
const SILENCE = 80000;
const ID = /^[\w-]{1,64}$/;
const OPEN = 1;
const index = (n) => Number.isInteger(n) && n >= 0 && n < 100;
const place = (n) => Number.isFinite(n) && Math.abs(n) < 1000;
// Copies only what is known, so nothing else can be passed on.
function readPerson(value, id) {
  const { animal, color } = value ?? {};
  return index(animal) && index(color) ? { id, animal, color } : null;
}
function readStep(value, id) {
  if (value?.gone === true) return { id, gone: true };
  const person = readPerson(value, id);
  const { x, z, yaw, gesture, to } = value ?? {};
  if (!person || !place(x) || !place(z) || !place(yaw)) return null;
  const step = { ...person, x, z, yaw };
  if (!index(gesture)) return step;
  return ID.test(to ?? "") ? { ...step, gesture, to } : { ...step, gesture };
}
export default {
  fetch(request, env) {
    if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket")
      return new Response("Museu do Desvio", { status: 426 });
    const origin = request.headers.get("Origin") ?? "";
    if (!SITES.some((site) => site.test(origin)))
      return new Response("Forbidden", { status: 403 });
    if (!ID.test(new URL(request.url).searchParams.get("id") ?? ""))
      return new Response("Bad request", { status: 400 });
    const museum = env.MUSEUM.idFromName("museu");
    return env.MUSEUM.get(museum, { locationHint: "sam" }).fetch(request);
  },
};
// It sleeps between messages, with the connections kept open: what it must
// remember goes with each connection.
export class Museum {
  #ctx;
  #allowance = new WeakMap();
  constructor(ctx) {
    this.#ctx = ctx;
    ctx.setWebSocketAutoResponse(
      new WebSocketRequestResponsePair("ping", "pong"),
    );
  }
  fetch(request) {
    this.#dropSilent();
    if (this.#sockets().length >= MOST)
      return new Response("Full", { status: 503 });
    const id = new URL(request.url).searchParams.get("id");
    const { 0: client, 1: server } = new WebSocketPair();
    this.#ctx.acceptWebSocket(server);
    server.serializeAttachment({ id, since: Date.now() });
    server.send(JSON.stringify({ people: this.#people() }));
    return new Response(null, { status: 101, webSocket: client });
  }
  webSocketMessage(socket, text) {
    if (typeof text !== "string" || text.length > LONGEST)
      return this.#remove(socket, 1009);
    if (!this.#allow(socket)) return this.#remove(socket, 1008);
    let message;
    try {
      message = JSON.parse(text);
    } catch {
      return this.#remove(socket, 1007);
    }
    const visit = socket.deserializeAttachment();
    if (message?.person) {
      const person = readPerson(message.person, visit.id);
      if (!person) return;
      socket.serializeAttachment({ ...visit, person });
      this.#tellPeople();
    } else if (message?.space !== undefined) {
      const space = ID.test(message.space ?? "") ? message.space : undefined;
      socket.serializeAttachment({ ...visit, space });
    } else if (message?.step && visit.space) {
      const step = readStep(message.step, visit.id);
      if (!step) return;
      const { space } = visit;
      const heard = JSON.stringify({ space, step });
      for (const other of this.#sockets())
        if (other !== socket && other.deserializeAttachment().space === space)
          this.#send(other, heard);
    }
  }
  webSocketClose(socket) {
    this.#remove(socket);
  }
  webSocketError(socket) {
    this.#remove(socket);
  }
  #sockets() {
    return this.#ctx.getWebSockets().filter((s) => s.readyState === OPEN);
  }
  #people(leaving) {
    const people = this.#sockets()
      .filter((socket) => socket !== leaving)
      .map((socket) => socket.deserializeAttachment().person)
      .filter(Boolean);
    // Someone coming back may still have the old connection open.
    return [...new Map(people.map((p) => [p.id, p])).values()];
  }
  #tellPeople(leaving) {
    const news = JSON.stringify({ people: this.#people(leaving) });
    for (const socket of this.#sockets())
      if (socket !== leaving) this.#send(socket, news);
  }
  #remove(socket, code = 1000) {
    const { person } = socket.deserializeAttachment() ?? {};
    try {
      socket.close(code);
    } catch {
      // Already closed.
    }
    if (person) this.#tellPeople(socket);
  }
  #dropSilent() {
    for (const socket of this.#sockets()) {
      const heard =
        this.#ctx.getWebSocketAutoResponseTimestamp(socket)?.getTime() ?? 0;
      const { since } = socket.deserializeAttachment();
      if (Date.now() - Math.max(heard, since) > SILENCE) this.#remove(socket);
    }
  }
  #allow(socket) {
    const now = Date.now();
    const { left, at } = this.#allowance.get(socket) ?? {
      left: BURST,
      at: now,
    };
    const next = Math.min(BURST, left + ((now - at) / 1000) * RATE) - 1;
    this.#allowance.set(socket, { left: next, at: now });
    return next >= 0;
  }
  #send(socket, text) {
    try {
      socket.send(text);
    } catch {
      // Closing: its own event takes it away.
    }
  }
}
