# GO Field Intel data

Rebuilds the data behind the GO Field Intel dashboard with a script, no Claude usage:
raid bosses (LeekDuck list via ScrapedDuck), Rocket lineups, eggs, PvPoke rankings,
and Mega Great/Ultra/Master League teams scored with PvPoke's own engine.

**Run it:** Actions tab → "Refresh GO Field Intel data" → Run workflow. Takes about 15 minutes.
The result is published to npm as `go-field-intel-data`; the dashboard loads it from jsDelivr.

**Not covered** (needs a Claude refresh): the headline, the week's events, event details,
raid and Max Battle notes, and cup teams.

**Battle League bans:** list Pokémon Niantic has made unavailable in `exclude.txt`.

Setup: on npmjs.com, open the package settings and add this repository as a trusted publisher
(workflow `refresh.yml`, direct `npm publish` allowed). No npm token is needed.
