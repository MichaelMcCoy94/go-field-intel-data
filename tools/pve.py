# elite (eliteMoves) and legacy (legacyMoves) PvPoke moves go to ef/ec, never the regular pool
# usage: python3 -I pve.py <alexelgt GAME_MASTER.json> <pvpoke gamemaster.json> out/pve.json
import json,sys,re
gm=json.load(open(sys.argv[1])); pv=json.load(open(sys.argv[2])); out=sys.argv[3]
def pretty(s):
    s=s.replace('_FAST','').replace('_',' ').title()
    return s.replace('Plus','+')
T=lambda t:t.replace('POKEMON_TYPE_','').lower() if t else None
moves={}
for x in gm:
    ms=x['data'].get('moveSettings')
    if not ms: continue
    mid=ms['movementId'] if isinstance(ms['movementId'],str) else x['templateId'].split('_MOVE_')[1]
    moves[mid]={'n':pretty(mid),'t':T(ms['pokemonType']),'p':ms.get('power',0) or 0,'e':ms.get('energyDelta',0) or 0,'d':ms['durationMs']}
# released set from PvPoke
rel=set(); megas=set(); shadows=set(pv.get('shadowPokemon',[]))
for p in pv['pokemon']:
    if p.get('released') is False: continue
    rel.add(p['dex'])
    if '_mega' in p['speciesId'] or '_primal' in p['speciesId']: megas.add(p['speciesName'])
relid={p['speciesId'] for p in pv['pokemon'] if p.get('released') is not False}
shadowids={p['speciesId'] for p in pv['pokemon'] if p['speciesId'].endswith('_shadow') and p.get('released') is not False}
RG={'ALOLA':'alolan','GALARIAN':'galarian','HISUIAN':'hisuian','PALDEA':'paldean'}
def pvid(sp,form):
    base=sp.lower()
    if not form or str(form).endswith('_NORMAL') or form==sp: return base
    f=str(form)[len(sp)+1:] if str(form).startswith(sp+'_') else str(form)
    f=f.lower()
    for k,v in RG.items(): f=f.replace(k.lower(),v)
    cand=base+'_'+f
    if cand in relid: return cand
    alt=base+'_'+f.replace('_','')
    return alt if alt in relid else cand
PV={p['speciesId']:p for p in pv['pokemon']}
mons={}; seen=set(); pidname={}
for x in gm:
    ps=x['data'].get('pokemonSettings')
    if not ps: continue
    dex=int(x['templateId'][1:5])
    if dex not in rel: continue
    sp=ps['pokemonId']; form=ps.get('form')
    name=pretty(sp) if (not form or str(form).endswith('_NORMAL') or form==sp) else pretty(str(form))
    # fix regional naming
    for a,b in (('Alola','Alolan'),('Galarian','Galarian'),('Hisuian','Hisuian')):
        name=re.sub(r'^(\w+) '+a+r'$',b+r' \1',name)
    st=ps.get('stats',{})
    if not st.get('baseAttack'): continue
    fm=[m for m in ps.get('quickMoves',[]) if m in moves]; cm=[m for m in ps.get('cinematicMoves',[]) if m in moves]
    pp=PV.get(pvid(sp,form))
    lock=set(pp.get('eliteMoves',[])+pp.get('legacyMoves',[])) if pp else set()
    efm=[m for m in ps.get('eliteQuickMove',[]) if m in moves]; ecm=[m for m in ps.get('eliteCinematicMove',[]) if m in moves]
    if pp:
        for f in pp.get('fastMoves',[]):
            g=f+'_FAST' if f+'_FAST' in moves else f
            if g in moves and g.startswith('HIDDEN_POWER_'): continue
            if g in moves and f in lock:
                if g not in efm and g not in fm: efm.append(g)
            elif g in moves and g not in fm and g not in efm: fm.append(g)
        for c in pp.get('chargedMoves',[]):
            if c in moves and c in lock:
                if c not in ecm and c not in cm: ecm.append(c)
            elif c in moves and c not in cm and c not in ecm: cm.append(c)
    # elite/legacy moves are only usable with the Elite toggle
    fm=[m for m in fm if m not in efm]; cm=[m for m in cm if m not in ecm]
    types=[t for t in (T(ps.get('type')),T(ps.get('type2'))) if t]
    pid=pvid(sp,form)
    if pid not in relid: continue
    sig=(tuple(types),st['baseAttack'],st['baseDefense'],st['baseStamina'],tuple(sorted(fm)),tuple(sorted(cm)))
    if name in seen or sig in seen: continue
    seen.add(name); seen.add(sig)
    base={'n':name,'t':types,'s':[st['baseAttack'],st['baseDefense'],st['baseStamina']],'f':fm,'c':cm}
    if efm: base['ef']=efm
    if ecm: base['ec']=ecm
    shadow_ok = (pid+'_shadow') in shadowids or pid in shadows
    if shadow_ok: base['sh']=1
    mons[name]=base
    pidname.setdefault(pid,name)
    for te in ps.get('tempEvoOverrides',[]) or []:
        ev=te.get('tempEvoId','')
        if not te.get('stats'): continue
        suf=ev.replace('TEMP_EVOLUTION_','')
        if suf=='PRIMAL': mname='Primal '+name
        elif suf in ('MEGA_X','MEGA_Y'): mname='Mega '+name+' '+suf[-1]
        else: mname='Mega '+name
        pvname={'Primal':f'{name} (Primal)'}.get(mname.split()[0], f"{name} (Mega{' '+suf[-1] if suf in ('MEGA_X','MEGA_Y') else ''})")
        if pvname not in megas: continue
        tt=[t for t in (T(te.get('typeOverride1')),T(te.get('typeOverride2'))) if t] or types
        s2=te['stats']
        m={'n':mname,'t':tt,'s':[s2['baseAttack'],s2['baseDefense'],s2['baseStamina']],'f':fm,'c':cm,'mega':1}
        if mname=='Mega Rayquaza' and 'DRAGON_ASCENT' in ecm: m['c']=cm+['DRAGON_ASCENT']  # needed to Mega Evolve
        if efm: m['ef']=efm
        if ecm: m['ec']=[x for x in ecm if x not in m['c']]
        if not m.get('ec'): m.pop('ec',None)
        mons[mname]=m
# final evolutions (PvPoke family data), so raid bosses that evolve can be ranked as what you'd build
def finals(pid,d=0):
    ev=(PV.get(pid,{}).get('family') or {}).get('evolutions') or []
    if not ev or d>4: return [pid] if d else []
    out=[]
    for x in ev: out+=finals(x,d+1)
    return out
for pid,name in pidname.items():
    fs=[pidname[x] for x in dict.fromkeys(finals(pid)) if x in pidname and pidname[x]!=name]
    if fs: mons[name]['ev']=fs
used=set()
for m in mons.values():
    for k in ('f','c','ef','ec'): used.update(m.get(k,[]))
mv={k:v for k,v in moves.items() if k in used}
json.dump({'moves':mv,'mons':list(mons.values())},open(out,'w'),separators=(',',':'))
print(len(mons),'mons',len(mv),'moves', sum(1 for m in mons.values() if m.get('mega')),'megas', sum(1 for m in mons.values() if m.get('sh')),'shadow-eligible')
