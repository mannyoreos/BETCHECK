// Saving and loading: fixed app data (stickers, rewards, starting games) and the localStorage read/write.
import { AppState, Game, Reward, Sticker } from "./types";

// The name the data is saved under in the browser's localStorage.
// Changing it makes the app start fresh, because it would look under a new name.
const STORAGE_KEY = "betcheck.ts.v1";

// Sticker reactions for game chat, and what each one costs in points.
export const STICKERS: Sticker[] = [
  { id: "fire", label: "🔥 Fire", cost: 5 },
  { id: "gg", label: "🤝 GG", cost: 3 },
  { id: "clap", label: "👏 Clap", cost: 2 },
  { id: "oof", label: "😭 Oof", cost: 4 },
];

// Rewards are unlocked with points. Points cannot be cashed out.
export const REWARDS: Reward[] = [
  { id: "stickers", name: "BetCheck sticker pack", cost: 150, blurb: "Extra reactions for your game chat." },
  { id: "hoodie", name: "BetCheck hoodie", cost: 800, blurb: "Lime on black. Wear it to the game." },
  { id: "jersey", name: "Team jersey", cost: 1500, blurb: "Replica jersey of your favorite team." },
  { id: "tickets", name: "Game tickets (pair)", cost: 3000, blurb: "Two seats to a live game." },
];

// Points a new account starts with.
export const START_POINTS = 500;

// The games the app starts with (hard-coded). They are copied into saved data on the first visit;
// after that the saved copy is used, and scores change only through the "Update score" form.
const SEED_GAMES: Game[] = [
  {
    id: "g1", sport: "NFL", home: "Eagles", away: "Wolves", homeScore: 0, awayScore: 0, status: "upcoming", clock: "Sun 1:00 PM",
    odds: { home: 2.1, draw: 3.4, away: 3.3 }, props: [],
  },
  {
    id: "g2", sport: "NBA", home: "Sharks", away: "Bears", homeScore: 96, awayScore: 92, status: "live", clock: "Q4 1:00",
    odds: { home: 2.6, draw: 3.1, away: 2.4 },
    props: [
      { id: "p1", player: "J. Carter", stat: "points", line: 24.5, over: 1.9, under: 1.9 },
      { id: "p2", player: "J. Carter", stat: "rebounds", line: 7.5, over: 1.85, under: 1.95 },
    ],
  },
  {
    id: "g3", sport: "MLB", home: "Hawks", away: "Foxes", homeScore: 4, awayScore: 2, status: "final", clock: "Final",
    odds: { home: 1.8, draw: 3.6, away: 4.5 }, props: [],
  },
  {
    id: "g4", sport: "WNBA", home: "Stars", away: "Comets", homeScore: 58, awayScore: 61, status: "live", clock: "Q3 4:10",
    odds: { home: 2.2, draw: 3.3, away: 2.8 },
    props: [{ id: "p3", player: "M. Vega", stat: "points", line: 18.5, over: 2.0, under: 1.8 }],
  },
  {
    id: "g5", sport: "NBA", home: "Kings", away: "Rockets", homeScore: 110, awayScore: 104, status: "final", clock: "Final",
    odds: { home: 1.9, draw: 3.5, away: 2.0 }, props: [],
  },
];

// The data for a brand-new visit: no users, no bets, no chat, and a fresh copy of the starting games.
export function emptyState(): AppState {
  return {
    users: {},
    session: null,
    // Copy each game (and its odds and props) so changing a score never changes SEED_GAMES itself.
    games: SEED_GAMES.map((g) => ({ ...g, odds: { ...g.odds }, props: g.props.map((p) => ({ ...p })) })),
    bets: [],
    messages: [],
    posts: [],
  };
}

// Reads the saved data from localStorage when the page opens.
// If nothing is saved yet, or the saved data is broken, starts fresh with emptyState().
export function loadState(): AppState {
  try {
    // Saved data is stored as one long text string.
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      // Turn the text back into a JavaScript object.
      const parsed = JSON.parse(raw) as AppState;
      // Fill in fields that older saves did not have.
      parsed.posts = parsed.posts ?? [];
      parsed.bets = parsed.bets ?? [];
      for (const user of Object.values(parsed.users)) user.redemptions = user.redemptions ?? [];
      for (const game of parsed.games) {
        game.sport = game.sport ?? "Other";
        game.props = game.props ?? [];
      }
      for (const post of parsed.posts) post.channel = post.channel ?? "global";
      // Very old bets had no market: treat them as moneyline bets.
      for (const bet of parsed.bets) {
        if (!bet.market) {
          bet.market = "moneyline";
          bet.label = bet.pick === "draw" ? "Draw" : "Moneyline";
        }
      }
      return parsed;
    }
  } catch {
    // Corrupt or unavailable storage: start fresh.
  }
  return emptyState();
}

// Writes all the data to localStorage as text. Called after every change (see save() in main.ts).
export function saveState(state: AppState): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

// Deletes all saved data. Used by the "Reset saved data" button.
export function clearState(): void {
  localStorage.removeItem(STORAGE_KEY);
}
