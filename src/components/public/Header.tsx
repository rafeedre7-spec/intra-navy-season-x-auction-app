import Link from "next/link";
import { Lock, MonitorPlay } from "lucide-react";
import type { ConnectionStatus } from "@/hooks/useAuctionData";
import { LiveIndicator } from "@/components/ui/LiveIndicator";

export function Logo({ compact }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <svg width={compact ? 34 : 42} height={compact ? 34 : 42} viewBox="0 0 64 64" aria-hidden>
        <path d="M32 4l24 9v17c0 15.5-10 26.4-24 31C18 56.4 8 45.5 8 30V13z" fill="#0b1a33" stroke="#22d3ee" strokeWidth="3" />
        <path d="M32 16v30M22 24h20M20 38c3 5 7.5 8 12 8s9-3 12-8" stroke="#fbbf24" strokeWidth="3" fill="none" strokeLinecap="round" />
        <circle cx="32" cy="16" r="3.5" fill="none" stroke="#fbbf24" strokeWidth="2.5" />
      </svg>
      <div className="leading-none">
        <div className="display text-[11px] font-semibold uppercase tracking-[0.32em] text-cyan-accent">Live Player Auction</div>
        <div className={`display whitespace-nowrap font-extrabold uppercase tracking-wide text-white ${compact ? "text-xl" : "text-xl min-[400px]:text-2xl sm:text-3xl"}`}>
          Intra Navy <span className="text-gold-accent">Season X</span>
        </div>
      </div>
    </div>
  );
}

export function Header({ status }: { status: ConnectionStatus }) {
  return (
    <header className="sticky top-0 z-30 border-b border-steel-600/30 bg-abyss/80 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-2 px-3 py-3 sm:gap-3 sm:px-6">
        <Link href="/" aria-label="Home" className="min-w-0">
          <Logo />
        </Link>
        <div className="flex items-center gap-2">
          <LiveIndicator status={status} />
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
