"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/field";
import { useRouter } from "@/i18n/navigation";
import { send } from "@/lib/browser-api";
import { useSubmit } from "@/lib/use-submit";
import type { Payment, Provider } from "@/types/billing";

/** Opens the invoice of an approved campaign, or creates it. */
export function PayCampaign({ id, name }: { id: number; name: string }) {
  const t = useTranslations("ads");
  const router = useRouter();
  const submit = useSubmit();
  const pay = async () => {
    const payment = await submit.run(() => send<Payment>("POST", `owner/campaigns/${id}`));
    if (payment) router.push(`/business/payments/${payment.id}`);
  };
  return (
    <span id={submit.formId} className="grid gap-2">
      <Button size="sm" aria-label={`${t("pay")}: ${name}`} disabled={submit.pending} onClick={pay}>{t("pay")}</Button>
      {submit.formError && <FormAlert>{submit.formError}</FormAlert>}
    </span>
  );
}

/** Leaves for the provider's page. What happens there counts only once the provider tells the API. */
export function PayButtons({ id, providers }: { id: number; providers: Provider[] }) {
  const t = useTranslations("billing");
  const language = useLocale();
  const router = useRouter();
  const submit = useSubmit();
  const pay = (provider: Provider) => submit.run(async () => {
    if (provider === "TEST") {
      await send("POST", `owner/payments/${id}/test`);
      return router.refresh();
    }
    const { url } = await send<{ url: string }>("POST", `owner/payments/${id}/checkout`, { provider, language });
    window.location.assign(url);
  });
  return (
    <div id={submit.formId} className="grid gap-3 sm:justify-items-start">
      {submit.formError && <FormAlert>{submit.formError}</FormAlert>}
      {providers.map((provider) => (
        <Button key={provider} size="lg" variant={provider === "TEST" ? "secondary" : "primary"} disabled={submit.pending} onClick={() => pay(provider)} className="!whitespace-normal">
          {provider === "TEST" ? t("testPay") : t("payWith", { provider: t(`provider.${provider}`) })}
        </Button>
      ))}
    </div>
  );
}

const EVERY = 4000;
const GIVE_UP = 30;

/** After coming back from the provider: asks the server again until its answer arrives. */
export function AwaitConfirmation() {
  const t = useTranslations("billing");
  const router = useRouter();
  const [tries, setTries] = useState(0);
  useEffect(() => {
    if (tries >= GIVE_UP) return;
    const timer = setTimeout(() => { router.refresh(); setTries(tries + 1); }, EVERY);
    return () => clearTimeout(timer);
  }, [tries, router]);
  return <p role="status" className="rounded-xl bg-warning-soft px-4 py-3 text-warning-deep">{t(tries < GIVE_UP ? "waiting" : "slow")}</p>;
}
