import { ArrowUpRight, Info } from "lucide-react";
import { FORM_NOTE, OPEN_CALLS } from "../../shared/openCalls";
// The open calls, as the page and the reception's dialog show them.
export default function CallList({
  heading: Heading,
}: {
  heading: "h2" | "h3";
}) {
  return (
    <ul className="call-list">
      {OPEN_CALLS.map(
        ({ title, image, alt, notice, text, asks, form, action }) => (
          <li key={form}>
            <img src={image} alt={alt} loading="lazy" />
            <Heading>{title}</Heading>
            <p className="call-notice">
              <Info size={18} aria-hidden="true" /> <b>{notice}</b>
            </p>
            <p>{text}</p>
            <ul>
              {asks.map((ask) => (
                <li key={ask}>{ask}</li>
              ))}
            </ul>
            <a
              className="primary"
              href={form}
              target="_blank"
              rel="noopener noreferrer"
            >
              {action} <ArrowUpRight size={17} aria-hidden="true" />
              <span className="sr-only"> (abre em nova aba)</span>
            </a>
            <small>{FORM_NOTE}</small>
          </li>
        ),
      )}
    </ul>
  );
}
