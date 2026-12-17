export function SetupNotice() {
  return (
    <div className="rounded-lg border border-amber-400/50 bg-amber-400/10 px-4 py-3 text-sm text-amber-100">
      <strong>Supabase is not configured.</strong> Set <code>NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
      <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> in your environment (see <code>README.md</code>) and redeploy.
    </div>
  );
}
