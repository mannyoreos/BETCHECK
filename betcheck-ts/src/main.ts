import { AppState, Bet, BetMarket, Channel, ChatMessage, Game, GameStatus, Pick, Post, Prop, Redemption, User } from "./types";
import { REWARDS, START_POINTS, STICKERS, clearState, loadState, saveState } from "./store";
import { CHANNELS, FAKE_CHAT, FAKE_FEED, FakeMessage } from "./fake";

type View = "overview" | "bets" | "rewards" | "social" | "live";
type Selection = { market: "moneyline"; pick: Pick } | { market: "prop"; propId: string; side: "over" | "under" };

const PICKS: Pick[] = ["home", "draw", "away"];
const GAME_STATUSES: GameStatus[] = ["upcoming", "live", "final"];
const VIEWS: View[] = ["overview", "bets", "rewards", "social", "live"];

let state: AppState = loadState();
let view: View = VIEWS.find((v) => `#${v}` === location.hash) ?? "overview";
let authMode: "login" | "register" = "login";
let chatGameId: string = state.games[0]?.id ?? "";
let notice = "";
let liveSport = "ALL";
let openGameId: string | null = null;
let gameTab: "feed" | "markets" = "markets";
let socialChannel: Channel = "global";

const app = document.getElementById("app") as HTMLElement;

// ---------- helpers ----------

function esc(value: string): string {
  return value.replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" } as Record<string, string>)[c]
  );
}

function uid(): string {
  return Math.random().toString(36).slice(2, 10);
}

// Simple non-cryptographic hash. Demo only: a browser-only app cannot truly protect passwords.
function hash(text: string): string {
  let h = 5381;
  for (const ch of text) h = ((h << 5) + h + ch.charCodeAt(0)) | 0;
  return String(h);
}

function me(): User | undefined {
  return state.session ? state.users[state.session] : undefined;
}

function gameById(id: string): Game | undefined {
  return state.games.find((g) => g.id === id);
}

function teamFor(game: Game, pick: Pick): string {
  return pick === "home" ? game.home : pick === "away" ? game.away : "Draw";
}

function winnerOf(game: Game): Pick {
  if (game.homeScore > game.awayScore) return "home";
  if (game.homeScore < game.awayScore) return "away";
  return "draw";
}

function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

function pts(n: number): string {
  return `${n >= 0 ? "+" : ""}${n} pts`;
}

function initials(name: string): string {
  return name.slice(0, 2).toUpperCase();
}

function abbr(team: string): string {
  return team.slice(0, 3).toUpperCase();
}

function timeAgo(at: number): string {
  const mins = Math.max(0, Math.round((Date.now() - at) / 60000));
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  return hours < 24 ? `${hours}h ago` : `${Math.round(hours / 24)}d ago`;
}

function shortDate(at?: number): string {
  return at ? new Date(at).toLocaleDateString() : "—";
}

// Points bets only. Older real-money bets (no market field) are not shown.
function myBets(): Bet[] {
  return state.bets.filter((b) => b.owner === state.session && b.market !== undefined);
}

function propLabel(p: Prop): string {
  return `${p.player} · ${p.stat === "points" ? "Points" : "Rebounds"} ${p.line}`;
}

