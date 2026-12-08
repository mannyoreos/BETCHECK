// BetCheck player compare: serves the page and fetches live NBA/NFL data from ESPN.
// Run with: node server.mjs   then open http://localhost:5050
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";

// **Settings and constants**
// This section sets the port, the folder the server reads files from, how long ESPN results are reused, and the NFL positions shown.
// The PORT environment variable overrides the default 5050 if you need a different port.
// Changing a value here changes it for the whole server.
const PORT = Number(process.env.PORT) || 5050;
const ROOT = import.meta.dirname;
const TTL_MS = 10 * 60 * 1000; // reuse ESPN results for 10 minutes
// NFL positions shown in the compare tool (DEF is added by loadNFL itself)
const NFL_POSITIONS = ["QB", "RB", "WR", "TE", "K"];

// **Public file allowlist**
// This section maps the URLs the browser may request to the files on disk that can be sent back.
// Anything not listed here is refused, so other files in the folder stay private.
// Each entry is URL path -> [file name on disk, Content-Type].
const PUBLIC = {
  "/": ["sports_checker_against.html", "text/html"],
  "/sports_checker_against.html": ["sports_checker_against.html", "text/html"],
  "/arena.jpg": ["arena.jpg", "image/jpeg"],
  "/nfl_field.jpg": ["nfl_field.jpg", "image/jpeg"],
};

// **In-memory cache**
// This section is a Map that remembers each league's player list after it has been loaded once.
// Entries are keyed by league name and store the time they were saved, so old ones can be ignored.
// The cache is cleared whenever the server restarts, so repeat visits skip ESPN until then.
const cache = new Map();

// **ESPN JSON helper**
// This section fetches a URL and turns the response into a JavaScript object.
// If ESPN answers with an error status, it throws so the caller can handle the failure.
// Every ESPN request in the file goes through this one function.
const getJson = async (url) => {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`ESPN ${res.status} for ${url}`);
  return res.json();
};

// **Concurrency pool**
// This section runs an async function over a list of items, but only a few at a time.
// This keeps ESPN from receiving hundreds of requests at once and getting rate-limited.
// Items that fail become null and are removed from the final result, so one bad player doesn't break the list.
async function pool(items, limit, fn) {
  const out = [];
  let next = 0;
  await Promise.all(Array.from({ length: limit }, async () => {
    while (next < items.length) {
      const i = next++;
      try { out[i] = await fn(items[i]); } catch { out[i] = null; }
    }
  }));
  return out.filter(Boolean);
}

// **Latest season row**
// This section finds one stat category in an ESPN stats response and returns the most recent season where the player played.
// It turns that season's numbers into an object keyed by the column headers, like { PTS: "25.1", REB: "7.2" }.
// It returns null if the category or a playing season can't be found.
function latestRow(statsJson, category) {
  const cat = statsJson.categories?.find((c) => c.name === category);
  if (!cat) return null;
  const gpIndex = cat.labels.indexOf("GP");
  const rows = (cat.statistics ?? []).filter((r) => Number(r.stats[gpIndex]) > 0);
  const row = rows[rows.length - 1];
  if (!row) return null;
  // Build an object like { PTS: "25.1", REB: "7.2", ... } using the header labels
  const map = {};
  cat.labels.forEach((label, i) => (map[label.trim()] = row.stats[i]));
  return map;
}

// **Number helpers**
// This section converts ESPN values into numbers so the averages can be calculated.
// ESPN writes big totals with commas ("1,120"), and missing values appear as "-", so both are handled here.
// perGame divides a season total by games played and rounds to one decimal place, returning 0 when there are no games.
const num = (v) => {
  const n = Number(String(v ?? "").replace(/,/g, ""));
  return Number.isFinite(n) ? n : 0;
};
const perGame = (total, games) => (num(games) > 0 ? +(num(total) / num(games)).toFixed(1) : 0);

// **Team list**
// This section asks ESPN for every team in one league (for example NBA or NFL).
// Each team comes back with its id, display name and logo, which the loaders use next.
// It returns just the team objects, not ESPN's wrapper around them.
async function teamList(sport, league) {
  const json = await getJson(`https://site.api.espn.com/apis/site/v2/sports/${sport}/${league}/teams`);
  return json.sports[0].leagues[0].teams.map((t) => t.team);
}

