import { adminRoute, check, HttpError, readJson } from "@/lib/api";
import { getAdminSupabase } from "@/lib/supabase-admin";

export const POST = adminRoute(async (req) => {
  const { playerId } = await readJson<{ playerId: string }>(req);
  if (!playerId) throw new HttpError(400, "Player is required.");
  check(await getAdminSupabase().rpc("mark_unsold", { p_player_id: playerId }));
});
