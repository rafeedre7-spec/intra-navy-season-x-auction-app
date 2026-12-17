"use client";

import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, XCircle } from "lucide-react";
import { useCallback, useState } from "react";
import { cn } from "@/lib/format";

export interface Toast {
  id: number;
  kind: "ok" | "err";
  text: string;
}

export type Notify = (kind: Toast["kind"], text: string) => void;

export function useToasts() {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const notify: Notify = useCallback((kind, text) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, kind, text }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === "err" ? 6000 : 3000);
  }, []);
  return { toasts, notify };
}

export function Toasts({ toasts }: { toasts: Toast[] }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-24 z-[60] sm:bottom-4 flex flex-col items-center gap-2 px-4">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            className={cn(
              "pointer-events-auto flex max-w-md items-start gap-2 rounded-lg border px-4 py-2.5 text-sm shadow-xl backdrop-blur",
              t.kind === "ok" ? "border-live/50 bg-navy-900/95 text-green-100" : "border-danger/60 bg-navy-900/95 text-rose-100",
            )}
            role="status"
          >
            {t.kind === "ok" ? <CheckCircle2 size={18} className="shrink-0 text-live" /> : <XCircle size={18} className="shrink-0 text-danger" />}
            {t.text}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
