import { adminRoute, check, HttpError, readJson } from "@/lib/api";
import { getAdminSupabase } from "@/lib/supabase-admin";

export const POST = adminRoute(async (req) => {
  const { bid } = await readJson<{ bid: number }>(req);
  if (!Number.isInteger(bid) || bid < 0) throw new HttpError(400, "Invalid bid.");
  check(await getAdminSupabase().rpc("set_current_bid", { p_bid: bid }));
});
