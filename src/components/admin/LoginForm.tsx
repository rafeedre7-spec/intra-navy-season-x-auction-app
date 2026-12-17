"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, Loader2, LogIn } from "lucide-react";
import { Logo } from "@/components/public/Header";
import { PoweredBy } from "@/components/public/Brand";

export function LoginForm({ onSuccess }: { onSuccess: () => void }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
        credentials: "same-origin",
      });
      const json = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Login failed.");
      setPassword("");
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <form onSubmit={submit} className="panel w-full max-w-sm space-y-4 p-6">
        <Logo compact />
        <div>
          <h1 className="display text-2xl font-bold uppercase tracking-wide text-white">Auctioneer Login</h1>
          <p className="text-sm text-steel-400">Admin access to draw players and record sales.</p>
        </div>
        <div>
          <label className="label" htmlFor="u">
            Username
          </label>
          <input
            id="u"
            className="input"
            autoComplete="username"
            autoCapitalize="none"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
          />
        </div>
        <div>
          <label className="label" htmlFor="p">
            Password
          </label>
          <input
            id="p"
            type="password"
            className="input"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>
        {error && <p className="rounded-md border border-danger/50 bg-danger/10 px-3 py-2 text-sm text-rose-200">{error}</p>}
        <button className="btn btn-primary w-full" disabled={busy}>
          {busy ? <Loader2 className="animate-spin" size={16} /> : <LogIn size={16} />} Log in
        </button>
        <Link href="/" className="flex min-h-11 items-center justify-center gap-1 text-xs text-steel-400 hover:text-white">
          <ArrowLeft size={12} /> Back to live board
        </Link>
        <div className="flex justify-center border-t border-steel-600/30 pt-4">
          <PoweredBy size={30} />
        </div>
      </form>
    </div>
  );
}
