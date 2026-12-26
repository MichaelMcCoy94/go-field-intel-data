// node fromleague.js league-<key>.json "<format title>" -> out-<key>.json for export.js
const TU=require('./teams.js'),E=require('./engine'),fs=require('fs');
const [file,title]=process.argv.slice(2);
const raw=JSON.parse(fs.readFileSync(file,'utf8'));const L=TU.decode(JSON.parse(JSON.stringify(raw)));
E.load(process.env.PVPOKE_SRC);const F=E.format(title);
const line=c=>{const r=F.rk.find(x=>x.speciesId===L.pool[c].id);return [r.speciesId,...r.moveset.slice(0,3)].join(',')};
const out={format:title,date:raw.date,current:{},best:{}};const K={'Meta':'meta','Anti-meta':'anti','Type coverage':'cov'};
for(const t of raw.teams){const s=TU.score(L,t.ids);out.best[K[t.k]]=[{lines:t.ids.map(line),a10:s.a10,a20:s.a20,ts:t.ts}]}
fs.writeFileSync('out-'+raw.key+'.json',JSON.stringify(out));console.error('ok');