// **NBA loader**
// This section builds the NBA player list by loading every team's roster and then each player's season averages.
// Each player is kept with the four compare stats (points, rebounds, assists, FG%) and the ESPN id for later game-log lookups.
// Players with no stats yet this season are skipped.
async function loadNBA() {
  const teams = await teamList("basketball", "nba");
  // Fetch each team's roster (4 at a time), tagging every athlete with their team name
  const rosters = await pool(teams, 4, async (t) => {
    const r = await getJson(`https://site.api.espn.com/apis/site/v2/sports/basketball/nba/teams/${t.id}/roster`);
    return (r.athletes ?? []).map((p) => ({ p, team: t.displayName }));
  });
  // Then fetch each player's stats (8 at a time) and keep only the four compare stats
  return (await pool(rosters.flat(), 8, async ({ p, team }) => {
    const s = await getJson(`https://site.web.api.espn.com/apis/common/v3/sports/basketball/nba/athletes/${p.id}/stats`);
    const avg = latestRow(s, "averages");
    if (!avg) return null; // no stats yet this season -> skipped
    return {
      id: p.id, // ESPN athlete id, used to fetch the game log later
      name: p.fullName,
      team,
      position: p.position?.abbreviation ?? "",
      headshot: p.headshot?.href ?? "",
      labels: ["PPG", "RPG", "APG", "FG%"],
      values: [avg.PTS, avg.REB, avg.AST, avg["FG%"]],
    };
  }));
}

// **NFL loader**
// This section builds the NFL list in two parts: one entry per team defense, and then the offense and kicker players at the focus positions.
// Each position gets its own stat set (passing, rushing, receiving or kicking), converted to per-game averages where that makes sense.
// The result is one array with the defenses first, followed by the players.
async function loadNFL() {
  const teams = await teamList("football", "nfl");

  // One entry per team defense
  const defenses = await pool(teams, 6, async (t) => {
    const s = await getJson(`https://site.web.api.espn.com/apis/site/v2/sports/football/nfl/teams/${t.id}/statistics`);
    const cats = s.results?.stats?.categories ?? [];
    // Helper: pull one stat value out of a named category
    const find = (cat, name) => cats.find((c) => c.name === cat)?.stats.find((x) => x.name === name)?.value;
    const games = find("general", "gamesPlayed") ?? 1;
    return {
      name: t.displayName,
      team: t.displayName,
      position: "DEF",
      headshot: t.logos?.[0]?.href ?? "", // team logo is used instead of a headshot
      labels: ["SACKS/G", "INT/G", "TAKEAWAYS/G", "TFL/G"],
      values: [
        perGame(find("defensive", "sacks"), games),
        perGame(find("defensiveInterceptions", "interceptions"), games),
        perGame(find("miscellaneous", "totalTakeaways"), games),
        perGame(find("defensive", "tacklesForLoss"), games),
      ],
    };
  });

  // Offense and special teams players at the positions we focus on
  const rosters = await pool(teams, 6, async (t) => {
    const r = await getJson(`https://site.api.espn.com/apis/site/v2/sports/football/nfl/teams/${t.id}/roster`);
    // Only the offense, defense and special-teams groups; each group's players are in `items`
    const groups = (r.athletes ?? []).filter((g) => ["offense", "defense", "specialTeam"].includes(g.position));
    return groups.flatMap((g) => (g.items ?? []).map((p) => ({ p, team: t.displayName })));
  });
  // ESPN labels kickers "PK" in the roster; normalize to "K"
  const abbr = (p) => (p.position?.abbreviation === "PK" ? "K" : p.position?.abbreviation);
  // Keep only players at the positions we compare
  const wanted = rosters.flat().filter(({ p }) => NFL_POSITIONS.includes(abbr(p)));

  // Fetch each wanted player's stats and build the stat set that matches their position
  const players = await pool(wanted, 8, async ({ p, team }) => {
    const pos = abbr(p);
    const s = await getJson(`https://site.web.api.espn.com/apis/common/v3/sports/football/nfl/athletes/${p.id}/stats`);
    const base = { id: p.id, name: p.fullName, team, position: pos, headshot: p.headshot?.href ?? "" };

    // Quarterbacks: passing stats
    if (pos === "QB") {
      const r = latestRow(s, "passing");
      if (!r) return null;
      return { ...base, labels: ["PASS YDS/G", "PASS TD/G", "INT/G", "RATING"],
        values: [perGame(r.YDS, r.GP), perGame(r.TD, r.GP), perGame(r.INT, r.GP), r.RTG] };
    }
    // Running backs: rushing stats, plus receptions per game from receiving
    if (pos === "RB") {
      const ru = latestRow(s, "rushing");
      const re = latestRow(s, "receiving");
      if (!ru) return null;
      return { ...base, labels: ["RUSH YDS/G", "RUSH TD/G", "YPC", "REC/G"],
        values: [perGame(ru.YDS, ru.GP), perGame(ru.TD, ru.GP), ru.AVG, re ? perGame(re.REC, re.GP) : 0] };
    }
    // Receivers (WR and TE): receiving stats
    if (pos === "WR" || pos === "TE") {
      const re = latestRow(s, "receiving");
      if (!re) return null;
      return { ...base, labels: ["REC/G", "REC YDS/G", "REC TD/G", "YPR"],
        values: [perGame(re.REC, re.GP), perGame(re.YDS, re.GP), perGame(re.TD, re.GP), re.AVG] };
    }
    // Kickers: kicking stats (these are season totals, not per-game)
    if (pos === "K") {
      const k = latestRow(s, "kicking");
      if (!k) return null;
      return { ...base, labels: ["FG", "FG%", "LONG", "PTS"], values: [k.FG, k["FG%"], k.LNG, k.PTS] };
    }
    return null;
  });

  return [...defenses, ...players];
}

