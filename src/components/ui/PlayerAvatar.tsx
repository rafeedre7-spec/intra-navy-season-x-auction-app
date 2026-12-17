/* eslint-disable @next/next/no-img-element -- photos come from Supabase Storage, already compressed */
import { initials } from "@/lib/format";
import { cn } from "@/lib/format";

interface Props {
  name: string;
  photoUrl: string | null | undefined;
  size?: number;
  className?: string;
  rounded?: "full" | "lg";
  ring?: string;
}

/** Player photo, or a crisp initials-on-silhouette avatar when no photo is uploaded. */
export function PlayerAvatar({ name, photoUrl, size = 40, className, rounded = "full", ring }: Props) {
  const radius = rounded === "full" ? "rounded-full" : "rounded-xl";
  const style = { width: size, height: size, boxShadow: ring ? `0 0 0 2px ${ring}` : undefined };
  if (photoUrl) {
    return (
      <img
        src={photoUrl}
        alt={name}
        width={size}
        height={size}
        loading="lazy"
        className={cn("shrink-0 object-cover bg-navy-800", radius, className)}
        style={style}
      />
    );
  }
  return (
    <div
      className={cn("relative shrink-0 overflow-hidden bg-gradient-to-b from-navy-700 to-navy-900", radius, className)}
      style={style}
      aria-label={name}
      role="img"
    >
      <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full" aria-hidden>
        <circle cx="50" cy="38" r="18" fill="#2a4268" />
        <path d="M14 100c2-22 17-34 36-34s34 12 36 34z" fill="#2a4268" />
      </svg>
      <span
        className="display absolute inset-0 flex items-center justify-center font-bold text-steel-200"
        style={{ fontSize: Math.max(10, size * 0.34) }}
      >
        {initials(name)}
      </span>
    </div>
  );
}
