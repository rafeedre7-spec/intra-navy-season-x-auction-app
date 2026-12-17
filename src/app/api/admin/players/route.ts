import { adminRoute, check, HttpError, readJson } from "@/lib/api";
import { getAdminSupabase, PHOTO_BUCKET } from "@/lib/supabase-admin";
import { validatePlayer } from "@/lib/validate";
import { storagePathFromUrl } from "@/lib/storage-path";

/** Create a single player. */
export const POST = adminRoute(async (req) => {
  const body = await readJson<Record<string, unknown>>(req);
  const { value, errors } = validatePlayer(body);
  if (errors.length) throw new HttpError(400, errors.join(", "));
  const sb = getAdminSupabase();
  const player = check(await sb.from("players").insert(value).select().single());
  await sb.from("auction_state").update({ is_complete: false }).eq("id", 1);
  return player;
});

/** Update a player's details. */
export const PATCH = adminRoute(async (req) => {
  const body = await readJson<Record<string, unknown> & { id?: string }>(req);
  if (!body.id) throw new HttpError(400, "Player id is required.");
  const { value, errors } = validatePlayer(body);
  if (errors.length) throw new HttpError(400, errors.join(", "));
  const sb = getAdminSupabase();
  const player = check(await sb.from("players").update(value).eq("id", body.id).select().single());
  return player;
});

/** Delete a player (only if not drawn or sold, so purses stay consistent). */
export const DELETE = adminRoute(async (req) => {
  const id = new URL(req.url).searchParams.get("id");
  if (!id) throw new HttpError(400, "Player id is required.");
  const sb = getAdminSupabase();
  const player = check(await sb.from("players").select("status, photo_url").eq("id", id).single()) as {
    status: string;
    photo_url: string | null;
  };
  if (player.status === "sold") throw new HttpError(400, "Cancel this player's sale before deleting them.");
  if (player.status === "drawn") throw new HttpError(400, "Return this player to the pool before deleting them.");
  check(await sb.from("players").delete().eq("id", id));
  const path = storagePathFromUrl(player.photo_url);
  if (path) await sb.storage.from(PHOTO_BUCKET).remove([path]);
});