// **League cache lookup**
// This section returns a league's player list, using the cached copy if it is less than 10 minutes old.
// If the cache is stale or empty, it calls the matching loader and stores the new result with a timestamp.
// Any league other than NFL is treated as NBA.
async function getLeague(league) {
  const hit = cache.get(league);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.players;
  const players = league === "NFL" ? await loadNFL() : await loadNBA();
  cache.set(league, { at: Date.now(), players });
  return players;
}

// **Last 5 games stat spec**
// This section defines which stats appear in the "Last 5 games" box for each position.
// Each entry has the label shown on the card, the ESPN game-log stat name, and how the games are combined.
// The three combine modes are avg (per-game average), ratio (one total divided by another, like yards per carry) and pct (made/attempted shooting percentage).
const LAST5_SPEC = {
  NBA: [
    { label: "PPG", stat: "points", mode: "avg" },
    { label: "RPG", stat: "totalRebounds", mode: "avg" },
    { label: "APG", stat: "assists", mode: "avg" },
    { label: "FG%", stat: "fieldGoalsMade-fieldGoalsAttempted", mode: "pct" },
  ],
  QB: [
    { label: "PASS YDS/G", stat: "passingYards", mode: "avg" },
    { label: "PASS TD/G", stat: "passingTouchdowns", mode: "avg" },
    { label: "INT/G", stat: "interceptions", mode: "avg" },
    { label: "RATING", stat: "QBRating", mode: "avg" },
  ],
  RB: [
    { label: "RUSH YDS/G", stat: "rushingYards", mode: "avg" },
    { label: "RUSH TD/G", stat: "rushingTouchdowns", mode: "avg" },
    { label: "YPC", stat: "rushingYards", of: "rushingAttempts", mode: "ratio" },
    { label: "REC/G", stat: "receptions", mode: "avg" },
  ],
  WR: [
    { label: "REC/G", stat: "receptions", mode: "avg" },
    { label: "REC YDS/G", stat: "receivingYards", mode: "avg" },
    { label: "REC TD/G", stat: "receivingTouchdowns", mode: "avg" },
    { label: "YPR", stat: "receivingYards", of: "receptions", mode: "ratio" },
  ],
};
LAST5_SPEC.TE = LAST5_SPEC.WR; // tight ends use the same receiving stats

