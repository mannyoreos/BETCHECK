export type Pick = "home" | "draw" | "away";
export type GameStatus = "upcoming" | "live" | "final";
export type BetStatus = "open" | "won" | "lost";
export type BetMarket = "moneyline" | "prop";
export type Channel = "global" | "nfl" | "nba" | "baseball" | "mls";

// Points only. Points cannot be cashed out; they unlock in-app rewards.
export interface Redemption {
  id: string;
  item: string;
  cost: number;
  at: number;
}

export interface User {
  username: string;
  passwordHash: string;
  points: number;
  redemptions: Redemption[];
}

// A player points or rebounds market with over/under.
export interface Prop {
  id: string;
  player: string;
  stat: "points" | "rebounds";
  line: number;
  over: number;
  under: number;
  result?: "over" | "under";
}

export interface Game {
  id: string;
  sport: string;
  home: string;
  away: string;
  homeScore: number;
  awayScore: number;
  status: GameStatus;
  clock?: string;
  odds: Record<Pick, number>; // moneyline odds
  props: Prop[];
}

export interface Bet {
  id: string;
  owner: string;
  gameId: string;
  market: BetMarket;
  pick?: Pick; // moneyline bets
  propId?: string; // prop bets
  side?: "over" | "under"; // prop bets
  label: string; // what was picked, e.g. "Sharks ML" or "J. Carter Over 24.5 points"
  stake: number; // points
  odds: number;
  status: BetStatus;
  payout: number; // points returned on a win (stake x odds)
  placedAt?: number;
}

export interface Reward {
  id: string;
  name: string;
  cost: number;
  blurb: string;
}

export interface Sticker {
  id: string;
  label: string;
  cost: number;
}

export interface ChatMessage {
  id: string;
  gameId: string;
  user: string;
  text?: string;
  stickerId?: string;
  at: number;
}

export interface Post {
  id: string;
  author: string;
  text: string;
  at: number;
  channel: Channel;
}

export interface AppState {
  users: Record<string, User>;
  session: string | null;
  games: Game[];
  bets: Bet[];
  messages: ChatMessage[];
  posts: Post[];
}
