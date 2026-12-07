// Filler content for the demo: fake people, fake chat, fake live feed.
// Replace these with real data when the app has users and games feeding it.
import { Channel } from "./types";

// The channel tabs on the Social page: the id used in code, and the name shown on the tab.
export const CHANNELS: { id: Channel; label: string }[] = [
  { id: "global", label: "Global" },
  { id: "nfl", label: "NFL" },
  { id: "nba", label: "NBA" },
  { id: "baseball", label: "Baseball" },
  { id: "mls", label: "MLS" },
];

// One made-up post on the Social page.
export interface FakeMessage {
  user: string;
  text: string;
  likes: number;
  minsAgo: number; // shown as "12m ago"; it never changes
}

// Made-up posts for each Social channel. Always shown above the real posts.
export const FAKE_CHAT: Record<Channel, FakeMessage[]> = {
  global: [
    { user: "JayMoney", text: "Banking on the Sharks at home tonight. Their defense has been different all season.", likes: 84, minsAgo: 12 },
    { user: "KellyPicks", text: "Two-leg builder for the late slate. Keeping it clean.", likes: 129, minsAgo: 38 },
    { user: "SharpAngle", text: "Live under still has value after that timeout.", likes: 41, minsAgo: 52 },
    { user: "JTailz", text: "Who's tailing the Hawks ML? Cashing or cooked?", likes: 27, minsAgo: 75 },
    { user: "CourtsideKate", text: "That block was unreal. Chills.", likes: 63, minsAgo: 96 },
  ],
  nfl: [
    { user: "GridironGus", text: "Eagles -2.5 feels like a trap line. Anyone else on the Wolves?", likes: 58, minsAgo: 9 },
    { user: "TheParlayChef", text: "Three-leg NFL parlay, all unders. Tell me why I'm wrong.", likes: 33, minsAgo: 24 },
    { user: "RedZoneRita", text: "Hawks defense looks sluggish in the red zone.", likes: 19, minsAgo: 47 },
    { user: "FieldGoalFred", text: "Kicker props are free money this week, trust me.", likes: 71, minsAgo: 80 },
  ],
  nba: [
    { user: "MikeKnows", text: "Sharks defense is clamping now. Live under looks good.", likes: 47, minsAgo: 4 },
    { user: "ValueHunter", text: "Carter over 24.5 points is the best prop on the board tonight.", likes: 88, minsAgo: 17 },
    { user: "BoardCrasher", text: "Rebounds market is mispriced. Taking the over.", likes: 22, minsAgo: 35 },
    { user: "CourtVision", text: "Bears bench is the reason they're still in this one.", likes: 36, minsAgo: 61 },
  ],
  baseball: [
    { user: "DiamondDan", text: "Starter is losing the zone. Bullpen is about to get busy.", likes: 29, minsAgo: 14 },
    { user: "PitchPerfect", text: "Foxes ML at +400 is tempting, but the lineup is cold.", likes: 17, minsAgo: 40 },
    { user: "BullpenBen", text: "Clean eighth inning. Bullpen is back in form.", likes: 24, minsAgo: 70 },
  ],
  mls: [
    { user: "MLSMaven", text: "Set piece goals are the story of this season.", likes: 15, minsAgo: 21 },
    { user: "PressingPete", text: "High press from both sides tonight. Expect chances.", likes: 11, minsAgo: 44 },
    { user: "OffsideOlly", text: "That VAR call was a joke. Still backing the home side.", likes: 39, minsAgo: 66 },
  ],
};

// One made-up play in the live feed on the right side of Live & Trading.
export interface FeedItem {
  player: string;
  headline: string;
  detail: string;
  reactions: number;
  comments: number;
  minsAgo: number;
}

// The made-up live feed. The same items show for every game.
export const FAKE_FEED: FeedItem[] = [
  { player: "J. Carter", headline: "0/2 free throws", detail: "J. Carter · 20 pts", reactions: 401, comments: 446, minsAgo: 1 },
  { player: "M. Vega", headline: "Missed 25' three", detail: "M. Vega · 2/7", reactions: 352, comments: 233, minsAgo: 2 },
  { player: "T. Camara", headline: "Drive layup", detail: "T. Camara · 26 pts", reactions: 208, comments: 86, minsAgo: 3 },
  { player: "R. Ortiz", headline: "Missed 7' pull-up two", detail: "R. Ortiz · 7/15", reactions: 129, comments: 41, minsAgo: 4 },
  { player: "S. Patel", headline: "3-straight missed FG", detail: "S. Patel · 4/13", reactions: 286, comments: 119, minsAgo: 4 },
  { player: "D. Lee", headline: "Layup", detail: "D. Lee · 13 pts", reactions: 148, comments: 80, minsAgo: 5 },
];
