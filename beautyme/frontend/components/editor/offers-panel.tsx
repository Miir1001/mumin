import { useTranslations } from "next-intl";
import { FormDialog } from "@/components/dashboard/quick-form";
import { Badge } from "@/components/ui/badge";
import { StateMessage } from "@/components/ui/states";
import { formatDate, tashkentDay } from "@/lib/format";
import type { OwnerBusiness, OwnerOffer } from "@/types/owner";

export function OffersPanel({ business, offers, allowed }: { business: OwnerBusiness; offers: OwnerOffer[]; allowed: boolean }) {
  const t = useTranslations("offers");
  const panel = useTranslations("panel");
  const path = `owner/businesses/${business.id}/offers`;
  const today = tashkentDay();
  const add = allowed && (
    <FormDialog
      trigger={t("add")} variant="primary" size="md" title={t("add")} path={path} confirm={t("add")}
      fields={[
        { name: "title", label: t("title"), hint: t("titleHint"), maxLength: 80 },
        { name: "text", label: t("text"), type: "textarea", maxLength: 300 },
        { name: "valid_until", label: t("until"), type: "date", min: today, max: tashkentDay(180) },
      ]}
    />
  );
  return (
    <div className="grid gap-5">
      {!allowed && <p className="rounded-xl bg-accent-soft px-4 py-3">{t("locked")}</p>}
      {offers.length === 0 ? <StateMessage headingLevel="h2" kind="empty" title={t("empty")} body={t("body")} action={add} /> : (
        <>
          <p className="text-muted">{t("body")}</p>
          <ul className="divide-y divide-line">
            {offers.map((offer) => (
              <li key={offer.id} className="flex flex-wrap items-start justify-between gap-3 py-4 first:pt-0">
                <div className="min-w-0">
                  <p className="font-medium break-words">{offer.title}</p>
                  {offer.text && <p className="break-words text-muted">{offer.text}</p>}
                  <p className="mt-1 flex items-center gap-2 text-sm text-muted">{t("until")}: {formatDate(offer.valid_until)}{offer.valid_until < today && <Badge>{t("over")}</Badge>}</p>
                </div>
                <FormDialog trigger={panel("delete")} triggerLabel={`${panel("delete")}: ${offer.title}`} variant="ghost" title={t("removeTitle")} body={offer.title} method="DELETE" path={`${path}/${offer.id}`} confirm={panel("delete")} />
              </li>
            ))}
          </ul>
          <div>{add}</div>
        </>
      )}
    </div>
  );
}
