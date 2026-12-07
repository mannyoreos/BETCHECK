// Small pure helpers shared by actions and views: escaping, formatting, icons.
// "Pure" means they only look at what you pass in and return a value; they never change saved data.
import { Game, Pick, Prop } from "./types";

// ---------- helpers ----------

// Makes text safe to put inside HTML. Swaps characters like < and > for codes such as &lt;
// so a chat message like "<b>hi</b>" shows as plain text instead of becoming real HTML.
export function esc(value: string): string {
  return value.replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" } as Record<string, string>)[c]
  );
}

// Makes a short random id (8 letters/digits) for new bets, messages, posts and redemptions.
export function uid(): string {
  return Math.random().toString(36).slice(2, 10);
}


// Turns a pick ("home", "away" or "draw") into the team name to show, e.g. "Sharks".
export function teamFor(game: Game, pick: Pick): string {
  return pick === "home" ? game.home : pick === "away" ? game.away : "Draw";
}

// Works out who won a game from its score: "home", "away", or "draw" if tied.
export function winnerOf(game: Game): Pick {
  if (game.homeScore > game.awayScore) return "home";
  if (game.homeScore < game.awayScore) return "away";
  return "draw";
}

// Puts a number and a word together, adding "s" unless the number is 1: "1 bet", "3 bets".
export function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

// Formats a points change with a sign: 25 -> "+25 pts", -10 -> "-10 pts".
export function pts(n: number): string {
  return `${n >= 0 ? "+" : ""}${n} pts`;
}

// First two letters of a name in capitals, for the round profile badges: "Player" -> "PL".
export function initials(name: string): string {
  return name.slice(0, 2).toUpperCase();
}

// First three letters of a team in capitals, for the team badges: "Sharks" -> "SHA".
export function abbr(team: string): string {
  return team.slice(0, 3).toUpperCase();
}

// Turns a timestamp into "just now", "5m ago", "2h ago" or "3d ago".
export function timeAgo(at: number): string {
  // How many whole minutes have passed (never below 0).
  const mins = Math.max(0, Math.round((Date.now() - at) / 60000));
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  return hours < 24 ? `${hours}h ago` : `${Math.round(hours / 24)}d ago`;
}

// Turns a timestamp into a date like "12/7/2026". Shows a dash if there is no date.
export function shortDate(at?: number): string {
  return at ? new Date(at).toLocaleDateString() : "—";
}

// A readable name for a player prop, e.g. "J. Carter · Points 24.5".
export function propLabel(p: Prop): string {
  return `${p.player} · ${p.stat === "points" ? "Points" : "Rebounds"} ${p.line}`;
}

// Icons (24x24 line icons, same set as the reference design)
// Each entry is the inside of an SVG drawing, looked up by name in icon() below.
export const ICON_PATHS: Record<string, string> = {
  grid: `<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z" stroke="currentColor" stroke-width="1.8"/>`,
  list: `<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01" stroke="currentColor" stroke-linecap="round" stroke-width="2.2"/>`,
  gift: `<path d="M4 9h16v4H4zM5 13v7h14v-7M12 9v11M12 9c-2-4-6-4-6-1.5S10 9 12 9Zm0 0c2-4 6-4 6-1.5S14 9 12 9Z" stroke="currentColor" stroke-linejoin="round" stroke-width="1.6"/>`,
  users: `<path d="M16 19c0-2.4-1.8-4-4-4s-4 1.6-4 4M12 12a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm5-1.5a2.5 2.5 0 0 1 1 4.8c1.8.6 3 1.8 3 3.7" stroke="currentColor" stroke-linecap="round" stroke-width="1.8"/>`,
  live: `<path d="M8 5.5a8 8 0 0 0 0 13M16 5.5a8 8 0 0 1 0 13M10.5 9a4 4 0 0 0 0 6m3-6a4 4 0 0 1 0 6" stroke="currentColor" stroke-linecap="round" stroke-width="1.8"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/>`,
  plus: `<path d="M12 5v14M5 12h14" stroke="currentColor" stroke-linecap="round" stroke-width="2"/>`,
  arrow: `<path d="m9 6 6 6-6 6" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2"/>`,
  back: `<path d="m15 6-6 6 6 6" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2"/>`,
};

// Returns the HTML for an icon by name, e.g. icon("gift") or icon("arrow", 15).
// size is the width and height in pixels (18 if not given). Unknown names give an empty icon.
export function icon(name: string, size = 18): string {
  return `<svg aria-hidden="true" fill="none" width="${size}" height="${size}" viewBox="0 0 24 24">${ICON_PATHS[name] ?? ""}</svg>`;
}
