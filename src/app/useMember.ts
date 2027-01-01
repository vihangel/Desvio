import { useEffect, useState } from "react";
import type { ChatAccounts, ChatMember } from "../domain/chat";
// The account signed in to in this browser: undefined until it is known.
export function useMember(accounts: ChatAccounts | undefined) {
  const [member, setMember] = useState<ChatMember | null>();
  useEffect(() => {
    if (!accounts) return;
    let current = true;
    const check = () =>
      accounts.current().then(
        (next) => current && setMember(next),
        // Offline for a moment: whoever was signed in still is.
        () => current && setMember((was) => was ?? null),
      );
    void check();
    const stop = accounts.listen(() => void check());
    window.addEventListener("online", check);
    return () => {
      current = false;
      stop();
      window.removeEventListener("online", check);
    };
  }, [accounts]);
  return member;
}
