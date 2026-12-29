import type { Locale } from "next-intl";
import { cookies } from "next/headers";
import { redirect } from "@/i18n/navigation";

const COOKIE = "sessionid";

/** A hint for the header only. The API decides what a visitor may do. */
export async function looksSignedIn() {
  return (await cookies()).has(COOKIE);
}

/** Reads an owner endpoint as the visitor. Signed-out visitors go to the login page. */
export async function ownerRequest<T>(path: string, locale: Locale, returnTo: string): Promise<T | null> {
  const session = (await cookies()).get(COOKIE)?.value;
  const response = session && await fetch(`${process.env.API_URL ?? "http://127.0.0.1:8000"}/api/v1/${path}/`, {
    headers: { cookie: `${COOKIE}=${session}` }, cache: "no-store", signal: AbortSignal.timeout(8000),
  });
  if (!response || response.status === 401 || response.status === 403) {
    return redirect({ href: { pathname: "/login", query: { next: returnTo } }, locale });
  }
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`API ${path} answered ${response.status}`);
  return response.json();
}