// Icons (24x24 line icons, same set as the reference design)
const ICON_PATHS: Record<string, string> = {
  grid: `<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z" stroke="currentColor" stroke-width="1.8"/>`,
  list: `<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01" stroke="currentColor" stroke-linecap="round" stroke-width="2.2"/>`,
  gift: `<path d="M4 9h16v4H4zM5 13v7h14v-7M12 9v11M12 9c-2-4-6-4-6-1.5S10 9 12 9Zm0 0c2-4 6-4 6-1.5S14 9 12 9Z" stroke="currentColor" stroke-linejoin="round" stroke-width="1.6"/>`,
  users: `<path d="M16 19c0-2.4-1.8-4-4-4s-4 1.6-4 4M12 12a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm5-1.5a2.5 2.5 0 0 1 1 4.8c1.8.6 3 1.8 3 3.7" stroke="currentColor" stroke-linecap="round" stroke-width="1.8"/>`,
  live: `<path d="M8 5.5a8 8 0 0 0 0 13M16 5.5a8 8 0 0 1 0 13M10.5 9a4 4 0 0 0 0 6m3-6a4 4 0 0 1 0 6" stroke="currentColor" stroke-linecap="round" stroke-width="1.8"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/>`,
  plus: `<path d="M12 5v14M5 12h14" stroke="currentColor" stroke-linecap="round" stroke-width="2"/>`,
  arrow: `<path d="m9 6 6 6-6 6" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2"/>`,
  back: `<path d="m15 6-6 6 6 6" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2"/>`,
};

function icon(name: string, size = 18): string {
  return `<svg aria-hidden="true" fill="none" width="${size}" height="${size}" viewBox="0 0 24 24">${ICON_PATHS[name] ?? ""}</svg>`;
}

// ---------- actions: accounts ----------

function register(username: string, password: string): string | null {
  if (!username) return "Pick a username.";
  if (password.length < 4) return "Password must be at least 4 characters.";
  if (state.users[username]) return "That username is taken.";
  state.users[username] = { username, passwordHash: hash(password), points: START_POINTS, redemptions: [] };
  state.session = username;
  return null;
}

function login(username: string, password: string): string | null {
  const user = state.users[username];
  if (!user || user.passwordHash !== hash(password)) return "Wrong username or password.";
  state.session = username;
  return null;
}

// ---------- actions: bets (points only) ----------

function placeBet(gameId: string, sel: Selection, stake: number): string | null {
  const user = me();
  const game = gameById(gameId);
  if (!user || !game) return "Log in first.";
  if (game.status === "final") return "That game is already over.";
  if (!Number.isInteger(stake) || stake <= 0) return "Enter a whole number of points, 1 or more.";
  if (stake > user.points) return `Not enough points (you have ${user.points}).`;

  let bet: Bet;
  if (sel.market === "moneyline") {
    bet = {
      id: uid(),
      owner: user.username,
      gameId,
      market: "moneyline",
      pick: sel.pick,
      label: sel.pick === "draw" ? "Draw" : `${teamFor(game, sel.pick)} ML`,
      stake,
      odds: game.odds[sel.pick],
      status: "open",
      payout: 0,
      placedAt: Date.now(),
    };
  } else {
    const prop = game.props.find((p) => p.id === sel.propId);
    if (!prop) return "That market is not available.";
    if (prop.result) return "That market is already settled.";
    bet = {
      id: uid(),
      owner: user.username,
      gameId,
      market: "prop",
      propId: prop.id,
      side: sel.side,
      label: `${prop.player} ${sel.side === "over" ? "Over" : "Under"} ${prop.line} ${prop.stat}`,
      stake,
      odds: sel.side === "over" ? prop.over : prop.under,
      status: "open",
      payout: 0,
      placedAt: Date.now(),
    };
  }
  user.points -= stake; // points are held until the bet settles
  state.bets.push(bet);
  return null;
}

function payBet(bet: Bet, won: boolean): void {
  if (won) {
    bet.status = "won";
    bet.payout = Math.round(bet.stake * bet.odds);
    const owner = state.users[bet.owner];
    if (owner) owner.points += bet.payout; // returns stake plus winnings
  } else {
    bet.status = "lost";
  }
}

// Moneyline bets settle when the game is final.
function settleMoneyline(game: Game): void {
  const winner = winnerOf(game);
  for (const bet of state.bets) {
    if (bet.gameId !== game.id || bet.status !== "open" || bet.market !== "moneyline") continue;
    payBet(bet, bet.pick === winner);
  }
}

