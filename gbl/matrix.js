// Pairwise matchup matrix + exhaustive team search reproducing PvPoke Team Builder's threat score.
// Each (opponent, member) rating is independent in TeamRanker, so one solo run per candidate
// gives exact values for any team built from those candidates.
const E=require('./engine'),{grade}=require('./teamscore');

function lineOf(r){return [r.speciesId,...r.moveset.slice(0,3)].join(',')}

function build(F,poolN=60,extra=[]){
 const ranker=RankerMaster.getInstance();
 ranker.setShieldMode('average');ranker.applySettings(getDefaultMultiBattleSettings(),0);ranker.applySettings(getDefaultMultiBattleSettings(),1);
 ranker.setMetaGroup(F.meta);ranker.setPrioritizeMeta(true);ranker.setRecommendMoveUsage(true);ranker.setTargets([]);
 const lines=[...new Set([...F.rk.slice(0,poolN).map(lineOf),...extra])];
 const C=[];let opp=null;
 for(const l of lines){
  const battle=E.newBattle(F);const m=E.mon(F,battle,l);
  const data=ranker.rank([m],F.f.cp,battle.getCup(),[],'team-counters');
  const R=[...data.rankings].sort((a,b)=>a.index-b.index);
  if(!opp)opp=R.map(r=>({id:r.speciesId,p:r.pokemon,skip:r.speciesId.includes('_xs')||r.pokemon.hasTag('teambuilderexclude')}));
  m.fullReset();
  const rkE=F.rk.find(x=>x.speciesId===m.speciesId);
  C.push({line:l,id:m.speciesId,name:m.speciesName,dex:m.dex,mega:/_mega|_primal/.test(m.speciesId),
   rating:Int16Array.from(R.map(r=>r.matchups[0].rating)),
   bcm:Uint8Array.from(R.map(r=>{const q=r.pokemon;return q.bestChargedMove?Math.max(0,q.chargedMoves.findIndex(m=>m&&m.moveId===q.bestChargedMove.moveId)):0})),score:Float32Array.from(R.map(r=>r.score)),
   bulk:m.getEffectiveStat(1)*m.stats.hp,safety:rkE?rkE.scores[2]:60,cons:m.calculateConsistency(),
   rank:F.rk.findIndex(x=>x.speciesId===m.speciesId)+1||999,elite:m.fastMove.legacy||m.chargedMoves.some(c=>c&&c.legacy)});
 }
 // top-20 meta targets for "answered" metric
 const idx=new Map(opp.map((o,i)=>[o.id,i]));
 const top=F.rk.slice(0,20).map(r=>idx.get(r.speciesId)).filter(i=>i!==undefined);
 return {F,C,opp,top,sim:new Map(),tr:{}};
}

// Same call as TeamInterface: counter.calculateSimilarity(candidate, candidate.traits, false).
// On the site each rank() makes fresh Pokemon objects, so a candidate's FIRST check runs with
// traits undefined (falls back to the counter's own traits); later checks use the candidate's traits.
function similar(M,a,b,first){const k=a+'>'+b+(first?'f':'');let v=M.sim.get(k);
 if(v===undefined){const cand=M.opp[b].p;const tr=first?undefined:(M.tr[b]||(M.tr[b]=cand.generateTraits()));
  const x=M.opp[a].p.calculateSimilarity(cand,tr,false);v=(x==-1||x>=1000);M.sim.set(k,v)}return v}

function score(M,ids){
 const T=ids.map(i=>M.C[i]),n=T.length,O=M.opp.length;
 const order=new Array(O);
 for(let o=0;o<O;o++){let s=0;for(const t of T)s+=t.score[o];order[o]=[s/n,o]}
 order.sort((a,b)=>b[0]-a[0]);
 const pick=[];let ts=0;
 for(const [,o] of order){if(pick.length>=6)break;if(M.opp[o].skip)continue;
  if(pick.some((p,i)=>similar(M,p,o,i===0)))continue;
  let r=0;for(const t of T)r+=t.rating[o];pick.push(o);ts+=Math.floor(r/n)}
 ts=Math.round(ts/6);
 let a10=0,a20=0;const miss=[];
 M.top.forEach((o,k)=>{const ok=T.some(t=>t.rating[o]<500);if(ok){if(k<10)a10++;a20++}else miss.push(M.opp[o].p.speciesName)});
 const goal={1500:22000,2500:35000,10000:35000}[M.F.f.cp]||22000;
 const avg=f=>T.reduce((s,t)=>s+t[f],0)/n;
 return {team:T.map(t=>t.name),lines:T.map(t=>t.line),ts,cov:grade(1200-ts,680),bulk:grade(avg('bulk'),goal),safe:grade(avg('safety'),98),cons:grade(avg('cons'),98),
  a10,a20,miss,threats:pick.map(o=>M.opp[o].p.speciesName),ranks:T.map(t=>t.rank),elite:T.filter(t=>t.elite).map(t=>t.name)};
}

function legal(M,ids){const T=ids.map(i=>M.C[i]);if(T.filter(t=>t.mega).length>(M.F.f.cup==='mega'?1:0))return false;
 return new Set(T.map(t=>t.dex)).size===T.length}

// Exhaustive search over triples; filter(T) restricts members, key(res) sorts ascending
function search(M,filter,key,limit=5){
 const n=M.C.length,out=[];
 for(let i=0;i<n;i++)for(let j=i+1;j<n;j++)for(let k=j+1;k<n;k++){
  const ids=[i,j,k];if(!legal(M,ids)||!filter(ids.map(x=>M.C[x])))continue;
  out.push(score(M,ids));}
 out.sort((a,b)=>key(a)-key(b)||a.ts-b.ts);return out.slice(0,limit);
}
module.exports={build,score,search,legal,lineOf};
