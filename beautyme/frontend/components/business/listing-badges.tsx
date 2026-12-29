import { BadgeCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import type { Business } from "@/types/business";

/** Paid placement and verification labels. Sponsored must never be hidden. */
export function ListingBadges({ business }: { business: Pick<Business, "isSponsored" | "isIdentityVerified" | "isSample"> }) {
  const t = useTranslations("common");
  return (
    <>
      {business.isSponsored && <Badge tone="premium">{t("sponsored")}</Badge>}
      {business.isIdentityVerified && (
        <Badge tone="success"><BadgeCheck aria-hidden className="size-3.5" />{t("verified")}</Badge>
      )}
      {business.isSample && <Badge>{t("sample")}</Badge>}
    </>
  );
}
