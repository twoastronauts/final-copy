import { useRef, useLayoutEffect, useState } from "react";

export function useSplit(active: boolean) {
  const panels = useRef<HTMLDivElement>(null);
  const [ratio, setRatio] = useState(
    Number(localStorage.getItem("fc-split")) || 50,
  );
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    if (!active || !panels.current) return;
    const observer = new ResizeObserver(([entry]) =>
      setWidth(entry.contentRect.width),
    );
    observer.observe(panels.current);
    return () => observer.disconnect();
  }, [active]);
  const change = (value: number) => {
    const next = Math.max(20, Math.min(80, value));
    setRatio(next);
    localStorage.setItem("fc-split", String(next));
  };
  const left = ((width - 8) * ratio) / 100;
  const right = width - left - 8;
  const divider = (
    <div
      className="split-handle"
      role="separator"
      aria-label="Resize writing panels"
      aria-orientation="vertical"
      aria-valuemin={20}
      aria-valuemax={80}
      aria-valuenow={Math.round(ratio)}
      tabIndex={0}
      title="Drag to resize · Double-click for equal widths"
      onPointerDown={(e) => {
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          const rect = panels.current!.getBoundingClientRect();
          change(((e.clientX - rect.left - 4) * 100) / (rect.width - 8));
        }
      }}
      onDoubleClick={() => change(50)}
      onKeyDown={(e) => {
        if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) {
          e.preventDefault();
          change(
            e.key === "Home"
              ? 20
              : e.key === "End"
                ? 80
                : ratio + (e.key === "ArrowLeft" ? -2 : 2),
          );
        }
      }}
    />
  );
  return { panels, divider, ratio, left, right };
}
