"""Plays a few minutes in a real browser with mouse and keyboard, then replays the command log in node (tools/replay.mjs): every second must have the same stateHash().
Run: python3 tools/qa_replay.py [map] [difficulty] [game minutes]"""
import sys,os,json,subprocess
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import shutil,tempfile
if 'SRC' not in os.environ: # both halves must run the same code, even while somebody edits the folder
    os.environ['SRC']=tempfile.mkdtemp(prefix='replay-'); shutil.copytree(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),os.environ['SRC'],dirs_exist_ok=True)
from qa_lib import *
M=(sys.argv[1:]+['greenvale'])[0]; D=(sys.argv[2:]+['brutal'])[0]; MIN=float((sys.argv[3:]+['4'])[0]); T=os.path.dirname(os.path.abspath(__file__)); out='/tmp/qa_replay.json'
with game('/tmp/qa_replay',(1100,680)) as g:
    ev=g.ev; g.open(); g.start(faction='v',map=M,difficulty=D); p=g.p
    def sel(c): ev(f"(()=>{{const l=S.list.filter(e=>e.alive&&e.team===0&&e.built>=1&&({c}));if(l.length)A.input().setSelection(l.slice(0,12).map(e=>e.id))}})()"); g.w(200)
    def place(i,dx,dz):
        sel('e.def.commander'); ev(f"A.input().startPlace('{i}')"); x,z=ev("[cmd().x,cmd().z]"); ev(f"A.input().jump({x},{z})"); g.w(400); p.keyboard.down('Shift'); g.click(x+dx,z+dz); p.keyboard.up('Shift'); p.keyboard.press('Escape'); g.w(150)
    for i,dx,dz in [('metal_extractor',20,10),('metal_extractor',-20,20),('wind_turbine',14,-20),('solar_tracker',-16,-18),('bot_lab_t1',30,-10)]: place(i,dx,dz)
    n=0
    while ev("S.t")<MIN*60:
        n+=1; g.fast(15); 
        for _ in range(3): p.keyboard.press('+')
        g.w(500); sel("e.def.factory"); b=p.query_selector_all('.b-build .bi:not(.lk)')
        if b: ev("[...document.querySelectorAll('.b-build .bi:not(.lk)')][%d%%document.querySelectorAll('.b-build .bi:not(.lk)').length].click()"%n)
        if n%4==0: p.keyboard.press('u')
        sel("e.def.kind==='unit'&&!e.def.commander"); w,h=ev("[innerWidth,innerHeight]"); p.mouse.move(w*.4+n*17%200,h*.4); g.w(150); p.mouse.click(w*.4+n*17%200,h*.4,button='right')
        for _ in range(6): p.keyboard.press('-')
        if n%5==0: place('wind_turbine',-30-n,20)
    r=ev("({map:'%s',diff:'%s',seed:S.seed,mode:S.mode,unitCap:S.unitCap,ff:S.ff,teams:S.teams.map(t=>({faction:t.faction,bonus:t.bonus})),tick:S.tick,cmds:S.cmds,sums:S.sums,last:S.stateHash(),stats:S.stats().teams.map(t=>[t.tech,t.units,t.buildings])})"%(M,D)); json.dump(r,open(out,'w')); print('browser',r['tick'],'steps',len(r['cmds']),'commands',{k:sum(c['c']['k']==k for c in r['cmds']) for k in {c['c']['k'] for c in r['cmds']}},r['stats'],flush=True)
sys.exit(subprocess.run(['node',T+'/simtest.mjs','--script',T+'/replay.mjs','--file',out]).returncode)
