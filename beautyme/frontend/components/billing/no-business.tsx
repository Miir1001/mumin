import { useTranslations } from "next-intl";
import { buttonClasses } from "@/components/ui/button";
import { StateMessage } from "@/components/ui/states";
import { Link } from "@/i18n/navigation";

export function NoBusiness() {
  const t = useTranslations("billing");
  const owner = useTranslations("owner");
  return (
    <div className="rounded-card border border-line bg-canvas">
      <StateMessage headingLevel="h2" kind="empty" title={t("noBusiness")} body={t("noBusinessBody")} action={<Link href="/business/businesses" className={buttonClasses("primary")}>{owner("title")}</Link>} />
    </div>
  );
}
