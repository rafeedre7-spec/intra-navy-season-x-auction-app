import type { Metadata } from "next";
import { StageView } from "@/components/public/StageView";

export const metadata: Metadata = { title: "Stage Mode — Intra Navy Season X" };

export default function StagePage() {
  return <StageView />;
}
