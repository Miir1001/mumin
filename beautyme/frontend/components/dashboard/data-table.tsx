import type { ReactNode } from "react";
import { cx } from "@/lib/cx";

export type Column<Row> = { key: string; header: string; cell: (row: Row) => ReactNode; numeric?: boolean };

/** Renders one page of rows; pagination and sorting belong to the server. */
export function DataTable<Row>({ caption, columns, rows, rowKey, empty }: {
  caption: string; columns: Column<Row>[]; rows: Row[]; rowKey: (row: Row) => string; empty: ReactNode;
}) {
  if (rows.length === 0) return <div className="rounded-card border border-line bg-canvas">{empty}</div>;
  return (
    <div role="region" aria-label={caption} tabIndex={0} className="overflow-x-auto rounded-card border border-line bg-canvas">
      <table className="w-full text-left text-[0.9375rem]">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-line text-sm text-muted">
            {columns.map((c) => <th key={c.key} scope="col" className={cx("px-5 py-3 font-medium whitespace-nowrap", c.numeric && "text-right")}>{c.header}</th>)}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((row) => (
            <tr key={rowKey(row)} className="hover:bg-surface">
              {columns.map((c) => <td key={c.key} className={cx("px-5 py-3.5 whitespace-nowrap", c.numeric && "text-right tabular-nums")}>{c.cell(row)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
