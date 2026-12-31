"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { useRouter } from "@/i18n/navigation";
import { send } from "@/lib/browser-api";
import { useSubmit } from "@/lib/use-submit";

export function LogoutButton() {
  const t = useTranslations("account");
  const router = useRouter();
  const { pending, formError, run } = useSubmit();
  const logout = async () => {
    const done = await run(async () => { await send("POST", "auth/logout"); return true; });
    if (!done) return;
    router.push("/");
    router.refresh();
  };
  return (
    <>
      {formError && <p role="alert" className="self-center text-sm text-error-deep">{formError}</p>}
      <Button variant="ghost" className="px-2.5 lg:px-3" disabled={pending} onClick={logout}>{t("signOut")}</Button>
    </>
  );
}
