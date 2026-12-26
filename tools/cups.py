# python3 -I cups.py <pvpoke gamemaster.json> <events.json> <out gbl.json> -> prints "key<TAB>format title<TAB>ranking cup<TAB>cp<TAB>label" for each cup to build
# Reads the Battle League weeks that are live or start within 14 days, and matches each cup to a format PvPoke already ranks.
import json,sys,re,datetime
g=json.load(open(sys.argv[1]));ev=json.load(open(sys.argv[2]))
now=datetime.datetime.now(datetime.timezone.utc)
def ts(s):
    d=datetime.datetime.fromisoformat(s.replace('Z','+00:00'))
    return d if d.tzinfo else d.replace(tzinfo=datetime.timezone(datetime.timedelta(hours=-6)))
STD={'Great League':('gl','Great',1500),'Ultra League':('ul','Ultra',2500),'Master League':('ml','Master',10000)}
MEGA={'Great League: Mega Edition':('mgl','GL Mega',1500),'Ultra League: Mega Edition':('mul','UL Mega',2500),'Master League: Mega Edition':('mml','ML Mega',10000)}
weeks=[];cups={}
for e in ev:
    if e.get('eventType')!='go-battle-league' or not e.get('start') or not e.get('end'): continue
    if ts(e['end'])<=now or ts(e['start'])>now+datetime.timedelta(days=14): continue
    parts=[p.strip() for p in re.split(r',\s*and\s+|,\s*|\s+and\s+',e['name'].split(' | ')[0]) if p.strip()]
    L=[]
    for h in parts:
        hit=MEGA.get(h) or STD.get(h)
        if hit: L.append({'h':h,'k':hit[0],'lab':hit[1],'cp':hit[2]});continue
        cp=2500 if 'Ultra League' in h else 10000 if 'Master League' in h else 1500
        title=h.split(':')[0].strip()
        f=next((f for f in g['formats'] if f['title']==title and f['cp']==cp and f['cup'] not in ('custom','mega','all') and not f.get('hideRankings')),None)
        if f:
            k='cup-'+re.sub(r'[^a-z0-9]','',f['cup'].lower());cups[k]=(f['title'],f['cup'],cp,h)
            L.append({'h':h,'k':k,'lab':h,'cp':cp})
        else: L.append({'h':h,'k':None,'lab':h,'cp':cp})
    weeks.append({'s':e['start'],'e':e['end'],'l':L})
json.dump(weeks,open(sys.argv[3],'w'),ensure_ascii=False)
for k,(t,c,cp,h) in cups.items(): print('\t'.join([k,t,c,str(cp),h]))
