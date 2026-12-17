"use client";

import Link from "next/link";
import { useState } from "react";
import { ExternalLink, FileSpreadsheet, Gavel, LogOut, MonitorPlay, Settings, Undo2, Users } from "lucide-react";
import { useAuctionData, useAuctionStats } from "@/hooks/useAuctionData";
import { Logo } from "@/components/public/Header";
import { LiveIndicator } from "@/components/ui/LiveIndicator";
import { SetupNotice } from "@/components/public/SetupNotice";
import { cn } from "@/lib/format";
import { AuctionControl } from "./AuctionControl";
import { PlayerManager } from "./PlayerManager";
import { ImportPanel } from "./ImportPanel";
import { SalesManager } from "./SalesManager";
import { SettingsPanel } from "./SettingsPanel";
import { Toasts, useToasts } from "./Toasts";

const TABS = [
  { id: "control", label: "Auction Control", icon: Gavel },
  { id: "players", label: "Players", icon: Users },
  { id: "import", label: "Excel Import", icon: FileSpreadsheet },
  { id: "sales", label: "Sales & Undo", icon: Undo2 },
  { id: "settings", label: "Export & Reset", icon: Settings },
] as const;

type TabId = (typeof TABS)[number]["id"];

export function AdminPanel({ onLogout }: { onLogout: () => void }) {
  const data = useAuctionData();
  const stats = useAuctionStats(data);
  const [tab, setTab] = useState<TabId>("control");
  const { toasts, notify } = useToasts();

  async function logout() {
    await fetch("/api/admin/logout", { method: "POST", credentials: "same-origin" });
    onLogout();
  }

  return (
    <div className="min-h-screen pb-20">
      <header className="sticky top-0 z-30 border-b border-steel-600/30 bg-abyss/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-2 px-3 py-2.5 sm:px-6">
          <div className="flex items-center gap-3">
            <Logo compact />
            <span className="chip border-gold-accent/60 text-amber-200">Admin</span>
          </div>
          <div className="flex items-center gap-2">
            <LiveIndicator status={data.status} />
            <Link href="/" target="_blank" className="btn btn-ghost px-2.5" title="Open public board">
              <ExternalLink size={15} /> <span className="hidden text-xs sm:inline">Public</span>
            </Link>
            <Link href="/stage" target="_blank" className="btn btn-ghost px-2.5" title="Open stage mode">
              <MonitorPlay size={15} /> <span className="hidden text-xs sm:inline">Stage</span>
            </Link>
            <button className="btn btn-ghost px-2.5" onClick={logout} title="Log out">
              <LogOut size={15} /> <span className="hidden text-xs sm:inline">Log out</span>
            </button>
          </div>
        </div>
        <nav className="scroll-thin mx-auto flex max-w-[1400px] gap-1 overflow-x-auto px-3 pb-2 sm:px-6">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={cn(
                "flex shrink-0 items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-semibold transition-colors",
                tab === t.id ? "bg-cyan-accent/15 text-cyan-accent" : "text-steel-300 hover:bg-navy-800 hover:text-white",
              )}
            >
              <t.icon size={15} /> {t.label}
            </button>
          ))}
        </nav>
      </header>

      <main className="mx-auto max-w-[1400px] px-3 pt-4 sm:px-6">
        {data.status === "unconfigured" && <SetupNotice />}
        {data.error && (
          <div className="mb-4 rounded-lg border border-danger/50 bg-danger/10 px-4 py-3 text-sm text-rose-200">
            Could not load data: {data.error}
          </div>
        )}
        {tab === "control" && <AuctionControl data={data} stats={stats} notify={notify} />}
        {tab === "players" && <PlayerManager data={data} stats={stats} notify={notify} />}
        {tab === "import" && <ImportPanel data={data} notify={notify} onDone={() => setTab("players")} />}
        {tab === "sales" && <SalesManager data={data} stats={stats} notify={notify} />}
        {tab === "settings" && <SettingsPanel data={data} stats={stats} notify={notify} />}
      </main>
      <Toasts toasts={toasts} />
    </div>
  );
}
