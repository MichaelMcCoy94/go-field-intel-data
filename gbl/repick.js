// node repick.js <key> <comma ids to exclude> : re-pick the 3 starting teams of league-<key>.json with build_league.js's exact rules,
// skipping teams that contain any excluded speciesId (Pokémon temporarily unavailable in GBL). Pool and ratings are unchanged.
const TU=require('./teams.js'),fs=require('fs');
const [key,exArg]=process.argv.slice(2);const ex=new Set(exArg.split(','));
const raw=JSON.parse(fs.readFileSync(`league-${key}.json`,'utf8'));const L=TU.decode(JSON.parse(JSON.stringify(raw)));
const pool=raw.pool,C=pool.length;const bad=i=>ex.has(pool[i].id.replace(/_shadow$/,''));
const before=raw.teams.map(t=>t.k+':'+t.ids.map(i=>pool[i].n).join('/')+' '+t.ts).join(' | ');
if(!raw.teams.some(t=>t.ids.some(bad))){console.error(key,'no change:',before);process.exit(0)}
const all=[];for(let i=0;i<C;i++){if(bad(i))continue;for(let j=i+1;j<C;j++){if(bad(j))continue;for(let k=j+1;k<C;k++){if(bad(k))continue;const ids=[i,j,k];if(!TU.legal(L,ids))continue;all.push(TU.best(L,ids))}}}
const used=new Set();const sh=r=>r.ids.filter(i=>pool[i].sh).length;const rk=i=>pool[i].rk;
const pickT=(f,kf)=>{const L2=all.filter(r=>f(r.ids)).sort((a,b)=>kf(a)-kf(b));const b0=L2[0];
 const cand=L2.filter(r=>Math.abs(r.ts-b0.ts)<=15&&Math.floor(kf(r)/1000)===Math.floor(kf(b0)/1000)).slice(0,200);
 cand.sort((x,y)=>x.ids.filter(i=>used.has(i)).length-y.ids.filter(i=>used.has(i)).length||sh(x)-sh(y)||x.ts-y.ts);const w=cand[0];w.ids.forEach(i=>used.add(i));return w};
const kTs=r=>r.ts,kAnti=r=>-(r.a10*100+r.a20)*1000+r.ts;
raw.teams=[['Meta',pickT(ids=>ids.every(i=>rk(i)<=15),kTs)],['Anti-meta',pickT(ids=>ids.every(i=>rk(i)>10),kAnti)],['Type coverage',pickT(()=>true,kTs)]].map(([k,r])=>({k,ids:r.ids,ts:r.ts}));
fs.writeFileSync(`league-${key}.json`,JSON.stringify(raw));
console.error(key,'before:',before);console.error(key,'after: ',raw.teams.map(t=>t.k+':'+t.ids.map(i=>pool[i].n).join('/')+' '+t.ts).join(' | '));
