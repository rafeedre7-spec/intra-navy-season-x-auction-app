import { adminRoute, check, HttpError, readJson } from "@/lib/api";
import { getAdminSupabase } from "@/lib/supabase-admin";
import { validatePlayer } from "@/lib/validate";

export const POST = adminRoute(async (req) => {
  const { rows, replace } = await readJson<{ rows: unknown[]; replace: boolean }>(req);
  if (!Array.isArray(rows) || rows.length === 0) throw new HttpError(400, "No rows to import.");
  if (rows.length > 2000) throw new HttpError(400, "Too many rows (max 2000 per import).");

  const clean = rows.map((r, i) => {
    const { value, errors } = validatePlayer((r ?? {}) as Record<string, unknown>);
    if (errors.length) throw new HttpError(400, `Row ${i + 1}: ${errors.join(", ")}`);
    return value;
  });

  const inserted = check(
    await getAdminSupabase().rpc("import_players", { p_rows: clean, p_replace: Boolean(replace) }),
  );
  return { inserted };
});
