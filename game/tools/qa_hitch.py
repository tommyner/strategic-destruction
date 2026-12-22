"""TESTER: longest main-thread gaps while a player does ordinary things. SRC=... python3 tools/qa_hitch.py outdir [map]"""
import sys;sys.path.insert(0,__file__.rsplit('/',1)[0]);from qa_lib import *
out=sys.argv[1];mp=sys.argv[2] if len(sys.argv)>2 else 'greenvale'
with game(out,(900,560)) as g:
    g.p.set_default_timeout(240000);g.open();g.start(map=mp);g.ev("(()=>{window.L=[];let p=performance.now();(function f(){const n=performance.now();L.push(n-p);p=n;requestAnimationFrame(f)})()})()")
    def rep(n): g.w(3000);a=g.ev("L.splice(0)");a.sort();print(f"{n:28} frames {len(a):4} median {a[len(a)//2]:.0f} ms p95 {a[int(len(a)*.95)]:.0f} max {a[-1]:.0f}",flush=True)
    rep('warm-up');rep('idle');g.key('h');rep('commander selected')
    c=g.ev("[cmd().x,cmd().z]")
    for tab,i in((1,'metal_extractor'),(1,'solar_tracker'),(2,'bot_lab_t1')):
        g.p.evaluate(f"document.querySelector('.pl-hud .tabs button:nth-child({tab})').click();document.querySelector('.pl-hud [data-id={i}]').click()")
        for k in range(6): g.p.mouse.move(400+k*40,300-k*15)
        rep('ghost '+i);g.key('Escape')
    g.p.keyboard.down('d');g.w(1500);g.p.keyboard.up('d');rep('pan')
