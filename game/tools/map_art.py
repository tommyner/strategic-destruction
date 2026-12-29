# Large map pictures for the loading screen: python3 tools/map_art.py outdir [id,id]   -> outdir/<id>.png, 2560 x 1440
import sys; sys.path.insert(0,'/home/claude/preview2/tools')
from qa_lib import *
out=sys.argv[1]; os.makedirs(out,exist_ok=True)
with game(out,(2560,1440)) as g:
    p=g.p; p.set_default_timeout(300000); p.goto(f'http://127.0.0.1:{g.port}/index.html#maps'); p.wait_for_timeout(4000)
    p.add_style_tag(content='header,#panel,#overlays,#pages{display:none!important}#view{position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;z-index:99}'); p.wait_for_timeout(800)
    p.evaluate("[...document.querySelectorAll('.o-mk')].forEach(b=>b.click())"); A="preview.tab('maps').api"
    ids=sys.argv[2].split(',') if len(sys.argv)>2 else p.evaluate(A+'.ids()')
    for id in ids:
        if os.path.exists(f'{out}/{id}.webp'): continue
        p.evaluate("""id=>{const A=preview.tab('maps').api;A.select(id);const m=A.current(),S=m.size,C=A.controls();C.enableDamping=false;C.minDistance=1;C.maxPolarAngle=1.5;const y=Math.max(0,m.height(0,0));A.view(-S*.13,y+S*.215,S*.42,S*.015,S*.03);C.update();window.DRAW=true}""",id)
        p.wait_for_timeout(7000); p.screenshot(path=f'{out}/{id}.png'); g.ev('DRAW=false')
        from PIL import Image
        im=Image.open(f'{out}/{id}.png').convert('RGB'); im.save(f'{out}/{id}.webp',quality=84,method=5); os.remove(f'{out}/{id}.png'); print(id,im.size,os.path.getsize(f'{out}/{id}.webp')//1024,'KB',flush=True)
    print(g.errs[:3])
