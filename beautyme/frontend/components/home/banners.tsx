import { useLocale, useTranslations } from "next-intl";
import { buttonClasses } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import type { Banner, Texts } from "@/types/admin";

/** Messages the Super Admin writes. The API only accepts own pages and https links. */
export function Banners({ banners }: { banners: Banner[] }) {
  const t = useTranslations("banner");
  const locale = useLocale();
  // Uzbek is the one language a banner must have.
  const text = (texts: Texts) => texts[locale] || texts.uz || "";
  if (banners.length === 0) return null;
  return (
    <section aria-label={t("label")} className="shell grid gap-4 pt-8 md:grid-flow-col md:auto-cols-fr">
      {banners.map((banner, i) => {
        const action = text(banner.action) || t("action");
        const style = buttonClasses("primary", "md", "mt-5 !whitespace-normal");
        return (
          <div key={i} className="flex flex-col items-start rounded-card bg-accent-soft p-6 sm:p-8">
            <h2 className="text-2xl leading-tight font-semibold tracking-[-0.02em] break-words">{text(banner.title)}</h2>
            {text(banner.body) && <p className="mt-2 max-w-prose break-words">{text(banner.body)}</p>}
            {banner.link && (banner.link.startsWith("/")
              ? <Link href={banner.link} className={style}>{action}</Link>
              : <a href={banner.link} target="_blank" rel="noopener noreferrer" className={style}>{action}</a>)}
          </div>
        );
      })}
    </section>
  );
}
