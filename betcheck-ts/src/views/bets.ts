// The My bets page, and the bet table reused on Overview.
import { Bet, User } from "../types";
import { esc, plural, pts, shortDate } from "../helpers";
import { gameById, myBets } from "../state";
import { netOf } from "../stats";

// A table of bets: game, pick, date, odds, stake and result. Used here and on Overview.
export function renderBetTable(bets: Bet[]): string {
  if (!bets.length) return `<p class="muted">No bets yet. Place one from Live &amp; Trading.</p>`;
  // Build one row of HTML per bet, then join them together.
  const rows = bets.map((b) => {
    const game = gameById(b.gameId);
    const net = netOf(b);
    // The last column: "Open", or the points won (green) or lost (red).
    const result =
      b.status === "open" ? `<span class="muted">Open</span>`
      : b.status === "won" ? `<strong class="positive">${pts(net)}<small>Won</small></strong>`
      : `<strong class="negative">${pts(net)}<small>Lost</small></strong>`;
    return `<div class="table-row">
      <span><i class="sport-dot"></i>${game ? `${esc(game.sport)} · ${esc(game.home)} vs ${esc(game.away)}` : "Unknown game"}</span>
      <b>${esc(b.label)}</b>
      <span>${shortDate(b.placedAt)}</span>
      <span>${b.odds}x</span>
      <span>${b.stake} pts</span>
      ${result}
    </div>`;
  }).join("");
  return `<div class="bet-table">
    <div class="table-head"><span>GAME</span><span>PICK</span><span>DATE</span><span>ODDS</span><span>STAKE</span><span>RESULT</span></div>
    ${rows}
  </div>`;
}

// The My bets page: four stat cards on top, then every bet (newest first).
export function renderBetsPage(user: User): string {
  const bets = myBets();
  const open = bets.filter((b) => b.status === "open"); // still waiting for a result
  const settled = bets.filter((b) => b.status !== "open"); // won or lost
  const wins = bets.filter((b) => b.status === "won").length;
  const net = settled.reduce((sum, b) => sum + netOf(b), 0); // total points won minus lost
  const atRisk = open.reduce((sum, b) => sum + b.stake, 0); // points tied up in open bets
  const winRate = settled.length ? Math.round((wins / settled.length) * 100) : 0; // 0 if nothing settled yet
  return `
  <div class="page-heading">
    <span class="eyebrow"><span></span> TRACK YOUR BETS</span>
    <h1>Every pick. <em>Every point.</em></h1>
    <p>Your in-app bets with points won and lost. Points you bet are held until the market settles.</p>
  </div>
  <section class="stat-grid">
    <article><div class="stat-head"><span>POINTS BALANCE</span><small>AVAILABLE</small></div><strong>${user.points} <sup>PTS</sup></strong><p>Spend on rewards or stickers</p></article>
    <article><div class="stat-head"><span>NET POINTS</span><small>SETTLED</small></div><strong class="${net >= 0 ? "positive" : "negative"}">${pts(net)}</strong><p>${plural(settled.length, "settled bet")}</p></article>
    <article><div class="stat-head"><span>WIN RATE</span><small>${settled.length} settled</small></div><strong>${winRate}%</strong><div class="mini-progress"><i style="width:${winRate}%"></i></div><p>${plural(wins, "win")}</p></article>
    <article><div class="stat-head"><span>OPEN BETS</span><small>HELD</small></div><strong>${atRisk} <sup>PTS</sup></strong><p>${plural(open.length, "open bet")}</p></article>
  </section>
  <section class="panel recent-panel">
    <div class="panel-title"><div><span class="eyebrow"><span></span> HISTORY</span><h2>All your bets</h2></div></div>
    ${renderBetTable(bets.slice().reverse())}
  </section>`;
}
