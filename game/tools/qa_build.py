import os,shutil,socket,subprocess,sys,tempfile,time,json
from playwright.sync_api import sync_playwright
src='/home/claude/preview2';site=tempfile.mkdtemp();shutil.copytree(src,site,dirs_exist_ok=True,ignore=shutil.ignore_patterns('tools','*.md'));shutil.copytree('/tmp/pv/node_modules/three',site+'/three')
p=site+'/index.html';s=open(p).read().replace('https://cdn.jsdelivr.net/npm/three@0.160.0/','./three/');open(p,'w').write(s)
p=site+'/play_tab.js';s=open(p).read().replace("    debug: () =>","    game: () => G, debug: () =>",1);open(p,'w').write(s)
so=socket.socket();so.bind(('127.0.0.1',0));port=so.getsockname()[1];so.close()
srv=subprocess.Popen([sys.executable,'-m','http.server',str(port),'-d',site],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(.8);errs=[];O='/tmp/lead/b/';os.makedirs(O,exist_ok=True)
try:
  with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    g=b.new_page(viewport={'width':1280,'height':760});g.set_default_timeout(90000);g.on('console',lambda m:m.type in('error','warning') and '404' not in m.text and 'GPU stall' not in m.text and errs.append(m.text[:300]));g.on('pageerror',lambda e:errs.append('PAGE '+str(e)[:300]))
    g.goto(f'http://127.0.0.1:{port}/index.html#play');(g.click('[data-go=solo]'),g.click('[data-go=setup]'))
    for f in 'av':
      print(f,json.dumps(g.evaluate("async f=>{const a=preview.tab('play').api;await a.start({faction:f,map:'greenvale',hud:f==='a'?'classic':'modern',reveal:true});const G=a.game();G.ais.length=0;G.sim.teams[0].m=G.sim.teams[0].e=5e4;const c=G.sim.list.find(e=>e.team===0&&e.def.commander);return [c.x,c.z,Object.keys(c).length]}",f)))
      g.wait_for_timeout(1500)
      g.keyboard.press('h');g.wait_for_timeout(600);g.screenshot(path=O+f+'0.png')
      cam=lambda x,z,d,y=None:g.evaluate("([x,z,d,y])=>{const c=preview.tab('play').api.game().input.cam;c.x=x;c.z=z;c.dist=d;if(y!=null)c.yaw=y}",[x,z,d,y])
      r=g.evaluate("""()=>{const G=preview.tab('play').api.game(),s=G.sim,t=s.teams[0],c=s.list.find(e=>e.team===0&&e.def.commander);const out={};t.mMax=t.eMax=1e6;t.m=t.e=9e5;
        const find=(id,R)=>{for(let r=R;r<R+60;r+=3)for(let a=0;a<6.2;a+=.4){const x=c.x+Math.cos(a)*r,z=c.z+Math.sin(a)*r,q=s.canPlace(0,id,x,z,0);if(q&&(q===true||q.ok))return[q.x??x,q.z??z]}return null};
        out.place=find('tank_factory_t1',26);window.__c=c;return out}""");print(r)
      if r['place']:
        x,z=r['place'];g.evaluate("([x,z])=>{const s=preview.tab('play').api.game().sim;s.order([window.__c.id],{type:'build',id:'tank_factory_t1',x,z,yaw:0})}",[x,z])
        for i in range(14):
          st=g.evaluate("()=>{const a=preview.tab('play').api,s=a.game().sim;a.fast(1.5);const b=s.list.find(e=>e.team===0&&e.type==='tank_factory_t1');return b?[b.built,window.__c.nanoOn]:null}")
          if st and st[0]>.3: break
        print('site',st);cam(x-12,z,60,.6);g.wait_for_timeout(2500);g.screenshot(path=O+f+'1.png');cam(x-12,z,150,.6);g.wait_for_timeout(1500);g.screenshot(path=O+f+'4.png')
        g.evaluate("()=>{const a=preview.tab('play').api,s=a.game().sim;for(let i=0;i<60;i++){a.fast(1);const b=s.list.find(e=>e.type==='tank_factory_t1');if(b&&b.built>=1)break}}")
        print('done',g.evaluate("()=>preview.tab('play').api.game().sim.list.find(e=>e.type==='tank_factory_t1')?.built"))
        print(g.evaluate("""()=>{const a=preview.tab('play').api,s=a.game().sim,b=s.list.find(e=>e.type==='tank_factory_t1');try{s.queueUnit(b.id,'light_tank')}catch(e){return String(e)};for(let i=0;i<40;i++){a.fast(.5);const u=s.get(b.prod);if(u&&u.built>.35)return u.built}return [b.queue.length,b.prod]}"""))
        cam(x,z,62,.6);g.wait_for_timeout(2000);g.screenshot(path=O+f+'2.png')
      print('factory still beaming after unit done', g.evaluate("()=>{const a=preview.tab('play').api,s=a.game().sim,b=s.list.find(e=>e.type==='tank_factory_t1');a.fast(60);return [b.nanoOn,b.prod]}"));cam(-322,-322,200,0);g.wait_for_timeout(1500);g.screenshot(path=O+f+'3.png')
    # speed buttons
    print('speed bar',g.evaluate("[...document.querySelectorAll('.pl-speed button')].map(b=>b.textContent)"))
    g.hover('.pl-speed');g.click('.pl-speed [data-v=\"3\"]');print('speed',g.evaluate("preview.tab('play').api.debug().speed"),g.evaluate("document.querySelector('.pl-speed [aria-pressed=true]').textContent"))
    g.keyboard.press('+');print('plus',g.evaluate("preview.tab('play').api.debug().speed"));t0=g.evaluate("preview.tab('play').api.debug().t");g.wait_for_timeout(3000);print('game s in 3 s',g.evaluate("preview.tab('play').api.debug().t")-t0)
    b.close()
finally: srv.terminate();shutil.rmtree(site)
print('ERR',errs[:10])
