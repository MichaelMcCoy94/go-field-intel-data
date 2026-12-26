# usage: python3 -I dex.py <pvpoke gamemaster.json> <config.json> <out dex.json> <out pvpmoves.json>
# config.json: [{"l":"GL Mega","f":"mega-1500.json"}, {"l":"Mountain Cup (Dec 8)","f":"mountain-1500.json"}, ...]
# Always use PvPoke's own cup ranking file (rankings/<cup>/overall/rankings-<cp>.json, cup id from gamemaster formats).
# Do NOT build a cup by filtering all-1500 with "only"/"ban": PvPoke ranks cups against the cup's own meta, so filtered GL positions are wrong.
import json,sys
g=json.load(open(sys.argv[1]));cfg=json.load(open(sys.argv[2]))
M={m['moveId']:m for m in g['moves']}
T={p['speciesId']:[y for y in p['types'] if y!='none'] for p in g['pokemon']}
rk={}
for c in cfg:
    i=0
    for x in json.load(open(c['f'])):
        t=T.get(x['speciesId'],[])
        if c.get('only') and not any(y in c['only'] for y in t): continue
        if c.get('ban') and any(y in c['ban'] for y in t): continue
        i+=1; rk.setdefault(x['speciesId'],[]).append([c['l'],i,[M[m]['name'] if m in M else m for m in x['moveset']]])
out=[]
for p in g['pokemon']:
    if p.get('released') is False: continue
    b=p['baseStats']
    rec={'n':p['speciesName'],'t':T[p['speciesId']],'s':[b['atk'],b['def'],b['hp']]}
    # PvPoke's IV floor (Pokemon.js generateIVCombinations): 1 legendary/UB unless wildlegendary, 6 shadow legendary/UB, 10 untradeable
    tg=p.get('tags') or [];lg='legendary' in tg or 'ultrabeast' in tg;fl=0
    if lg and 'wildlegendary' not in tg: fl=1
    if lg and ('shadow' in tg or p['speciesId'].endswith('_shadow')): fl=6
    if 'untradeable' in tg: fl=10
    if fl: rec['fl']=fl
    if p['speciesId'] in rk: rec['r']=rk[p['speciesId']]
    out.append(rec)
open(sys.argv[3],'w').write('[\n'+',\n'.join(json.dumps(o,ensure_ascii=False,separators=(',',':')) for o in out)+'\n]\n')
mv={}
for m in g['moves']:
    turns=max(1,round((m.get('cooldown') or 500)/500))
    if m.get('energyGain'): mv[m['name']]={'t':m['type'],'k':'f','p':m['power'],'g':m['energyGain'],'u':turns}
    elif m.get('energy'): mv[m['name']]={'t':m['type'],'k':'c','p':m['power'],'e':m['energy']}
json.dump(mv,open(sys.argv[4],'w'),ensure_ascii=False,separators=(',',':'))
print(len(out),'dex;',len(mv),'moves;',sum(1 for o in out if 'r' in o),'ranked')
