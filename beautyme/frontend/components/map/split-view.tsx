"use client";

import { List, Map as MapIcon } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cx } from "@/lib/cx";

/** Desktop: 60% map beside a 40% list. Mobile: one at a time, with a toggle. */
export function SplitView({ labels, children }: {
  labels: { showMap: string; showList: string };
  /** `showMap` lets the list bring the map forward on mobile. */
  children: (showMap: () => void) => { map: ReactNode; list: ReactNode };
}) {
  const [view, setView] = useState<"map" | "list">("map");
  const { map, list } = children(() => setView("map"));
  return (
    <div className="relative h-full lg:grid lg:grid-cols-[3fr_2fr]">
      <div className={cx("relative h-full min-h-0 lg:block", view !== "map" && "hidden")}>{map}</div>
      <div className={cx("h-full min-h-0 overflow-y-auto lg:block", view !== "list" && "hidden")}>{list}</div>
      <Button size="sm" className="absolute top-3 right-3 z-20 lg:hidden" onClick={() => setView(view === "map" ? "list" : "map")}>
        {view === "map" ? <List aria-hidden className="size-4" /> : <MapIcon aria-hidden className="size-4" />}
        {view === "map" ? labels.showList : labels.showMap}
      </Button>
    </div>
  );
}
