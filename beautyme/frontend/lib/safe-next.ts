/** Where to go after login. Only the two dashboards, so a crafted link cannot send people elsewhere. */
export function safeNext(next: string | string[] | undefined): string {
  return typeof next === "string" && /^\/(business\/|admin(\/|$))[\w/-]*$/.test(next) ? next : "/business/dashboard";
}

/** Each role has one dashboard. The API refuses the other one anyway. */
export function homeFor(role: string, next: string): string {
  const admin = role === "SUPER_ADMIN";
  if (admin === next.startsWith("/admin")) return next;
  return admin ? "/admin" : "/business/dashboard";
}
