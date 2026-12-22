"""TESTER: game over card, keep watching, exits. SRC=... python3 tools/qa_over.py outdir"""
import sys;sys.path.insert(0,__file__.rsplit('/',1)[0]);from qa_lib import *
out=sys.argv[1];modal="document.querySelector('.pl-modal')?.textContent.replace(/\\s+/g,' ').slice(0,90)||null"
with game(out) as g:
    g.open();g.start();g.fast(5);g.ev("S.damage(S.get(S.teams[1].commander),1e9,0,cmd().id)");g.w(400);g.shot('boom0');g.w(2500);g.shot('over');print('card',g.ev(modal))
    g.p.click('.pl-modal [data-a=watch]');g.w(600);t0=g.ev('S.t');g.w(1500);print('time runs while watching:',g.ev('S.t')>t0)
    g.key('Escape',400);g.key('Escape',400);print('after Esc Esc:',g.ev(modal))
    btn=[b for b in g.p.query_selector_all('.pl-hud button') if 'menu' in (b.text_content() or '').lower() or 'menu' in (b.get_attribute('title') or '').lower()]
    print('menu buttons',len(btn))
    if btn and not g.ev(modal): btn[0].click();g.w(700);g.shot('menu');print('after MENU:',g.ev(modal),g.ev("[...document.querySelectorAll('button')].filter(b=>/quit|exit|resume/i.test(b.textContent)&&b.offsetWidth).map(b=>b.textContent.trim())"))
    q0=g.ev('V.camera.position.x');g.p.keyboard.down('ArrowRight');g.w(700);g.p.keyboard.up('ArrowRight');print('camera moves',g.ev('V.camera.position.x')!=q0);g.shot('after')
