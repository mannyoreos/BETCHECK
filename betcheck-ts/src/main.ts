// Entry point: draws the current page and listens for clicks and form submits.
// Data lives in state.ts, changes happen in actions.ts, each page is drawn by a file in views/.
import { Channel, GameStatus, Pick } from "./types";
import { clearState, saveState } from "./store";
import { esc } from "./helpers";
import { View, me, state, ui } from "./state";
import { Selection, createPost, login, placeBet, postMessage, redeem, register, setPropResult, updateScore } from "./actions";
import { renderAuth, renderFooter, renderTopbar } from "./views/shell";
import { renderOverview } from "./views/overview";
import { renderBetsPage } from "./views/bets";
import { renderRewards } from "./views/rewards";
import { renderSocial } from "./views/social";
import { renderLive } from "./views/live";

const app = document.getElementById("app") as HTMLElement;

// Save to localStorage, then redraw.
function save(): void {
  saveState(state);
  render();
}

// ---------- render ----------

function render(): void {
  const user = me();
  const noticeHtml = ui.notice ? `<p class="notice">${esc(ui.notice)}</p>` : "";
  ui.notice = "";

  try {
    if (!user) {
      app.innerHTML = `<main class="app-shell">${renderTopbar(undefined)}<div class="content-wrap">${noticeHtml}${renderAuth()}</div>${renderFooter()}</main>`;
      return;
    }

    const content =
      ui.view === "overview" ? renderOverview(user)
      : ui.view === "bets" ? renderBetsPage(user)
      : ui.view === "rewards" ? renderRewards(user)
      : ui.view === "social" ? renderSocial(user)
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
    ui.view = target.dataset.nav as View;
    ui.openGameId = null;
    render();
    return;
  }

  switch (target.dataset.action) {
    case "toggle-auth":
      ui.authMode = ui.authMode === "login" ? "register" : "login";
      render();
      break;
    case "logout":
      state.session = null;
      save();
      break;
    case "open-game":
      ui.openGameId = target.dataset.id ?? null;
      ui.gameTab = "markets";
      render();
      break;
    case "back-live":
      ui.openGameId = null;
      render();
      break;
    case "sport":
      ui.liveSport = target.dataset.sport ?? "ALL";
      render();
      break;
    case "game-tab":
      ui.gameTab = target.dataset.tab === "feed" ? "feed" : "markets";
      render();
      break;
    case "channel":
      ui.socialChannel = (target.dataset.channel ?? "global") as Channel;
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
      ui.notice = placeBet(target.dataset.game ?? "", sel, stake) ?? "Bet placed.";
      save();
      break;
    }
    case "prop-result":
      ui.notice = setPropResult(target.dataset.game ?? "", target.dataset.prop ?? "", target.dataset.side === "under" ? "under" : "over");
      save();
      break;
    case "sticker":
      ui.notice = postMessage(target.dataset.game ?? ui.chatGameId, "", target.dataset.id) ?? "Sticker sent!";
      save();
      break;
    case "redeem":
      ui.notice = redeem(target.dataset.id ?? "") ?? "";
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
      const error = ui.authMode === "register" ? register(username, password) : login(username, password);
      ui.notice = error ?? "";
      break;
    }
    case "score":
      ui.notice = updateScore(form.dataset.game ?? "", String(data.get("home")), String(data.get("away")), String(data.get("status")) as GameStatus);
      break;
    case "chat":
      ui.notice = postMessage(form.dataset.game ?? "", String(data.get("text") ?? "")) ?? "";
      break;
    case "post":
      ui.notice = createPost((form.dataset.channel ?? "global") as Channel, String(data.get("text") ?? "")) ?? "";
      break;
  }
  save();
});

document.addEventListener("change", (e) => {
  const target = e.target as HTMLSelectElement;
  if (target.dataset.change === "chat-game") {
    ui.chatGameId = target.value;
    render();
  }
});

render();
