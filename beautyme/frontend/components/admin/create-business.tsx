"use client";

import { useTranslations } from "next-intl";
import { IdentityStep } from "@/components/onboarding/identity-step";
import { StepAction } from "@/components/onboarding/step-form";
import { useRouter } from "@/i18n/navigation";
import { send } from "@/lib/browser-api";
import { useSubmit } from "@/lib/use-submit";
import type { Category } from "@/types/business";

export function CreateBusiness({ categories }: { categories: Category[] }) {
  const t = useTranslations("admin.businesses");
  const router = useRouter();
  const submit = useSubmit();
  const save = async (data: object) => {
    const created = await submit.run(() => send<{ id: number }>("POST", "admin/businesses", data));
    if (created) router.push(`/admin/businesses/${created.id}/edit?tab=location`);
  };
  return <StepAction value={t("createAction")}><IdentityStep business={null} submit={submit} save={save} categories={categories} /></StepAction>;
}
