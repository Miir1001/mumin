import type { Bar } from "@/components/charts/bar-chart";
import { formatDate } from "@/lib/format";

/** Buckets as the API sends them, named for the axis and in full. `weekOf` words a week. */
export function toBars<Row>(rows: Row[], date: (row: Row) => string, value: (row: Row) => number, unit: "day" | "week" | "month", weekOf: (date: string) => string): Bar[] {
  return rows.map((row) => {
    const iso = date(row);
    const full = formatDate(iso);
    const month = full.slice(3);
    return {
      key: iso, value: value(row),
      axis: unit === "month" ? `${full.slice(3, 5)}/${full.slice(8)}` : full.slice(0, 5),
      title: unit === "month" ? month : unit === "week" ? weekOf(full) : full,
    };
  });
}
