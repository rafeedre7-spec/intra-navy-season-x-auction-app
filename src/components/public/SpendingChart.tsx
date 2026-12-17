"use client";

import { Bar, BarChart, Cell, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Team } from "@/lib/types";
import { pts } from "@/lib/format";

/** Horizontal stacked bar: spent (team colour) vs remaining (steel) per team. */
export function SpendingChart({ teams, height = 260 }: { teams: Team[]; height?: number }) {
  const data = teams.map((t) => ({
    name: t.name,
    Spent: t.budget_spent,
    Remaining: t.budget_remaining,
    color: t.fill ?? t.color,
    dark: Boolean(t.dark),
  }));
  const max = Math.max(1, ...teams.map((t) => t.purse));

  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 16, bottom: 4, left: 8 }} barCategoryGap={10}>
          <CartesianGrid horizontal={false} stroke="rgba(107,128,163,0.15)" />
          <XAxis
            type="number"
            domain={[0, max]}
            tickFormatter={(v: number) => (v >= 1000 ? `${v / 1000}k` : String(v))}
            stroke="#6b80a3"
            fontSize={11}
          />
          <YAxis type="category" dataKey="name" width={96} stroke="#9fb0cc" fontSize={12} tickLine={false} />
          <Tooltip
            cursor={{ fill: "rgba(34,211,238,0.06)" }}
            contentStyle={{ background: "#0b1a33", border: "1px solid #2a4268", borderRadius: 10, color: "#e6edf7" }}
            formatter={(value, name) => [pts(Number(value)), String(name)]}
          />
          <Legend wrapperStyle={{ fontSize: 12, color: "#9fb0cc" }} />
          <Bar dataKey="Spent" name="Spent (team colour)" stackId="a" fill="#cbd5e1" animationDuration={600}>
            {data.map((d) => (
              <Cell key={d.name} fill={d.color} stroke={d.dark ? "rgba(226,232,240,0.6)" : undefined} strokeWidth={d.dark ? 1 : 0} />
            ))}
          </Bar>
          <Bar dataKey="Remaining" stackId="a" fill="#2a4268" radius={[0, 4, 4, 0]} animationDuration={600} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
