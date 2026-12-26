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
for f in raids eggs rocketLineups events research; do get $f.json $RAW/bigfoott/ScrapedDuck/data/$f.json; done
for c in all mega; do for cp in 1500 2500 10000; do get $c-$cp.json $RAW/pvpoke/pvpoke/master/src/data/rankings/$c/overall/rankings-$cp.json; done; done
git clone -q --depth 1 https://github.com/pvpoke/pvpoke.git "$W/pvpoke"

echo "== battle league weeks and cups"
D="$W/dl"
python3 -I "$R/tools/cups.py" "$D/gamemaster.json" "$D/events.json" "$W/gbl.json" > "$W/cups-found.tsv"
: > "$W/cups.tsv"
while IFS=$'\t' read -r k title cup cp lab; do
  if get "$cup-$cp.json" "$RAW/pvpoke/pvpoke/master/src/data/rankings/$cup/overall/rankings-$cp.json"; then
    printf '%s\t%s\t%s\t%s\t%s\n' "$k" "$title" "$cup" "$cp" "$lab" >> "$W/cups.tsv"
  else echo "no PvPoke rankings yet: $lab"; fi
done < "$W/cups-found.tsv"
cat "$W/cups.tsv"

echo "== pve, dex, rocket"
cd "$W/out"
python3 -I "$R/tools/pve.py" "$D/GAME_MASTER.json" "$D/gamemaster.json" pve.json
python3 -I - "$D" "$W/cups.tsv" "$W/dexcfg.json" <<'P'
import json,sys
D,cups,out=sys.argv[1:4]
c=[('GL Mega','mega-1500'),('UL Mega','mega-2500'),('ML Mega','mega-10000')]
for x in open(cups,encoding='utf-8'):
    k,t,cup,cp,lab=x.rstrip('\n').split('\t');c.append((lab,f'{cup}-{cp}'))
c+=[('Great','all-1500'),('Ultra','all-2500'),('Master','all-10000')]
json.dump([{'l':l,'f':f'{D}/{f}.json'} for l,f in c],open(out,'w'))
P
python3 -I "$R/tools/dex.py" "$D/gamemaster.json" "$W/dexcfg.json" dex.json pvpmoves.json
python3 -I "$R/tools/rocket.py" "$D/gamemaster.json" "$D/rocketLineups.json" rocket.json "$W/lineups.json" | tee "$W/rocket.log"
grep -q 'unresolved: \[\]' "$W/rocket.log" || { echo "rocket lineups have unresolved Pokémon"; exit 1; }

echo "== GBL leagues and cups (PvPoke engine)"
EX="$(grep -v '^#' "$R/exclude.txt" | tr -d ' \r' | grep -v '^$' | paste -sd, - || true)"
cp "$R"/gbl/*.js "$W/gbl/"; cd "$W/gbl"; npm init -y >/dev/null; npm i -s jsdom@24 jquery@3 >/dev/null
export PVPOKE_SRC="$W/pvpoke/src" GBL_EXCLUDE="$EX"
KEYS=(mgl mul mml gl ul ml)
declare -A T=([mgl]="Mega Great League" [mul]="Mega Ultra League" [mml]="Mega Master League" [gl]="Great League" [ul]="Ultra League" [ml]="Master League")
declare -A LAB=([mgl]="Mega GL" [mul]="Mega UL" [mml]="Mega ML" [gl]="GL" [ul]="UL" [ml]="ML")
while IFS=$'\t' read -r k title cup cp lab; do KEYS+=("$k"); T[$k]="$title"; LAB[$k]="$title"; done < "$W/cups.tsv"
one(){ # build, re-pick without unavailable Pokémon, verify against PvPoke's own scorer, export
  local k=$1
  node build_league.js "${T[$k]}" "$k" 100 || return 1
  [ -s "league-$k.json" ] || return 1
  if [ -n "$EX" ]; then node repick.js "$k" "$EX" || return 1; fi
  node verify.js "$k" > "verify-$k.txt" 2>&1 || return 1
  grep 'diffs' "verify-$k.txt" | grep -qE 'diffs [0,]+$' || { echo "verify $k: nonzero diffs"; return 1; }
  node fromleague.js "league-$k.json" "${T[$k]}" 2>/dev/null || return 1
  node export.js "out-$k.json" "${LAB[$k]}" 2>/dev/null | sed -n '/^\[/,$p' > "teams-$k.tmp" || return 1
  [ -s "teams-$k.tmp" ] && mv "teams-$k.tmp" "teams-$k.json"
}
N="$(nproc)"
for k in "${KEYS[@]}"; do
  while [ "$(jobs -rp | wc -l)" -ge "$N" ]; do wait -n || true; done
  one "$k" > "log-$k.txt" 2>&1 &
done
wait || true
for k in "${KEYS[@]}"; do
  if [ -s "teams-$k.json" ]; then
    grep 'diffs' "verify-$k.txt" | cut -c1-80; tail -n 1 "log-$k.txt"
    case $k in cup-*) ;; *) cp "league-$k.json" "$W/out/";; esac
  else
    echo "$k (${T[$k]}) failed:"; tail -n 20 "log-$k.txt"
    case $k in cup-*) echo "continuing without teams for this cup";; *) exit 1;; esac
  fi
done
cd "$W"
CUPF=(); while IFS=$'\t' read -r k title cup cp lab; do CUPF+=("$D/$cup-$cp.json"); done < "$W/cups.tsv"
python3 -I "$R/tools/tops.py" "$D/gamemaster.json" "${EX:--}" "$D"/mega-{1500,2500,10000}.json "$D"/all-{1500,2500,10000}.json ${CUPF[@]+"${CUPF[@]}"} > /dev/null

echo "== package"
VER="1.0.$(date -u +%Y%m%d%H%M)"
python3 -I "$R/live.py" "$W" "$W/pkg" "$VER" "${GITHUB_SERVER_URL:-https://github.com}/${GITHUB_REPOSITORY:-}" "${EX:--}"
ls -la "$W/pkg"
