/**
 * Normalises NEXT_PUBLIC_SUPABASE_URL to the bare project origin.
 * Tolerates common copy-paste mistakes:
 *   https://<ref>.supabase.co/rest/v1/   (the "RESTful endpoint")  → https://<ref>.supabase.co
 *   <ref>.supabase.co                    (no scheme)               → https://<ref>.supabase.co
 *   https://supabase.com/dashboard/project/<ref>  (dashboard link) → https://<ref>.supabase.co
 * Returns null if the value can't be parsed as a URL.
 */
export function normalizeSupabaseUrl(raw: string | undefined | null): string | null {
  if (!raw) return null;
  let value = raw.trim().replace(/^["']|["']$/g, "");
  if (!value) return null;
  if (!/^https?:\/\//i.test(value)) value = `https://${value}`;
  try {
    const url = new URL(value);
    const dashboard = url.pathname.match(/\/project\/([a-z0-9]+)/i);
    if (/(^|\.)supabase\.com$/i.test(url.hostname) && dashboard) {
      return `https://${dashboard[1]}.supabase.co`;
    }
    return url.origin;
  } catch {
    return null;
  }
}
