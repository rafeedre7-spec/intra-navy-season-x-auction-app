/* eslint-disable @next/next/no-img-element -- small static crest images, already optimised */
import type { Team } from "@/lib/types";
import { teamFill } from "@/lib/brand";

interface Props {
  team: Pick<Team, "short_code" | "color" | "name" | "fill" | "dark" | "logo"> | null | undefined;
  size?: number;
  className?: string;
}

/** Team crest (official logo), with an SVG monogram shield as fallback for unknown teams. */
export function TeamBadge({ team, size = 36, className }: Props) {
  if (!team) return null;
  if (team.logo) {
    const ring = team.dark ? "rgba(226,232,240,0.55)" : teamFill(team);
    return (
      <img
        src={team.logo}
        alt={`${team.name} crest`}
        width={size}
        height={size}
        loading="lazy"
        decoding="async"
        className={`inline-block shrink-0 rounded-[22%] bg-black object-cover ${className ?? ""}`}
        style={{ width: size, height: size, boxShadow: `0 0 0 ${size >= 28 ? 1.5 : 1}px ${ring}` }}
      />
    );
  }
  const color = teamFill(team);
  const id = `g-${team.short_code}`;
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" role="img" aria-label={`${team.name} emblem`} className={className}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.95" />
          <stop offset="100%" stopColor={color} stopOpacity="0.55" />
        </linearGradient>
      </defs>
      <path d="M24 3 42 9.5v12.2C42 33.4 34.6 41.4 24 45 13.4 41.4 6 33.4 6 21.7V9.5z" fill="#0b1a33" stroke={`url(#${id})`} strokeWidth="2.5" />
      <text x="24" y="28" textAnchor="middle" fontFamily="Arial Narrow, Arial, sans-serif" fontWeight="800" fontSize="15" fill="#f8fafc">
        {team.short_code}
      </text>
    </svg>
  );
}
