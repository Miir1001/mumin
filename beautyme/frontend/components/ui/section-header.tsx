import type { ReactNode } from "react";

export function SectionHeader({ id, title, body, action }: {
  id: string; title: string; body?: string; action?: ReactNode;
}) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
      <div className="max-w-2xl">
        <h2 id={id} className="text-[1.75rem] leading-tight font-semibold tracking-[-0.02em] sm:text-4xl">{title}</h2>
        {body && <p className="mt-2 text-muted">{body}</p>}
      </div>
      {action}
    </div>
  );
}
