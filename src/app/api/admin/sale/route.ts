import { adminRoute, check, HttpError, readJson } from "@/lib/api";
import { getAdminSupabase } from "@/lib/supabase-admin";

type Body =
  | { action: "edit"; playerId: string; teamId: string; price: number }
  | { action: "cancel"; playerId: string; target: "unsold" | "available" };

export const POST = adminRoute(async (req) => {
  const body = await readJson<Body>(req);
  const sb = getAdminSupabase();
  if (!body.playerId) throw new HttpError(400, "Player is required.");
  if (body.action === "edit") {
    if (!body.teamId) throw new HttpError(400, "Team is required.");
    if (!Number.isInteger(body.price) || body.price <= 0) throw new HttpError(400, "Invalid price.");
    check(await sb.rpc("edit_sale", { p_player_id: body.playerId, p_team_id: body.teamId, p_price: body.price }));
  } else if (body.action === "cancel") {
    if (body.target !== "unsold" && body.target !== "available") throw new HttpError(400, "Invalid target.");
    check(await sb.rpc("cancel_sale", { p_player_id: body.playerId, p_target: body.target }));
  } else {
    throw new HttpError(400, "Unknown action.");
  }
});
