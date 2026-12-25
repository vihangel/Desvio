import { useState } from "react";
import { Check, Copy } from "lucide-react";
export default function CopyButton({
  text,
  label,
}: {
  text: string;
  label: string;
}) {
  const [copied, setCopied] = useState<boolean | null>(null);
  return (
    <button
      type="button"
      className="outline"
      onClick={() =>
        void navigator.clipboard.writeText(text).then(
          () => setCopied(true),
          () => setCopied(false),
        )
      }
    >
      {copied ? (
        <Check size={17} aria-hidden="true" />
      ) : (
        <Copy size={17} aria-hidden="true" />
      )}
      <span role="status">
        {copied === null ? label : copied ? "Copiado" : "Não deu para copiar"}
      </span>
    </button>
  );
}
