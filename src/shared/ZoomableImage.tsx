import {
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type Ref,
} from "react";
import { pan, wheelFactor, WHOLE, zoomAt, type ViewerHandle } from "./zoom";
const STEP = 60;
export default function ZoomableImage({
  src,
  alt,
  shown = true,
  onReady,
  ref,
}: {
  src: string;
  alt: string;
  // One of several pictures in the same place may wait, loaded, for its turn.
  shown?: boolean;
  onReady?: () => void;
  ref?: Ref<ViewerHandle>;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const [view, setView] = useState(WHOLE);
  const [held, setHeld] = useState(false);
  // Another picture, or its turn again: seen whole at first.
  useLayoutEffect(() => {
    if (shown) setView(WHOLE);
  }, [src, shown]);
  // Fingers, or the mouse, on the picture.
  const touches = useRef(new Map<number, { x: number; y: number }>());
  const size = () => ({
    width: frame.current!.clientWidth,
    height: frame.current!.clientHeight,
  });
  const fromMiddle = (clientX: number, clientY: number) => {
    const box = frame.current!.getBoundingClientRect();
    return [
      clientX - box.left - box.width / 2,
      clientY - box.top - box.height / 2,
    ] as const;
  };
  const zoom = (factor: number, x = 0, y = 0) =>
    setView((v) => zoomAt(v, factor, size(), x, y));
  useImperativeHandle(ref, () => ({
    zoom,
    move: (right, down) =>
      setView((v) => pan(v, -right * STEP, -down * STEP, size())),
  }));
  useEffect(() => {
    const element = frame.current!;
    // React listens to the wheel passively, which lets the page scroll along.
    const wheel = (e: WheelEvent) => {
      // Nothing left to zoom out: the sheet scrolls.
      if (e.deltaY > 0 && !element.hasAttribute("data-zoomed")) return;
      e.preventDefault();
      zoom(wheelFactor(e), ...fromMiddle(e.clientX, e.clientY));
    };
    element.addEventListener("wheel", wheel, { passive: false });
    // The frame changes size when the picture is seen large.
    const resized = new ResizeObserver(() =>
      setView((v) => pan(v, 0, 0, size())),
    );
    resized.observe(element);
    return () => {
      element.removeEventListener("wheel", wheel);
      resized.disconnect();
    };
  }, []);
  const release = (e: React.PointerEvent) => {
    touches.current.delete(e.pointerId);
    setHeld(touches.current.size > 0);
  };
  return (
    <div
      ref={frame}
      className="zoomable"
      data-shown={shown}
      data-zoomed={view.scale > 1 || undefined}
      data-held={held || undefined}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        setHeld(true);
      }}
      onPointerMove={(e) => {
        const before = touches.current.get(e.pointerId);
        if (!before) return;
        const now = { x: e.clientX, y: e.clientY };
        touches.current.set(e.pointerId, now);
        const other = [...touches.current].find(
          ([id]) => id !== e.pointerId,
        )?.[1];
        if (!other) {
          setView((v) => pan(v, now.x - before.x, now.y - before.y, size()));
          return;
        }
        const gap = (p: typeof now) =>
          Math.max(1, Math.hypot(p.x - other.x, p.y - other.y));
        zoom(
          gap(now) / gap(before),
          ...fromMiddle((now.x + other.x) / 2, (now.y + other.y) / 2),
        );
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onDoubleClick={(e) =>
        view.scale > 1
          ? setView(WHOLE)
          : zoom(2.5, ...fromMiddle(e.clientX, e.clientY))
      }
    >
      <img
        src={src}
        alt={alt}
        draggable={false}
        fetchPriority={shown ? undefined : "low"}
        // Ready to be painted, so it does not blink when it comes in.
        onLoad={(e) => {
          if (onReady) e.currentTarget.decode().then(onReady, onReady);
        }}
        onError={onReady}
        style={{
          transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})`,
        }}
      />
    </div>
  );
}
