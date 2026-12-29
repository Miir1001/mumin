import type { Locale } from "next-intl";
import { cookies } from "next/headers";
import { redirect } from "@/i18n/navigation";

const COOKIE = "sessionid";

/** A hint for the header only. The API decides what a visitor may do. */
export async function looksSignedIn() {
  return (await cookies()).has(COOKIE);
}

/**
 * Reads a protected endpoint as the visitor. Signed-out visitors go to the login
 * page, and a person with the other role goes to their own dashboard.
 */
export async function ownerRequest<T>(path: string, locale: Locale, returnTo: string, query: Record<string, string | undefined> = {}): Promise<T | null> {
  const session = (await cookies()).get(COOKIE)?.value;
  // Empty filters are left out: the API reads them as wrong values.
  const filled = Object.entries(query).filter((entry): entry is [string, string] => Boolean(entry[1]));
  const response = session && await fetch(`${process.env.API_URL ?? "http://127.0.0.1:8000"}/api/v1/${path}/?${new URLSearchParams(filled)}`, {
    headers: { cookie: `${COOKIE}=${session}` }, cache: "no-store", signal: AbortSignal.timeout(8000),
  });
  if (response && response.status === 403) {
    return redirect({ href: returnTo.startsWith("/admin") ? "/business/dashboard" : "/admin", locale });
  }
  if (!response || response.status === 401) {
    return redirect({ href: { pathname: "/login", query: { next: returnTo } }, locale });
  }
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`API ${path} answered ${response.status}`);
  return response.json();
}

/** First value of each query parameter. */
export async function firstValues(searchParams: Promise<Record<string, string | string[] | undefined>>) {
  return Object.fromEntries(Object.entries(await searchParams).map(([key, value]) => [key, Array.isArray(value) ? value[0] : value]));
}
