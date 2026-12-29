import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";

/** A plain GET form: it works without JavaScript and starts again at page one. */
export function FilterForm({ submit, children }: { submit: string; children: ReactNode }) {
  return (
    <form className="mb-6 grid items-end gap-4 rounded-card border border-line bg-canvas p-4 sm:grid-cols-2 sm:p-5 xl:grid-cols-[1.6fr_repeat(4,minmax(0,1fr))_auto]">
      {children}
      <Button type="submit">{submit}</Button>
    </form>
  );
}
