import { useTranslations } from "next-intl";
import { buttonClasses } from "@/components/ui/button";
import { StateMessage } from "@/components/ui/states";
import { Link } from "@/i18n/navigation";

export default function NotFound() {
  const t = useTranslations("errors");
  return (
    <main className="grid min-h-dvh place-items-center">
      <StateMessage headingLevel="h1" kind="empty" title={t("notFoundTitle")} body={t("notFoundBody")} action={<Link href="/" className={buttonClasses()}>{t("home")}</Link>} />
    </main>
  );
}
