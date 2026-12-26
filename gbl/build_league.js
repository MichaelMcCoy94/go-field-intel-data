// node build_league.js "<format title>" <key> [poolN]
// Exports everything the page needs to score any team drawn from the pool, exactly as matrix.js does:
// pool movesets/stats, every pool-vs-opponent rating (opponent's perspective, 0/1-shield average),
// opponent meta flags, the similarity checks PvPoke's threat filter uses, top-20 list and starting teams.
const E=require('./engine'),X=require('./matrix'),T=require('./teamscore'),fs=require('fs');
const [title,key,nArg]=process.argv.slice(2);
const gm=E.load(process.env.PVPOKE_SRC||'/home/claude/pvpoke/src');const F=E.format(title);
const P=id=>gm.data.pokemon.find(x=>x.speciesId===id);
const mv=id=>{const m=gm.data.moves.find(x=>x.moveId===id);return m?m.name:id};
const disp=id=>{let n=P(id).speciesName,m;
 if(m=n.match(/^(.+) \(Mega( [XY])?\)$/))return 'Mega '+m[1]+(m[2]||'');
 if(m=n.match(/^(.+) \(Primal\)$/))return 'Primal '+m[1];
 if(m=n.match(/^(.+) \(Shadow\)$/))return 'Shadow '+disp(id.replace('_shadow',''));
 if(m=n.match(/^(.+) \((Alolan|Galarian|Hisuian|Paldean)\)$/))return m[2]+' '+m[1];
 if(m=n.match(/^(.+) \(Origin\)$/))return 'Origin '+m[1];
 if(m=n.match(/^Kyurem \((Black|White)\)$/))return m[1]+' Kyurem';
 if(n==='Zacian (Crowned Sword)')return 'Crowned Zacian';if(n==='Zamazenta (Crowned Shield)')return 'Crowned Zamazenta';
 return n};
const rare=id=>(P(id).tags||[]).some(t=>['legendary','mythical','ultrabeast'].includes(t));
const N=+nArg||70;
// pool: top N plus anything the starting-team searches need (they search the same pool)
const M=X.build(F,N);
const O=M.opp.length,C=M.C.length;
// similarity inputs (Pokemon.calculateSimilarity): types, moves, and traits for each possible bestChargedMove.
// An opponent's bestChargedMove is whatever its last battle left, i.e. vs the team's last member (bcm table).
const oinfo=M.opp.map(o=>{const p=o.p;const cms=p.chargedMoves.filter(Boolean);
 const tr=cms.map((m,k)=>{p.bestChargedMove=p.chargedMoves[k];const t=p.generateTraits();return [t.pros.map(x=>x.trait),t.cons.map(x=>x.trait)]});
 return {b:p.speciesId.replace('_shadow',''),t:p.types.filter(x=>x!=='none'),f:p.fastMove.moveId,c:cms.map(m=>m.moveId),tr}});
const bcm=Buffer.from(Uint8Array.from(M.C.flatMap(c=>Array.from(c.bcm)))).toString('base64');
// pool entries
const sc=id=>(F.rk.find(x=>x.speciesId===id)||{scores:[0,0,0,0,0,0]}).scores;
// PvPoke's IV floor (Pokemon.js): 1 legendary/UB unless wildlegendary, 6 shadow legendary/UB, 10 untradeable
const ivfl=(q,sh)=>{const t=q.tags||[],lg=t.includes('legendary')||t.includes('ultrabeast');let f=0;if(lg&&!t.includes('wildlegendary'))f=1;if(lg&&sh)f=6;if(t.includes('untradeable'))f=10;return f};
const pool=M.C.map(c=>{const [id,f,c1,c2]=c.line.split(',');const p=P(id);const em=p.eliteMoves||[];
 const baseId=id.replace(/_shadow$/,'').replace(/_mega(_[xy])?$/,'').replace(/_primal$/,'');const bp=P(baseId)||p;
 return {id,n:disp(id),t:p.types.filter(x=>x!=='none'),mv:`${mv(f)} · ${mv(c1)} / ${c2?mv(c2):'—'}`,
  lg:[f,c1,c2].filter(x=>x&&em.includes(x)).map(mv),rk:c.rank,s:[bp.baseStats.atk,bp.baseStats.def,bp.baseStats.hp],base:baseId!==id&&!id.endsWith('_shadow')?disp(baseId):null,
  rare:rare(id)?1:0,sh:id.endsWith('_shadow')?1:0,mega:c.mega?1:0,fl:ivfl(bp,id.endsWith('_shadow')),dex:c.dex,ld:sc(id)[0],cl:sc(id)[1]}});
// ratings: Uint16 [c*O+o], opponent perspective
const buf=new Uint16Array(C*O);M.C.forEach((c,i)=>c.rating.forEach((v,o)=>buf[i*O+o]=v));
const metaIds=new Set(F.meta.map(m=>m.speciesId));
const out={key,title,cp:F.f.cp,date:new Date().toISOString().slice(0,10),pool,
 opp:{n:M.opp.map(o=>disp(o.id)),meta:M.opp.map(o=>metaIds.has(o.id)?1:0),skip:M.opp.map(o=>o.skip?1:0)},
 R:Buffer.from(buf.buffer).toString('base64'),
 oi:oinfo,bcm,top:M.top,topN:F.rk.slice(0,10).map(r=>disp(r.speciesId)),teams:[]};
// exhaustive search with the page's exact scorer
const TU=require('./teams.js');const L=TU.decode(JSON.parse(JSON.stringify(out)));
const all=[];for(let i=0;i<C;i++)for(let j=i+1;j<C;j++)for(let k=j+1;k<C;k++){const ids=[i,j,k];if(!TU.legal(L,ids))continue;
 // PvPoke's score depends on member order (last member); take the best order
 all.push(TU.best(L,ids))}
console.error(title,'scored',all.length,'teams (all orders)');
const used=new Set();const sh=r=>r.ids.filter(i=>pool[i].sh).length;const C3=r=>r.ids.map(i=>M.C[i]);
const pickT=(f,kf)=>{const L2=all.filter(r=>f(C3(r))).sort((a,b)=>kf(a)-kf(b));const b0=L2[0];
 const cand=L2.filter(r=>Math.abs(r.ts-b0.ts)<=15&&Math.floor(kf(r)/1000)===Math.floor(kf(b0)/1000)).slice(0,200);
 cand.sort((x,y)=>x.ids.filter(i=>used.has(i)).length-y.ids.filter(i=>used.has(i)).length||sh(x)-sh(y)||x.ts-y.ts);const w=cand[0];w.ids.forEach(i=>used.add(i));return w};
const kTs=r=>r.ts,kAnti=r=>-(r.a10*100+r.a20)*1000+r.ts;
out.teams=[['Meta',pickT(T3=>T3.every(c=>c.rank<=15),kTs)],['Anti-meta',pickT(T3=>T3.every(c=>c.rank>10),kAnti)],['Type coverage',pickT(()=>true,kTs)]].map(([k,r])=>({k,ids:r.ids,ts:r.ts}));
fs.writeFileSync(`league-${key}.json`,JSON.stringify(out));
// self-check: page-style scoring of starting teams vs exact
console.error(key,'teams',out.teams.map(t=>t.k+':'+t.ids.map(i=>pool[i].n).join('/')+' '+t.ts).join(' | '),'size',(fs.statSync(`league-${key}.json`).size/1024|0)+'KB');
