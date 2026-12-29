import type { ReactNode } from "react";
import { SiteFooter } from "@/components/layout/site-footer";

export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <main id="main">{children}</main>
      <SiteFooter />
    </>
  );
}
