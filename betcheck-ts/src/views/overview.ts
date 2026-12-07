// The Overview page: hero, stat cards, points chart, next reward, recent bets.
import { User } from "../types";
import { REWARDS, START_POINTS } from "../store";
import { esc, icon, plural, pts } from "../helpers";
import { myBets } from "../state";
import { curveFrom, netOf, streaks } from "../stats";
import { MONEY_HERO } from "./moneyHero";
import { renderBetTable } from "./bets";

// Draws the Overview page. First works out all the numbers, then returns the page as HTML.
export function renderOverview(user: User): string {
  const bets = myBets();
  const settled = bets.filter((b) => b.status !== "open"); // bets that have a result
  const wins = bets.filter((b) => b.status === "won").length;
  const losses = bets.filter((b) => b.status === "lost").length;
  const net = settled.reduce((sum, b) => sum + netOf(b), 0); // total points won minus lost
  const winRate = wins + losses ? Math.round((wins / (wins + losses)) * 100) : 0; // 0 if nothing settled yet
  const { current, best } = streaks(bets);
  const curve = curveFrom(settled.map(netOf)); // SVG paths for the points chart
  const netClass = net >= 0 ? "positive" : "negative"; // green or red text
  // The cheapest reward the user cannot afford yet, and how far along they are (0-100%).
  const nextReward = REWARDS.find((r) => r.cost > user.points);
  const progress = nextReward ? Math.min(100, Math.round((user.points / nextReward.cost) * 100)) : 100;

  // Page sections, top to bottom: hero (text + floating money), four stat cards,
  // points chart and next reward, then the six most recent bets.

  return `
  <section class="hero-panel">
    <div class="hero-copy">
      <div class="eyebrow"><span></span> PLAY FOR POINTS. WIN REWARDS.</div>
      <h1>Pick it.<br><em>Earn it.</em></h1>
      <p>Bet points on live games, track every pick, and trade your points for jerseys, game tickets, and more. Points are for fun and can't be cashed out.</p>
      <div class="hero-actions">
        <button class="primary-button" type="button" data-nav="live">${icon("live")} Place a bet</button>
        <button class="ghost-button" type="button" data-nav="rewards">${icon("gift")} Rewards</button>
      </div>
      <div class="connected-note"><b>${user.points} points</b><span>${plural(bets.length, "bet")} placed</span></div>
    </div>
    ${MONEY_HERO}
  </section>

  <section class="stat-grid">
    <article>
      <div class="stat-head"><span>NET POINTS</span><small>SETTLED</small></div>
      <strong class="${netClass}">${pts(net)}</strong>
      <p>${plural(settled.length, "settled bet")}</p>
    </article>
    <article>
      <div class="stat-head"><span>WIN RATE</span><small>${wins + losses} settled</small></div>
      <strong>${winRate}%</strong>
      <div class="mini-progress"><i style="width:${winRate}%"></i></div>
      <p>${plural(wins, "win")} · ${plural(losses, "loss")}</p>
    </article>
    <article>
      <div class="stat-head"><span>BETCHECK POINTS</span><small class="rank">${user.points >= START_POINTS ? "IN THE GREEN" : "SPEND WISELY"}</small></div>
      <strong>${user.points} <sup>PTS</sup></strong>
      <p>${plural(user.redemptions.length, "reward")} redeemed</p>
    </article>
    <article>
      <div class="stat-head"><span>BEST STREAK</span><small>PERSONAL BEST</small></div>
      <strong>${best} <sup>WINS</sup></strong>
      <p>Current streak: ${current}</p>
    </article>
  </section>

  <section class="dashboard-grid">
    <article class="panel performance-panel">
      <div class="panel-title"><div><span class="eyebrow"><span></span> PERFORMANCE</span><h2>Your points curve</h2></div></div>
      <div class="chart-wrap">
        <div class="chart-value"><span>Net points, settled bets</span><strong class="${netClass}">${pts(net)}</strong></div>
        <div class="chart-lines"><i></i><i></i><i></i><i></i></div>
        <svg preserveAspectRatio="none" viewBox="0 0 560 165">
          <defs><linearGradient id="area" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#b6ff31" stop-opacity=".28"/><stop offset="1" stop-color="#b6ff31" stop-opacity="0"/></linearGradient></defs>
          <path d="${curve.area}" fill="url(#area)"/>
          <path d="${curve.line}" fill="none" stroke="#b6ff31" stroke-linecap="round" stroke-width="3"/>
        </svg>
        <div class="chart-labels"><span>START</span><span>NOW</span></div>
      </div>
    </article>

    <article class="panel weekly-panel">
      <div class="panel-title"><div><span class="eyebrow"><span></span> NEXT REWARD</span><h2>${nextReward ? esc(nextReward.name) : "All unlocked"}</h2></div></div>
      <div class="week-score"><strong>${nextReward ? `${user.points} / ${nextReward.cost}` : `${user.points}`}</strong><span>${nextReward ? "points" : "points to spend"}</span></div>
      <div class="mini-progress"><i style="width:${progress}%"></i></div>
      <p class="muted small">${nextReward ? esc(nextReward.blurb) : "You've unlocked every reward. Pick one on the Rewards page."}</p>
      <button type="button" class="text-button" data-nav="rewards">See all rewards ${icon("arrow", 15)}</button>
    </article>
  </section>

  <section class="panel recent-panel">
    <div class="panel-title"><div><span class="eyebrow"><span></span> RECENT ACTIVITY</span><h2>Your latest bets</h2></div><button type="button" class="text-button" data-nav="bets">View all ${icon("arrow", 15)}</button></div>
    ${renderBetTable(bets.slice(-6).reverse())}
  </section>`;
}
