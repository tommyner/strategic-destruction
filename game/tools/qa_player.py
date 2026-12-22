"""TESTER: a demanding player, real mouse and keyboard, start to tier 3. SRC=... python3 tools/qa_player.py outdir a|v map [style]"""
import sys;sys.path.insert(0,__file__.rsplit('/',1)[0]);from qa_lib import *
out,fac,mp=sys.argv[1:4];style=sys.argv[4] if len(sys.argv)>4 else None;bad=[]
def ok(c,m): print(('ok   ' if c else 'BUG  ')+m,flush=True); (c or bad.append(m))
def step(n,f):
    try: f()
    except Exception as e: print('STEP FAILED',n,str(e).split('\n')[0][:260],flush=True);bad.append('step '+n)
with game(out,(1280,760)) as g:
    g.open();g.shot('00_setup');o=dict(faction=fac,map=mp)
    if style: o['hud']=style
    g.start(**o);g.w(1500);g.shot('01_start')
    ev=g.ev;kb=g.p.keyboard;ms=g.p.mouse
    def btn(i,**k):
        # tab first if the button is on another page
        if not ev(f"!!document.querySelector('.pl-hud [data-id={i}]')?.offsetWidth"):
            for t in range(1,6):
                b=g.p.query_selector(f'.pl-hud .tabs button:nth-child({t})')
                if b and not b.is_disabled(): b.click();g.w(150)
                if ev(f"!!document.querySelector('.pl-hud [data-id={i}]')?.offsetWidth"): break
        g.p.click(f'.pl-hud [data-id={i}]',**k)
    def low(x,z,d,name,yaw=0):
        ev(f'A.camera({x},{z},{d})');g.w(200);ms.move(760,300);ms.down(button='middle');ms.move(760+yaw,120,steps=3);g.w(150);ms.up(button='middle');g.w(500);g.shot(name);ms.down(button='middle');ms.move(760,300,steps=3);g.w(150);ms.up(button='middle')
    C=ev('[cmd().x,cmd().z]')
    def econ():
        g.key('h');btn('metal_extractor');P=[]
        for k in range(3):
            q=ev(f"(()=>{{const l=S.w.metalKind==='everywhere'?[[{C[0]}+25,{C[1]}+{k}*16-16]]:S.w.nodes.map(n=>[n.x,n.z]).sort((a,b)=>Math.hypot(a[0]-({C[0]}),a[1]-({C[1]}))-Math.hypot(b[0]-({C[0]}),b[1]-({C[1]})));return l[S.w.metalKind==='everywhere'?0:{k}]}})()");ev(f'A.camera({q[0]},{q[1]},150)');g.w(300);kb.down('Shift');p=g.at(*q);ms.move(*p);g.w(250);ms.click(*p);kb.up('Shift');g.w(200)
        g.shot('02_nodes');g.key('Escape');n=ev("cmd().orders.length");ok(n==3,f'3 extractors queued with Shift ({n})')
        g.fast(50);ok(ev("mine('metal_extractor').length")==3,f"extractors built {ev('''mine('metal_extractor').length''')}")
        g.key('h');btn('solar_tracker');ev(f'A.camera({C[0]},{C[1]},130)');g.w(300);kb.down('Shift')
        for k in range(4): p=g.at(C[0]-12+k*2,C[1]+22);ms.move(*p);g.w(200);ms.click(*p);g.w(150)
        kb.up('Shift');g.key('Escape');g.fast(60);n=ev("mine('solar_tracker').length");ok(n==4,f'4 solars clicked at nearly one spot: {n}');low(C[0],C[1]+18,60,'03_solars')
    def fight_pan():
        g.key('h');x=ev('[V.camera.position.x,V.camera.position.z]');[ (kb.down(k),g.w(500),kb.up(k),g.w(150)) for k in 'wasd' ];
        ds=[]
        for k in 'wasd': a=ev('[V.camera.position.x,V.camera.position.z]');kb.down(k);g.w(500);kb.up(k);g.w(200);b=ev('[V.camera.position.x,V.camera.position.z]');ds.append(abs(a[0]-b[0])+abs(a[1]-b[1]))
        ok(all(d>3 for d in ds) and ev('V.selected.size')==1,'W A S D pan with the commander selected '+str([round(d) for d in ds]))
    def lab():
        g.key('h');btn('bot_lab_t1' if fac=='a' else 'tank_factory_t1');ev(f'A.camera({C[0]},{C[1]},150)');g.w(300);p=g.at(C[0]+38,C[1]-8);ms.move(*p);g.w(500);g.shot('04_ghost');ms.click(*p);g.w(200);g.fast(6);g.w(500);f="(mine('bot_lab_t1')[0]||mine('tank_factory_t1')[0])";ok(ev(f'!!{f}'),'factory site started');L=ev(f'[{f}.x,{f}.z]');low(L[0],L[1],75,'05_building');g.fast(60);ok(ev(f'{f}.built')>=1,'factory finished')
        ev(f'A.camera({L[0]},{L[1]},90)');g.w(300);p=g.at(*L);ms.click(*p);g.w(400);ok(ev('sel()[0]') in('bot_lab_t1','tank_factory_t1'),'click selects the factory '+str(ev('sel()')));g.shot('06_factory_selected')
        ids=ev(f'{f}.def.produces');[btn(i) for i in ids[:4]];g.w(200);ok(ev(f'{f}.queue.length+({f}.prod?1:0)')>=4,'queue filled');g.fast(5);g.w(300)
        ins=ev(f"(()=>{{const f={f},u=S.get(f.prod);if(!u)return null;const [w,d]=S.fp(f);return [Math.abs(u.x-f.x)<w/2&&Math.abs(u.z-f.z)<d/2,u.type,u.built]}})()");ok(bool(ins and ins[0]),'unit is built inside the factory '+str(ins));low(L[0],L[1],60,'07_inside');n=0
        while not ev(f'{f}.out') and n<60: g.fast(.5);n+=1
        g.w(400);low(L[0],L[1],60,'08_leaving');g.fast(90)
    def assist():
        bs=ev("mine().filter(e=>e.def.builder&&!e.def.commander&&e.built>=1).map(e=>e.id)");print('builders',len(bs));ev(f'A.select({bs})');g.w(200);g.key('v');c=ev('[cmd().x,cmd().z]');ev(f'A.camera({c[0]},{c[1]},100)');g.w(300);p=g.at(*c);ms.move(*p);g.w(200);ms.click(*p);g.w(200);ok(bool(bs) and ev(f"S.get({bs[0] if bs else 0}).orders[0]?.type")=='assist','V + click: builder assists the commander')
        g.key('h');btn('radar_tower');p=g.at(c[0]-14,c[1]+12);ms.move(*p);g.w(300);ms.click(*p);g.fast(4);g.w(700);g.shot('09_beams');b=ev(f"mine().filter(e=>e.nanoOn).length");ok(b>=2,f'{b} builders work together on the radar');g.fast(40);g.w(300);ok(ev("mine().filter(e=>e.nanoOn).length")==0,'no beam after the work is done')
        q=ev("(()=>{const e=mine('radar_tower')[0];return e&&[e.x,e.z,e.id]})()")
        if q: ev(f'A.camera({q[0]},{q[1]},90)');g.w(300);p=g.at(q[0],q[1]);ms.click(*p);g.w(300);g.key('o');g.w(300);ok(ev(f'!!S.get({q[2]}).off'),'O switches the radar off');g.shot('10_off');g.key('o');g.w(200);ok(not ev(f'!!S.get({q[2]}).off'),'O switches it on again')
    def tiers():
        ev('rich()');g.key('h');g.key('u');g.fast(3);g.w(600);ok(ev('!!cmd().upgrade'),'U upgrades the commander');c=ev('[cmd().x,cmd().z]');low(c[0],c[1],55,'11_cmd_upgrade');g.fast(150);ev('rich()');print('cmd',ev('cmd().type'))
        f=ev("(()=>{const e=mine().find(e=>e.def.factory);return [e.x,e.z,e.id]})()")
        for t in(2,3): ev('rich()');ev(f'A.camera({f[0]},{f[1]},110);A.select([{f[2]}])');g.w(300);g.key('u');g.fast(8);g.w(400);low(f[0],f[1],90,f'12_fac_up{t}');g.fast(200);ev('rich()')
        ok(ev(f'S.get({f[2]})?.def.tier')==3,'factory reaches tier 3: '+str(ev(f'S.get({f[2]})?.type')));low(f[0],f[1],90,'13_fac_t3')
        ids=ev(f'S.get({f[2]}).def.produces');ev(f'A.select([{f[2]}])');g.w(300);btn(ids[-1]);g.fast(20);g.w(300);low(f[0],f[1],90,'14_t3_inside');
        for k in range(300):
            if ev(f'!!S.get({f[2]}).out'): break
            g.fast(1);k%20==0 and ev('rich()')
        g.w(300);low(f[0],f[1],90,'15_t3_leaving');g.fast(30)
    def speed():
        for k in range(3): g.key('+',150)
        g.w(300);t=ev('S.t');g.w(1500);print('speed 8: game s per frame',round((ev('S.t')-t)/25,2));g.shot('16_speed');[g.key('-',120) for _ in range(3)];ok(ev('A.debug().speed')==1,'back to x1')
    for n,f in(('econ',econ),('pan',fight_pan),('lab',lab),('assist',assist),('tiers',tiers),('speed',speed)): step(n,f)
    ev("0");g.shot('17_end');print('t',ev('S.t'),'FINDINGS',bad)
