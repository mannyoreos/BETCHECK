// The shapes of all the data in the app. These are TypeScript types only:
// they describe what each object must contain and disappear when the code is built.

// Which side a moneyline bet is on.
export type Pick = "home" | "draw" | "away";
// Where a game is: not started, being played, or finished.
export type GameStatus = "upcoming" | "live" | "final";
// Where a bet is: waiting for a result, won, or lost.
export type BetStatus = "open" | "won" | "lost";
// The kind of bet: who wins the game (moneyline) or a player stat over/under (prop).
export type BetMarket = "moneyline" | "prop";
// The chat channels on the Social page.
export type Channel = "global" | "nfl" | "nba" | "baseball" | "mls";

// Points only. Points cannot be cashed out; they unlock in-app rewards.
// One reward a user has bought with points.
export interface Redemption {
  id: string;
  item: string; // reward name, e.g. "BetCheck hoodie"
  cost: number; // points it cost
  at: number; // when it was redeemed (milliseconds timestamp)
}

// An account. The app now always uses the one default account (see state.ts).
export interface User {
  username: string;
  passwordHash: string; // left over from the old login page; empty for the default account
  points: number; // current balance
  redemptions: Redemption[]; // rewards bought so far
}

// A player points or rebounds market with over/under.
export interface Prop {
  id: string;
  player: string;
  stat: "points" | "rebounds";
  line: number; // the number to beat, e.g. 24.5
  over: number; // odds for going over the line
  under: number; // odds for staying under the line
  result?: "over" | "under"; // set once the result is entered by hand
}

// One game shown on the Live & Trading page.
export interface Game {
  id: string;
  sport: string; // "NFL", "NBA", ... used by the sport filter tabs
  home: string; // home team name
  away: string; // away team name
  homeScore: number;
  awayScore: number;
  status: GameStatus;
  clock?: string; // text shown for the time, e.g. "Q4 1:00" or "Sun 1:00 PM"
  odds: Record<Pick, number>; // moneyline odds
  props: Prop[]; // player prop markets for this game
}

// One bet placed by a user.
export interface Bet {
  id: string;
  owner: string; // username of who placed it
  gameId: string; // which game it is on
  market: BetMarket;
  pick?: Pick; // moneyline bets
  propId?: string; // prop bets
  side?: "over" | "under"; // prop bets
  label: string; // what was picked, e.g. "Sharks ML" or "J. Carter Over 24.5 points"
  stake: number; // points
  odds: number; // odds locked in when the bet was placed
  status: BetStatus;
  payout: number; // points returned on a win (stake x odds)
  placedAt?: number; // when it was placed (milliseconds timestamp)
}

// Something on the Rewards page that can be bought with points.
export interface Reward {
  id: string;
  name: string;
  cost: number; // points needed
  blurb: string; // short description under the name
}

// A sticker reaction that can be sent in game chat for a few points.
export interface Sticker {
  id: string;
  label: string; // emoji and text shown, e.g. "🔥 Fire"
  cost: number;
}

// One message in a game's chat. It has either text or a sticker.
export interface ChatMessage {
  id: string;
  gameId: string;
  user: string; // username of who sent it
  text?: string;
  stickerId?: string;
  at: number;
}

// A post written on the Social page.
export interface Post {
  id: string;
  author: string;
  text: string;
  at: number;
  channel: Channel; // which channel tab it was posted in
}

// Everything the app saves to localStorage, all in one object.
export interface AppState {
  users: Record<string, User>; // accounts, looked up by username
  session: string | null; // username of who is signed in
  games: Game[];
  bets: Bet[];
  messages: ChatMessage[]; // game chat messages
  posts: Post[]; // Social page posts
}
