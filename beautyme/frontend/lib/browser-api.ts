export type FieldError = { field: string; code: string };

/** Any failed request, in a form the interface can translate. */
export class RequestError extends Error {
  constructor(readonly status: number, readonly code: string, readonly errors: FieldError[] = [], readonly retryAfter?: number) {
    super(`${status} ${code}`);
  }
}

const csrfToken = () => document.cookie.match(/(?:^|; )csrftoken=([^;]+)/)?.[1];

async function call(path: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(`/api/v1/${path}`, init);
  } catch {
    throw new RequestError(0, "network");
  }
}

/** Talks to the API from the browser, with the CSRF token Django expects. */
export async function send<T = void>(method: "GET" | "POST" | "PATCH" | "DELETE", path: string, body?: object): Promise<T> {
  if (!csrfToken()) await call("auth/session", { cache: "no-store" });
  const form = body instanceof FormData;
  const response = await call(path, {
    method,
    headers: { "X-CSRFToken": csrfToken() ?? "", ...(body && !form && { "Content-Type": "application/json" }) },
    body: form ? body : body && JSON.stringify(body),
  });
  if (response.ok) return (response.status === 204 ? undefined : await response.json()) as T;
  const data = await response.json().catch(() => null) as { code?: string; errors?: FieldError[]; retry_after?: number } | null;
  throw new RequestError(response.status, data?.code ?? "server", data?.errors, data?.retry_after);
}
