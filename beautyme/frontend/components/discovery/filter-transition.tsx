"use client";

import { createContext, useContext, useTransition, type ReactNode, type TransitionStartFunction } from "react";
import { cx } from "@/lib/cx";

const TransitionContext = createContext<readonly [boolean, TransitionStartFunction] | null>(null);

/** Shares one pending state, so results dim while a new filter loads. */
export function FilterTransition({ children }: { children: ReactNode }) {
  return <TransitionContext value={useTransition()}>{children}</TransitionContext>;
}

export function useFilterTransition() {
  const own = useTransition();
  return useContext(TransitionContext) ?? own;
}

export function DimWhilePending({ children }: { children: ReactNode }) {
  const [pending] = useFilterTransition();
  return <div aria-busy={pending} className={cx("transition-opacity", pending && "opacity-50")}>{children}</div>;
}
