import type { MouseEvent, ReactNode } from "react";
import { routes, type Page } from "../app/routes";
// Real links (new tab, copy address, announced as links) that still navigate
// inside the app on a plain click.
export default function AppLink({
  page,
  go,
  current,
  className,
  children,
}: {
  page: Page;
  go: (page: Page) => void;
  current?: Page | "not_found";
  className?: string;
  children: ReactNode;
}) {
  // A page under "Sobre" keeps its section marked in the menu.
  const inSection = page === "about" && current === "foundations";
  return (
    <a
      href={routes[page]}
      className={className}
      aria-current={current === page ? "page" : inSection ? "true" : undefined}
      onClick={(e: MouseEvent) => {
        if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)
          return;
        e.preventDefault();
        go(page);
      }}
    >
      {children}
    </a>
  );
}
