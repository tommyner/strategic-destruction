"""TESTER: a new player's first minutes with real clicks. SRC=... python3 tools/qa_first10.py outdir [faction] [map]"""
import sys;sys.path.insert(0,__file__.rsplit('/',1)[0]);from qa_lib import *
out=sys.argv[1];fac=sys.argv[2] if len(sys.argv)>2 else 'a';mp=sys.argv[3] if len(sys.argv)>3 else 'greenvale'
with game(out) as g:
    g.open();g.w(500);g.shot('00_setup');g.start(faction=fac,map=mp);g.shot('01_start')
    g.key('h',900);g.shot('02_commander');print('fps',g.ev('A.debug().fps'))
    ns=g.ev("S.w.nodes.map(n=>[n.x,n.z,Math.hypot(n.x-cmd().x,n.z-cmd().z)]).sort((a,b)=>a[2]-b[2]).slice(0,3)");print('nodes',ns)
    g.p.click('.pl-hud [data-id=metal_extractor]');g.w(400);g.shot('03_place_node');g.click(ns[0][0],ns[0][1]);g.w(1200);g.fast(2);g.w(300);g.shot('04_building')
    print('msgs',g.ev("[...document.querySelectorAll('.pl-hud [class*=feed] *, .pl-hud [class*=msg]')].map(e=>e.textContent).slice(0,8)"))
    print(g.ev("({sel:sel(),orders:cmd().orders,t:S.t,m:S.teams[0].m})"))
    g.key('d',50);g.p.keyboard.down('w');g.w(600);g.p.keyboard.up('w');g.shot('05_panned');g.fast(20)
    # wasd with units selected: does A/S pan or give an order?
    g.key('h',500);g.key('a');print('A with commander selected -> mode',g.ev("document.querySelector('.pl-tip').textContent"));g.key('Escape')
    g.fast(60);g.w(500);g.shot('06_later')
    g.p.keyboard.press('Escape');g.w(200);g.p.keyboard.press('Escape');g.w(500);g.shot('07_pause')
    g.p.click('.pl-modal [data-a=quit]');g.w(800);g.shot('08_back');g.start();g.w(500);g.shot('09_again');print('restart ok',g.ev('S.t'))
