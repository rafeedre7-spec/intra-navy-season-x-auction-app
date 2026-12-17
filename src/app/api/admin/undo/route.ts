import { adminRoute, check } from "@/lib/api";
import { getAdminSupabase } from "@/lib/supabase-admin";

export const POST = adminRoute(async () => check(await getAdminSupabase().rpc("undo_last_result")));
