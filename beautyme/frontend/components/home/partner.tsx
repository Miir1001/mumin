import { getLocale, getTranslations } from "next-intl/server";
import { PlanFeatures } from "@/components/billing/plan-features";
import { Price } from "@/components/business/price";
import { buttonClasses } from "@/components/ui/button";
import { Photo } from "@/components/ui/photo";
import { Link } from "@/i18n/navigation";
import { getPlans } from "@/lib/api";

export async function Partner() {
  const [t, common, locale, plans] = await Promise.all([getTranslations("partner"), getTranslations("common"), getLocale(), getPlans()]);
  return (
    <section id="partners" aria-labelledby="partner-title" className="bg-ink text-white">
      <div className="shell grid gap-x-16 gap-y-12 py-16 lg:grid-cols-[1fr_1.15fr] lg:py-24">
        <div className="flex flex-col items-start">
          <h2 id="partner-title" className="max-w-[16ch] text-4xl leading-[1.08] font-semibold tracking-[-0.025em] sm:text-5xl">{t("title")}</h2>
          <p className="mt-5 max-w-md text-lg text-white/75">{t("body")}</p>
          <Link href="/business/register" className={buttonClasses("accent", "lg", "mt-8")}>{t("cta")}</Link>
        </div>
        <div className="arch relative hidden h-96 w-72 justify-self-center lg:block">
          <Photo src="/images/salon-3.jpg" category="hair" sizes="34rem" />
        </div>
        {plans && (
          <div className="lg:col-span-2">
            <h3 className="mb-5 text-lg font-semibold">{t("plansTitle")}</h3>
            <ul className="grid gap-px overflow-hidden rounded-card border border-white/15 bg-white/15 md:auto-cols-fr md:grid-flow-col">
              {plans.map((plan, i) => (
                <li key={plan.code} className="bg-ink p-6 md:p-7">
                  <h4 className="font-medium text-white/75">{plan.names[locale]}</h4>
                  <p className="mt-1 flex flex-wrap items-baseline gap-x-2">
                    <span className="text-2xl font-semibold tracking-tight"><Price value={plan.monthly_price} /></span>
                    <span className="text-sm text-white/75">{common("perMonth")}</span>
                  </p>
                  <PlanFeatures plan={plan} previous={plans[i - 1]} previousName={plans[i - 1]?.names[locale]} dark />
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
