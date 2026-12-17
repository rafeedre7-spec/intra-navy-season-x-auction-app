/* eslint-disable @next/next/no-img-element -- static brand logo */
import Link from "next/link";
import { Lock, MonitorPlay } from "lucide-react";
import type { ConnectionStatus } from "@/hooks/useAuctionData";
import { LiveIndicator } from "@/components/ui/LiveIndicator";
import { ViewerCount } from "@/components/ui/ViewerCount";
import { SoundToggle } from "@/components/ui/SoundToggle";
import { TOURNAMENT_LOGO } from "@/lib/brand";

export function Logo({ compact, textFrom }: { compact?: boolean; textFrom?: "sm" }) {
  return (
    <div className="flex items-center gap-3">
      <img
        src={TOURNAMENT_LOGO}
        alt="Intra Navy Season X logo"
        width={compact ? 38 : 48}
        height={compact ? 38 : 48}
        className="shrink-0 rounded-lg"
        style={{ width: compact ? 38 : 48, height: compact ? 38 : 48 }}
      />
      <div className={textFrom === "sm" ? "hidden leading-none sm:block" : "leading-none"}>
        <div className="display text-[11px] font-semibold uppercase tracking-[0.32em] text-cyan-accent">Live Player Auction</div>
        <div className={`display whitespace-nowrap font-extrabold uppercase tracking-wide text-white ${compact ? "text-xl" : "text-xl min-[400px]:text-2xl sm:text-3xl"}`}>
          Intra Navy <span className="text-gold-accent">Season X</span>
        </div>
      </div>
    </div>
  );
}

export function Header({ status, viewers }: { status: ConnectionStatus; viewers: number | null }) {
  return (
    <header className="sticky top-0 z-30 border-b border-steel-600/30 bg-abyss/80 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-2 px-3 py-3 sm:gap-3 sm:px-6">
        <Link href="/" aria-label="Home" className="min-w-0">
          <Logo textFrom="sm" />
        </Link>
        <div className="flex items-center gap-2">
          <LiveIndicator status={status} />
          <ViewerCount count={viewers} />
          <SoundToggle />
          <Link href="/stage" className="btn hidden sm:inline-flex" title="Open Stage / Big Screen mode">
            <MonitorPlay size={16} /> Stage Mode
          </Link>
          <Link href="/admin" className="btn btn-ghost px-2.5 text-steel-400" title="Admin">
            <Lock size={15} />
            <span className="hidden text-xs md:inline">Admin</span>
          </Link>
        </div>
      </div>
    </header>
  );
}
