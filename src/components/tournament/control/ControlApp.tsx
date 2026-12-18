"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { LoginForm } from "@/components/admin/LoginForm";
import { ControlPanel } from "./ControlPanel";

type AuthState = "checking" | "in" | "out";

/** Same admin login as /admin (one session works for both the auction and the match control). */
export function ControlApp() {
  const [auth, setAuth] = useState<AuthState>("checking");

  useEffect(() => {
    let cancelled = false;
    fetch("/api/admin/session", { cache: "no-store", credentials: "same-origin" })
      .then((res) => res.json() as Promise<{ authenticated: boolean }>)
      .then((json) => !cancelled && setAuth(json.authenticated ? "in" : "out"))
      .catch(() => !cancelled && setAuth("out"));
    const onLoggedOut = () => setAuth("out");
    window.addEventListener("inx-admin-logged-out", onLoggedOut);
    return () => {
      cancelled = true;
      window.removeEventListener("inx-admin-logged-out", onLoggedOut);
    };
  }, []);

  if (auth === "checking") {
    return (
      <div className="flex min-h-screen items-center justify-center text-steel-300">
        <Loader2 className="mr-2 animate-spin" size={18} /> Checking session…
      </div>
    );
  }
  if (auth === "out") return <LoginForm onSuccess={() => setAuth("in")} />;
  return <ControlPanel onLogout={() => setAuth("out")} />;
}
