"use client";

import { useTranslations } from "next-intl";
import { createContext, useContext, useState, type ComponentProps, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { scrollToResults } from "@/components/home/use-discovery";

export type SoonFeature = "map" | "signIn" | "register" | "business";

const SoonContext = createContext<(feature: SoonFeature) => void>(() => {});

/**
 * Says plainly that a feature does not exist yet instead of faking it. Remove
 * each SoonButton as its milestone ships.
 */
export function SoonProvider({ children }: { children: ReactNode }) {
  const t = useTranslations("soon");
  const [feature, setFeature] = useState<SoonFeature | null>(null);
  return (
    <SoonContext value={setFeature}>
      {children}
      {feature && (
        <Dialog title={t(`title.${feature}`)} onClose={() => setFeature(null)}>
          <p className="text-muted">{t(`body.${feature}`)}</p>
          <Button className="mt-6 w-full" onClick={() => { setFeature(null); requestAnimationFrame(scrollToResults); }}>{t("browse")}</Button>
        </Dialog>
      )}
    </SoonContext>
  );
}

export function SoonButton({ feature, onClick, ...props }: ComponentProps<"button"> & { feature: SoonFeature }) {
  const open = useContext(SoonContext);
  return <button type="button" aria-haspopup="dialog" onClick={(e) => { onClick?.(e); open(feature); }} {...props} />;
}