// **Last 5 games cache**
// This section is a Map that stores each player's last-5 averages after the first lookup.
// Entries are keyed by "league:id" and reuse the same 10-minute expiry as the league cache.
// This means switching back to a player you already looked at is instant.
const last5Cache = new Map(); // "league:id" -> { at, data }

// **Last 5 games calculation**
// This section fetches a player's game log from ESPN, takes the five most recent games, and averages the stats listed in LAST5_SPEC.
// It returns the games count, the labels and the rounded values, or null if the position has no spec or the player has no games.
// The result is cached so repeat requests for the same player don't call ESPN again.
async function getLast5(league, id, pos) {
  const spec = league === "NBA" ? LAST5_SPEC.NBA : LAST5_SPEC[pos];
  if (!spec) return null;

  const key = `${league}:${id}`;
  const hit = last5Cache.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.data;

  const sport = league === "NBA" ? "basketball/nba" : "football/nfl";
  const j = await getJson(`https://site.web.api.espn.com/apis/common/v3/sports/${sport}/athletes/${id}/gamelog`);
  // Each event's stats line up with j.names; turn each game into { statName: value }
  const events = j.seasonTypes?.[0]?.categories?.[0]?.events ?? [];
  const games = events.slice(0, 5).map((e) => {
    const row = {};
    j.names.forEach((n, i) => (row[n] = e.stats[i]));
    return row;
  });

  let data = null;
  if (games.length > 0) {
    const sum = (stat) => games.reduce((acc, g) => acc + num(g[stat]), 0);
    const values = spec.map((s) => {
      if (s.mode === "avg") return +(sum(s.stat) / games.length).toFixed(1);
      if (s.mode === "ratio") return +(sum(s.stat) / (sum(s.of) || 1)).toFixed(1);
      // pct: each game's value is "made-attempted"
      const made = games.reduce((acc, g) => acc + num(String(g[s.stat]).split("-")[0]), 0);
      const att = games.reduce((acc, g) => acc + num(String(g[s.stat]).split("-")[1]), 0);
      return +((made / (att || 1)) * 100).toFixed(1);
    });
    data = { games: games.length, labels: spec.map((s) => s.label), values };
  }
  last5Cache.set(key, { at: Date.now(), data });
  return data;
}

// **HTTP server and routes**
// This section is the web server that the browser talks to, and it handles every incoming request.
// It answers /api/players with the league list, /api/last5 with a player's recent averages, and the allowlisted static files.
// Any error is returned as a 500 response with the error message, and unknown paths get a 404.
const server = createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  try {
    // JSON API: ?league=NFL returns NFL data, anything else returns NBA
    if (url.pathname === "/api/players") {
      const league = url.searchParams.get("league") === "NFL" ? "NFL" : "NBA";
      const players = await getLeague(league);
      res.writeHead(200, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ league, count: players.length, players }));
    }

    // Last 5 games averages for one player: ?league=NFL&id=ESPN_ID&pos=QB
    if (url.pathname === "/api/last5") {
      const league = url.searchParams.get("league") === "NFL" ? "NFL" : "NBA";
      const data = await getLast5(league, url.searchParams.get("id"), url.searchParams.get("pos"));
      res.writeHead(200, { "Content-Type": "application/json" });
      return res.end(JSON.stringify(data)); // "null" when there is nothing to show
    }

    // Static files: anything not in PUBLIC is a 404
    const file = PUBLIC[url.pathname];
    if (!file) {
      res.writeHead(404, { "Content-Type": "text/plain" });
      return res.end("Not found");
    }
    const body = await readFile(join(ROOT, file[0]));
    res.writeHead(200, { "Content-Type": file[1] });
    res.end(body);
  } catch (err) {
    // Any ESPN or file error is reported to the browser as a 500 with the message
    res.writeHead(500, { "Content-Type": "text/plain" });
    res.end(`Could not load data: ${err.message}`);
  }
});

// **Startup**
// This section starts the server on localhost and prints the address to the console.
// Listening on 127.0.0.1 means only this computer can reach it, not other devices on your network.
// Once this runs, the page at http://localhost:5050 is ready to use.
server.listen(PORT, "127.0.0.1", () => {
  console.log(`BetCheck compare running at http://localhost:${PORT}`);
});
