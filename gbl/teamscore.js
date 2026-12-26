// Replicates PvPoke Team Builder's threat score + coverage grade (TeamInterface.js) using its TeamRanker.
const E=require('./engine');
function grade(v,goal){const p=v/goal;return p>=.9?'A':p>=.8?'B':p>=.7?'C':p>=.6?'D':'F'}
function teamBuilder(F,lines,opts={}){
 const battle=E.newBattle(F);
 const team=lines.map(l=>E.mon(F,battle,l));
 const ranker=RankerMaster.getInstance();
 const s=getDefaultMultiBattleSettings();
 ranker.setShieldMode('average');ranker.applySettings(s,0);ranker.applySettings(getDefaultMultiBattleSettings(),1);
 ranker.setMetaGroup(F.meta);ranker.setPrioritizeMeta(true);ranker.setRecommendMoveUsage(true);ranker.setTargets([]);
 const data=ranker.rank(team,F.f.cp,battle.getCup(),[],'team-counters');
 const R=data.rankings,counter=[];let ts=0;
 for(const r of R){if(counter.length>=6)break;
  if(r.speciesId.includes('_xs')||r.pokemon.hasTag('teambuilderexclude'))continue;
  const sim=counter.some(c=>{const x=c.calculateSimilarity(r.pokemon,r.pokemon.traits,false);return x==-1||x>=1000});
  if(!sim){counter.push(r.pokemon);ts+=r.rating}}
 ts=Math.round(ts/6);
 return {ts,cov:grade(1200-ts,680),threats:counter.map(p=>p.speciesId),rankings:R};
}
module.exports={teamBuilder,grade};
