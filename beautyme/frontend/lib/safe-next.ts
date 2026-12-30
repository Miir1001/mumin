/** Where to go after login: a page of this site, or "" when the link names none. */
export function safeNext(next: string | string[] | undefined): string {
  return typeof next === "string" && /^(\/[\w-]+)+\/?(\?[\w=&%:.~-]*)?$/.test(next) ? next : "";
}

const HOMES: Record<string, string> = { SUPER_ADMIN: "/admin", BUSINESS_OWNER: "/business/dashboard", CUSTOMER: "/account" };
const SETTINGS: Record<string, string> = { SUPER_ADMIN: "/admin/settings", BUSINESS_OWNER: "/business/settings", CUSTOMER: "/account/profile" };

/** Where a person changes their details and messages. */
export const settingsFor = (role: string) => SETTINGS[role] ?? "/login";

const OWNER_PAGE = /^\/business\/(dashboard|businesses|analytics|appointments|reviews|notifications|promotions|subscription|payments|onboarding|change-requests|settings)(\/|\?|$)/;

const isAdminPage = (path: string) => /^\/admin(\/|\?|$)/.test(path);

/** Where a signed-out visitor of a protected page signs in. */
export const loginFor = (page: string) => (isAdminPage(page) ? "/admin/login" : "/login");

/** The wanted page if it is meant for this role, or else the home of the role. The API refuses the others anyway. */
export function homeFor(role: string, next = ""): string {
  const home = HOMES[role] ?? "/";
  if (!next) return home;
  const forAdmin = isAdminPage(next);
  if (role === "SUPER_ADMIN" || forAdmin) return role === "SUPER_ADMIN" && forAdmin ? next : home;
  return OWNER_PAGE.test(next) && role !== "BUSINESS_OWNER" ? home : next;
}

/** The login or registration page that comes back here. */
export const withNext = (page: "/login" | "/register", next: string) => ({ pathname: page, query: { next } });
