import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/session";

export async function GET() {
  const store = await cookies();
  const session = await verifySessionToken(store.get(SESSION_COOKIE)?.value);
  return NextResponse.json(
    { authenticated: Boolean(session) },
    { headers: { "Cache-Control": "no-store" } },
  );
}
