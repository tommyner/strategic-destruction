"""Unit limit in the match setup: chosen with the mouse and the keyboard, remembered, used by the match, shown in the HUD. python3 tools/qa_cap_ui.py outdir"""
import sys;sys.path.insert(0,__file__.rsplit('/',1)[0]);from qa_lib import *
out=sys.argv[1];bad=[]
def ok(c,m): print(('ok   ' if c else 'BUG  ')+m,flush=True); (c or bad.append(m))
on="document.querySelector('.pl-opt.on[data-k=unitCap]')?.dataset.v";tag="document.querySelector('.pl-tag').textContent"
with game(out,(1300,1000)) as g:
    g.open();ok(g.ev(on)=='150','the usual limit is selected at first')
    b=g.p.locator('.pl-opt[data-k=unitCap][data-v="100"]');b.scroll_into_view_if_needed();r=b.bounding_box();g.p.mouse.click(r['x']+r['width']/2,r['y']+r['height']/2);ok(g.ev(on)=='100','mouse click selects 100')
    g.p.locator('.pl-opt[data-k=unitCap][data-v="100"]').scroll_into_view_if_needed();g.p.screenshot(path=out+'/setup.png')
    g.p.locator('.pl-opt[data-k=unitCap][data-v="200"]').focus();g.p.keyboard.press('Enter');ok(g.ev(on)=='200','keyboard selects 200')
    g.pick('unitCap',100);g.p.reload();(g.p.click('[data-go=solo]'),g.p.click('[data-go=setup]'));g.ev(HELP);ok(g.ev(on)=='100','the choice is remembered after a reload')
    g.p.set_viewport_size({'width':1100,'height':680});g.pick('gfx','low');g.p.click('.pl-start');g.p.wait_for_function("document.body.classList.contains('play-full')");g.w(300);print('started',flush=True);ok(g.ev('S.unitCap')==100,'sim.unitCap is 100');t=g.ev(tag);ok('1/100 units' in t,'HUD: '+t)
    g.ev("(()=>{const c=cmd();for(let i=0;i<119;i++)S.spawn(0,'light_tank',c.x+30+i%12*7,c.z+30+(i/12|0)*7,1);A.select(mine('light_tank').map(e=>e.id))})()");g.w(400);print('selection of 119:',g.ev("document.querySelector('.pl-hud .b-sel')?.textContent.slice(0,80)"),'|',g.ev(tag));g.shot('hud')
    styles=g.ev('A.styles()')
    for st in styles:
        g.ev(f"A.hudStyle('{st}')");g.w(700);g.p.wait_for_timeout(1200);q=g.ev("(()=>{const e=document.querySelector('.pl-tag'),r=e.getBoundingClientRect(),h=document.elementsFromPoint(r.left+r.width/2,r.top+r.height/2);const over=[...document.querySelectorAll('.pl-hud > * > *')].filter(x=>{const q=x.getBoundingClientRect();return x.offsetWidth&&q.width<1200&&Math.min(q.right,r.right)-Math.max(q.left,r.left)>2&&Math.min(q.bottom,r.bottom)-Math.max(q.top,r.top)>2}).map(x=>x.className);return [e.textContent,r.left>=0&&r.right<=innerWidth&&r.width>40,over.slice(0,3)]})()");ok(q[1] and 'Units' in q[0] and not q[2],f'{st}: {q}')
print('FINDINGS',bad,'console',g.errs)
sys.exit(1 if bad or g.errs else 0)
