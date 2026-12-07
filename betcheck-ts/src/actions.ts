// Actions: every function that changes the saved data. They return an error message, or null on success.
import { Bet, Channel, ChatMessage, Game, GameStatus, Pick, Post, Redemption } from "./types";
import { REWARDS, START_POINTS, STICKERS } from "./store";
import { gameById, me, state } from "./state";
import { hash, propLabel, teamFor, uid, winnerOf } from "./helpers";

export type Selection = { market: "moneyline"; pick: Pick } | { market: "prop"; propId: string; side: "over" | "under" };

// ---------- actions: accounts ----------

export function register(username: string, password: string): string | null {
  if (!username) return "Pick a username.";
  if (password.length < 4) return "Password must be at least 4 characters.";
  if (state.users[username]) return "That username is taken.";
  state.users[username] = { username, passwordHash: hash(password), points: START_POINTS, redemptions: [] };
  state.session = username;
  return null;
}

export function login(username: string, password: string): string | null {
  const user = state.users[username];
  if (!user || user.passwordHash !== hash(password)) return "Wrong username or password.";
  state.session = username;
  return null;
}

// ---------- actions: bets (points only) ----------

export function placeBet(gameId: string, sel: Selection, stake: number): string | null {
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

export function payBet(bet: Bet, won: boolean): void {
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
export function settleMoneyline(game: Game): void {
  const winner = winnerOf(game);
  for (const bet of state.bets) {
    if (bet.gameId !== game.id || bet.status !== "open" || bet.market !== "moneyline") continue;
    payBet(bet, bet.pick === winner);
  }
}

export function updateScore(gameId: string, homeInput: string, awayInput: string, status: GameStatus): string {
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
export function setPropResult(gameId: string, propId: string, result: "over" | "under"): string {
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

export function redeem(rewardId: string): string | null {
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

export function postMessage(gameId: string, text: string, stickerId?: string): string | null {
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

export function createPost(channel: Channel, text: string): string | null {
  const user = me();
  if (!user) return "Log in first.";
  const clean = text.trim();
  if (!clean) return "Write something first.";
  const post: Post = { id: uid(), author: user.username, text: clean, at: Date.now(), channel };
  state.posts.push(post);
  return null;
}
