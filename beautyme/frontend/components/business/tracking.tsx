"use client";

import { useEffect, useRef, type ComponentProps } from "react";
import { track, whenSeen } from "@/lib/track";
import type { Business } from "@/types/business";

type Tracked = Pick<Business, "slug" | "promotedIn">;

/** Counts one appearance when the listing around it comes into view. */
export function Seen({ business: { slug, promotedIn }, as = "APPEARANCE" }: { business: Tracked; as?: "APPEARANCE" | "MAP" }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => (ref.current ? whenSeen(ref.current, () => track({ slug, promotedIn }, as)) : undefined), [slug, promotedIn, as]);
  return <span ref={ref} aria-hidden className="pointer-events-none absolute inset-0 -z-10" />;
}

/** Counts one visit to the profile page. */
export function ProfileView({ slug }: { slug: string }) {
  useEffect(() => track({ slug }, "VIEW"), [slug]);
  return null;
}

/** A contact link that counts its use. */
export function ContactLink({ slug, kind, ...props }: ComponentProps<"a"> & {
  slug: string; kind: "PHONE" | "WEBSITE" | "INSTAGRAM" | "TELEGRAM" | "DIRECTIONS";
}) {
  return <a {...props} onClick={() => track({ slug }, kind)} />;
}
