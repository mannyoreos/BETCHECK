// Shared state: the saved data (state) and what the screen is currently showing (ui).
import { AppState, Bet, Channel, Game, User } from "./types";
import { START_POINTS, loadState } from "./store";

// The five pages of the app. The names match the data-nav="..." buttons in the top bar.
export type View = "overview" | "bets" | "rewards" | "social" | "live";
export const VIEWS: View[] = ["overview", "bets", "rewards", "social", "live"];

// There is no login page: everyone uses this one built-in account.
export const DEFAULT_USERNAME = "Player";

// Everything that is saved to localStorage. Loaded once when the page opens.
export const state: AppState = loadState();

// Create the default account the first time, and always be signed in to it.
if (!state.users[DEFAULT_USERNAME]) {
  state.users[DEFAULT_USERNAME] = { username: DEFAULT_USERNAME, passwordHash: "", points: START_POINTS, redemptions: [] };
}
state.session = DEFAULT_USERNAME;

// What the screen is showing right now. Not saved; resets when the page reloads.
export const ui = {
  // Which page is showing. If the address ends in e.g. "#bets", start on that page; otherwise Overview.
  view: (VIEWS.find((v) => `#${v}` === location.hash) ?? "overview") as View,
  // Which game's chat is selected (the first game to begin with).
  chatGameId: state.games[0]?.id ?? "",
  // A one-time message shown at the top of the page, e.g. "Bet placed." Cleared after it is drawn.
  notice: "",
  // The sport filter tab on Live & Trading ("ALL" shows every sport).
  liveSport: "ALL",
  // The game opened on Live & Trading, or null to show the list of games.
  openGameId: null as string | null,
  // The tab shown inside an opened game: markets (betting) or feed (chat).
  gameTab: "markets" as "feed" | "markets",
  // The channel tab selected on the Social page.
  socialChannel: "global" as Channel,
};

// The signed-in user. Always the default account.
export function me(): User {
  return state.users[DEFAULT_USERNAME];
}

// Finds a game by its id, e.g. gameById("g2"). Returns undefined if there is no such game.
export function gameById(id: string): Game | undefined {
  return state.games.find((g) => g.id === id);
}

// Points bets only. Older real-money bets (no market field) are not shown.
// Returns the signed-in user's bets, oldest first.
export function myBets(): Bet[] {
  return state.bets.filter((b) => b.owner === state.session && b.market !== undefined);
}
