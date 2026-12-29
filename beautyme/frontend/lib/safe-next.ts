/** Where to go after login. Only owner pages, so a crafted link cannot send people elsewhere. */
export function safeNext(next: string | string[] | undefined): string {
  return typeof next === "string" && /^\/business\/[\w/-]*$/.test(next) ? next : "/business/dashboard";
}
