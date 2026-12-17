"use client";

import { useEffect, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { loadSoundPreference, onSoundChange, setSoundEnabled, unlockOnGesture } from "@/lib/sounds";
import { cn } from "@/lib/format";

/** Speaker button. Browsers need one tap before any sound can play. */
export function SoundToggle({ className }: { className?: string }) {
  const [on, setOn] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read device preference after mount
    setOn(loadSoundPreference());
    const off = onSoundChange(setOn);
    const unlock = unlockOnGesture();
    return () => {
      off();
      unlock();
    };
  }, []);

  return (
    <button
      type="button"
      onClick={() => void setSoundEnabled(!on)}
      className={cn("btn px-2.5", on ? "border-cyan-accent/50 text-cyan-accent" : "btn-ghost text-steel-300", className)}
      aria-pressed={on}
      title={on ? "Sound on — tap to mute" : "Tap to turn on sound effects"}
    >
      {on ? <Volume2 size={16} /> : <VolumeX size={16} />}
      <span className="hidden text-xs md:inline">{on ? "Sound on" : "Sound off"}</span>
    </button>
  );
}
