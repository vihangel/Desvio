// Each publication replaces the files of the site. A page left open since the
// one before no longer finds the parts it had not loaded yet, such as the 3D
// viewer: it is loaded again, unless it is already the current one and what
// failed was the connection.
export const isOutdated = (script: string, page: string) =>
  page.includes("/assets/") && !page.includes(script);
export function keepPagesFresh() {
  const script = document.querySelector<HTMLScriptElement>(
    'script[type="module"][src*="/assets/"]',
  );
  if (!script) return;
  const path = new URL(script.src).pathname;
  window.addEventListener("vite:preloadError", () => {
    fetch("/", { cache: "no-store" })
      .then((response) => (response.ok ? response.text() : ""))
      .then((page) => {
        if (isOutdated(path, page)) window.location.reload();
      })
      .catch(() => {});
  });
}
