import { useCallback, useEffect, useMemo, useState } from "react";
import type { Badge, BadgeService, MyBadge } from "../../domain/badges";
import type { ChatAccounts } from "../../domain/chat";
import type { Person } from "../../domain/company";
import { VISIT } from "./useCompany";
const NONE: ReadonlyMap<string, Badge> = new Map();
// The badges of the people in the museum, and the visitor's own.
export function useBadges(
  service: BadgeService | undefined,
  accounts: ChatAccounts | undefined,
  self: Person | undefined,
  people: Person[] | undefined,
) {
  const [worn, setWorn] = useState(NONE);
  const [mine, setMine] = useState<MyBadge | null>(null);
  // Goes up when there is something new to read.
  const [news, setNews] = useState(0);
  const active = !!service && !!self;
  useEffect(() => {
    if (!service || !active) return;
    let current = true;
    const wear = async () => {
      const next = await service.wear(VISIT).catch(() => null);
      if (current) setMine(next);
    };
    void wear();
    const stops = [
      accounts?.listen(() => void wear()),
      service.listen(() => setNews((n) => n + 1)),
    ];
    return () => {
      current = false;
      stops.forEach((stop) => stop?.());
      setMine(null);
    };
  }, [service, accounts, active]);
  const ids = active ? (people ?? []).map((p) => p.id).join() : "";
  useEffect(() => {
    if (!service || !ids) return setWorn(NONE);
    let current = true;
    service.read(ids.split(",")).then(
      (next) => current && setWorn(next),
      // Offline, or a museum without badges: the visit goes on.
      () => undefined,
    );
    return () => {
      current = false;
    };
  }, [service, ids, news]);
  const show = useCallback(
    async (shown: boolean) => {
      const next = await service?.wear(VISIT, shown).catch(() => null);
      if (next) setMine(next);
    },
    [service],
  );
  const id = self?.id;
  const badges = useMemo(
    () =>
      id && mine?.badge && mine.shown
        ? new Map(worn).set(id, mine.badge)
        : worn,
    [worn, mine, id],
  );
  return { badges, mine, show };
}
