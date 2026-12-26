# python3 -I live.py <work dir> <pkg dir> <version> <repo url>
# Assembles the npm package the dashboard loads: live.js (small, read on every page view) and one f-<file>.js per data file.
import json,re,sys,os,datetime
W,P,VER,REPO=sys.argv[1:5];EX=[x for x in (sys.argv[5] if len(sys.argv)>5 else '-').split(',') if x and x!='-']
J=lambda p:json.load(open(os.path.join(W,p),encoding='utf-8'))
pve=J('out/pve.json');names=[m['n'] for m in pve['mons']];TY={m['n']:m['t'] for m in pve['mons']}
STOP={'forme','form','wearing'}
def words(s): return frozenset(w for w in re.sub(r'[^a-z0-9 ]',' ',s.lower()).split() if w not in STOP)
BYW={}
for n in names: BYW.setdefault(words(n),n)
WX={'sunny':'sunny','clear':'sunny','rainy':'rainy','partly cloudy':'partly','partlycloudy':'partly','cloudy':'cloudy','windy':'windy','snow':'snow','fog':'fog'}
bosses=[];unmapped=[]
for r in J('dl/raids.json'):
    nm=r['name'].strip();lab=nm;sh=False
    m=re.match(r'^(.*?) wearing (.*)$',nm,re.I)
    if m:
        base=m[1];cos=m[2].lower();lab=('Holiday ' if ('holiday' in cos or 'winter' in cos) else 'Costume ')+base;nm=base
    if nm.startswith('Shadow '): sh=True;nm=nm[7:]
    m=re.match(r'^(.*?) \((.*?)\)$',nm)
    if m:
        form=re.sub(r'\s*forme?$','',m[2],flags=re.I);nm=f'{m[1]} {form}'
        if not lab.startswith(('Holiday ','Costume ')): lab=('Shadow ' if sh else '')+f'{form} {m[1]}'
    n=BYW.get(words(nm))
    if not n: unmapped.append(r['name']);continue
    t=r.get('tier','');mt=re.search(r'(\d)-Star',t)
    c='mega' if 'Mega' in t or 'Primal' in t else (int(mt[1]) if mt else None)
    if c is None: unmapped.append(r['name']);continue
    tier=('Mega' if c=='mega' else f'{c}★')+(' Shadow' if sh else '')
    w=[]
    for x in r.get('boostedWeather',[]):
        k=WX.get(x.get('name','').lower())
        if k and k not in w: w.append(k)
    bosses.append({'l':lab,'n':n,'c':c,'tier':tier,'w':w,'t':TY[n],'shiny':1 if r.get('canBeShiny') else 0,'_sh':sh})
order=lambda b:({5:0,'mega':2,3:3,1:5}.get(b['c'],6)+(1 if b['_sh'] and b['c'] in (5,3) else 0))
bosses.sort(key=order)
# events: LeekDuck's calendar via ScrapedDuck. Times ending in Z are worldwide (UTC); the rest are local wall-clock times.
UTC=datetime.timezone.utc;now=datetime.datetime.now(UTC)
def ts(s):
    d=datetime.datetime.fromisoformat(s.replace('Z','+00:00'));return d if d.tzinfo else d.replace(tzinfo=datetime.timezone(datetime.timedelta(hours=-6)))
TW={}
for k,l in {'sunny':['fire','grass','ground'],'rainy':['water','electric','bug'],'partly':['normal','rock'],'cloudy':['fairy','fighting','poison'],'windy':['dragon','flying','psychic'],'snow':['ice','steel'],'fog':['dark','ghost']}.items():
    for x in l: TW[x]=k
def bossname(nm):
    m=re.match(r'^(.*?) \((.*?)\)$',nm)
    if not m: return nm,nm
    form=re.sub(r'\s*formes?$','',m[2],flags=re.I);return f'{form} {m[1]}',f'{m[1]} {form}'
