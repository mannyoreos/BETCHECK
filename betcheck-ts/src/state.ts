// Shared state: the saved data (state) and what the screen is currently showing (ui).
import { AppState, Bet, Channel, Game, User } from "./types";
import { loadState } from "./store";

export type View = "overview" | "bets" | "rewards" | "social" | "live";
export const VIEWS: View[] = ["overview", "bets", "rewards", "social", "live"];

// Everything that is saved to localStorage. Loaded once when the page opens.
export const state: AppState = loadState();

// What the screen is showing right now. Not saved; resets when the page reloads.
export const ui = {
  view: (VIEWS.find((v) => `#${v}` === location.hash) ?? "overview") as View,
  authMode: "login" as "login" | "register",
  chatGameId: state.games[0]?.id ?? "",
  notice: "",
  liveSport: "ALL",
  openGameId: null as string | null,
  gameTab: "markets" as "feed" | "markets",
  socialChannel: "global" as Channel,
};

export function me(): User | undefined {
  return state.session ? state.users[state.session] : undefined;
}

export function gameById(id: string): Game | undefined {
  return state.games.find((g) => g.id === id);
}

// Points bets only. Older real-money bets (no market field) are not shown.
export function myBets(): Bet[] {
  return state.bets.filter((b) => b.owner === state.session && b.market !== undefined);
}
