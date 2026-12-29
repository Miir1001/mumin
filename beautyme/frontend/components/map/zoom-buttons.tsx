import { Minus, Plus } from "lucide-react";
import { useTranslations } from "next-intl";

export function ZoomButtons({ onZoom }: { onZoom: (steps: 1 | -1) => void }) {
  const t = useTranslations("map");
  return (
    <div className="absolute right-3 bottom-10 grid overflow-hidden rounded-control bg-canvas shadow-card">
      <button type="button" onClick={() => onZoom(1)} aria-label={t("zoomIn")} className="grid size-11 place-items-center border-b border-line hover:bg-surface"><Plus aria-hidden className="size-5" /></button>
      <button type="button" onClick={() => onZoom(-1)} aria-label={t("zoomOut")} className="grid size-11 place-items-center hover:bg-surface"><Minus aria-hidden className="size-5" /></button>
    </div>
  );
}
