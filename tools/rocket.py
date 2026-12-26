# usage: python3 -I rocket.py <pvpoke gamemaster.json> <ScrapedDuck rocketLineups.json> out/rocket.json out/lineups.json
import json,sys,re
g=json.load(open(sys.argv[1]));R=json.load(open(sys.argv[2]))
M={}
for m in g['moves']:
    t=max(1,round((m.get('cooldown') or 500)/500))
    M[m['moveId']]={'n':m['name'],'t':m['type'],'p':m.get('power',0),'e':m.get('energy',0),'g':m.get('energyGain',0),'u':t}
mons=[];byname={}
for p in g['pokemon']:
    if p.get('released') is False: continue
    tags=p.get('tags',[])
    if 'teambuilderexclude' in tags: continue
    b=p['baseStats'];t=[y for y in p['types'] if y!='none']
    rec={'n':p['speciesName'],'t':t,'s':[b['atk'],b['def'],b['hp']],'f':[x for x in p['fastMoves'] if x in M],'c':[x for x in p['chargedMoves'] if x in M and x not in ('RETURN','FRUSTRATION')]}
    if 'shadow' in tags or p['speciesId'].endswith('_shadow'): rec['sh']=1
    if 'mega' in tags or '_mega' in p['speciesId'] or '_primal' in p['speciesId']: rec['mega']=1
    if 'legendary' in tags or 'mythical' in tags or 'ultrabeast' in tags: rec['leg']=1
    mons.append(rec); byname.setdefault(p['speciesName'].lower(),rec)
used={x for r in mons for x in r['f']+r['c']}
def resolve(name):
    n=name.lower()
    m=re.match(r'^(alolan|galarian|hisuian|paldean) (.+)$',n)
    if m: n=f"{m.group(2)} ({m.group(1)})"
    return byname.get(n) or byname.get(n+' (normal)') or next((v for k,v in byname.items() if k.startswith(n+' (') and '(shadow)' not in k),None)
out=[];miss=[]
for r in R:
    slots=[]
    for k in ('firstPokemon','secondPokemon','thirdPokemon'):
        sl=[]
        for p in r.get(k,[]):
            hit=resolve(p['name'])
            if not hit: miss.append(p['name'])
            sl.append({'n':p['name'],'t':p.get('types') or (hit or {}).get('t',[]),'s':(hit or {}).get('s',[150,150,150]),'c':1 if p.get('isEncounter') else 0,'sh':1 if p.get('canBeShiny') else 0})
        slots.append(sl)
    kind='boss' if 'Boss' in r.get('title','') else ('leader' if 'Leader' in r.get('title','') else 'grunt')
    out.append({'name':r['name'],'kind':kind,'type':r.get('type',''),'slots':slots})
json.dump({'moves':{k:v for k,v in M.items() if k in used},'mons':mons},open(sys.argv[3],'w'),separators=(',',':'))
json.dump(out,open(sys.argv[4],'w'),ensure_ascii=False)
print(len(mons),'attackers;',len(out),'lineups; unresolved:',miss)
