import requests

def get_roster_with_photos(sport: str, league: str, team_id: int):
    url = f"https://site.api.espn.com/apis/site/v2/sports/{sport}/{league}/teams/{team_id}/roster"
    res = requests.get(url).json()
    
    players = []
    # NFL groups roster by unit (offense/defense); NBA returns a flat list
    athletes_groups = res.get("athletes", [])
    for group in athletes_groups:
        items = group.get("items", [group]) 
        for p in items:
            players.append({
                "id": p["id"],
                "name": p["fullName"],
                "position": p.get("position", {}).get("abbreviation"),
                "headshot": p.get("headshot", {}).get("href")
            })
    return players

def get_player_stats(sport: str, league: str, athlete_id: str):
    url = f"https://site.web.api.espn.com/apis/common/v3/sports/{sport}/{league}/athletes/{athlete_id}/stats"
    return requests.get(url).json()

# Example 1: NFL (Chiefs = 12)
nfl_roster = get_roster_with_photos("football", "nfl", 12)
print("NFL Sample:", nfl_roster[0])
nfl_stats = get_player_stats("football", "nfl", nfl_roster[0]["id"])

# Example 2: NBA (Lakers = 13)
nba_roster = get_roster_with_photos("basketball", "nba", 13)
print("NBA Sample:", nba_roster[0])
nba_stats = get_player_stats("basketball", "nba", nba_roster[0]["id"])
