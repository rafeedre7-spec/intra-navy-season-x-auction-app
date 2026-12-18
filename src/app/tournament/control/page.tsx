import type { Metadata } from "next";
import { ControlApp } from "@/components/tournament/control/ControlApp";

export const metadata: Metadata = {
  title: "Match Control — Intra Navy Season X",
  robots: { index: false, follow: false },
};

export default function MatchControlPage() {
  return <ControlApp />;
}
