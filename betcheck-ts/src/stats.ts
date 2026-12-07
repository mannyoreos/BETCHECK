// Numbers for the dashboard: win streaks, net points, and the points chart.
import { Bet } from "./types";

// Counts winning streaks, going through the bets in the order they were placed.
// current = wins in a row right now, best = the longest run of wins ever.
export function streaks(bets: Bet[]): { current: number; best: number } {
  let run = 0; // wins in a row so far
  let best = 0; // longest run seen
  for (const b of bets) {
    if (b.status === "open") continue; // no result yet: skip it
    if (b.status === "won") {
      run++;
      best = Math.max(best, run);
    } else {
      run = 0; // a loss ends the streak
    }
  }
  return { current: run, best };
}

// Net points for one bet: a win returns stake x odds (so profit is payout minus stake); a loss costs the stake.
export function netOf(b: Bet): number {
  if (b.status === "won") return b.payout - b.stake;
  if (b.status === "lost") return -b.stake;
  return 0; // open bets have not won or lost anything yet
}

// Running total of net points, one point per settled bet, for the chart.
// Takes each bet's net points and returns two SVG paths: the line, and the shaded area under it.
export function curveFrom(values: number[]): { line: string; area: string } {
  // Build the running total, starting from 0. E.g. [+20, -10] becomes [0, 20, 10].
  const series = [0];
  let running = 0;
  for (const v of values) {
    running += v;
    series.push(running);
  }
  // With no bets, draw a flat line so the chart is not empty.
  const pts = series.length > 1 ? series : [0, 0];
  // Lowest and highest values, used to stretch the line to fill the chart's height.
  const min = Math.min(...pts);
  const max = Math.max(...pts);
  const span = max - min || 1; // avoid dividing by 0 when every value is the same
  // Chart size in SVG units (matches the viewBox in overview.ts). top/bottom keep a small margin.
  const w = 560;
  const h = 165;
  const top = 10;
  const bottom = 150;
  // Turn each value into an [x, y] point. x spreads evenly across the width;
  // y is flipped because in SVG, 0 is the top of the chart.
  const coords = pts.map((v, i) => [(i * w) / (pts.length - 1), bottom - ((v - min) / span) * (bottom - top)]);
  // "M x y L x y L ..." is SVG for: move to the first point, then draw lines to the rest.
  const line = "M " + coords.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(" L ");
  // The area is the same line, then down to the bottom-right corner, across to bottom-left, and closed (Z).
  return { line, area: `${line} L ${w} ${h} L 0 ${h} Z` };
}
