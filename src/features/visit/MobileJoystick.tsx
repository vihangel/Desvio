import { useCallback, useEffect, useState } from "react";
import {
  mobileInput,
  readStick,
  releaseStick,
} from "../../gallery/mobileControls";
const CENTRE = { x: 0, y: 0 };
export default function MobileJoystick({ disabled }: { disabled: boolean }) {
  const [position, setPosition] = useState(CENTRE);
  // A short hint at the start of the visit; it would cover the scene otherwise.
  const [hint, setHint] = useState(true);
  useEffect(() => {
    const timer = window.setTimeout(() => setHint(false), 6000);
    return () => window.clearTimeout(timer);
  }, []);
  useEffect(() => releaseStick, []);
  const reset = useCallback(() => {
    releaseStick();
    setPosition(CENTRE);
  }, []);
  useEffect(() => {
    if (disabled) reset();
  }, [disabled, reset]);
  const move = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled) return;
    const box = e.currentTarget.getBoundingClientRect();
    const { x, y, forward, side } = readStick(
      e.clientX - (box.left + box.width / 2),
      e.clientY - (box.top + box.height / 2),
      box.width * 0.34,
    );
    mobileInput.forward = forward;
    mobileInput.side = side;
    setPosition({ x, y });
  };
  return (
    <div className="mobile-controls">
      <div
        className="joystick"
        aria-hidden="true"
        onPointerDown={(e) => {
          setHint(false);
          e.currentTarget.setPointerCapture(e.pointerId);
          move(e);
        }}
        onPointerMove={(e) => {
          if (e.buttons) move(e);
        }}
        onPointerUp={reset}
        onPointerCancel={reset}
      >
        <div
          className="joystick-stick"
          style={{
            transform: `translate(calc(-50% + ${position.x * 35}px),calc(-50% + ${position.y * 35}px))`,
          }}
        />
      </div>
      {hint && (
        <span className="look-hint" aria-hidden="true">
          Um dedo anda, no círculo. O outro olha em volta, arrastando a tela.
        </span>
      )}
    </div>
  );
}
