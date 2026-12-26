const TU=require('./teams.js'),fs=require('fs');
const key=process.argv[2];const L=TU.decode(JSON.parse(fs.readFileSync(`league-${key}.json`,'utf8')));
const E=require('./engine'),T=require('./teamscore');E.load(process.env.PVPOKE_SRC);const F=E.format(L.title);
const line=c=>{const r=F.rk.find(x=>x.speciesId===L.pool[c].id);return [r.speciesId,...r.moveset.slice(0,3)].join(',')};
let diffs=[];const rnd=()=>Math.floor(Math.random()*L.pool.length);
const teams=L.teams.map(t=>t.ids);for(let i=0;i<60;i++){let t;do{t=[rnd(),rnd(),rnd()]}while(new Set(t).size<3||!TU.legal(L,t));teams.push(t)}
for(const t of teams){const js=TU.score(L,t).ts,ex=T.teamBuilder(F,t.map(line)).ts;diffs.push(js-ex);}
console.log(key,'js-exact diffs',diffs.join(','));
let s=Date.now();for(const t of L.teams.map(t=>t.ids))for(let k=0;k<3;k++)TU.swaps(L,t,k);console.log('9 slot swap searches ms',Date.now()-s);