def detail(x):
    o=[];s=x.get('spotlight');c=x.get('communityday');r=x.get('raidbattles')
    if s:
        if s.get('bonus'): o.append(s['bonus'])
        sh=[p['name'] for p in s.get('list') or [s] if p.get('canBeShiny')]
        if sh: o.append('Shiny possible: '+', '.join(sh))
    if c:
        b=[re.sub(r'\*+$','',y['text']).strip() for y in c.get('bonuses',[])]
        if b: o.append('; '.join(b))
        sh=[p['name'] for p in c.get('shinies',[])]
        if sh: o.append('Shiny possible: '+', '.join(sh))
    if r:
        sh=[p['name'] for p in r.get('bosses',[]) if p.get('canBeShiny')]
        if sh: o.append('Shiny possible: '+', '.join(sh))
    if x.get('promocodes'): o.append('Promo code: '+', '.join(x['promocodes']))
    return '. '.join(o)
events=[]
for e in J('dl/events.json'):
    if not e.get('start') or not e.get('end') or e.get('eventType')=='season': continue
    a,b=ts(e['start']),ts(e['end'])
    if b<now-datetime.timedelta(days=1) or a>now+datetime.timedelta(days=60): continue
    x=e.get('extraData') or {};cut=lambda s:s[:16]+('Z' if s.endswith('Z') else '')
    o={'n':e['name'].split(' | ')[0].strip(),'k':e['eventType'],'s':cut(e['start']),'e':cut(e['end']),'w':detail(x)}
    if str(e.get('link','')).startswith('https://leekduck.com/'): o['l']=e['link']
    m=re.match(r'^(?:\[.*?\] )?(Dynamax|Gigantamax) (.+?)(?: during Max Monday| Max Battle Day.*)$',o['n'])
    if m:
        mm=BYW.get(words(bossname(m[2])[1]))
        if mm: o['mx']=[f'{m[1]} {m[2]}',mm];o['mt']=TY[mm]
    events.append(o)
events.sort(key=lambda o:(ts(o['s']),o['n']))
# raid rotation dates, and bosses that start within 15 days (raids.json only lists today's)
for e in J('dl/events.json'):
    if e.get('eventType')!='raid-battles' or not e.get('start') or not e.get('end'): continue
    a,b=ts(e['start']),ts(e['end'])
    if b<now-datetime.timedelta(days=10) or a>now+datetime.timedelta(days=15): continue
    sh='Shadow' in e['name'];mega=bool(re.search(r'in (Super )?(Mega|Primal) Raids',e['name']))
    ms=re.search(r'(\d)-star',e['name'],re.I);c='mega' if mega else int(ms[1]) if ms else 5
    for p in ((e.get('extraData') or {}).get('raidbattles') or {}).get('bosses',[]):
        lab,nm=bossname(p['name'].strip());n=BYW.get(words(nm))
        if not n: unmapped.append(p['name']);continue
        hit=[x for x in bosses if x['n']==n and x['_sh']==sh]
        if hit:
            for x in hit:
                if 'e' not in x or ts(x['e'])<now: x['s'],x['e']=e['start'][:16],e['end'][:16]
        elif b>now:
            tier=('Mega' if c=='mega' else f'{c}★')+(' Shadow' if sh else '')
            bosses.append({'l':('Shadow ' if sh else '')+lab,'n':n,'c':c,'tier':tier,'w':list(dict.fromkeys(TW[t] for t in TY[n])),'t':TY[n],'shiny':1 if p.get('canBeShiny') else 0,'s':e['start'][:16],'e':e['end'][:16],'_sh':sh})
for b in bosses: del b['_sh']
research=[]
for q in J('dl/research.json'):
    txt=re.sub(r'\s+',' ',re.sub(r'<[^>]+>','',q.get('text',''))).strip()
    if txt and q.get('rewards'): research.append([q.get('type') or 'event',txt,list(dict.fromkeys(x['name'] for x in q['rewards']))])
