import { Info } from "lucide-react";
import { useTranslations } from "next-intl";
import type { Business } from "@/types/business";

/** Shown whenever fictional development records are on the page. */
export function SampleNotice({ businesses }: { businesses: Business[] }) {
  const t = useTranslations();
  if (!businesses.some((b) => b.isSample)) return null;
  return (
    <p className="flex items-start gap-2.5 rounded-xl bg-accent-soft px-4 py-3 text-sm text-accent-deep">
      <Info aria-hidden className="mt-0.5 size-4 shrink-0" />{t("sampleNotice")}
    </p>
  );
}
