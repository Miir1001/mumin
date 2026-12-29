import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";

export function Pagination({ page, pageCount, onPage, labels }: {
  page: number; pageCount: number; onPage: (page: number) => void;
  labels: { nav: string; previous: string; next: string; status: string };
}) {
  return (
    <nav aria-label={labels.nav} className="flex items-center justify-between gap-4 pt-4">
      <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)}><ChevronLeft aria-hidden className="size-4" />{labels.previous}</Button>
      <p aria-live="polite" className="text-sm text-muted tabular-nums">{labels.status}</p>
      <Button variant="secondary" size="sm" disabled={page >= pageCount} onClick={() => onPage(page + 1)}>{labels.next}<ChevronRight aria-hidden className="size-4" /></Button>
    </nav>
  );
}
