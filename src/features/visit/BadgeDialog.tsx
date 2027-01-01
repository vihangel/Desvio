import { useEffect, useState } from "react";
import type { Badge } from "../../domain/badges";
import { badgeRatio, drawBadge } from "../../gallery/badgeCanvas";
import VisitDialog from "./VisitDialog";
// A badge seen up close.
export default function BadgeDialog({
  badge,
  color,
  onClose,
}: {
  badge: Badge;
  color: string;
  onClose: () => void;
}) {
  const [image, setImage] = useState("");
  useEffect(() => {
    let current = true;
    void drawBadge(badge, color).then((canvas) => {
      if (current) setImage(canvas.toDataURL());
    });
    return () => {
      current = false;
    };
  }, [badge, color]);
  return (
    <VisitDialog
      label={`Crachá de ${badge.name}`}
      className="modal-badge"
      onClose={onClose}
    >
      <div style={{ aspectRatio: 1 / badgeRatio(badge) }}>
        {image && (
          <img
            src={image}
            alt={`Crachá: ${badge.name}, ${badge.title ?? "visitante"}`}
          />
        )}
      </div>
    </VisitDialog>
  );
}
