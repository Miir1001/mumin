import { useTranslations } from "next-intl";
import { StepForm } from "@/components/onboarding/step-form";
import type { StepProps } from "@/components/onboarding/wizard";
import { TextField } from "@/components/ui/field";
import { formatPhone } from "@/lib/format";

export function ContactStep({ business, submit, save, ownerPhone, lockedPhone = false }: Omit<StepProps, "touch" | "onChange"> & { ownerPhone: string; lockedPhone?: boolean }) {
  const t = useTranslations("onboarding.contact");
  return (
    <StepForm submit={submit} onSubmit={save}>
      {/* Keyed: the owner's number may arrive a moment later. */}
      {!lockedPhone && <TextField key={ownerPhone} name="phone" type="tel" autoComplete="tel" required label={t("phone")} hint={t("phoneHint")} defaultValue={formatPhone(business.phone || ownerPhone)} error={submit.fieldError("phone")} />}
      <TextField name="telegram" autoComplete="off" autoCapitalize="none" label={t("telegram")} placeholder="@username" defaultValue={business.telegram} error={submit.fieldError("telegram")} />
      <TextField name="instagram" autoComplete="off" autoCapitalize="none" label={t("instagram")} placeholder="@username" defaultValue={business.instagram} error={submit.fieldError("instagram")} />
      <TextField name="website" type="url" autoComplete="url" label={t("website")} placeholder="example.uz" defaultValue={business.website} error={submit.fieldError("website")} />
    </StepForm>
  );
}