# eggs
eggs=J('dl/eggs.json');grp={}
for e in eggs:
    k=e['eggType'];sub='as' if e.get('isAdventureSync') else ('gift' if e.get('isGiftExchange') else 'std')
    grp.setdefault(k,{}).setdefault(sub,[])
    if e['name'] not in grp[k][sub]: grp[k][sub].append(e['name'])
km=lambda k:float(re.match(r'[\d.]+',k)[0]) if re.match(r'[\d.]+',k) else 99
lines=[]
for k in sorted(grp,key=km):
    g=grp[k];parts=[]
    if g.get('std'): parts.append(', '.join(g['std']))
    if g.get('as'): parts.append('AS: '+', '.join(g['as']))
    if g.get('gift'): parts.append('Gift: '+', '.join(g['gift']))
    lines.append(f'{k}: '+'; '.join(parts))
tops=J('tops.json')
pvp={}
cups=[x.rstrip('\n').split('\t') for x in open(os.path.join(W,'cups.tsv'),encoding='utf-8') if x.strip()]
for k,f in [('mgl','mega-1500'),('mul','mega-2500'),('mml','mega-10000'),('gl','all-1500'),('ul','all-2500'),('ml','all-10000')]+[(c[0],f'{c[2]}-{c[3]}') for c in cups]:
    tf=f'gbl/teams-{k}.json';pvp[k]={'top':tops[f],'teams':J(tf) if os.path.exists(os.path.join(W,tf)) else []}
PN={p['speciesId']:p['speciesName'] for p in J('dl/gamemaster.json')['pokemon']}
banned=list(dict.fromkeys(re.sub(r' \(.*\)$','',PN.get(x,x)) for x in EX))
files=['dex.json','pvpmoves.json','pve.json','rocket.json']+[f'league-{k}.json' for k in ('gl','ul','ml','mgl','mul','mml')]
os.makedirs(P,exist_ok=True)
for f in files:
    txt=open(os.path.join(W,'out',f)).read().strip()
    json.loads(txt)
    open(os.path.join(P,'f-'+f[:-5]+'.js'),'w',encoding='utf-8').write('GOFI_FILE('+json.dumps(f)+','+txt+');\n')
ct=now-datetime.timedelta(hours=6)  # Central (standard time is close enough for the date label)
live={'v':VER,'at':now.strftime('%Y-%m-%dT%H:%MZ'),'day':ct.strftime('%Y-%m-%d'),'label':ct.strftime('%a %b ')+str(ct.day),
 'repo':REPO.rstrip('/') if REPO.rstrip('/').count('/')>=4 else '','bosses':bosses,'unmapped':unmapped,'eggs':lines,
 'events':events,'research':research,'gbl':J('gbl.json'),'cups':[[c[4],int(c[3])] for c in cups],'banned':banned,
 'rocket':J('lineups.json'),'pvp':pvp,'dexLabels':[x['l'] for x in J('dexcfg.json')],'files':files}
open(os.path.join(P,'live.js'),'w',encoding='utf-8').write('window.GOFI_LIVE='+json.dumps(live,ensure_ascii=False)+';\n')
open(os.path.join(P,'package.json'),'w',encoding='utf-8').write(json.dumps({'name':'go-field-intel-data','version':VER,
 'description':'Pokémon GO data for the GO Field Intel dashboard (raid bosses, Rocket lineups, eggs, PvPoke rankings and Mega league teams). Generated by a script from public sources.',
 'license':'MIT','files':['*.js']},indent=1))
open(os.path.join(P,'README.md'),'w',encoding='utf-8').write('Data for the GO Field Intel dashboard, rebuilt by a script from PvPoke, ScrapedDuck (LeekDuck) and the game master.\n')
print('bosses',[b['l'] for b in bosses],'unmapped',unmapped);print('eggs',len(lines),'version',VER)
