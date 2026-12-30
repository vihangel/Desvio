// Heavy files come a few at a time, so that the ones before are seen sooner and
// the visitor can keep walking meanwhile.
type Job = () => Promise<unknown>;
const waiting: Job[] = [];
let running = 0;
function next(most: number) {
  while (running < most && waiting.length) {
    const job = waiting.shift()!;
    running++;
    void job()
      .catch(() => {})
      .finally(() => {
        running--;
        next(most);
      });
  }
}
// Returns how to give up the place, if the job has not started.
export function takeTurn(job: Job, most: number) {
  waiting.push(job);
  next(most);
  return () => {
    const at = waiting.indexOf(job);
    if (at >= 0) waiting.splice(at, 1);
  };
}
// When the browser has nothing better to do.
export function whenIdle(run: () => void) {
  if ("requestIdleCallback" in window) {
    const id = window.requestIdleCallback(run, { timeout: 1500 });
    return () => window.cancelIdleCallback(id);
  }
  const id = setTimeout(run, 200);
  return () => clearTimeout(id);
}
