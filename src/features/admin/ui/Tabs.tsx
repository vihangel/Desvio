import { useId, useRef, useState, type ReactNode } from "react";
export interface TabItem {
  id: string;
  label: string;
  content: ReactNode;
}
// Splits a long form into parts. Every part stays in the page, so nothing
// typed is lost when changing tabs and one "Salvar" covers all of them.
export function Tabs({ label, items }: { label: string; items: TabItem[] }) {
  const [current, setCurrent] = useState(items[0].id);
  const base = useId();
  const list = useRef<HTMLDivElement>(null);
  const step = (delta: number) => {
    const index = items.findIndex((t) => t.id === current);
    const next = (index + delta + items.length) % items.length;
    setCurrent(items[next].id);
    list.current
      ?.querySelectorAll<HTMLButtonElement>("[role=tab]")
      [next].focus();
  };
  return (
    <>
      <div className="form-tabs" role="tablist" aria-label={label} ref={list}>
        {items.map(({ id, label }) => (
          <button
            type="button"
            role="tab"
            key={id}
            id={`${base}-${id}`}
            aria-controls={`${base}-${id}-panel`}
            aria-selected={current === id}
            tabIndex={current === id ? 0 : -1}
            onClick={() => setCurrent(id)}
            onKeyDown={(e) => {
              if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
              e.preventDefault();
              step(e.key === "ArrowRight" ? 1 : -1);
            }}
          >
            {label}
          </button>
        ))}
      </div>
      {items.map(({ id, content }) => (
        <div
          key={id}
          role="tabpanel"
          id={`${base}-${id}-panel`}
          aria-labelledby={`${base}-${id}`}
          className="form-panel"
          hidden={current !== id}
        >
          {content}
        </div>
      ))}
    </>
  );
}
