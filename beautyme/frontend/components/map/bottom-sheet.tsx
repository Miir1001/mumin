"use client";

import { useRef, useState, type PointerEvent, type ReactNode } from "react";
import { cx } from "@/lib/cx";

const COLLAPSED = 40;
const EXPANDED = 88;

/**
 * Draggable preview sheet for the mobile map. Fills its positioned parent.
 * Drag the handle, or tap/press Enter on it to toggle.
 */
export function BottomSheet({ label, handleLabel, children }: { label: string; handleLabel: string; children: ReactNode }) {
  const [height, setHeight] = useState(COLLAPSED);
  const [dragging, setDragging] = useState(false);
  const sheet = useRef<HTMLElement>(null);
  const drag = useRef({ y: 0, height: 0, moved: false });

  const down = (e: PointerEvent<HTMLButtonElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { y: e.clientY, height, moved: false };
    setDragging(true);
  };
  const move = (e: PointerEvent) => {
    if (!dragging) return;
    const parent = sheet.current?.parentElement?.clientHeight ?? 1;
    const delta = drag.current.y - e.clientY;
    if (Math.abs(delta) > 4) drag.current.moved = true;
    setHeight(Math.min(EXPANDED, Math.max(15, drag.current.height + (delta / parent) * 100)));
  };
  const up = () => {
    setDragging(false);
    if (drag.current.moved) setHeight((h) => (h > (COLLAPSED + EXPANDED) / 2 ? EXPANDED : COLLAPSED));
  };
  const toggle = () => {
    // A drag also ends in a click; the snap above already handled it.
    if (drag.current.moved) { drag.current.moved = false; return; }
    setHeight((h) => (h === EXPANDED ? COLLAPSED : EXPANDED));
  };

  return (
    <section
      ref={sheet}
      aria-label={label}
      style={{ height: `${height}%` }}
      className={cx("absolute inset-x-0 bottom-0 z-10 flex flex-col rounded-t-card bg-canvas shadow-float", !dragging && "transition-[height] duration-300")}
    >
      <button
        type="button"
        aria-label={handleLabel}
        aria-expanded={height === EXPANDED}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onClick={toggle}
        className="grid h-11 shrink-0 touch-none place-items-center"
      >
        <span aria-hidden className="h-1 w-10 rounded-full bg-control" />
      </button>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">{children}</div>
    </section>
  );
}
