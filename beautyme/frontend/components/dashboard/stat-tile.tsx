import { Skeleton } from "@/components/ui/states";

/** `value` null means loading; an unknown metric must be passed as "–", never 0. */
export function StatTile({ label, value, note }: { label: string; value: string | null; note?: string }) {
  return (
    <div className="rounded-card border border-line bg-canvas p-5">
      <p className="text-sm text-muted">{label}</p>
      {value === null
        ? <Skeleton className="mt-2 h-8 w-24" />
        : <p className="mt-1 text-3xl font-semibold tracking-tight tabular-nums">{value}</p>}
      {note && <p className="mt-1 text-sm text-muted">{note}</p>}
    </div>
  );
}
