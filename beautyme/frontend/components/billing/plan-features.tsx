import { Check } from "lucide-react";
import { useTranslations } from "next-intl";
import { cx } from "@/lib/cx";
import { planFeatures } from "@/lib/plans";
import type { Plan } from "@/types/billing";

/** The list under a plan. `previous` is the next smaller plan, whose features are not repeated. */
export function PlanFeatures({ plan, previous, previousName, dark }: { plan: Plan; previous?: Plan; previousName?: string; dark?: boolean }) {
  const t = useTranslations("plans");
  return (
    <>
      {previousName && <p className={cx("mt-5 text-sm font-medium", dark && "text-white/75")}>{t("includes", { plan: previousName })}</p>}
      <ul className={cx("grid gap-2 text-[0.9375rem]", previousName ? "mt-2" : "mt-5")}>
        {planFeatures(plan, previous).map((feature) => (
          <li key={feature.key} className="flex gap-2">
            <Check aria-hidden className={cx("mt-1 size-4 shrink-0", dark ? "text-accent" : "text-accent-deep")} />
            {t(`features.${feature.key}`, { count: "count" in feature ? feature.count : 0 })}
          </li>
        ))}
      </ul>
    </>
  );
}
