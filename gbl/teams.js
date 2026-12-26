// GO Field Intel: league carousel + swappable teams.
// Scores teams in the browser from engine-precomputed data (league-<key>.json), reproducing
// PvPoke Team Builder's threat score: meta-weighted matchup score, top 6 dissimilar threats, average rating.
(function(root){
'use strict';
const LEAGUES=[
 {key:'gl',n:'Great League',cp:1500},{key:'ul',n:'Ultra League',cp:2500},{key:'ml',n:'Master League',cp:10000},
 {key:'mgl',n:'Mega Great League',cp:1500},{key:'mul',n:'Mega Ultra League',cp:2500},{key:'mml',n:'Mega Master League',cp:10000}];
const CACHE={};
function decode(L){
 const bin=atob(L.R),u8=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u8[i]=bin.charCodeAt(i);
 L.r=new Uint16Array(u8.buffer);L.O=L.opp.n.length;L.mega=L.key.charAt(0)==='m';
 if(L.trn)for(const o of L.oi)o.tr=o.tr.map(t=>[t[0].map(i=>L.trn[i]),t[1].map(i=>L.trn[i])]);
 const b2=atob(L.bcm);L.b=new Uint8Array(b2.length);for(let i=0;i<b2.length;i++)L.b[i]=b2.charCodeAt(i);
 // per-pair matchup score (TeamRanker.js, team-counters context, prioritize meta on)
 L.sc=new Float32Array(L.r.length);
 for(let c=0;c<L.pool.length;c++)for(let o=0;o<L.O;o++){const r=L.r[c*L.O+o];let s=r>500?500+Math.pow(r-500,.75):r/2;
  if(s>500){if(L.opp.meta[o])s+=(1000-s)*.85;else s-=(s-500)*.15}L.sc[c*L.O+o]=s}
 return L;
}
// Pokemon.calculateSimilarity(candidate, traits, false) as TeamInterface calls it: a = threat already picked,
// b = candidate. Traits follow each opponent's bestChargedMove, left by its battle vs the team's last member.
function similar(L,a,b,first,last){
 const A=L.oi[a],B=L.oi[b];if(A.b===B.b)return true;
 let s=0;for(const t of B.t)if(A.t.includes(t))s+=400;
 if(B.f===A.f)s+=350;
 for(const m of B.c)for(const n of A.c)if(m===n)s+=200;
 const tB=B.tr[L.b[last*L.O+b]]||B.tr[0]||[[],[]],tA=A.tr[L.b[last*L.O+a]]||A.tr[0]||[[],[]],P=first?tA:tB;
 for(const x of tB[0])for(const y of P[0]){if(x===y){s+=100;if(x==='Bulky')s+=150;if(x==='Extremely Bulky')s+=350}
  if(x==='Bulky'&&y==='Extremely Bulky')s+=25;if(x==='Extremely Bulky'&&y==='Bulky')s+=25}
 for(const x of tB[1])for(const y of P[1]){if(x===y)s+=50;if(x==='Less Bulky'&&y==='Glass Cannon')s+=25;if(x==='Glass Cannon'&&y==='Less Bulky')s+=25}
 return s>=1000;
}
function grade(v,goal){const p=v/goal;return p>=.9?'A':p>=.8?'B':p>=.7?'C':p>=.6?'D':'F'}
function score(L,ids){
 const O=L.O,n=ids.length,tot=new Float64Array(O),ord=new Array(O);
 for(const c of ids){const b=c*O;for(let o=0;o<O;o++)tot[o]+=L.sc[b+o]}
 for(let o=0;o<O;o++)ord[o]=o;
 ord.sort((a,b)=>tot[b]-tot[a]);
 const pick=[];let ts=0;
 for(const o of ord){if(pick.length>=6)break;if(L.opp.skip[o])continue;
  if(pick.some((p,i)=>similar(L,p,o,i===0,ids[n-1])))continue;
  let r=0;for(const c of ids)r+=L.r[c*O+o];pick.push(o);ts+=Math.floor(r/n)}
 ts=Math.round(ts/6);
 let a10=0,a20=0;const miss=[];
 L.top.forEach((o,k)=>{if(ids.some(c=>L.r[c*O+o]<500)){if(k<10)a10++;a20++}else miss.push(L.opp.n[o])});
 return {ts,cov:grade(1200-ts,680),a10,a20,miss,threats:pick.slice(0,3).map(o=>L.opp.n[o])};
}
// PvPoke's result depends on which member is listed last (threat filter state); use the best listing order
function best(L,ids){let b=null;for(let k=0;k<ids.length;k++){const o=ids.filter((_,i)=>i!==k).concat(ids[k]);const r=score(L,o);if(!b||r.ts<b.ts)b={...r,ids:o}}return b}
function legal(L,ids){const s=new Set();let m=0;for(const c of ids){const p=L.pool[c];if(s.has(p.dex))return false;s.add(p.dex);m+=p.mega}return m<=(L.mega?1:0)}
// five best replacements for one slot, ranked by the whole team's threat score
function swaps(L,ids,slot,k=5){
 const out=[];
 for(let c=0;c<L.pool.length;c++){if(ids.includes(c))continue;const t=ids.slice();t[slot]=c;if(!legal(L,t))continue;out.push({c,ts:best(L,t).ts})}
 out.sort((a,b)=>a.ts-b.ts||L.pool[a.c].rk-L.pool[b.c].rk);return out.slice(0,k);
}
// 5 suggestions for every slot, with no Pokémon suggested for more than one slot of the same team:
// take the best (slot, Pokémon) pairs by resulting threat score, skipping Pokémon already suggested.
function swapSets(L,ids,k=5){
 const all=[];ids.forEach((_,slot)=>swaps(L,ids,slot,Infinity).forEach(x=>all.push({...x,slot})));
 all.sort((a,b)=>a.ts-b.ts||L.pool[a.c].rk-L.pool[b.c].rk);
 const used=new Set(),out=ids.map(()=>[]);
 for(const x of all){const d=L.pool[x.c].dex;if(out[x.slot].length>=k||used.has(d))continue;out[x.slot].push(x);used.add(d)}
 return out;
}
function roles(L,ids){
 const by=f=>ids.slice().sort((a,b)=>L.pool[b][f]-L.pool[a][f]);
 const lead=by('ld')[0],close=by('cl').filter(c=>c!==lead)[0],swap=ids.find(c=>c!==lead&&c!==close);
 return [[lead,'Lead'],[swap,'Swap'],[close,'Close']];
}
if(typeof module!=='undefined'){module.exports={decode,score,best,swaps,swapSets,legal,roles,LEAGUES};return}

// ---------- page UI ----------
const FI=root.FI,$=FI.$,e=FI.e,tp=FI.tp;
let cur=null;const state={};let BOX=null,OWN={};
const pct=(r)=>`#${r[0]} (${r[1]}%)`;
const store={get(k){try{return localStorage.getItem(k)}catch(_){return null}},set(k,v){try{localStorage.setItem(k,v)}catch(_){}}};
function ivLine(L,p){
 if(L.cp>=10000)return '<div class="ivchip">Best IVs <b>15/15/15</b></div>';
 if(typeof IV==='undefined')return '';
 const fl=p.fl!=null?p.fl:(FI.ivFloor?FI.ivFloor(p.n):0),r=IV.table(p.s,L.cp,50,fl).rows[0]; // PvPoke IV floors: 1 legendary, 6 shadow legendary, 10 untradeable
 return `<div class="ivchip">Best IVs <b>${r.a}/${r.d}/${r.s} · Lv ${r.l} · CP ${r.cp}</b>${p.base?` (power up ${e(p.base)})`:''}</div>`;
}
function owned(L,p){
 if(p.sh||!OWN[p.id])return '';
 const best=OWN[p.id].slice().sort((a,b)=>L.cp>=10000?0:(a.r[L.cp]?a.r[L.cp][0]:1e4)-(b.r[L.cp]?b.r[L.cp][0]:1e4))[0];
 return `<div class="own">You have one: ${best.iv.join('/')}${L.cp<10000&&best.r[L.cp]?` · rank ${pct(best.r[L.cp])} as ${e(best.as)}`:''}${best.from!==best.as?` (log: ${e(best.from)})`:''}</div>`;
}
function card(L,ti){
 const st=state[L.key][ti],ids=st.ids,s=best(L,ids),T=L.teams[ti],changed=ids.join()!==T.ids.join();
 const SS=swapSets(L,ids);
 const rows=roles(L,ids).map(([c,role])=>{const p=L.pool[c],slot=ids.indexOf(c);
  const sw=SS[slot].map(x=>{const d=x.ts-s.ts;return `<button type="button" class="swp" data-lg="${L.key}" data-t="${ti}" data-s="${slot}" data-c="${x.c}">${e(L.pool[x.c].n)} <i>${x.ts}${d?` (${d>0?'+':''}${d})`:''}</i></button>`}).join('');
  return `<li><span class="rank">#${p.rk} ${e(L.title)}</span><span class="role">${role}</span><b>${e(p.n)}</b> ${p.t.map(tp).join('')}${ivLine(L,p)}${owned(L,p)}${FI.moves(p.mv)}${p.lg.length?`<div class="note">Legacy move: ${p.lg.map(e).join(', ')}</div>`:''}<div class="swaps"><span class="note">Swap for</span>${sw}</div><div class="try"><input type="text" class="pick" list="pl-${L.key}" autocomplete="off" spellcheck="false" placeholder="Test any of the top ${L.pool.length}…" aria-label="Swap ${e(p.n)} for another Pokémon" data-lg="${L.key}" data-t="${ti}" data-s="${slot}"><button type="button" class="go" data-lg="${L.key}" data-t="${ti}" data-s="${slot}">Swap</button><span class="msg" aria-live="polite"></span></div></li>`}).join('');
 return `<div class="card"><h4>${e(T.k)}${changed?` <button type="button" class="rst" data-lg="${L.key}" data-t="${ti}">Reset</button>`:''}</h4>
  <p class="sub">Threat score <b>${s.ts}</b> · Coverage ${s.cov} · beats ${s.a10}/10 and ${s.a20}/20 of the top 20${s.miss.length?` · gaps: ${s.miss.slice(0,3).map(e).join(', ')}`:''}</p>
  <ul class="team">${rows}</ul><p class="note">Biggest threats: ${s.threats.map(e).join(', ')}. Swap numbers are the team's threat score with that Pokémon in (lower is better).</p></div>`;
}
function drawLeague(L){
 if(!state[L.key])state[L.key]=L.teams.map(t=>({ids:t.ids.slice()}));
 clearTimeout(drawLeague.t);drawLeague.t=setTimeout(()=>render(L),15);
}
function render(L){
 if(cur!==L.key)return;
 $('leagues').innerHTML=`<h3>${e(L.title)}</h3><div class="chips" style="margin-bottom:12px">${L.topN.map((t,i)=>`<span>${i+1}. ${e(t)}</span>`).join('')}</div>
  <div class="grid">${L.teams.map((_,i)=>card(L,i)).join('')}</div>
  <datalist id="pl-${L.key}">${L.pool.map(p=>`<option value="${e(p.n)}"></option>`).join('')}</datalist>
  <p class="note">Scored with PvPoke's battle engine (Team Builder method: 0- and 1-shield average, meta-weighted threats) on ${e(L.date)}. Swaps come from PvPoke's top ${L.pool.length} for this league.</p>`;
}
async function select(key){
 cur=key;store.set('fi-league',key);
 document.querySelectorAll('#lgcar button').forEach(b=>b.setAttribute('aria-selected',b.dataset.k===key));
 if(!CACHE[key]){$('leagues').innerHTML='<p class="note">Loading matchups…</p>';
  try{CACHE[key]=decode(await (await fetch(`league-${key}.json`)).json())}catch(_){$('leagues').innerHTML='<p class="note">League data did not load.</p>';return}}
 if(cur===key)drawLeague(CACHE[key]);
}
async function loadBox(){
 try{BOX=await (await fetch('mybox.json')).json()}catch(_){BOX=[]}
 OWN={};for(const b of BOX)for(const r of b.ev){(OWN[r.id]=OWN[r.id]||[]).push({iv:b.iv,as:r.n,from:b.n,r:{1500:r[1500],2500:r[2500]}})}
 const o=$('boxout');if(!o)return;
 if(!BOX.length){o.innerHTML='<p class="note">No Pokémon logged yet.</p>';return}
 const rows=BOX.slice().sort((a,b)=>Math.min(...a.ev.map(r=>Math.min(r[1500][0],r[2500][0])))-Math.min(...b.ev.map(r=>Math.min(r[1500][0],r[2500][0]))));
 o.innerHTML=`<div class="scroll"><table class="stack"><thead><tr><th>Pokémon</th><th>IVs</th><th>Level</th><th>Great League</th><th>Ultra League</th></tr></thead><tbody>${rows.map(b=>`<tr><td><b>${e(b.n)}</b>${b.conf==='exact'?'':` <span class="note">(${b.conf}${b.alts&&b.alts.length?'; also fits 0/'+b.alts.map(e).join(', 0/'):''})</span>`}</td><td class="num">${b.iv.join('/')}</td><td class="num">${b.lv}</td><td>${b.ev.map(r=>`${e(r.n)} ${pct(r[1500])}`).join('<br>')}</td><td>${b.ev.map(r=>`${e(r.n)} ${pct(r[2500])}`).join('<br>')}</td></tr>`).join('')}</tbody></table></div>`;
 if(cur&&CACHE[cur])drawLeague(CACHE[cur]);
}
// find a pool member by name: exact, then unique starts-with, then unique contains (case and accents ignored)
const norm=t=>String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
function findPool(L,q){
 const n=norm(q);if(!n)return {err:'Type a Pokémon name.'};
 const names=L.pool.map(p=>norm(p.n));let i=names.indexOf(n);if(i>=0)return {c:i};
 for(const f of [x=>x.startsWith(n),x=>x.includes(n)]){const hit=names.map((x,j)=>f(x)?j:-1).filter(j=>j>=0);
  if(hit.length===1)return {c:hit[0]};if(hit.length>1)return {err:`More than one match: ${hit.slice(0,4).map(j=>L.pool[j].n).join(', ')}${hit.length>4?'…':''}. Pick one from the list.`}}
 return {err:`Not in PvPoke's top ${L.pool.length} for ${L.title}, so there is no matchup data to score it.`};
}
function trySwap(box){
 const inp=box.querySelector('.pick'),msg=box.querySelector('.msg'),L=CACHE[inp.dataset.lg];if(!L)return;
 const ti=+inp.dataset.t,slot=+inp.dataset.s,ids=state[L.key][ti].ids,r=findPool(L,inp.value);
 const bad=t=>{msg.textContent=t;msg.classList.add('bad')};
 if(r.err)return bad(r.err);
 if(ids[slot]===r.c)return bad(`${L.pool[r.c].n} is already in that slot.`);
 const t=ids.slice();t[slot]=r.c;
 if(!legal(L,t))return bad(ids.some(c=>c!==ids[slot]&&L.pool[c].dex===L.pool[r.c].dex)?`${L.pool[r.c].n} shares a Pokédex number with a teammate.`:'Only one Mega is allowed per team.');
 state[L.key][ti].ids=t;drawLeague(L);
}
function init(){
 loadBox();
 $('lgcar').innerHTML=LEAGUES.map(l=>`<button type="button" role="option" data-k="${l.key}" aria-selected="false">${e(l.n)}<small>${l.cp>=10000?'No CP cap':'CP '+l.cp}</small></button>`).join('');
 $('lgcar').addEventListener('click',ev=>{const b=ev.target.closest('button');if(b)select(b.dataset.k)});
 $('leagues').addEventListener('click',ev=>{
  const b=ev.target.closest('.swp,.rst');if(!b)return;const L=CACHE[b.dataset.lg],ti=+b.dataset.t;
  if(b.classList.contains('rst'))state[L.key][ti].ids=L.teams[ti].ids.slice();
  else state[L.key][ti].ids[+b.dataset.s]=+b.dataset.c;
  drawLeague(L)});
 $('leagues').addEventListener('click',ev=>{const b=ev.target.closest('.try .go');if(b)trySwap(b.closest('.try'))});
 $('leagues').addEventListener('keydown',ev=>{if(ev.key==='Enter'&&ev.target.classList.contains('pick')){ev.preventDefault();trySwap(ev.target.closest('.try'))}});
 $('leagues').addEventListener('change',ev=>{const i=ev.target;if(!i.classList||!i.classList.contains('pick'))return;const L=CACHE[i.dataset.lg];if(L&&L.pool.some(p=>norm(p.n)===norm(i.value)))trySwap(i.closest('.try'))});
 $('leagues').addEventListener('input',ev=>{const m=ev.target.closest&&ev.target.closest('.try');if(m){const s=m.querySelector('.msg');s.textContent='';s.classList.remove('bad')}});
 const saved=store.get('fi-league');select(LEAGUES.some(l=>l.key===saved)?saved:'ul');
}
root.TeamUI={init,redraw:()=>{if(cur&&CACHE[cur])drawLeague(CACHE[cur])}};
if(document.readyState!=='loading')init();else document.addEventListener('DOMContentLoaded',init);
})(typeof window!=='undefined'?window:globalThis);
