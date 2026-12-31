import type { Locale } from "next-intl";
import { ownerRequest } from "@/lib/server-session";
import type { SubscriptionState } from "@/types/billing";

/** The businesses of the visitor and the one the page is about: from the URL, or the first public one. */
export async function selectedBusiness(locale: Locale, path: string, wanted: string | undefined) {
  const businesses = await ownerRequest<SubscriptionState[]>("owner/subscriptions", locale, path).then((list) => list ?? []);
  const selected = businesses.find((b) => String(b.business_id) === wanted)
    ?? businesses.find((b) => b.publication_status === "PUBLISHED") ?? businesses[0] ?? null;
  return { businesses, selected };
}
