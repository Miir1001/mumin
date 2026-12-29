import { Check } from "lucide-react";
import { useTranslations } from "next-intl";
import { Price } from "@/components/business/price";
import { SoonButton } from "@/components/layout/soon-provider";
import { buttonClasses } from "@/components/ui/button";
import { Photo } from "@/components/ui/photo";
import { PLANS } from "@/lib/plans";

export function Partner() {
  const t = useTranslations("partner");
  const common = useTranslations("common");
  const inherits = { free: null, pro: t("includesFree"), plus: t("includesPro") };
  return (
    <section id="partners" aria-labelledby="partner-title" className="bg-ink text-white">
      <div className="shell grid gap-x-16 gap-y-12 py-16 lg:grid-cols-[1fr_1.15fr] lg:py-24">
        <div className="flex flex-col items-start">
          <h2 id="partner-title" className="max-w-[16ch] text-4xl leading-[1.08] font-semibold tracking-[-0.025em] sm:text-5xl">{t("title")}</h2>
          <p className="mt-5 max-w-md text-lg text-white/75">{t("body")}</p>
          <SoonButton feature="business" className={buttonClasses("accent", "lg", "mt-8")}>{t("cta")}</SoonButton>
        </div>
        <div className="arch relative hidden h-96 w-72 justify-self-center lg:block">
          <Photo src="/images/salon-3.jpg" category="hair" sizes="34rem" />
        </div>
        <div className="lg:col-span-2">
          <h3 className="mb-5 text-lg font-semibold">{t("plansTitle")}</h3>
          <ul className="grid gap-px overflow-hidden rounded-card border border-white/15 bg-white/15 md:grid-cols-3">
            {PLANS.map((plan) => (
              <li key={plan.id} className="bg-ink p-6 md:p-7">
                <h4 className="font-medium text-white/75">{t(`plans.${plan.id}`)}</h4>
                <p className="mt-1 flex flex-wrap items-baseline gap-x-2">
                  <span className="text-2xl font-semibold tracking-tight"><Price value={plan.price} /></span>
                  <span className="text-sm text-white/75">{common("perMonth")}</span>
                </p>
                {inherits[plan.id] && <p className="mt-5 text-sm text-white/75">{inherits[plan.id]}</p>}
                <ul className={inherits[plan.id] ? "mt-2 grid gap-2" : "mt-5 grid gap-2"}>
                  {plan.features.map((f) => (
                    <li key={f} className="flex gap-2.5"><Check aria-hidden className="mt-1 size-4 shrink-0 text-accent" />{t(`features.${f}`)}</li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