function updateScore(gameId: string, homeInput: string, awayInput: string, status: GameStatus): string {
  const home = Number(homeInput);
  const away = Number(awayInput);
  if (!Number.isInteger(home) || !Number.isInteger(away) || home < 0 || away < 0) {
    return "Scores must be whole numbers, 0 or more.";
  }
  const game = gameById(gameId);
  if (!game) return "Game not found.";
  if (game.status === "final") return "This game is already final.";
  game.homeScore = home;
  game.awayScore = away;
  game.status = status;
  game.clock = status === "final" ? "Final" : game.clock;
  if (status === "final") settleMoneyline(game);
  return "Score saved.";
}

// Player prop results are entered by hand once the stat line is known.
function setPropResult(gameId: string, propId: string, result: "over" | "under"): string {
  const game = gameById(gameId);
  const prop = game?.props.find((p) => p.id === propId);
  if (!game || !prop) return "Market not found.";
  if (prop.result) return "That market is already settled.";
  prop.result = result;
  for (const bet of state.bets) {
    if (bet.propId !== prop.id || bet.status !== "open") continue;
    payBet(bet, bet.side === result);
  }
  return `${propLabel(prop)} settled: ${result.toUpperCase()}.`;
}

// ---------- actions: rewards ----------

function redeem(rewardId: string): string | null {
  const user = me();
  const reward = REWARDS.find((r) => r.id === rewardId);
  if (!user || !reward) return "Log in first.";
  if (user.points < reward.cost) return `${reward.name} needs ${reward.cost} points. You have ${user.points}.`;
  user.points -= reward.cost;
  const redemption: Redemption = { id: uid(), item: reward.name, cost: reward.cost, at: Date.now() };
  user.redemptions.push(redemption);
  return `Redeemed: ${reward.name}. We will be in touch about delivery.`;
}

// ---------- actions: chat and social ----------

function postMessage(gameId: string, text: string, stickerId?: string): string | null {
  const user = me();
  if (!user) return "Log in first.";
  if (stickerId) {
    const sticker = STICKERS.find((s) => s.id === stickerId);
    if (!sticker) return "Unknown sticker.";
    if (user.points < sticker.cost) return `${sticker.label} costs ${sticker.cost} points. You have ${user.points}.`;
    user.points -= sticker.cost;
  } else if (!text.trim()) {
    return "Type a message first.";
  }
  const message: ChatMessage = {
    id: uid(),
    gameId,
    user: user.username,
    text: stickerId ? undefined : text.trim(),
    stickerId,
    at: Date.now(),
  };
  state.messages.push(message);
  return null;
}

function createPost(channel: Channel, text: string): string | null {
  const user = me();
  if (!user) return "Log in first.";
  const clean = text.trim();
  if (!clean) return "Write something first.";
  const post: Post = { id: uid(), author: user.username, text: clean, at: Date.now(), channel };
  state.posts.push(post);
  return null;
}

function save(): void {
  saveState(state);
  render();
}

// ---------- stats ----------

