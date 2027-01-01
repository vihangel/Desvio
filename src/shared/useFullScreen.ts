import { useEffect, useState } from "react";
// Something seen alone on the whole screen. Where the browser cannot hide its
// own bars, as on iPhones, it still takes the whole window.
export function useFullScreen() {
  const [full, setFull] = useState(false);
  const leave = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
  };
  useEffect(() => {
    // Esc, or the phone's own gesture, leaves without asking the page.
    const changed = () => {
      if (!document.fullscreenElement) setFull(false);
    };
    document.addEventListener("fullscreenchange", changed);
    return () => {
      document.removeEventListener("fullscreenchange", changed);
      leave();
    };
  }, []);
  const change = (to: boolean) => {
    setFull(to);
    if (!to) leave();
    else
      // Refused, it stays as large as the window.
      document.documentElement.requestFullscreen?.().catch(() => {});
  };
  return [full, change] as const;
}
