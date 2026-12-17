/**
 * Bid increment ladder (1-2-5 scaling):
 *   500→1,000 (+100) · 1,000→2,000 (+200) · 2,000→5,000 (+500) · 5,000→10,000 (+1,000)
 *   10,000→20,000 (+2,000) · 20,000→50,000 (+5,000) · 50,000→100,000 (+10,000)
 * Above 100,000 it continues in +10,000 steps (only relevant if purses are raised).
 */
const SEGMENTS: Array<[from: number, to: number, step: number]> = [
  [500, 1000, 100],
  [1000, 2000, 200],
  [2000, 5000, 500],
  [5000, 10000, 1000],
  [10000, 20000, 2000],
  [20000, 50000, 5000],
  [50000, 100000, 10000],
];

export function buildLadder(max = 100000): number[] {
  const ticks = new Set<number>();
  for (const [from, to, step] of SEGMENTS) {
    for (let v = from; v <= to; v += step) ticks.add(v);
  }
  for (let v = 110000; v <= max; v += 10000) ticks.add(v);
  return [...ticks].filter((v) => v <= Math.max(max, 100000)).sort((a, b) => a - b);
}

export const LADDER = buildLadder();

export function isOnLadder(value: number, ladder = LADDER): boolean {
  return ladder.includes(value);
}

/** Next valid tick strictly above `current`. Off-ladder values jump to the next tick. */
export function nextBid(current: number, ladder = LADDER): number {
  const next = ladder.find((t) => t > current);
  return next ?? current;
}

/** Previous tick strictly below `current`, never below the player's base price. */
export function prevBid(current: number, basePrice: number, ladder = LADDER): number {
  if (current <= basePrice) return basePrice;
  const below = [...ladder].reverse().find((t) => t < current);
  if (below === undefined || below < basePrice) return basePrice;
  return below;
}

/** Prices offered in the quick-select list for a player: base price + every tick above it. */
export function ladderFrom(basePrice: number, maxPrice: number, ladder = LADDER): number[] {
  const list = ladder.filter((t) => t > basePrice && t <= maxPrice);
  return basePrice <= maxPrice ? [basePrice, ...list] : list;
}
