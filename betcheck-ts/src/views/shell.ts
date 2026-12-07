// The parts around every page: top bar and footer.
import { User } from "../types";
import { esc, icon, initials } from "../helpers";
import { View, ui } from "../state";

// The bar across the top: logo, page buttons, points balance and profile badge.
export function renderTopbar(user: User): string {
  // Makes one page button. data-nav tells main.ts which page to switch to;
  // the button for the page you are on gets the "active" class so it is highlighted.
  const navButton = (target: View, iconName: string, label: string): string =>
    `<button type="button" data-nav="${target}" class="${target === ui.view ? "active" : ""}">${icon(iconName)} ${label}</button>`;
  return `
  <header class="topbar">
    <button class="brand" type="button" data-nav="overview"><span class="brand-mark">B</span><span>BET<em>CHECK</em></span></button>
    <nav aria-label="Primary">
      ${navButton("overview", "grid", "Overview")}
      ${navButton("live", "live", "Live &amp; Trading")}
      ${navButton("bets", "list", "My bets")}
      ${navButton("rewards", "gift", "Rewards")}
      ${navButton("social", "users", "Social")}
    </nav>
    <div class="header-actions">
      <span class="points-pill">${user.points} PTS</span>
      <button class="profile-button" type="button" title="${esc(user.username)}">${esc(initials(user.username))}</button>
    </div>
  </header>`;
}

// The strip at the bottom of every page, with the play-responsibly note and help link.
export function renderFooter(): string {
  return `<footer><span>BETCHECK</span><p>For fun, not for money. Points can't be cashed out. Play responsibly.</p><a href="https://www.ncpgambling.org/help-treatment/" target="_blank" rel="noreferrer">Get help</a></footer>`;
}
