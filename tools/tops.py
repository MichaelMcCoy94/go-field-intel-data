import json,re,sys
# python3 -I tops.py <gamemaster.json> <excludeIds comma or -> <rankings file>... -> tops.json {file stem: 10 display names, unavailable Pokémon skipped}
g=json.load(open(sys.argv[1]));N={p['speciesId']:p['speciesName'] for p in g['pokemon']}
EX=set(x for x in sys.argv[2].split(',') if x and x!='-')
def disp(i):
    n=N[i]
    m=re.match(r'^(.+) \(Mega( [XY])?\)$',n)
    if m: return 'Mega '+m[1]+(m[2] or '')
    m=re.match(r'^(.+) \(Primal\)$',n)
    if m: return 'Primal '+m[1]
    m=re.match(r'^(.+) \(Shadow\)$',n)
    if m: return 'Shadow '+disp(i.replace('_shadow',''))
    m=re.match(r'^(.+) \((Alolan|Galarian|Hisuian|Paldean)\)$',n)
    if m: return m[2]+' '+m[1]
    m=re.match(r'^(.+) \(Origin\)$',n)
    if m: return 'Origin '+m[1]
    m=re.match(r'^Kyurem \((Black|White)\)$',n)
    if m: return m[1]+' Kyurem'
    if n=='Zacian (Crowned Sword)': return 'Crowned Zacian'
    if n=='Zamazenta (Crowned Shield)': return 'Crowned Zamazenta'
    return n
out={}
import os
for p in sys.argv[3:]:
    f=os.path.basename(p)[:-5];r=[x['speciesId'] for x in json.load(open(p))]
    out[f]=[disp(i) for i in r if i.replace('_shadow','') not in EX][:10]
    print(f,out[f])
json.dump(out,open('tops.json','w'),ensure_ascii=False)
