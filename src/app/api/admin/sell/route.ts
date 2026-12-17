import { adminRoute, check, HttpError, readJson } from "@/lib/api";
import { getAdminSupabase } from "@/lib/supabase-admin";

export const POST = adminRoute(async (req) => {
  const { playerId, teamId, price } = await readJson<{ playerId: string; teamId: string; price: number }>(req);
  if (!playerId || !teamId) throw new HttpError(400, "Player and team are required.");
  if (!Number.isInteger(price) || price <= 0) throw new HttpError(400, "Price must be a positive whole number.");
  check(
    await getAdminSupabase().rpc("sell_player", { p_player_id: playerId, p_team_id: teamId, p_price: price }),
  );
});
