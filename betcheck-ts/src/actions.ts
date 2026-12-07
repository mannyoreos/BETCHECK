// Actions: every function that changes the saved data. They return an error message, or null on success.
// They only change the data in memory. main.ts calls save() afterwards to store it and redraw the page.
import { Bet, Channel, ChatMessage, Game, GameStatus, Pick, Post, Redemption } from "./types";
import { REWARDS, STICKERS } from "./store";
import { gameById, me, state } from "./state";
import { propLabel, teamFor, uid, winnerOf } from "./helpers";

// What the user is betting on: either a team to win (moneyline), or a player stat over/under (prop).
export type Selection = { market: "moneyline"; pick: Pick } | { market: "prop"; propId: string; side: "over" | "under" };

// ---------- actions: bets (points only) ----------

// Places a bet of `stake` points on a game. Takes the points from the user straight away.
export function placeBet(gameId: string, sel: Selection, stake: number): string | null {
  const user = me();
  const game = gameById(gameId);
  // Checks before anything changes. Each one stops here with a message if it fails.
  if (!user || !game) return "Log in first.";
  if (game.status === "final") return "That game is already over.";
  if (!Number.isInteger(stake) || stake <= 0) return "Enter a whole number of points, 1 or more.";
  if (stake > user.points) return `Not enough points (you have ${user.points}).`;

  let bet: Bet;
  if (sel.market === "moneyline") {
    // A bet on who wins. The odds are copied in now, so later odds changes do not affect it.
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
    // A bet on a player stat. Find the prop and make sure it can still be bet on.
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
  state.bets.push(bet); // add it to the list of all bets
  return null;
}

// Settles one bet. A win pays back stake x odds (rounded); a loss pays nothing (the stake was already taken).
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
// Goes through every open moneyline bet on this game and pays it if its pick matches the winner.
export function settleMoneyline(game: Game): void {
  const winner = winnerOf(game);
  for (const bet of state.bets) {
    // Skip bets on other games, bets already settled, and prop bets.
    if (bet.gameId !== game.id || bet.status !== "open" || bet.market !== "moneyline") continue;
    payBet(bet, bet.pick === winner);
  }
}

// Saves a new score and status from the "Update score" form.
// Setting the status to final also settles the game's moneyline bets.
export function updateScore(gameId: string, homeInput: string, awayInput: string, status: GameStatus): string {
  // The form gives text, so turn it into numbers and check they are whole and not negative.
  const home = Number(homeInput);
  const away = Number(awayInput);
  if (!Number.isInteger(home) || !Number.isInteger(away) || home < 0 || away < 0) {
    return "Scores must be whole numbers, 0 or more.";
  }
  const game = gameById(gameId);
  if (!game) return "Game not found.";
  if (game.status === "final") return "This game is already final."; // finished games are locked
  game.homeScore = home;
  game.awayScore = away;
  game.status = status;
  game.clock = status === "final" ? "Final" : game.clock;
  if (status === "final") settleMoneyline(game);
  return "Score saved.";
}

// Player prop results are entered by hand once the stat line is known.
// Records whether the player went over or under, then pays out every open bet on that prop.
export function setPropResult(gameId: string, propId: string, result: "over" | "under"): string {
  const game = gameById(gameId);
  const prop = game?.props.find((p) => p.id === propId);
  if (!game || !prop) return "Market not found.";
  if (prop.result) return "That market is already settled.";
  prop.result = result;
  for (const bet of state.bets) {
    if (bet.propId !== prop.id || bet.status !== "open") continue;
    payBet(bet, bet.side === result); // wins if the side picked matches the result
  }
  return `${propLabel(prop)} settled: ${result.toUpperCase()}.`;
}

// ---------- actions: rewards ----------

// Buys a reward with points and adds it to the user's redemption history.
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

// Sends a game chat message. Pass text for a normal message, or a stickerId to send a sticker (costs points).
export function postMessage(gameId: string, text: string, stickerId?: string): string | null {
  const user = me();
  if (!user) return "Log in first.";
  if (stickerId) {
    // Sticker: check it exists and the user can afford it, then take the points.
    const sticker = STICKERS.find((s) => s.id === stickerId);
    if (!sticker) return "Unknown sticker.";
    if (user.points < sticker.cost) return `${sticker.label} costs ${sticker.cost} points. You have ${user.points}.`;
    user.points -= sticker.cost;
  } else if (!text.trim()) {
    // Text message: do not allow an empty or spaces-only message.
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

// Adds a post to a channel on the Social page.
export function createPost(channel: Channel, text: string): string | null {
  const user = me();
  if (!user) return "Log in first.";
  const clean = text.trim(); // remove spaces at the start and end
  if (!clean) return "Write something first.";
  const post: Post = { id: uid(), author: user.username, text: clean, at: Date.now(), channel };
  state.posts.push(post);
  return null;
}
