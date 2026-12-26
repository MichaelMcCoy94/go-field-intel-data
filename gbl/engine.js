// Runs PvPoke's own battle engine (MIT, github.com/pvpoke/pvpoke) headless in Node.
// Usage: const E=require('./engine'); E.load(pvpokeSrcDir); then E.format('Mega Ultra League') etc.
const fs=require('fs'),path=require('path'),vm=require('vm');
const {JSDOM}=require('jsdom');
let SRC,gm;

function load(src){
 SRC=src;
 const dom=new JSDOM('<!doctype html><html><body></body></html>',{url:'http://localhost/'});
 const w=dom.window;
 global.window=w;global.document=w.document;global.navigator=w.navigator;global.localStorage=w.localStorage;
 const jq=require('jquery');const $=jq.fn?jq:jq(w);global.$=global.jQuery=w.$=w.jQuery=$;
 const read=u=>{const p=u.replace(/^.*?data\//,'').split('?')[0];return JSON.parse(fs.readFileSync(path.join(SRC,'data',p),'utf8').replace(/^\uFEFF/,''))};
 const pend=[];$.ajax=o=>{pend.push(o)};global.__flush=()=>{while(pend.length){const o=pend.shift();o.success&&o.success(read(o.url))}};
 $.getJSON=(u,cb)=>{cb(read(u))};
 Object.assign(global,{host:'http://localhost/',webRoot:'/',siteVersion:'1',
  settings:{defaultIVs:'gamemaster',matrixDirection:'row',gamemaster:'gamemaster',xls:true,performanceMode:0}});
 global.InterfaceMaster={getInstance:()=>({init(){}}),getInterface:()=>null};
 global.getDefaultMultiBattleSettings=()=>({shields:1,ivs:'original',bait:1,levelCap:50,startHp:1,startEnergy:0,startCooldown:0,optimizeMoveTiming:true,startStatBuffs:[0,0]});
 const files=['GameMaster.js','pokemon/Pokemon.js','pokemon/Player.js','battle/DamageCalculator.js','battle/actions/ActionLogic.js','battle/timeline/TimelineEvent.js','battle/timeline/TimelineAction.js','battle/Battle.js','battle/rankers/TeamRanker.js'];
 for(const f of files)vm.runInThisContext(fs.readFileSync(path.join(SRC,'js',f),'utf8'),{filename:f});
 gm=GameMaster.getInstance();__flush();
 return gm;
}

// Format lookup by title, e.g. "Mega Ultra League", "Great League"
function format(title){
 // Standard leagues are PvPoke's default 'all' cup (site dropdown: Great/Ultra/Master League)
 const STD={'Great League':{title:'Great League',cup:'all',cp:1500,meta:'great'},'Ultra League':{title:'Ultra League',cup:'all',cp:2500,meta:'ultra'},'Master League':{title:'Master League',cup:'all',cp:10000,meta:'master'}};
 const f=gm.data.formats.find(x=>x.title===title)||STD[title];if(!f)throw new Error('format '+title);
 gm.loadRankingData({},'overall',f.cp,f.cup);
 const rk=gm.rankings[f.cup+'overall'+f.cp];
 if(f.meta&&!gm.groups[f.meta])gm.loadGroupData({},f.meta);
 return {f,rk,meta:gm.groups[f.meta]||[]};
}

function newBattle(F){const b=new Battle();b.setCP(F.f.cp);b.setCup(F.f.cup);return b}

// Build a Pokemon from an import line "speciesId,FAST,CH1,CH2"
function mon(F,battle,line){
 const [id,fa,c1,c2]=line.split(',');
 const p=new Pokemon(id,0,battle);p.initialize(F.f.cp);
 p.selectMove('fast',fa);p.selectMove('charged',c1,0);p.selectMove('charged',c2||'none',1);
 return p;
}

module.exports={load,format,newBattle,mon,get gm(){return gm}};
