import type { ReactNode } from "react";

/** Frame for login, registration and password reset. */
export function AccountCard({ title, body, children, footer }: { title: string; body: string; children: ReactNode; footer: ReactNode }) {
  return (
    <div className="bg-surface px-4 py-10 sm:py-16">
      <div className="mx-auto max-w-lg rounded-card bg-canvas p-6 shadow-card sm:p-9">
        <h1 className="text-3xl font-semibold tracking-[-0.025em]">{title}</h1>
        <p className="mt-2 mb-7 text-muted">{body}</p>
        {children}
      </div>
      <p className="mt-6 text-center text-muted [&_a]:font-medium [&_a]:text-ink [&_a]:underline [&_a]:underline-offset-4">{footer}</p>
    </div>
  );
}
