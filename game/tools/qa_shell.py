"""TESTER: menus, game over, tab switching, resize, keyboard layout, five interface styles. SRC=... python3 tools/qa_shell.py outdir"""
import sys;sys.path.insert(0,__file__.rsplit('/',1)[0]);from qa_lib import *
out=sys.argv[1];bad=[]
def ok(c,m): print(('ok   ' if c else 'BUG  ')+m); (c or bad.append(m))
modal="document.querySelector('.pl-modal')?.textContent.slice(0,60)||null"
with game(out) as g:
    g.open();g.start()
    # game over, keep watching, then find a way out
    g.ev("(()=>{const e=S.get(S.teams[1].commander);S.damage(e,1e9,0,S.teams[0].commander);A.fast(1)})()");g.w(1500);g.shot('over');ok(bool(g.ev(modal)),'game over card: '+str(g.ev(modal)))
    if g.ev(modal):
        g.p.click('.pl-modal [data-a=watch]');g.w(600);t0=g.ev('S.t');g.w(1500);ok(g.ev('S.t')>t0,'"Keep watching" keeps the match running');g.key('Escape',400);g.key('Escape',400);m=g.ev(modal);ok(bool(m),'after "Keep watching" Esc still opens a menu: '+str(m))
        menu=g.p.query_selector('.pl-hud .menu, .pl-hud [data-a=menu], .pl-hud button:has-text("MENU")')
        if menu and not m: menu.click();g.w(700);g.shot('over_menu');ok(g.ev("!!document.querySelector('.pl-modal')||[...document.querySelectorAll('.pl-hud button')].some(b=>/quit|exit/i.test(b.textContent)&&b.offsetWidth)"),'after "Keep watching" the MENU button offers an exit')
    g.ev("A.stop()");g.w(500)
    # play again flow
    g.start();g.ev("(()=>{S.damage(cmd(),1e9,1,0);A.fast(1)})()");g.w(1500);g.shot('defeat');g.p.click('.pl-modal [data-a=again]');g.w(200);g.shot('again_loading');g.w(5000);ok(g.ev('S&&S.t<8&&!S.over'),'play again starts a new match')
    # layouts: Nordic/German keyboards make [ ] with AltGr = ctrl+alt
    g.key('h',500);g.p.click('.pl-hud .tabs button:nth-child(2)');g.w(200);g.p.click('.pl-hud [data-id=bot_lab_t1]');g.p.mouse.move(800,420);g.w(700)
    y0=g.ev("V.scene.children.at(-1).rotation.y")
    g.ev("window.dispatchEvent(new KeyboardEvent('keydown',{key:'[',ctrlKey:true,altKey:true,bubbles:true}))||0") if False else g.ev("document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'[',ctrlKey:true,altKey:true,bubbles:true}))");g.w(500);y1=g.ev("V.scene.children.at(-1).rotation.y");g.key('[',500);y2=g.ev("V.scene.children.at(-1).rotation.y");ok(y1!=y0,f'AltGr+[ (Nordic keyboard) rotates the ghost {y0:.2f}->{y1:.2f}, plain [ ->{y2:.2f}');g.key('Escape')
    # caps lock
    g.key('H',400);ok(g.ev('sel()[0]')=='commander_t1','hotkeys work with caps lock')
    # tab switching
    t0=g.ev('S.t');g.p.click('text=Units');g.w(3000);g.shot('tab_units');g.p.click('text=Playtest');g.w(1200);g.shot('tab_back');print('tab back: modal',g.ev(modal),'t',t0,g.ev('S.t'));g.p.click('.pl-modal [data-a=resume]') if g.ev(modal) else None;g.w(500);ok(g.ev("document.body.classList.contains('play-full')"),'layout full after tab switch')
    # resize
    for w,h in((820,600),(1920,1000),(1100,500)): g.p.set_viewport_size({'width':w,'height':h});g.w(1200);g.key('h',400);g.shot(f'size_{w}x{h}');q=g.ev("(()=>{const r=V.renderer.domElement.getBoundingClientRect();return [r.left,r.top,r.width,r.height,V.camera.aspect.toFixed(2),document.documentElement.scrollWidth,document.documentElement.scrollHeight]})()");print(w,h,q)
    g.p.set_viewport_size({'width':1300,'height':760})
    for st in g.ev('A.styles()')[1:]:
        g.ev('A.stop()');g.w(500);g.start(hud=st,faction='v');g.key('h',500);g.p.query_selector('.pl-hud [data-id=metal_extractor]').hover();g.w(700);g.shot('hud_'+st)
        over=g.ev("""(()=>{const c=[...document.querySelectorAll('.pl-hud > * > *, .pl-side > *')].filter(e=>e.offsetWidth&&getComputedStyle(e).visibility!='hidden').map(e=>[e.className||e.tagName,e.getBoundingClientRect()]).filter(q=>q[1].width<1200);const o=[];for(let i=0;i<c.length;i++)for(let j=i+1;j<c.length;j++){const a=c[i][1],b=c[j][1],w=Math.min(a.right,b.right)-Math.max(a.left,b.left),h=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top);if(w>6&&h>6)o.push(c[i][0]+' x '+c[j][0]+' '+(w|0)+'x'+(h|0))}return o.slice(0,12)})()""");print(st,'overlaps',over)
        small=g.ev("(()=>{const m={};for(const e of document.querySelectorAll('.pl-hud *')){if(!e.offsetWidth||![...e.childNodes].some(n=>n.nodeType==3&&n.textContent.trim()))continue;const s=parseFloat(getComputedStyle(e).fontSize);if(s<10)(m[s.toFixed(1)]||=[]).push(e.textContent.trim().slice(0,16))}return Object.entries(m).map(([k,v])=>k+'px:'+v.length+' e.g. '+v[0])})()");print(st,'small text',small)
print('FINDINGS',bad)
