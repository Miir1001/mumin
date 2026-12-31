import type { Metadata } from "next";
import type { Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { BookingFlow } from "@/components/booking/booking-flow";
import { buttonClasses } from "@/components/ui/button";
import { StateMessage } from "@/components/ui/states";
import { Link } from "@/i18n/navigation";
import { getBusiness } from "@/lib/api";
import { firstValues, getUser } from "@/lib/server-session";

type Props = PageProps<"/[locale]/booking">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale as Locale, namespace: "booking" });
  return { title: t("title"), robots: { index: false } };
}

export default async function BookingPage({ params, searchParams }: Props) {
  const locale = (await params).locale as Locale;
  const wanted = await firstValues(searchParams);
  const [t, business, user] = await Promise.all([getTranslations("booking"), getBusiness(wanted.business ?? "-", locale), getUser()]);
  if (!business) notFound();
  const service = business.services.find((s) => String(s.id) === wanted.service) ?? business.services[0];
  const employee = business.employees.find((e) => String(e.id) === wanted.employee);
  const back = <Link href={`/business/${business.slug}`} className={buttonClasses("secondary")}>{t("back")}</Link>;
  // The Super Admin account is for running the platform, not for visits.
  const isOpen = business.acceptsBookings && service && user?.role !== "SUPER_ADMIN";
  return (
    <div className="shell py-8 lg:py-12">
      <h1 className="text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">{t("title")}</h1>
      <p className="mt-2 mb-8 text-lg text-muted"><Link href={`/business/${business.slug}`} className="underline underline-offset-4">{business.name}</Link>, {business.address || business.districtName}</p>
      {isOpen ? (
        <BookingFlow
          business={{ slug: business.slug, name: business.name, services: business.services, employees: business.employees }}
          initial={{ service: service.id, employee: employee?.id ?? null, time: wanted.time && !Number.isNaN(Date.parse(wanted.time)) ? wanted.time : null }}
          user={user && { name: user.full_name, phone: user.phone_number }}
        />
      ) : <StateMessage headingLevel="h2" kind="empty" title={t("closedTitle")} body={t("closedBody")} action={back} />}
    </div>
  );
}
