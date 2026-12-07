// The Live & Trading page: game list, game detail with markets (moneyline and props), and game chat.
import { ChatMessage, Game, GameStatus, Pick, User } from "../types";
import { STICKERS } from "../store";
import { FAKE_FEED } from "../fake";
import { abbr, esc, icon, initials, teamFor } from "../helpers";
import { gameById, state, ui } from "../state";

const PICKS: Pick[] = ["home", "draw", "away"];
const GAME_STATUSES: GameStatus[] = ["upcoming", "live", "final"];

export function statusText(g: Game): string {
  if (g.status === "live") return `<span class="live-dot"></span>${esc(g.clock ?? "LIVE")}`;
  if (g.status === "final") return "Final";
  return esc(g.clock ?? "Upcoming");
}

export function renderGameCard(g: Game): string {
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

export function renderFeedAside(): string {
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

export function renderGameList(user: User): string {
  const sports = ["ALL", ...Array.from(new Set(state.games.map((g) => g.sport)))];
  const games = state.games.filter((g) => ui.liveSport === "ALL" || g.sport === ui.liveSport);
  return `
  <div class="page-heading">
    <span class="eyebrow"><span></span> LIVE &amp; TRADING</span>
    <h1>Every game. Every angle. <em>Right now.</em></h1>
    <p>Pick a game to see its markets. Trade your points on moneylines and player props.</p>
  </div>
  <div class="with-feed">
    <div class="main-col">
      <div class="sport-tabs">
        ${sports.map((s) => `<button type="button" class="${s === ui.liveSport ? "active" : ""}" data-action="sport" data-sport="${s}">${s}</button>`).join("")}
      </div>
      <div class="game-grid">
        ${games.length ? games.map(renderGameCard).join("") : `<p class="muted">No games in this sport right now.</p>`}
      </div>
    </div>
    ${renderFeedAside()}
  </div>`;
}

export function renderMarkets(g: Game): string {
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

export function renderMessage(m: ChatMessage): string {
  const sticker = m.stickerId ? STICKERS.find((s) => s.id === m.stickerId) : undefined;
  const body = sticker ? `<span class="sticker">${esc(sticker.label)}</span>` : esc(m.text ?? "");
  return `<div class="chat-message">
    <div class="profile-orb">${esc(initials(m.user))}</div>
    <p><b>${esc(m.user)}</b>${body}</p>
  </div>`;
}

export function renderGameChat(g: Game): string {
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

export function renderGameDetail(g: Game): string {
  const homeWon = g.status === "final" && g.homeScore > g.awayScore;
  const awayWon = g.status === "final" && g.awayScore > g.homeScore;
  const content = ui.gameTab === "feed" ? renderGameChat(g) : renderMarkets(g);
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
        <button type="button" class="${ui.gameTab === "feed" ? "active" : ""}" data-action="game-tab" data-tab="feed">Feed &amp; Chat</button>
        <button type="button" class="${ui.gameTab === "markets" ? "active" : ""}" data-action="game-tab" data-tab="markets">Markets</button>
      </div>
      ${content}
    </div>
    ${renderFeedAside()}
  </div>`;
}

export function renderLive(user: User): string {
  if (ui.openGameId) {
    const g = gameById(ui.openGameId);
    if (g) return renderGameDetail(g);
    ui.openGameId = null;
  }
  return renderGameList(user);
}
