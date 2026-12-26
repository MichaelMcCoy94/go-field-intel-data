// PvE ranking math (GamePress-style comprehensive DPS/TDO). Shared by the page and the node check.
const TYPES=['normal','fire','water','electric','grass','ice','fighting','poison','ground','flying','psychic','bug','rock','ghost','dragon','dark','steel','fairy'];
// attacker type -> {defender type: multiplier} (Pokémon GO: SE 1.6, NVE 0.625, immune 0.390625)
const SE={normal:{},fire:{grass:1,ice:1,bug:1,steel:1},water:{fire:1,ground:1,rock:1},electric:{water:1,flying:1},grass:{water:1,ground:1,rock:1},ice:{grass:1,ground:1,flying:1,dragon:1},fighting:{normal:1,ice:1,rock:1,dark:1,steel:1},poison:{grass:1,fairy:1},ground:{fire:1,electric:1,poison:1,rock:1,steel:1},flying:{grass:1,fighting:1,bug:1},psychic:{fighting:1,poison:1},bug:{grass:1,psychic:1,dark:1},rock:{fire:1,ice:1,flying:1,bug:1},ghost:{psychic:1,ghost:1},dragon:{dragon:1},dark:{psychic:1,ghost:1},steel:{ice:1,rock:1,fairy:1},fairy:{fighting:1,dragon:1,dark:1}};
const NVE={normal:{rock:1,steel:1},fire:{fire:1,water:1,rock:1,dragon:1},water:{water:1,grass:1,dragon:1},electric:{electric:1,grass:1,dragon:1},grass:{fire:1,grass:1,poison:1,flying:1,bug:1,dragon:1,steel:1},ice:{fire:1,water:1,ice:1,steel:1},fighting:{poison:1,flying:1,psychic:1,bug:1,fairy:1},poison:{poison:1,ground:1,rock:1,ghost:1},ground:{grass:1,bug:1},flying:{electric:1,rock:1,steel:1},psychic:{psychic:1,steel:1},bug:{fire:1,fighting:1,poison:1,flying:1,ghost:1,steel:1,fairy:1},rock:{fighting:1,ground:1,steel:1},ghost:{dark:1},dragon:{steel:1},dark:{fighting:1,dark:1,fairy:1},steel:{fire:1,water:1,electric:1,steel:1},fairy:{fire:1,poison:1,steel:1}};
const IMM={normal:{ghost:1},electric:{ground:1},fighting:{ghost:1},poison:{steel:1},ground:{flying:1},psychic:{dark:1},ghost:{normal:1},dragon:{fairy:1}};
function eff(at,defTypes){let m=1;for(const d of defTypes){if(IMM[at]&&IMM[at][d])m*=0.390625;else if(SE[at][d])m*=1.6;else if(NVE[at]&&NVE[at][d])m*=0.625}return m}
const CPM={40:0.7903,50:0.84029999};
const WEATHER={none:[],sunny:['fire','grass','ground'],rainy:['water','electric','bug'],partly:['normal','rock'],cloudy:['fairy','fighting','poison'],windy:['dragon','flying','psychic'],snow:['ice','steel'],fog:['dark','ghost']};
const SKIP={RETURN:1,FRUSTRATION:1};
// opts: {lvl, boss:{types:[], def}, shadow:bool, elite:bool}
function score(mon,fId,cId,M,opts){
  const F=M[fId],C=M[cId];if(!F||!C)return null;
  const cpm=CPM[opts.lvl||40],sh=opts.shadow?1:0;
  const A=(mon.s[0]+15)*cpm*(sh?1.2:1),D=(mon.s[1]+15)*cpm*(sh?0.8333:1),HP=Math.floor((mon.s[2]+15)*cpm);
  const bossT=opts.boss?opts.boss.types:[],bossDef=opts.boss?opts.boss.def:180;
  const wb=WEATHER[opts.weather||'none']||[];
  const dmg=m=>0.5*m.p*(A/bossDef)*(mon.t.includes(m.t)?1.2:1)*(wb.includes(m.t)?1.2:1)*(bossT.length?eff(m.t,bossT):1)+0.5;
  const fd=F.d/1000,cd=C.d/1000;
  const FDPS=dmg(F)/fd,FEPS=F.e/fd,CDPS=dmg(C)/cd,CE=-C.e,CEPS=CE/cd;
  // incoming damage pressure: 900/Def, scaled by boss STAB types vs this attacker
  let inc=1;if(bossT.length){inc=bossT.map(t=>eff(t,mon.t)).reduce((a,b)=>a+b,0)/bossT.length}
  const y=900/D*inc;
  const x=0.5*CE+0.5*F.e;
  let dps=(FDPS*CEPS+CDPS*FEPS)/(CEPS+FEPS)+(CDPS-FDPS)/(CEPS+FEPS)*(0.5-x/HP)*y;
  if(CDPS<FDPS)dps=FDPS;
  const tdo=dps*HP/y,er=Math.pow(dps*dps*dps*tdo,0.25);
  return {dps,tdo,er};
}
// rank all attackers whose fast+charged are both type T (or any type when T is null and boss set)
function rank(data,T,opts){
  const M=data.moves,out=[];
  for(const mon of data.mons){
    const fs=[...mon.f,...(opts.elite?mon.ef||[]:[])],cs=[...mon.c,...(opts.elite?mon.ec||[]:[])].filter(c=>!SKIP[c]);
    const variants=[{shadow:false}];if(mon.sh&&opts.shadows!==false)variants.push({shadow:true});
    if(mon.mega&&opts.megas===false)continue;
    for(const v of variants){
      let best=null;
      for(const f of fs){if(T&&M[f].t!==T)continue;
        for(const c of cs){if(!M[c]||(T&&M[c].t!==T))continue;
          if(!T&&opts.boss&&eff(M[c].t,opts.boss.types)<1&&eff(M[f].t,opts.boss.types)<1)continue;
          const r=score(mon,f,c,M,{...opts,shadow:v.shadow});
          if(r&&(!best||r.er>best.er))best={...r,f,c,el:(mon.ef||[]).includes(f)||(mon.ec||[]).includes(c)}}}
      if(best)out.push({n:(v.shadow?'Shadow ':'')+mon.n,mega:!!mon.mega,sh:v.shadow,...best});
    }
  }
  return out.sort((a,b)=>b.er-a.er);
}
if(typeof module!=='undefined')module.exports={rank,score,eff,TYPES,WEATHER};
// Team GO Rocket counters: trainer-battle (PvP) move values, level 40 hundo, no shields.
// Per defender: offense = Atk × best turn damage (fast DPT + fast EPT × charged DPE, with STAB/effectiveness);
// bulk = Def × HP ÷ (defender Atk × its STAB effectiveness vs you). Score = mean over the lineup of √(offense × bulk).
function rocketRank(data,lineup,opts){
  const M=data.moves,cpm=0.7903,slots=lineup.filter(s=>s.length),out=[];
  for(const x of data.mons){
    if(x.mega&&opts.megas===false)continue;if(x.sh&&opts.shadows===false)continue;if(x.leg&&opts.legend===false)continue;
    const A=(x.s[0]+15)*cpm*(x.sh?1.2:1),Df=(x.s[1]+15)*cpm*(x.sh?0.8333:1),HP=Math.floor((x.s[2]+15)*cpm);
    const bulk=slots.map(sl=>sl.map(d=>{const inc=d.t.length?Math.max(...d.t.map(t=>eff(t,x.t))):1;return Df*HP/((d.s[0]+15)*0.7*inc)}));
    let best=null;
    for(const fi of x.f){const F=M[fi];if(!F)continue;
      for(const ci of x.c){const C=M[ci];if(!C||!C.e)continue;let tot=0;
        slots.forEach((sl,si)=>{let s=0;sl.forEach((d,di)=>{
          const fe=eff(F.t,d.t)*(x.t.includes(F.t)?1.2:1),ce=eff(C.t,d.t)*(x.t.includes(C.t)?1.2:1);
          const dpt=F.p*fe/F.u+(F.g/F.u)*(C.p*ce/C.e);s+=Math.sqrt(A*dpt*bulk[si][di])});tot+=s/sl.length});
        tot/=slots.length;if(!best||tot>best.sc)best={sc:tot,f:fi,c:ci}}}
    if(best)out.push({n:x.n+(x.sh&&!/Shadow/.test(x.n)?' (Shadow)':''),mega:!!x.mega,sh:!!x.sh,leg:!!x.leg,...best});
  }
  out.sort((a,b)=>b.sc-a.sc);return out;
}
if(typeof module!=='undefined')module.exports.rocketRank=rocketRank;
