import { useTranslations } from "next-intl";
import { StepForm } from "@/components/onboarding/step-form";
import type { StepProps } from "@/components/onboarding/wizard";
import { SelectField, TextArea, TextField } from "@/components/ui/field";
import { selectableCategories } from "@/lib/filter-options";
import type { Category } from "@/types/business";
import type { OwnerBusiness } from "@/types/owner";

export function IdentityStep({ business, submit, save, categories, lockedName = false }: Pick<StepProps, "submit" | "save"> & {
  business: OwnerBusiness | null; categories: Category[];
  /** The editor shows a verified name apart from the form. */
  lockedName?: boolean;
}) {
  const t = useTranslations("onboarding.identity");
  return (
    <StepForm submit={submit} onSubmit={save}>
      {!lockedName && <TextField name="name" required maxLength={120} label={t("businessName")} defaultValue={business?.name} error={submit.fieldError("name")} />}
      <SelectField name="category" required label={t("category")} defaultValue={business?.category ?? ""} error={submit.fieldError("category")}>
        <option value="" disabled>{t("chooseCategory")}</option>
        {selectableCategories(categories).map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
      </SelectField>
      <TextArea name="description" maxLength={2000} label={t("description")} hint={t("descriptionHint")} defaultValue={business?.description} error={submit.fieldError("description")} />
    </StepForm>
  );
}
