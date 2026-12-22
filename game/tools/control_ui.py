"""Interface check: five styles at two sizes. Smallest text, overlapping panels, clipped labels. Usage: python3 tools/control_ui.py outdir [style,...]"""
import sys,json
sys.path.insert(0,__file__.rsplit('/',1)[0])
from qa_lib import game
out=sys.argv[1];styles=(sys.argv[2] if len(sys.argv)>2 else 'classic,modern,tactical,holo,cartoon').split(',')
CHECK="""()=>{const R=document.querySelector('.pl-root'),bad=[],vis=e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>1&&r.height>1&&s.visibility!='hidden'&&s.display!='none'&&!e.closest('[hidden]')};
 const w=document.createTreeWalker(R,NodeFilter.SHOW_TEXT),small={};while(w.nextNode()){const n=w.currentNode,e=n.parentElement;if(!n.textContent.trim()||!vis(e)||e.closest('style'))continue;const f=parseFloat(getComputedStyle(e).fontSize);if(f<10.99)small[(e.className?.baseVal??e.className)+'<'+(e.parentElement.className||'')]=f;}
 const P=[...R.querySelectorAll('.pn,.b-feed .msg,.pl-speed,.pl-tag,.pl-idle,.pl-hint,.pl-tip,.rw')].filter(vis).filter(e=>!(e.classList.contains('rw')&&getComputedStyle(e).display=='none')),nm=e=>e.className+'';
 for(let i=0;i<P.length;i++)for(let j=i+1;j<P.length;j++){if(P[i].contains(P[j])||P[j].contains(P[i]))continue;const a=P[i].getBoundingClientRect(),b=P[j].getBoundingClientRect(),x=Math.min(a.right,b.right)-Math.max(a.left,b.left),y=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top);if(x>2&&y>2)bad.push([nm(P[i]),nm(P[j]),x|0,y|0]);}
 for(const e of P){const r=e.getBoundingClientRect();if(r.left<-1||r.top<-1||r.right>innerWidth+1||r.bottom>innerHeight+1)bad.push(['off screen',nm(e),r.left|0,r.top|0,r.right|0,r.bottom|0]);}
 const cut=[];for(const e of R.querySelectorAll('.ob .ol,.tabs button,.ob,.pl-speed button,.cx,.cn,.mh span')){if(vis(e)&&(e.scrollWidth>e.clientWidth+1||e.scrollHeight>e.clientHeight+2)&&getComputedStyle(e).display!='inline')cut.push(nm(e)+':'+e.textContent.trim().slice(0,24));}
 return {small,bad,cut:cut.slice(0,8)}}"""
with game(out,(1280,720)) as g:
    g.open();g.start();g.ev('rich()')
    g.ev("""()=>{const c=cmd(),mk=(t,dx,dz)=>S.spawn(0,t,c.x+dx,c.z+dz,1);window.M={x:mk('metal_extractor',-40,20),s:mk('solar_tracker',-26,20),r:mk('radar_tower',-14,24),l:mk('bot_lab_t1',34,-6),b:mk('builder_bot',14,10)};S.order([M.b.id],{type:'assist',target:c.id});S.startUpgrade(M.l.id)}""")
    g.w(1500);g.shot('scene');g.ev('window.rr=V.renderer.render,V.renderer.render=()=>{}') # only the interface matters from here on: skip drawing the world
    for (w,h) in ((1280,720),(1920,1080)):
        g.p.set_viewport_size({'width':w,'height':h})
        for st in styles:
            g.ev(f"A.hudStyle('{st}')")
            for k,sel in (('cmd','[cmd().id]'),('eco','[M.x.id,M.s.id,M.r.id]'),('lab','[M.l.id]')):
                g.ev(f"A.select({sel})");g.w(500);r=g.ev(CHECK)
                if r['small'] or r['bad'] or r['cut']: print(w,st,k,json.dumps(r))
                if k!='lab' or w==1280: g.shot(f'{w}_{st}_{k}')
print('done')
