// Entry point: draws the current page and listens for clicks and form submits.
// Data lives in state.ts, changes happen in actions.ts, each page is drawn by a file in views/.
import { Channel, GameStatus, Pick } from "./types";
import { clearState, saveState } from "./store";
import { esc } from "./helpers";
import { View, me, state, ui } from "./state";
import { Selection, createPost, placeBet, postMessage, redeem, setPropResult, updateScore } from "./actions";
import { renderFooter, renderTopbar } from "./views/shell";
import { renderOverview } from "./views/overview";
import { renderBetsPage } from "./views/bets";
import { renderRewards } from "./views/rewards";
import { renderSocial } from "./views/social";
import { renderLive } from "./views/live";

// The empty <div id="app"> in index.html. The whole app is drawn inside it.
const app = document.getElementById("app") as HTMLElement;

// Save to localStorage, then redraw.
// Use this after anything that changes saved data (state). For screen-only changes (ui), call render() instead.
function save(): void {
  saveState(state);
  render();
}

// ---------- render ----------

// Redraws the whole page from scratch, based on what is in state and ui right now.
function render(): void {
  const user = me();
  // Turn the one-time notice (e.g. "Bet placed.") into HTML, then clear it so it only shows once.
  const noticeHtml = ui.notice ? `<p class="notice">${esc(ui.notice)}</p>` : "";
  ui.notice = "";

  try {
    // Pick which page to draw based on ui.view. Each render function returns that page as an HTML string.
    const content =
      ui.view === "overview" ? renderOverview(user)
      : ui.view === "bets" ? renderBetsPage(user)
      : ui.view === "rewards" ? renderRewards(user)
      : ui.view === "social" ? renderSocial(user)
      : renderLive(user);

    // Put it all on screen: top bar, notice, page content, footer. This replaces everything that was there.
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
// The page is rebuilt on every render, so buttons are new each time. Instead of attaching a listener
// to each button, there is one listener on the whole document that checks what was clicked.
// Buttons say what they do with HTML attributes: data-nav="bets", data-action="bet", data-game="g2", ...
// In code, data-game="g2" is read as target.dataset.game.

// Handles every click in the app.
document.addEventListener("click", (e) => {
  // Find the nearest element (the clicked thing or one around it) that has data-action or data-nav.
  const target = (e.target as HTMLElement).closest<HTMLElement>("[data-action], [data-nav]");
  // Ignore clicks on nothing useful, and on disabled buttons.
  if (!target || (target as HTMLButtonElement).disabled) return;

  // Top bar and "View all" style buttons: switch to another page.
  if (target.dataset.nav) {
    ui.view = target.dataset.nav as View;
    ui.openGameId = null; // leaving a page closes any opened game
    render();
    return;
  }

  switch (target.dataset.action) {
    // Clicked a game card on Live & Trading: open that game on its Markets tab.
    case "open-game":
      ui.openGameId = target.dataset.id ?? null;
      ui.gameTab = "markets";
      render();
      break;
    // "All games" link: close the game and go back to the list.
    case "back-live":
      ui.openGameId = null;
      render();
      break;
    // Sport filter tab (ALL, NBA, NFL, ...).
    case "sport":
      ui.liveSport = target.dataset.sport ?? "ALL";
      render();
      break;
    // "Feed & Chat" or "Markets" tab inside an opened game.
    case "game-tab":
      ui.gameTab = target.dataset.tab === "feed" ? "feed" : "markets";
      render();
      break;
    // Channel tab on the Social page.
    case "channel":
      ui.socialChannel = (target.dataset.channel ?? "global") as Channel;
      render();
      break;
    // An odds button: place a bet.
    case "bet": {
      // Find the box this button sits in, then the number box in it, and read how many points were typed.
      const row = target.closest<HTMLElement>(".market, .prop-row");
      const input = row?.querySelector<HTMLInputElement>("input[type=number]");
      const stake = Number(input?.value ?? "");
      // Work out what is being bet on from the button's data attributes:
      // a player prop (over/under) or a moneyline (home/draw/away).
      const sel: Selection =
        target.dataset.kind === "prop"
          ? { market: "prop", propId: target.dataset.prop ?? "", side: target.dataset.side === "under" ? "under" : "over" }
          : { market: "moneyline", pick: (target.dataset.pick ?? "home") as Pick };
      // placeBet returns an error message, or null if it worked (then show "Bet placed.").
      ui.notice = placeBet(target.dataset.game ?? "", sel, stake) ?? "Bet placed.";
      save();
      break;
    }
    // "Went over" / "Went under" buttons: enter a prop's result and pay out its bets.
    case "prop-result":
      ui.notice = setPropResult(target.dataset.game ?? "", target.dataset.prop ?? "", target.dataset.side === "under" ? "under" : "over");
      save();
      break;
    // A sticker button in game chat: send it (costs points).
    case "sticker":
      ui.notice = postMessage(target.dataset.game ?? ui.chatGameId, "", target.dataset.id) ?? "Sticker sent!";
      save();
      break;
    // "Redeem" on a reward card: buy it with points.
    case "redeem":
      ui.notice = redeem(target.dataset.id ?? "") ?? "";
      save();
      break;
    // "Reset saved data" on the error screen: ask first, then wipe everything and reload the page.
    case "reset":
      if (confirm("Delete all BetCheck data saved in this browser?")) {
        clearState();
        location.reload();
      }
      break;
  }
});

// Handles every form in the app (pressing Enter or a submit button).
document.addEventListener("submit", (e) => {
  // Stop the browser's default behavior of reloading the page on submit.
  e.preventDefault();
  const form = e.target as HTMLFormElement;
  // Reads the form's boxes by their name="..." attribute, e.g. data.get("text").
  const data = new FormData(form);

  // Which form it was comes from its data-form="..." attribute.
  switch (form.dataset.form) {
    // "Update score" form inside an opened game.
    case "score":
      ui.notice = updateScore(form.dataset.game ?? "", String(data.get("home")), String(data.get("away")), String(data.get("status")) as GameStatus);
      break;
    // Game chat message box.
    case "chat":
      ui.notice = postMessage(form.dataset.game ?? "", String(data.get("text") ?? "")) ?? "";
      break;
    // Post box on the Social page.
    case "post":
      ui.notice = createPost((form.dataset.channel ?? "global") as Channel, String(data.get("text") ?? "")) ?? "";
      break;
  }
  // Every form changes saved data, so save and redraw.
  save();
});

// Handles dropdowns that change. Only used for picking which game's chat to show (data-change="chat-game").
document.addEventListener("change", (e) => {
  const target = e.target as HTMLSelectElement;
  if (target.dataset.change === "chat-game") {
    ui.chatGameId = target.value;
    render();
  }
});

// Draw the page for the first time when the app loads.
render();
