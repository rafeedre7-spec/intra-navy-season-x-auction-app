"use client";

export const ADMIN_MUTATED_EVENT = "inx-admin-mutated";

/** Small fetch wrapper for admin API routes. Throws with the server's error message. */
export async function adminFetch<T = unknown>(
  path: string,
  init: { method?: string; body?: unknown; form?: FormData; quiet?: boolean } = {},
): Promise<T> {
  const res = await fetch(path, {
    method: init.method ?? "POST",
    headers: init.form ? undefined : { "Content-Type": "application/json" },
    body: init.form ?? (init.body !== undefined ? JSON.stringify(init.body) : undefined),
    credentials: "same-origin",
    cache: "no-store",
  });
  let json: { ok?: boolean; data?: T; error?: string } = {};
  try {
    json = await res.json();
  } catch {
    /* non-JSON response */
  }
  if (!res.ok || json.ok === false) {
    if (res.status === 401) window.dispatchEvent(new Event("inx-admin-logged-out"));
    throw new Error(json.error ?? `Request failed (${res.status})`);
  }
  // Refresh local data right away instead of waiting for the realtime echo.
  if (!init.quiet && (init.method ?? "POST") !== "GET") window.dispatchEvent(new Event(ADMIN_MUTATED_EVENT));
  return json.data as T;
}
