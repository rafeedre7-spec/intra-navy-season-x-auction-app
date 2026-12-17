import { adminRoute, check } from "@/lib/api";
import { getAdminSupabase } from "@/lib/supabase-admin";

/** Draws a random player on the database server. The response never contains the remaining pool. */
export const POST = adminRoute(async () => {
  const sb = getAdminSupabase();
  return check(await sb.rpc("draw_next_player"));
});
