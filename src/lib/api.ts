import "server-only";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { SESSION_COOKIE, verifySessionToken } from "./session";

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export async function requireAdmin(): Promise<void> {
  const store = await cookies();
  const session = await verifySessionToken(store.get(SESSION_COOKIE)?.value);
  if (!session) throw new HttpError(401, "Not authenticated. Please log in again.");
}

/** Wraps an admin route handler: auth check + uniform JSON errors. */
export function adminRoute<T>(handler: (req: Request) => Promise<T>) {
  return async (req: Request) => {
    try {
      await requireAdmin();
      const data = await handler(req);
      return NextResponse.json({ ok: true, data: data ?? null });
    } catch (err) {
      const status = err instanceof HttpError ? err.status : 400;
      const message =
        err instanceof Error
          ? err.message
          : typeof err === "object" && err && "message" in err
            ? String((err as { message: unknown }).message)
            : "Unexpected error";
      return NextResponse.json({ ok: false, error: message }, { status });
    }
  };
}

/** Throws the Supabase error message (e.g. from a RAISE EXCEPTION) as an HttpError. */
export function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new HttpError(400, res.error.message);
  return res.data;
}

export async function readJson<T>(req: Request): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    throw new HttpError(400, "Invalid JSON body.");
  }
}
