import { adminRoute, check, HttpError, readJson } from "@/lib/api";
import { getAdminSupabase, PHOTO_BUCKET } from "@/lib/supabase-admin";

export const POST = adminRoute(async (req) => {
  const { mode, confirm } = await readJson<{ mode: "sales" | "all"; confirm: string }>(req);
  if (confirm !== "RESET") throw new HttpError(400, 'Type "RESET" to confirm.');
  if (mode !== "sales" && mode !== "all") throw new HttpError(400, "Invalid reset mode.");
  const sb = getAdminSupabase();
  check(await sb.rpc("reset_auction", { p_clear_players: mode === "all" }));

  if (mode === "all") {
    // Best-effort cleanup of uploaded photos so storage doesn't fill up.
    for (let i = 0; i < 20; i++) {
      const { data } = await sb.storage.from(PHOTO_BUCKET).list("players", { limit: 1000 });
      if (!data || data.length === 0) break;
      await sb.storage.from(PHOTO_BUCKET).remove(data.map((f) => `players/${f.name}`));
      if (data.length < 1000) break;
    }
  }
});