function streaks(bets: Bet[]): { current: number; best: number } {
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
function netOf(b: Bet): number {
  if (b.status === "won") return b.payout - b.stake;
  if (b.status === "lost") return -b.stake;
  return 0;
}

// Running total of net points, one point per settled bet, for the chart.
function curveFrom(values: number[]): { line: string; area: string } {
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

// ---------- rendering: shell ----------

const MONEY_HERO = `
  <div class="money-scene" aria-label="Dimensional green money symbol">
    <div class="money-orbit money-orbit-one"></div>
    <div class="money-orbit money-orbit-two"></div>
    <div class="money-spark spark-one">+</div>
    <div class="money-spark spark-two">+</div>
    <div class="coin coin-one">$</div>
    <div class="coin coin-two">$</div>
    <div class="bill bill-back"><span>100</span><b>$</b><span>100</span></div>
    <div class="bill bill-front"><span>100</span><b>$</b><span>100</span></div>
    <div class="money-symbol" data-symbol="$">$</div>
    <div class="money-shadow"></div>
  </div>`;

function renderTopbar(user: User | undefined): string {
  if (!user) {
    return `<header class="topbar"><button class="brand" type="button"><span class="brand-mark">B</span><span>BET<em>CHECK</em></span></button></header>`;
  }
  const navButton = (target: View, iconName: string, label: string): string =>
    `<button type="button" data-nav="${target}" class="${target === view ? "active" : ""}">${icon(iconName)} ${label}</button>`;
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

function renderFooter(): string {
  return `<footer><span>BETCHECK</span><p>For fun, not for money. Points can't be cashed out. Play responsibly.</p><a href="https://www.ncpgambling.org/help-treatment/" target="_blank" rel="noreferrer">Get help</a></footer>`;
}

function renderAuth(): string {
  const isLogin = authMode === "login";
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

// ---------- rendering: my bets ----------

function renderBetTable(bets: Bet[]): string {
  if (!bets.length) return `<p class="muted">No bets yet. Place one from Live &amp; Trading.</p>`;
  const rows = bets.map((b) => {
    const game = gameById(b.gameId);
    const net = netOf(b);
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

function renderBetsPage(user: User): string {
  const bets = myBets();
  const open = bets.filter((b) => b.status === "open");
  const settled = bets.filter((b) => b.status !== "open");
  const wins = bets.filter((b) => b.status === "won").length;
  const net = settled.reduce((sum, b) => sum + netOf(b), 0);
  const atRisk = open.reduce((sum, b) => sum + b.stake, 0);
  const winRate = settled.length ? Math.round((wins / settled.length) * 100) : 0;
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

// ---------- rendering: overview ----------

function renderOverview(user: User): string {
  const bets = myBets();
  const settled = bets.filter((b) => b.status !== "open");
  const wins = bets.filter((b) => b.status === "won").length;
  const losses = bets.filter((b) => b.status === "lost").length;
  const net = settled.reduce((sum, b) => sum + netOf(b), 0);
  const winRate = wins + losses ? Math.round((wins / (wins + losses)) * 100) : 0;
  const { current, best } = streaks(bets);
  const curve = curveFrom(settled.map(netOf));
  const netClass = net >= 0 ? "positive" : "negative";
  const nextReward = REWARDS.find((r) => r.cost > user.points);
  const progress = nextReward ? Math.min(100, Math.round((user.points / nextReward.cost) * 100)) : 100;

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

// ---------- rendering: rewards ----------

function renderRewards(user: User): string {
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

// ---------- rendering: social (channels with filler people) ----------

function renderFakeMessage(m: FakeMessage): string {
  return `<article class="social-card">
    <div class="post-author">
      <div class="profile-orb">${esc(initials(m.user))}</div>
      <div><b>${esc(m.user)}</b><span>${m.minsAgo}m ago</span></div>
    </div>
    <p>${esc(m.text)}</p>
    <div class="post-actions"><span>☺ ${m.likes}</span><span>💬 ${Math.max(1, Math.round(m.likes / 4))}</span><span>↗ Share</span></div>
  </article>`;
}

function renderPost(post: Post): string {
  return `<article class="social-card">
    <div class="post-author">
      <div class="profile-orb">${esc(initials(post.author))}</div>
      <div><b>${esc(post.author)}</b><span>${timeAgo(post.at)}</span></div>
    </div>
    <p>${esc(post.text)}</p>
  </article>`;
}

function renderSocial(user: User): string {
  const channelTabs = CHANNELS.map((c) =>
    `<button type="button" class="${c.id === socialChannel ? "active" : ""}" data-action="channel" data-channel="${c.id}">${c.label}</button>`
  ).join("");
  const real = state.posts.filter((p) => p.channel === socialChannel).slice(-30);
  const top = Object.values(state.users).sort((a, b) => b.points - a.points).slice(0, 5);
  const channelLabel = CHANNELS.find((c) => c.id === socialChannel)?.label ?? "Global";
  return `
  <section class="social-layout">
    <div class="social-main">
      <div class="page-heading">
        <span class="eyebrow"><span></span> BETCHECK COMMUNITY</span>
        <h1>The action is better <em>together.</em></h1>
        <p>Talk ${esc(channelLabel)} with the crowd. Share your takes and celebrate every sweat.</p>
      </div>
      <div class="channel-tabs">${channelTabs}</div>
      <form data-form="post" data-channel="${socialChannel}" class="composer">
        <div class="profile-orb">${esc(initials(user.username))}</div>
        <input name="text" maxlength="280" placeholder="Post to ${esc(channelLabel)}..." aria-label="Post">
        <button class="primary-button" type="submit">${icon("plus", 16)} Post</button>
      </form>
      ${FAKE_CHAT[socialChannel].map(renderFakeMessage).join("")}
      ${real.slice().reverse().map(renderPost).join("")}
    </div>
    <aside class="social-aside panel">
      <span class="eyebrow"><span></span> LEADERBOARD</span>
      <h2>Top points</h2>
      ${top.map((u, i) => `<div class="follow-row">
        <div class="profile-orb">${esc(initials(u.username))}</div>
        <div><b>${esc(u.username)}</b><span>${u.points} pts</span></div>
        <span class="rank-num">#${i + 1}</span>
      </div>`).join("")}
    </aside>
  </section>`;
}

// ---------- rendering: live and trading ----------

function statusText(g: Game): string {
  if (g.status === "live") return `<span class="live-dot"></span>${esc(g.clock ?? "LIVE")}`;
  if (g.status === "final") return "Final";
  return esc(g.clock ?? "Upcoming");
}

function renderGameCard(g: Game): string {
  const homeWon = g.status === "final" && g.homeScore > g.awayScore;
  const awayWon = g.status === "final" && g.awayScore > g.homeScore;
  return `
  <article class="game-card" data-action="open-game" data-id="${g.id}">
    <div class="gc-top"><span class="sport-tag">${esc(g.sport)}</span><span class="gc-status ${g.status}">${statusText(g)}</span></div>
    <div class="team-row ${awayWon ? "dim" : ""}"><div class="team-mark purple">${esc(abbr(g.home))}</div><b>${esc(g.home)}</b><strong>${g.homeScore}</strong></div>
    <div class="team-row ${homeWon ? "dim" : ""}"><div class="team-mark green">${esc(abbr(g.away))}</div><b>${esc(g.away)}</b><strong>${g.awayScore}</strong></div>
    <div class="gc-foot">Moneyline${g.props.length ? ` · ${g.props.length} player ${g.props.length === 1 ? "prop" : "props"}` : ""}</div>
  </article>`;
}

function renderFeedAside(): string {
  return `
  <aside class="feed-col panel">
    <div class="feed-tabs"><button class="active" type="button">All</button><button type="button">Scoring</button><button type="button">Props</button></div>
    ${FAKE_FEED.map((item) => `<div class="feed-item">
      <div class="profile-orb">${esc(initials(item.player))}</div>
      <div class="feed-body">
        <b>${esc(item.headline)}</b>
        <span class="muted">${esc(item.detail)}</span>
        <div class="feed-actions"><span>☺ ${item.reactions}</span><span>💬 ${item.comments}</span><span>${item.minsAgo}m</span></div>
      </div>
    </div>`).join("")}
  </aside>`;
}

function renderGameList(user: User): string {
  const sports = ["ALL", ...Array.from(new Set(state.games.map((g) => g.sport)))];
  const games = state.games.filter((g) => liveSport === "ALL" || g.sport === liveSport);
  return `
  <div class="page-heading">
    <span class="eyebrow"><span></span> LIVE &amp; TRADING</span>
    <h1>Every game. Every angle. <em>Right now.</em></h1>
    <p>Pick a game to see its markets. Trade your points on moneylines and player props.</p>
  </div>
  <div class="with-feed">
    <div class="main-col">
      <div class="sport-tabs">
        ${sports.map((s) => `<button type="button" class="${s === liveSport ? "active" : ""}" data-action="sport" data-sport="${s}">${s}</button>`).join("")}
      </div>
      <div class="game-grid">
        ${games.length ? games.map(renderGameCard).join("") : `<p class="muted">No games in this sport right now.</p>`}
      </div>
    </div>
    ${renderFeedAside()}
  </div>`;
}

function renderMarkets(g: Game): string {
  const closed = g.status === "final";
  const moneyline = `
  <article class="market panel">
    <div class="market-head"><b>Moneyline</b><span class="muted">Win · Draw · Lose</span></div>
    <div class="odds-row">
      ${PICKS.map((p) => `<button type="button" class="odds-btn" data-action="bet" data-kind="moneyline" data-game="${g.id}" data-pick="${p}" ${closed ? "disabled" : ""}>
        <span>${esc(teamFor(g, p))}</span><strong>${g.odds[p]}x</strong></button>`).join("")}
    </div>
    <div class="stake-row"><input type="number" min="1" step="1" placeholder="Points" aria-label="Points to bet"><span class="muted">Win pays stake × odds</span></div>
  </article>`;

  const props = g.props.length
    ? g.props.map((p) => {
        const settled = p.result !== undefined;
        const side = settled
          ? `<span class="prop-result">Settled: ${p.result?.toUpperCase()}</span>`
          : `<button type="button" class="odds-btn" data-action="bet" data-kind="prop" data-game="${g.id}" data-prop="${p.id}" data-side="over" ${closed ? "disabled" : ""}><span>Over ${p.line}</span><strong>${p.over}x</strong></button>
             <button type="button" class="odds-btn" data-action="bet" data-kind="prop" data-game="${g.id}" data-prop="${p.id}" data-side="under" ${closed ? "disabled" : ""}><span>Under ${p.line}</span><strong>${p.under}x</strong></button>`;
        const stake = settled ? "" : `<input type="number" min="1" step="1" placeholder="Pts" aria-label="Points to bet">`;
        const settle = settled || !closed
          ? ""
          : `<div class="prop-settle"><span class="muted">Enter result:</span>
               <button type="button" class="ghost-button" data-action="prop-result" data-game="${g.id}" data-prop="${p.id}" data-side="over">Went over</button>
               <button type="button" class="ghost-button" data-action="prop-result" data-game="${g.id}" data-prop="${p.id}" data-side="under">Went under</button></div>`;
        return `<article class="prop-row panel">
          <div class="prop-head"><b>${esc(p.player)}</b><span class="muted">${p.stat === "points" ? "Points" : "Rebounds"} · line ${p.line}</span></div>
          <div class="odds-row">${side}${stake}</div>
          ${settle}
        </article>`;
      }).join("")
    : `<p class="muted">No player props for this game.</p>`;

  return `
  ${moneyline}
  <h3 class="small-heading">Player props</h3>
  ${props}
  <details class="score-edit panel">
    <summary>Update score (manual)</summary>
    <form data-form="score" data-game="${g.id}" class="bet-form">
      <input name="home" type="number" min="0" step="1" value="${g.homeScore}" aria-label="Home score">
      <input name="away" type="number" min="0" step="1" value="${g.awayScore}" aria-label="Away score">
      <select name="status" aria-label="Status">
        ${GAME_STATUSES.map((s) => `<option value="${s}" ${s === g.status ? "selected" : ""}>${s}</option>`).join("")}
      </select>
      <button class="ghost-button" type="submit">Save</button>
    </form>
  </details>`;
}

function renderMessage(m: ChatMessage): string {
  const sticker = m.stickerId ? STICKERS.find((s) => s.id === m.stickerId) : undefined;
  const body = sticker ? `<span class="sticker">${esc(sticker.label)}</span>` : esc(m.text ?? "");
  return `<div class="chat-message">
    <div class="profile-orb">${esc(initials(m.user))}</div>
    <p><b>${esc(m.user)}</b>${body}</p>
  </div>`;
}

function renderGameChat(g: Game): string {
  const messages = state.messages.filter((m) => m.gameId === g.id).slice(-40);
  return `
  <div class="chat-list">
    ${messages.length ? messages.map(renderMessage).join("") : `<p class="muted">No messages yet. Say hi!</p>`}
  </div>
  <form data-form="chat" data-game="${g.id}" class="chat-input">
    <input name="text" placeholder="Join the conversation..." maxlength="200" aria-label="Message">
    <button type="submit" aria-label="Send">→</button>
  </form>
  <h3 class="small-heading">Sticker reactions</h3>
  <div class="stickers">
    ${STICKERS.map((s) => `<button type="button" class="sticker-btn" data-action="sticker" data-id="${s.id}" data-game="${g.id}">${esc(s.label)} <small>${s.cost} pts</small></button>`).join("")}
  </div>`;
}

function renderGameDetail(g: Game): string {
  const homeWon = g.status === "final" && g.homeScore > g.awayScore;
  const awayWon = g.status === "final" && g.awayScore > g.homeScore;
  const content = gameTab === "feed" ? renderGameChat(g) : renderMarkets(g);
  return `
  <button type="button" class="back-link" data-action="back-live">${icon("back", 16)} All games</button>
  <section class="game-head panel">
    <div class="gc-top"><span class="sport-tag">${esc(g.sport)}</span><span class="gc-status ${g.status}">${statusText(g)}</span></div>
    <div class="gh-score">
      <div class="gh-team ${awayWon ? "dim" : ""}"><div class="team-mark purple big">${esc(abbr(g.home))}</div><b>${esc(g.home)}</b></div>
      <div class="gh-num"><strong>${g.homeScore}</strong><em>—</em><strong>${g.awayScore}</strong></div>
      <div class="gh-team ${homeWon ? "dim" : ""}"><div class="team-mark green big">${esc(abbr(g.away))}</div><b>${esc(g.away)}</b></div>
    </div>
  </section>
  <div class="with-feed">
    <div class="main-col">
      <div class="game-tabs">
        <button type="button" class="${gameTab === "feed" ? "active" : ""}" data-action="game-tab" data-tab="feed">Feed &amp; Chat</button>
        <button type="button" class="${gameTab === "markets" ? "active" : ""}" data-action="game-tab" data-tab="markets">Markets</button>
      </div>
      ${content}
    </div>
    ${renderFeedAside()}
  </div>`;
}

function renderLive(user: User): string {
  if (openGameId) {
    const g = gameById(openGameId);
    if (g) return renderGameDetail(g);
    openGameId = null;
  }
  return renderGameList(user);
}

// ---------- render ----------

function render(): void {
  const user = me();
  const noticeHtml = notice ? `<p class="notice">${esc(notice)}</p>` : "";
  notice = "";

  try {
    if (!user) {
      app.innerHTML = `<main class="app-shell">${renderTopbar(undefined)}<div class="content-wrap">${noticeHtml}${renderAuth()}</div>${renderFooter()}</main>`;
      return;
    }

    const content =
      view === "overview" ? renderOverview(user)
      : view === "bets" ? renderBetsPage(user)
      : view === "rewards" ? renderRewards(user)
      : view === "social" ? renderSocial(user)
      : renderLive(user);

    app.innerHTML = `<main class="app-shell">${renderTopbar(user)}<div class="content-wrap">${noticeHtml}${content}</div>${renderFooter()}</main>`;
  } catch (err) {
    // Show the problem on the page instead of a blank screen.
    const message = err instanceof Error ? err.message : String(err);
    app.innerHTML = `<main class="app-shell"><div class="content-wrap"><div class="panel" style="margin-top:40px">
      <h2>Something went wrong</h2>
      <p class="muted">${esc(message)}</p>
      <p><button type="button" class="primary-button" data-action="reset">Reset saved data</button></p>
    </div></div></main>`;
    console.error(err);
  }
}

// ---------- events (delegated, since content is re-rendered) ----------

document.addEventListener("click", (e) => {
  const target = (e.target as HTMLElement).closest<HTMLElement>("[data-action], [data-nav]");
  if (!target || (target as HTMLButtonElement).disabled) return;

  if (target.dataset.nav) {
    view = target.dataset.nav as View;
    openGameId = null;
    render();
    return;
  }

  switch (target.dataset.action) {
    case "toggle-auth":
      authMode = authMode === "login" ? "register" : "login";
      render();
      break;
    case "logout":
      state.session = null;
      save();
      break;
    case "open-game":
      openGameId = target.dataset.id ?? null;
      gameTab = "markets";
      render();
      break;
    case "back-live":
      openGameId = null;
      render();
      break;
    case "sport":
      liveSport = target.dataset.sport ?? "ALL";
      render();
      break;
    case "game-tab":
      gameTab = target.dataset.tab === "feed" ? "feed" : "markets";
      render();
      break;
    case "channel":
      socialChannel = (target.dataset.channel ?? "global") as Channel;
      render();
      break;
    case "bet": {
      const row = target.closest<HTMLElement>(".market, .prop-row");
      const input = row?.querySelector<HTMLInputElement>("input[type=number]");
      const stake = Number(input?.value ?? "");
      const sel: Selection =
        target.dataset.kind === "prop"
          ? { market: "prop", propId: target.dataset.prop ?? "", side: target.dataset.side === "under" ? "under" : "over" }
          : { market: "moneyline", pick: (target.dataset.pick ?? "home") as Pick };
      notice = placeBet(target.dataset.game ?? "", sel, stake) ?? "Bet placed.";
      save();
      break;
    }
    case "prop-result":
      notice = setPropResult(target.dataset.game ?? "", target.dataset.prop ?? "", target.dataset.side === "under" ? "under" : "over");
      save();
      break;
    case "sticker":
      notice = postMessage(target.dataset.game ?? chatGameId, "", target.dataset.id) ?? "Sticker sent!";
      save();
      break;
    case "redeem":
      notice = redeem(target.dataset.id ?? "") ?? "";
      save();
      break;
    case "reset":
      if (confirm("Delete all BetCheck data saved in this browser?")) {
        clearState();
        location.reload();
      }
      break;
  }
});

document.addEventListener("submit", (e) => {
  e.preventDefault();
  const form = e.target as HTMLFormElement;
  const data = new FormData(form);

  switch (form.dataset.form) {
    case "auth": {
      const username = String(data.get("username") ?? "").trim();
      const password = String(data.get("password") ?? "");
      const error = authMode === "register" ? register(username, password) : login(username, password);
      notice = error ?? "";
      break;
    }
    case "score":
      notice = updateScore(form.dataset.game ?? "", String(data.get("home")), String(data.get("away")), String(data.get("status")) as GameStatus);
      break;
    case "chat":
      notice = postMessage(form.dataset.game ?? "", String(data.get("text") ?? "")) ?? "";
      break;
    case "post":
      notice = createPost((form.dataset.channel ?? "global") as Channel, String(data.get("text") ?? "")) ?? "";
      break;
  }
  save();
});

document.addEventListener("change", (e) => {
  const target = e.target as HTMLSelectElement;
  if (target.dataset.change === "chat-game") {
    chatGameId = target.value;
    render();
  }
});

render();
