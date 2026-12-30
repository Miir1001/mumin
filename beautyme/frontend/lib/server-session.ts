import type { Locale } from "next-intl";
import { cookies } from "next/headers";
import { cache } from "react";
import { redirect } from "@/i18n/navigation";
import { homeFor, loginFor } from "@/lib/safe-next";
import type { User } from "@/types/customer";

const COOKIE = "sessionid";

const ask = (path: string, session: string) => fetch(`${process.env.API_URL ?? "http://127.0.0.1:8000"}/api/v1/${path}`, {
  headers: { cookie: `${COOKIE}=${session}` }, cache: "no-store", signal: AbortSignal.timeout(8000),
});

/**
 * Who is signed in, or null. Decides which links a page shows, never what the
 * person may do: that is up to the API.
 */
export const getUser = cache(async (): Promise<User | null> => {
  const session = (await cookies()).get(COOKIE)?.value;
  if (!session) return null;
  const response = await ask("auth/session/", session).catch(() => null);
  return response?.ok ? (await response.json()).user : null;
});

/**
 * Reads a protected endpoint as the visitor. Signed-out visitors go to the login
 * page, and a person with another role goes to their own home.
 */
export async function ownerRequest<T>(path: string, locale: Locale, returnTo: string, query: Record<string, string | undefined> = {}): Promise<T | null> {
  const session = (await cookies()).get(COOKIE)?.value;
  // Empty filters are left out: the API reads them as wrong values.
  const filled = Object.entries(query).filter((entry): entry is [string, string] => Boolean(entry[1]));
  const response = session && await ask(`${path}/?${new URLSearchParams(filled)}`, session);
  if (response && response.status === 403) {
    const user = await getUser();
    return redirect({ href: user ? homeFor(user.role) : "/", locale });
  }
  if (!response || response.status === 401) {
    return redirect({ href: { pathname: loginFor(returnTo), query: { next: returnTo } }, locale });
  }
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`API ${path} answered ${response.status}`);
  return response.json();
}

/** First value of each query parameter. */
export async function firstValues(searchParams: Promise<Record<string, string | string[] | undefined>>) {
  return Object.fromEntries(Object.entries(await searchParams).map(([key, value]) => [key, Array.isArray(value) ? value[0] : value]));
}
