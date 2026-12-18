import type { Metadata } from "next";
import { TournamentDashboard } from "@/components/tournament/TournamentDashboard";

export const metadata: Metadata = {
  title: "Match Centre — Intra Navy Season X",
  description: "Live scores, fixtures, points table, squads and player tiers for Intra Navy Season X.",
};

export default function TournamentPage() {
  return <TournamentDashboard />;
}
