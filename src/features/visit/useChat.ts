import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  REFUSALS,
  type ChatMember,
  type ChatMessage,
  type ChatRoom,
  type ChatService,
} from "../../domain/chat";
import type { Person } from "../../domain/company";
import { VISIT } from "./useCompany";
const BUBBLE = 9000;
const SILENT: ReadonlySet<string> = new Set();
// The conversation in the space the visitor is in. Null while there is none:
// switched off, not installed, or visiting alone.
export function useChat(
  service: ChatService | undefined,
  self: Person | undefined,
  here: string,
  open: boolean,
) {
  const [room, setRoom] = useState<ChatRoom | null>(null);
  const [recent, setRecent] = useState<ChatMessage[]>([]);
  const [unread, setUnread] = useState(0);
  // People this visitor does not want to read; only here, until they leave.
  const [muted, setMuted] = useState(SILENT);
  const active = !!service && !!self;
  const [member, setMember] = useState<ChatMember | null>(null);
  const recheck = useRef(() => {});
  const accounts = room?.accounts ? service?.accounts : undefined;
  useEffect(() => {
    if (!accounts) return;
    let current = true;
    const check = async () => {
      const next = await accounts.current().catch(() => null);
      if (current) setMember(next);
    };
    void check();
    recheck.current = () => void check();
    const stop = accounts.listen(() => void check());
    return () => {
      current = false;
      stop();
    };
  }, [accounts]);
  const now = useRef({ here, open, muted, self });
  now.current = { here, open, muted, self };
  const known = useRef<Set<string> | null>(null);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  const receive = useCallback((space: string, next: ChatRoom) => {
    if (space !== now.current.here) return;
    setRoom(next);
    // Hidden by the curators: out of the air too.
    setRecent((r) =>
      r.filter((m) => next.messages.some(({ id }) => id === m.id)),
    );
    const before = known.current;
    known.current = new Set(next.messages.map((m) => m.id));
    if (!before) return;
    const fresh = next.messages.filter(
      (m) =>
        !before.has(m.id) &&
        m.person !== now.current.self?.id &&
        !now.current.muted.has(m.person),
    );
    if (!fresh.length) return;
    setRecent((r) => [...r, ...fresh]);
    if (!now.current.open) setUnread((n) => n + fresh.length);
    const timer = setTimeout(() => {
      timers.current.delete(timer);
      setRecent((r) => r.filter((m) => !fresh.includes(m)));
    }, BUBBLE);
    timers.current.add(timer);
  }, []);
  // One look at a time; whatever changes meanwhile asks for one more.
  const looking = useRef({ busy: false, again: false });
  const look = useCallback(async () => {
    const { current } = looking;
    current.again = true;
    if (!service || current.busy) return;
    current.busy = true;
    while (current.again) {
      current.again = false;
      const space = now.current.here;
      try {
        receive(space, await service.read(space));
      } catch {
        // Offline, or a museum without a chat: the visit goes on.
      }
    }
    current.busy = false;
  }, [service, receive]);
  useEffect(() => {
    if (!service || !active) return;
    const { current } = timers;
    const stop = service.listen((space) => {
      if (space === null || space === now.current.here) void look();
    });
    return () => {
      stop();
      current.forEach(clearTimeout);
      current.clear();
    };
  }, [service, active, look]);
  useEffect(() => {
    known.current = null;
    setRecent([]);
    setUnread(0);
    setRoom((r) => (active && r ? { ...r, messages: [] } : null));
    if (active) void look();
  }, [active, here, look]);
  useEffect(() => {
    if (open) setUnread(0);
  }, [open]);
  // Answers what went wrong, if anything.
  const say = async (text: string) => {
    if (!service || !self) return "";
    const { animal, color } = self;
    try {
      const answer = await service.say({
        visit: VISIT,
        animal,
        color,
        space: here,
        text,
      });
      if ("error" in answer) {
        if (answer.error === "off") void look();
        // Erased meanwhile, or signed out in another tab.
        if (answer.error === "account") recheck.current();
        return REFUSALS[answer.error];
      }
      receive(here, answer);
      return "";
    } catch {
      return "A mensagem não foi enviada. Tente de novo.";
    }
  };
  const mute = (person: string) => {
    setMuted((m) => new Set(m).add(person));
    setRecent((r) => r.filter((m) => m.person !== person));
  };
  const speech = useMemo(
    () => new Map(recent.map((m) => [m.person, m.text])),
    [recent],
  );
  return {
    speech,
    unread,
    muted,
    chat:
      active && room?.enabled
        ? {
            messages: room.messages.filter((m) => !muted.has(m.person)),
            accounts,
            member,
            say,
            mute,
          }
        : null,
  };
}
export type Chat = NonNullable<ReturnType<typeof useChat>["chat"]>;
