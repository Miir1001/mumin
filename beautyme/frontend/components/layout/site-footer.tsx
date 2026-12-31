import { MapPin } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { Logo } from "@/components/layout/logo";
import { Link } from "@/i18n/navigation";
import { getSite } from "@/lib/api";
import { getFilterOptions } from "@/lib/filter-options";
import { formatPhone } from "@/lib/format";

const link = "inline-flex min-h-9 items-center text-left text-muted underline-offset-4 hover:text-ink hover:underline";

export async function SiteFooter() {
  const [t, { categories }, site] = await Promise.all([getTranslations(), getLocale().then(getFilterOptions), getSite()]);
  const { contact_email: email, support_phone: phone } = site?.platform ?? {};
  return (
    <footer className="bg-surface">
      <div className="shell grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-[1.4fr_1.6fr_1fr_1fr]">
        <div>
          <Logo />
          <p className="mt-3 text-lg">{t("footer.tagline")}</p>
          <p className="mt-6 flex items-center gap-2 text-sm text-muted"><MapPin aria-hidden className="size-4 shrink-0" />{t("footer.launch")}</p>
          {(email || phone) && (
            <address className="mt-4 grid justify-items-start not-italic">
              <span className="font-semibold">{t("footer.contact")}</span>
              {email && <a href={`mailto:${email}`} className={link}>{email}</a>}
              {phone && <a href={`tel:${phone}`} className={link}>{formatPhone(phone)}</a>}
            </address>
          )}
        </div>
        <nav aria-labelledby="footer-discover">
          <h2 id="footer-discover" className="mb-2 font-semibold">{t("footer.discover")}</h2>
          <ul className="grid grid-cols-2 gap-x-6">
            {categories.map((c) => <li key={c.slug}><Link href={`/explore?category=${c.slug}`} className={link}>{c.name}</Link></li>)}
            <li><Link href="/map" className={link}>{t("nav.map")}</Link></li>
          </ul>
        </nav>
        <nav aria-labelledby="footer-business">
          <h2 id="footer-business" className="mb-2 font-semibold">{t("footer.forBusiness")}</h2>
          <ul>
            <li><Link href="/business/register" className={link}>{t("partner.cta")}</Link></li>
            <li><Link href="/#partners" className={link}>{t("partner.plansTitle")}</Link></li>
          </ul>
        </nav>
        <nav aria-labelledby="footer-account">
          <h2 id="footer-account" className="mb-2 font-semibold">{t("footer.account")}</h2>
          <ul>
            <li><Link href="/login" className={link}>{t("nav.signIn")}</Link></li>
            <li><Link href="/register" className={link}>{t("footer.createAccount")}</Link></li>
            <li><Link href="/favorites" className={link}>{t("nav.favorites")}</Link></li>
          </ul>
        </nav>
      </div>
      <div className="shell border-t border-line py-6 text-sm text-muted">{t("footer.rights", { year: "2026" })}</div>
    </footer>
  );
}
