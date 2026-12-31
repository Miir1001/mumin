import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { formatDate, formatPhone } from "@/lib/format";
import { yandexPlace } from "@/lib/map-links";
import type { District } from "@/types/business";
import type { ChangeRequest } from "@/types/owner";

const tones: Record<ChangeRequest["status"], BadgeTone> = {
  PENDING: "warning", INFO_REQUESTED: "error", APPROVED: "success", REJECTED: "error", CANCELLED: "neutral",
};

/** One request with the public value next to the proposed one. Owners and the Super Admin see the same. */
export function ChangeCard({ change, districts, title, by, badge, children }: {
  change: ChangeRequest; districts: District[]; title: ReactNode; by?: string; badge?: ReactNode; children?: ReactNode;
}) {
  const t = useTranslations("changes");
  return (
    <article className="grid gap-4 rounded-card border border-line bg-canvas p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-semibold break-words">{t(`field.${change.field_name}`)}: {title}</h2>
          <p className="mt-0.5 text-sm text-muted">{by && <>{by}. </>}{t("sent", { date: formatDate(change.created_at, true) })}</p>
        </div>
        <span className="flex gap-1.5">{badge}<Badge tone={tones[change.status]}>{t(`status.${change.status}`)}</Badge></span>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Value label={t("current")} value={change.old_value} districts={districts} />
        <Value label={t("proposed")} value={change.new_value} districts={districts} />
      </div>
      {change.review_note && <Note label={t("reviewNote")} text={change.review_note} />}
      {change.owner_note && <Note label={t("ownerNote")} text={change.owner_note} />}
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </article>
  );
}

function Value({ label, value, districts }: { label: string; value: ChangeRequest["old_value"]; districts: District[] }) {
  const t = useTranslations("changes");
  const text = (part: string, raw: string | number) => {
    if (part === "phone") return formatPhone(String(raw));
    if (part === "district") {
      const district = districts.find((d) => d.slug === raw);
      return district ? `${district.name}, ${district.cityName}` : raw;
    }
    return raw;
  };
  const parts = Object.entries(value ?? {}).filter(([part, raw]) => raw !== "" && part !== "lat" && part !== "lng");
  return (
    <div className="rounded-xl bg-surface p-4">
      <h3 className="mb-1.5 text-sm font-medium text-muted">{label}</h3>
      {parts.length === 0 && <p>{t("none")}</p>}
      <dl className="grid gap-1.5">
        {parts.map(([part, raw]) => (
          <div key={part}><dt className="sr-only">{t(`part.${part as "name"}`)}</dt><dd className="break-words">{text(part, raw)}</dd></div>
        ))}
        {value?.lat !== undefined && (
          <div>
            <dt className="sr-only">{t("part.point")}</dt>
            <dd><a href={yandexPlace({ lat: Number(value.lat), lng: Number(value.lng) })} target="_blank" rel="noopener noreferrer" className="tabular-nums underline underline-offset-4">{value.lat}, {value.lng}</a></dd>
          </div>
        )}
      </dl>
    </div>
  );
}

const Note = ({ label, text }: { label: string; text: string }) => (
  <p className="break-words whitespace-pre-line"><span className="font-medium">{label}:</span> {text}</p>
);
