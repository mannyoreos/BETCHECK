// The parts around every page: top bar, footer, and the log-in form.
import { User } from "../types";
import { START_POINTS } from "../store";
import { esc, icon, initials } from "../helpers";
import { View, ui } from "../state";

export function renderTopbar(user: User | undefined): string {
  if (!user) {
    return `<header class="topbar"><button class="brand" type="button"><span class="brand-mark">B</span><span>BET<em>CHECK</em></span></button></header>`;
  }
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
      <button class="sync-button" type="button" data-action="logout">Log out</button>
      <button class="profile-button" type="button" title="${esc(user.username)}">${esc(initials(user.username))}</button>
    </div>
  </header>`;
}

export function renderFooter(): string {
  return `<footer><span>BETCHECK</span><p>For fun, not for money. Points can't be cashed out. Play responsibly.</p><a href="https://www.ncpgambling.org/help-treatment/" target="_blank" rel="noreferrer">Get help</a></footer>`;
}

export function renderAuth(): string {
  const isLogin = ui.authMode === "login";
  return `
  <section class="auth-wrap">
    <div class="panel auth-card">
      <div class="eyebrow"><span></span> PLAY FOR POINTS. WIN REWARDS.</div>
      <h1 class="auth-title">${isLogin ? "Log in" : "Create account"}</h1>
      <form data-form="auth" class="stack">
        <label>Username <input name="username" autocomplete="username" required></label>
        <label>Password <input name="password" type="password" autocomplete="${isLogin ? "current-password" : "new-password"}" required></label>
        <button type="submit" class="primary-button full">${isLogin ? "Log in" : `Sign up (${START_POINTS} free points)`}</button>
      </form>
      <p><button type="button" class="text-button" data-action="toggle-auth">${isLogin ? "No account? Sign up" : "Have an account? Log in"}</button></p>
    </div>
  </section>`;
}
