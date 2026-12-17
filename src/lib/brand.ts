import type { Team } from "./types";

/**
 * Official team branding. Keyed by team name so it works even if the database colours differ.
 *  - fill: the team's colour for bars, borders and swatches (Tiger Sharks = black, Thunder Fleet = white)
 *  - ink:  readable text colour on the dark-navy UI (pure black text would be invisible)
 *  - confetti: celebration palette (from the crest artwork)
 */
interface Brand {
  slug: string;
  fill: string;
  ink: string;
  confetti: string[];
}

export const TEAM_BRAND: Record<string, Brand> = {
  "Tiger Sharks": { slug: "tiger-sharks", fill: "#050505", ink: "#a7b0bf", confetti: ["#050505", "#9ca3af", "#d4a64a", "#e5e7eb"] },
  "Sea Wolves": { slug: "sea-wolves", fill: "#16a34a", ink: "#4ade80", confetti: ["#16a34a", "#4ade80", "#f5f5f4", "#d4a64a"] },
  "Sea Raptors": { slug: "sea-raptors", fill: "#dc2626", ink: "#f87171", confetti: ["#dc2626", "#f87171", "#f5f5f4", "#7f1d1d"] },
  "Royal Armada": { slug: "royal-armada", fill: "#2563eb", ink: "#60a5fa", confetti: ["#2563eb", "#60a5fa", "#d4a64a", "#e0e7ff"] },
  "Thunder Fleet": { slug: "thunder-fleet", fill: "#f8fafc", ink: "#ffffff", confetti: ["#ffffff", "#facc15", "#3b82f6", "#cbd5e1"] },
};

export const TOURNAMENT_LOGO = "/brand/tournament-logo.webp";
export const ORGANIZER_LOGO = "/brand/organizer-logo.webp";
export const ORGANIZER_NAME = "Navy Football Association";
export const BANNER = "/brand/banner.webp";

function isDark(hex: string): boolean {
  const n = parseInt(hex.replace("#", ""), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 60;
}

/** Adds fill / logo / readable text colour. `color` becomes the readable ink. */
export function brandTeam(t: Team): Team {
  const b = TEAM_BRAND[t.name];
  if (!b) return { ...t, fill: t.color, dark: isDark(t.color), logo: null, confetti: [t.color, "#ffffff", "#fbbf24"] };
  return { ...t, color: b.ink, fill: b.fill, dark: isDark(b.fill), logo: `/brand/teams/${b.slug}.webp`, confetti: b.confetti };
}

export function teamFill(t: Pick<Team, "color" | "fill">): string {
  return t.fill ?? t.color;
}

/** Style for a solid team-colour bar/swatch; dark fills get a light outline so they stay visible. */
export function fillStyle(t: Pick<Team, "color" | "fill" | "dark">): React.CSSProperties {
  return {
    background: teamFill(t),
    boxShadow: t.dark ? "inset 0 0 0 1px rgba(226,232,240,0.55)" : undefined,
  };
}

/** Top accent border for team cards. */
export function accentBorder(t: Pick<Team, "color" | "fill" | "dark">): React.CSSProperties {
  return t.dark
    ? { borderTop: "3px solid #050505", boxShadow: "inset 0 1px 0 0 rgba(226,232,240,0.35)" }
    : { borderTop: `3px solid ${teamFill(t)}` };
}
