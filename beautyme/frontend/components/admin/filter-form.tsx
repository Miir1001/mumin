import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cx } from "@/lib/cx";

const columns = {
  2: "xl:grid-cols-[1.6fr_minmax(0,1fr)_auto]",
  3: "xl:grid-cols-[1.6fr_repeat(2,minmax(0,1fr))_auto]",
  6: "xl:grid-cols-[1.6fr_repeat(5,minmax(0,1fr))_auto]",
};

/** A plain GET form: it works without JavaScript and starts again at page one. */
export function FilterForm({ submit, fields = 6, children }: { submit: string; fields?: 2 | 3 | 6; children: ReactNode }) {
  return (
    <form className={cx("mb-6 grid items-end gap-4 rounded-card border border-line bg-canvas p-4 sm:grid-cols-2 sm:p-5", columns[fields])}>
      {children}
      <Button type="submit">{submit}</Button>
    </form>
  );
}
