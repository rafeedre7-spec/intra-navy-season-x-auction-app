import { adminRoute, check, HttpError } from "@/lib/api";
import { getAdminSupabase, PHOTO_BUCKET } from "@/lib/supabase-admin";
import { storagePathFromUrl } from "@/lib/storage-path";

const MAX_BYTES = 2 * 1024 * 1024; // client compresses to ~50–150 KB; this is a hard cap
const TYPES: Record<string, string> = { "image/webp": "webp", "image/jpeg": "jpg", "image/png": "png" };

async function currentPhoto(id: string): Promise<string | null> {
  const row = check(await getAdminSupabase().from("players").select("photo_url").eq("id", id).single()) as {
    photo_url: string | null;
  };
  return row.photo_url;
}

/** Upload / replace a player photo (multipart: id, file). */
export const POST = adminRoute(async (req) => {
  const form = await req.formData();
  const id = String(form.get("id") ?? "");
  const file = form.get("file");
  if (!id) throw new HttpError(400, "Player id is required.");
  if (!(file instanceof Blob)) throw new HttpError(400, "No file uploaded.");
  const ext = TYPES[file.type];
  if (!ext) throw new HttpError(400, "Photo must be WebP, JPEG or PNG.");
  if (file.size > MAX_BYTES) throw new HttpError(400, "Photo is too large (max 2 MB after compression).");

  const sb = getAdminSupabase();
  const previous = await currentPhoto(id);
  const path = `players/${id}-${Date.now()}.${ext}`;
  check(
    await sb.storage.from(PHOTO_BUCKET).upload(path, file, {
      contentType: file.type,
      cacheControl: "31536000",
      upsert: false,
    }),
  );
  const { data } = sb.storage.from(PHOTO_BUCKET).getPublicUrl(path);
  const player = check(await sb.from("players").update({ photo_url: data.publicUrl }).eq("id", id).select().single());

  const oldPath = storagePathFromUrl(previous);
  if (oldPath && oldPath !== path) await sb.storage.from(PHOTO_BUCKET).remove([oldPath]);
  return player;
});

/** Remove a player's photo. */
export const DELETE = adminRoute(async (req) => {
  const id = new URL(req.url).searchParams.get("id");
  if (!id) throw new HttpError(400, "Player id is required.");
  const sb = getAdminSupabase();
  const previous = await currentPhoto(id);
  check(await sb.from("players").update({ photo_url: null }).eq("id", id));
  const oldPath = storagePathFromUrl(previous);
  if (oldPath) await sb.storage.from(PHOTO_BUCKET).remove([oldPath]);
});
