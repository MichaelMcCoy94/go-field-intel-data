#!/usr/bin/env bash
# Script-only refresh of GO Field Intel's data (no Claude). Writes the npm package to work/pkg.
# Needs: curl, git, python3, node 20+. Network: raw.githubusercontent.com, github.com, registry.npmjs.org.
set -euo pipefail
R="$(cd "$(dirname "$0")" && pwd)"; W="$R/work"
rm -rf "$W"; mkdir -p "$W/dl" "$W/out" "$W/gbl" "$W/pkg"
RAW=https://raw.githubusercontent.com
get(){ curl -sSfL --retry 3 -o "$W/dl/$1" "$2"; }
echo "== download"
get GAME_MASTER.json $RAW/alexelgt/game_masters/refs/heads/master/GAME_MASTER.json
get gamemaster.json $RAW/pvpoke/pvpoke/master/src/data/gamemaster.json
for f in raids eggs rocketLineups; do get $f.json $RAW/bigfoott/ScrapedDuck/data/$f.json; done
for c in all mega; do for cp in 1500 2500 10000; do get $c-$cp.json $RAW/pvpoke/pvpoke/master/src/data/rankings/$c/overall/rankings-$cp.json; done; done
git clone -q --depth 1 https://github.com/pvpoke/pvpoke.git "$W/pvpoke"

echo "== pve, dex, rocket"
cd "$W/out"
python3 -I "$R/tools/pve.py" "$W/dl/GAME_MASTER.json" "$W/dl/gamemaster.json" pve.json
D="$W/dl"
cat > "$W/dexcfg.json" <<J
[{"l":"GL Mega","f":"$D/mega-1500.json"},{"l":"UL Mega","f":"$D/mega-2500.json"},{"l":"ML Mega","f":"$D/mega-10000.json"},{"l":"Great","f":"$D/all-1500.json"},{"l":"Ultra","f":"$D/all-2500.json"},{"l":"Master","f":"$D/all-10000.json"}]
J
python3 -I "$R/tools/dex.py" "$D/gamemaster.json" "$W/dexcfg.json" dex.json pvpmoves.json
python3 -I "$R/tools/rocket.py" "$D/gamemaster.json" "$D/rocketLineups.json" rocket.json "$W/lineups.json" | tee "$W/rocket.log"
grep -q 'unresolved: \[\]' "$W/rocket.log" || { echo "rocket lineups have unresolved Pokémon"; exit 1; }

echo "== GBL Mega leagues (PvPoke engine)"
EX="$(grep -v '^#' "$R/exclude.txt" | tr -d ' \r' | grep -v '^$' | paste -sd, - || true)"
cp "$R"/gbl/*.js "$W/gbl/"; cd "$W/gbl"; npm init -y >/dev/null; npm i -s jsdom@24 jquery@3 >/dev/null
export PVPOKE_SRC="$W/pvpoke/src" GBL_EXCLUDE="$EX"
declare -A T=([mgl]="Mega Great League" [mul]="Mega Ultra League" [mml]="Mega Master League")
declare -A LAB=([mgl]="Mega GL" [mul]="Mega UL" [mml]="Mega ML")
for k in mgl mul mml; do node build_league.js "${T[$k]}" $k 100 > log-$k.txt 2>&1 & done
wait
for k in mgl mul mml; do
  tail -n 1 log-$k.txt
  [ -s league-$k.json ] || { echo "league $k failed"; cat log-$k.txt; exit 1; }
  [ -n "$EX" ] && node repick.js $k "$EX"
  node verify.js $k > verify-$k.txt 2>&1; grep 'diffs' verify-$k.txt | cut -c1-80
  grep 'diffs' verify-$k.txt | grep -qE 'diffs [0,]+$' || { echo "verify $k: nonzero diffs"; exit 1; }
  node fromleague.js league-$k.json "${T[$k]}" 2>/dev/null
  node export.js out-$k.json "${LAB[$k]}" 2>/dev/null | sed -n '/^\[/,$p' > teams-$k.json
  cp league-$k.json "$W/out/"
done
cd "$W"; python3 -I "$R/tools/tops.py" "$D/gamemaster.json" "${EX:--}" "$D/mega-1500.json" "$D/mega-2500.json" "$D/mega-10000.json" > /dev/null

echo "== package"
VER="1.0.$(date -u +%Y%m%d%H%M)"
python3 -I "$R/live.py" "$W" "$W/pkg" "$VER" "${GITHUB_SERVER_URL:-https://github.com}/${GITHUB_REPOSITORY:-}"
ls -la "$W/pkg"
