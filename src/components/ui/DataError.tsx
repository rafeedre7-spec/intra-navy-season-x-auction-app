/** Load-error banner with a hint for the most common deployment mistakes. */
export function DataError({ message }: { message: string }) {
  const m = message.toLowerCase();
  let hint: string | null = null;
  if (m.includes("invalid path")) {
    hint =
      "NEXT_PUBLIC_SUPABASE_URL must be the bare Project URL (https://<ref>.supabase.co) from Supabase → Project Settings → API, with nothing after .supabase.co. Fix it in Vercel and redeploy.";
  } else if (m.includes("invalid api key") || m.includes("no api key")) {
    hint = "NEXT_PUBLIC_SUPABASE_ANON_KEY is wrong or missing. Copy the anon key from Supabase → Project Settings → API, then redeploy.";
  } else if (m.includes("does not exist") || m.includes("could not find the table")) {
    hint = "The database tables are missing. Run supabase/schema.sql in the Supabase SQL Editor.";
  } else if (m.includes("failed to fetch")) {
    hint = "Supabase could not be reached. Check NEXT_PUBLIC_SUPABASE_URL and that the Supabase project is not paused.";
  }
  return (
    <div className="mb-4 rounded-lg border border-danger/50 bg-danger/10 px-4 py-3 text-sm text-rose-200">
      <p>Could not load auction data: {message}</p>
      {hint && <p className="mt-1 text-rose-100/80">{hint}</p>}
    </div>
  );
}
