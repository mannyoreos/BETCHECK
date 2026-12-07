// The Rewards page: reward cards and redemption history.
import { User } from "../types";
import { REWARDS } from "../store";
import { esc, shortDate } from "../helpers";

// The Rewards page: a card per reward, then a table of rewards already redeemed.
export function renderRewards(user: User): string {
  // One card per reward. Affordable ones get a lime "Redeem" button; others a disabled "Locked" button.
  const cards = REWARDS.map((r) => {
    const canAfford = user.points >= r.cost;
    return `<article class="panel reward-card">
      <span class="eyebrow"><span></span> REWARD</span>
      <h2>${esc(r.name)}</h2>
      <p class="muted">${esc(r.blurb)}</p>
      <div class="reward-foot">
        <strong class="reward-cost">${r.cost} pts</strong>
        <button type="button" class="${canAfford ? "primary-button" : "ghost-button"}" data-action="redeem" data-id="${r.id}" ${canAfford ? "" : "disabled"}>${canAfford ? "Redeem" : "Locked"}</button>
      </div>
    </article>`;
  }).join("");
  // Redeemed rewards, newest first. slice() makes a copy so reverse() does not change the saved list.
  const history = user.redemptions.slice().reverse();
  return `
  <div class="page-heading">
    <span class="eyebrow"><span></span> REWARDS</span>
    <h1>Spend points. <em>Get gear.</em></h1>
    <p>You have ${user.points} points. Points are for fun and can't be cashed out.</p>
  </div>
  <section class="reward-grid">${cards}</section>
  <section class="panel recent-panel">
    <div class="panel-title"><div><span class="eyebrow"><span></span> REDEEMED</span><h2>Your rewards</h2></div></div>
    ${history.length
      ? `<div class="bet-table"><div class="table-head"><span>REWARD</span><span>COST</span><span>DATE</span></div>${history.map((r) => `<div class="table-row"><b>${esc(r.item)}</b><span>${r.cost} pts</span><span>${shortDate(r.at)}</span></div>`).join("")}</div>`
      : `<p class="muted">Nothing redeemed yet.</p>`}
  </section>`;
}
