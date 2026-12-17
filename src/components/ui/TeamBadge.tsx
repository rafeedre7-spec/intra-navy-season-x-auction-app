import type { Team } from "@/lib/types";

interface Props {
  team: Pick<Team, "short_code" | "color" | "name"> | null | undefined;
  size?: number;
  className?: string;
}

/** SVG shield emblem with the team's monogram — no external images. */
export function TeamBadge({ team, size = 36, className }: Props) {
  if (!team) return null;
  const id = `g-${team.short_code}`;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      role="img"
      aria-label={`${team.name} emblem`}
      className={className}
    >
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={team.color} stopOpacity="0.95" />
          <stop offset="100%" stopColor={team.color} stopOpacity="0.55" />
        </linearGradient>
      </defs>
      <path
        d="M24 3 42 9.5v12.2C42 33.4 34.6 41.4 24 45 13.4 41.4 6 33.4 6 21.7V9.5z"
        fill="#0b1a33"
        stroke={`url(#${id})`}
        strokeWidth="2.5"
      />
      <path d="M24 7.5 38 12.6v9.1C38 31 32.3 37.6 24 40.6 15.7 37.6 10 31 10 21.7v-9.1z" fill={`url(#${id})`} opacity="0.22" />
      {/* anchor stroke motif */}
      <path d="M14 32c3 3.4 6.4 5 10 5s7-1.6 10-5" fill="none" stroke={team.color} strokeWidth="1.6" strokeLinecap="round" opacity="0.7" />
      <text
        x="24"
        y="27"
        textAnchor="middle"
        fontFamily="var(--font-barlow), Arial Narrow, Arial, sans-serif"
        fontWeight="800"
        fontSize="15"
        letterSpacing="0.5"
        fill="#f8fafc"
      >
        {team.short_code}
      </text>
    </svg>
  );
}
