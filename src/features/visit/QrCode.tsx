import { useMemo } from "react";
import { qrCode } from "../../domain/qrCode";

const MARGIN = 4;
export default function QrCode({
  text,
  label,
}: {
  text: string;
  label: string;
}) {
  const { path, size } = useMemo(() => {
    const rows = qrCode(text);
    return {
      size: rows.length + MARGIN * 2,
      path: rows
        .flatMap((row, y) =>
          row.map((dark, x) =>
            dark ? `M${x + MARGIN} ${y + MARGIN}h1v1h-1z` : "",
          ),
        )
        .join(""),
    };
  }, [text]);
  return (
    <svg
      className="qr-code"
      role="img"
      aria-label={label}
      viewBox={`0 0 ${size} ${size}`}
      shapeRendering="crispEdges"
    >
      <rect width={size} height={size} fill="#fff" />
      <path d={path} fill="#000" />
    </svg>
  );
}
