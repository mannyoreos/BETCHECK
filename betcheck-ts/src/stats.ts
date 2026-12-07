// Numbers for the dashboard: win streaks, net points, and the points chart.
import { Bet } from "./types";

export function streaks(bets: Bet[]): { current: number; best: number } {
  let run = 0;
  let best = 0;
  for (const b of bets) {
    if (b.status === "open") continue;
    if (b.status === "won") {
      run++;
      best = Math.max(best, run);
    } else {
      run = 0;
    }
  }
  return { current: run, best };
}

// Net points for one bet: a win returns stake x odds (so profit is payout minus stake); a loss costs the stake.
export function netOf(b: Bet): number {
  if (b.status === "won") return b.payout - b.stake;
  if (b.status === "lost") return -b.stake;
  return 0;
}

// Running total of net points, one point per settled bet, for the chart.
export function curveFrom(values: number[]): { line: string; area: string } {
  const series = [0];
  let running = 0;
  for (const v of values) {
    running += v;
    series.push(running);
  }
  const pts = series.length > 1 ? series : [0, 0];
  const min = Math.min(...pts);
  const max = Math.max(...pts);
  const span = max - min || 1;
  const w = 560;
  const h = 165;
  const top = 10;
  const bottom = 150;
  const coords = pts.map((v, i) => [(i * w) / (pts.length - 1), bottom - ((v - min) / span) * (bottom - top)]);
  const line = "M " + coords.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(" L ");
  return { line, area: `${line} L ${w} ${h} L 0 ${h} Z` };
}
