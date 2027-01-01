// What this browser remembers of the invitations, so as not to insist, and of
// who signed in, to fill in the address if the session is lost.
const ANSWERED = "desvio:survey:answered";
const LATER = "desvio:invite:later";
const EMAIL = "desvio:account:email";
const REST = 30 * 86400000;
const read = (key: string) => {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
};
const write = (key: string, value: string | null) => {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // Private mode or blocked storage: nothing is remembered.
  }
};
export const visitMemory = {
  answered: () => read(ANSWERED) !== null,
  keepAnswered: () => write(ANSWERED, "1"),
  // Whether the invitation was put off in the last month.
  resting: (now = Date.now()) => now - Number(read(LATER) ?? 0) < REST,
  rest: (now = Date.now()) => write(LATER, String(now)),
  email: () => read(EMAIL) ?? "",
  keepEmail: (email: string) => write(EMAIL, email),
  forgetEmail: () => write(EMAIL, null),
};
