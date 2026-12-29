import { CircleAlert, CircleCheck, SearchX } from "lucide-react";
import type { ReactNode } from "react";
import { cx } from "@/lib/cx";

const kinds = {
  empty: { icon: SearchX, tone: "bg-surface text-muted" },
  error: { icon: CircleAlert, tone: "bg-error-soft text-error-deep" },
  success: { icon: CircleCheck, tone: "bg-success-soft text-success-deep" },
};

/** Empty, error and success states share one layout. */
export function StateMessage({ kind, title, body, action, headingLevel: Heading = "h3" }: {
  kind: keyof typeof kinds; title: string; body?: string; action?: ReactNode; headingLevel?: "h1" | "h2" | "h3";
}) {
  const { icon: Icon, tone } = kinds[kind];
  return (
    <div role={kind === "error" ? "alert" : undefined} className="mx-auto flex max-w-md flex-col items-center px-4 py-14 text-center">
      <span className={cx("grid size-12 place-items-center rounded-full", tone)}><Icon aria-hidden className="size-6" /></span>
      <Heading className="mt-4 text-lg font-semibold">{title}</Heading>
      {body && <p className="mt-1 text-muted">{body}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <span aria-hidden className={cx("block animate-pulse rounded-lg bg-line", className)} />;
}
