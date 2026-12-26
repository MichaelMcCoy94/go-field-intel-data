// node export.js <out-*.json> <label> -> GO Field Intel team entries (JSON) with data-driven notes
const E=require('./engine'),T=require('./teamscore'),fs=require('fs');
const [file,label]=process.argv.slice(2);
const O=JSON.parse(fs.readFileSync(file,'utf8'));
const gm=E.load(process.env.PVPOKE_SRC||'/home/claude/pvpoke/src');const F=E.format(O.format);
const P=id=>gm.data.pokemon.find(p=>p.speciesId===id);
const mv=id=>{const m=gm.data.moves.find(x=>x.moveId===id);return m?m.name:id};
const disp=id=>{const p=P(id);let n=p.speciesName;let m;
 if(m=n.match(/^(.+) \(Mega( [XY])?\)$/))return 'Mega '+m[1]+(m[2]||'');
 if(m=n.match(/^(.+) \(Primal\)$/))return 'Primal '+m[1];
 if(m=n.match(/^(.+) \(Shadow\)$/))return 'Shadow '+m[1];
 if(m=n.match(/^(.+) \((Alolan|Galarian|Hisuian|Paldean)\)$/))return m[2]+' '+m[1];
 if(m=n.match(/^(.+) \(Origin\)$/))return 'Origin '+m[1];
 if(m=n.match(/^Kyurem \((Black|White)\)$/))return m[1]+' Kyurem';
 if(n==='Zacian (Crowned Sword)')return 'Crowned Zacian';
 return n};
const top10=F.rk.slice(0,10).map(r=>r.speciesId);
const K={meta:'Meta',anti:'Anti-meta',cov:'Type coverage'};
const res=[];
for(const k of ['meta','anti','cov']){
 const r=O.best[k][0],ids=r.lines.map(l=>l.split(',')[0]);
 const d=T.teamBuilder(F,r.lines);
 const beats=ids.map((id,i)=>top10.filter(o=>{const x=d.rankings.find(z=>z.speciesId===o);return x&&x.matchups[i].rating<500}).map(o=>disp(o)));
 const sc=id=>(F.rk.find(x=>x.speciesId===id)||{scores:[0,0]}).scores;
 // roles: best lead score leads, best closer score closes
 const ord=[...ids.keys()];const lead=ord.sort((a,b)=>sc(ids[b])[0]-sc(ids[a])[0])[0];
 const rest=ids.map((_,i)=>i).filter(i=>i!==lead);const close=rest.sort((a,b)=>sc(ids[b])[1]-sc(ids[a])[1])[0];const swap=rest.find(i=>i!==close);
 const role=i=>i===lead?'Lead':i===close?'Close':'Swap';
 const elite=r.lines.flatMap(l=>{const [id,...m]=l.split(',');const em=P(id).eliteMoves||[];return m.filter(x=>em.includes(x)).map(x=>`${mv(x)} on ${disp(id)}`)});
 const cur=O.current[k];
 const gaps=F.rk.slice(0,20).map(x=>x.speciesId).filter(o=>{const x=d.rankings.find(z=>z.speciesId===o);return x&&!x.matchups.some(m=>m.rating<500)}).map(disp);
 const parts=[`PvPoke Team Builder engine (${label}, ${O.date}): Coverage ${d.cov}, threat score ${d.ts}${cur?` (previous team ${cur.ts})`:''}; beats ${r.a10} of the top 10 and ${r.a20} of the top 20${gaps.length?' (gaps: '+gaps.slice(0,3).join(', ')+')':''}.`];
 parts.push(ids.map((id,i)=>beats[i].length?`${disp(id)} beats ${beats[i].slice(0,4).join(', ')}`:'').filter(Boolean).join('; ')+'.');
 parts.push(`Biggest threats: ${d.threats.slice(0,3).map(disp).join(', ')}.`);
 if(elite.length)parts.push(`Legacy moves (Elite TM or a past Community Day): ${elite.join(', ')}.`);
 if(r.lines.some(l=>l.split(',')[0].includes('_shadow')))parts.push('Uses a Shadow Pokémon.');
 res.push({k:K[k],why:parts.join(' '),p:[lead,swap,close].map(i=>{const [id,f,c1,c2]=r.lines[i].split(',');return [role(i),disp(id),`${mv(f)} · ${mv(c1)} / ${mv(c2)}`]})});
}
console.log(JSON.stringify(res,null,1));
