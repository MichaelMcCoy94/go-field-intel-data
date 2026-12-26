# GO Field Intel data

Rebuilds everything the POGO Grimoire dashboard (GO Field Intel) shows with a script, no Claude usage:
headline, weekly plan, events, raid bosses and dates, field research and eggs (LeekDuck via ScrapedDuck),
Rocket lineups, PvPoke rankings, and Great/Ultra/Master, Mega and current cup teams scored with PvPoke's own engine.

**Run it:** Actions tab → "Refresh GO Field Intel data" → Run workflow. Takes about 15 minutes, plus npm's automated review.
The result is published to npm as `go-field-intel-data`; the dashboard loads it from jsDelivr.

**Battle League bans:** list Pokémon Niantic has made unavailable in `exclude.txt`.

Setup: on npmjs.com, open the package settings and add this repository as a trusted publisher
(workflow `refresh.yml`, direct `npm publish` allowed). No npm token is needed.
