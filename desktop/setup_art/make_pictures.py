# pictures of the Windows setup: reactor (welcome, finish) and rail gun (progress). 960 x 540, 24 bit BMP
from PIL import Image,ImageDraw,ImageFont,ImageFilter,ImageEnhance,ImageChops
import json,glob
I='/home/claude/menu10/img/';O='/home/claude/steel-horizon/desktop/setup_art/';W,H=960,540;S=2
ttf=[f for f in glob.glob('/tmp/orb/**/*.ttf',recursive=True) if 'Variable' in f or 'wght' in f] or glob.glob('/tmp/orb/**/*.ttf',recursive=True)
def font(s,w=800):
    f=ImageFont.truetype(ttf[0],int(s*S))
    try: f.set_variation_by_axes([w])
    except Exception: pass
    return f
def load(k):
    b=Image.open(I+k+'_bg.jpg').convert('RGB');t=Image.open(I+k+'_title.webp').convert('RGBA');x=json.load(open(I+k+'_title.json'));t=t.resize((x[2]-x[0],x[3]-x[1]));b.paste(t,(x[0],x[1]),t);return b
add=ImageChops.add
def glow(size,draw,r,col,k=1.0):  # light: a drawn mask, blurred twice
    m=Image.new('L',(size[0]//4,size[1]//4),0);d=ImageDraw.Draw(m);draw(d,.25);a=m.filter(ImageFilter.GaussianBlur(r/4));b=m.filter(ImageFilter.GaussianBlur(r/12));m=add(a,b).resize(size,3).point(lambda v:min(255,int(v*k)));return Image.merge('RGB',[m.point(lambda v,c=c:v*c//255) for c in col])
CUT=30
def octa(o): return [(o+CUT*S*(1 if o==0 else .95),o),(W*S-o-CUT*S,o),(W*S-o,o+CUT*S),(W*S-o,H*S-o-CUT*S),(W*S-o-CUT*S,H*S-o),(o+CUT*S,H*S-o),(o,H*S-o-CUT*S),(o,o+CUT*S)]
def frame(im,col,k):
    # steel rim with rivets and a line of energy running inside it
    rim=Image.open(I+'G_panel.webp').convert('RGB').crop((60,6,840,18)).resize((W*S,H*S)).filter(ImageFilter.GaussianBlur(2));m=Image.new('L',im.size,0);d=ImageDraw.Draw(m);d.polygon(octa(0),fill=255);d.polygon(octa(13*S),fill=0);im.paste(ImageEnhance.Brightness(rim).enhance(.62),(0,0),m);d=ImageDraw.Draw(im)
    d.line(octa(1)+[octa(1)[0]],fill=(196,205,214),width=2);d.line(octa(13*S)+[octa(13*S)[0]],fill=(12,13,16),width=4)
    for i in range(1,16):
        for y in (6.5,H-6.5): x=W*i/16;d.ellipse([(x-2.6)*S,(y-2.6)*S,(x+2.6)*S,(y+2.6)*S],fill=(58,62,68),outline=(170,178,186))
    for i in range(1,9):
        for x in (6.5,W-6.5): y=H*i/9;d.ellipse([(x-2.6)*S,(y-2.6)*S,(x+2.6)*S,(y+2.6)*S],fill=(58,62,68),outline=(170,178,186))
    L=octa(18*S);g=glow(im.size,lambda q,s:q.line([(a*s,b*s) for a,b in L+[L[0]]],fill=255,width=3),16,col,k);im=add(im,g);d=ImageDraw.Draw(im);d.line(L+[L[0]],fill=tuple(int(c*min(1,.45+k*.55)+(255-c)*.35*min(1,k)) for c in col),width=3);return im
def text(im,t,x,y,s,col=(255,238,221),w=700,anchor='mm',gl=None):
    if gl: im=add(im,glow(im.size,lambda q,k:q.text((x*S*k,y*S*k),t,font=ImageFont.truetype(ttf[0],int(s*S*k)),fill=255,anchor=anchor),14,gl,.8))
    d=ImageDraw.Draw(im);f=font(s,w);d.text((x*S+2,y*S+3),t,font=f,fill=(0,0,0),anchor=anchor);d.text((x*S,y*S),t,font=f,fill=col,anchor=anchor);return im
def plate(im,t,y,s,col,pad=20):
    w=font(s,700).getlength(t)/S+pad*2;d=ImageDraw.Draw(im);x=W/2-w/2;h=28;c=8;p=[(x+c,y-h/2),(x+w-c,y-h/2),(x+w,y),(x+w-c,y+h/2),(x+c,y+h/2),(x,y)];d.polygon([(a*S,b*S) for a,b in p],fill=(12,14,18),outline=(150,160,172),width=3);return text(im,t,W/2,y,s,col,700)
def button(im,t,x,y,w,h,hot):
    p=Image.open(I+('G_hot.webp' if hot else 'G_btn.webp')).convert('RGBA').resize((w*S,h*S),3)
    if hot: im=add(im,glow(im.size,lambda q,k:q.rounded_rectangle([x*S*k,y*S*k,(x+w)*S*k,(y+h)*S*k],8,fill=200),30,(255,140,50),.75))
    im.paste(p,(x*S,y*S),p);return text(im,t,x+w/2,y+h/2,17 if hot else 15,(255,190,110) if hot else (240,232,224),800)
def slotfield(im): # where the game goes: label, dark slot for the real text field, button
    d=ImageDraw.Draw(im);x0,y0,x1,y1,c=170,384,790,422,9;d.polygon([(a*S,b*S) for a,b in ((x0+c,y0),(x1-c,y0),(x1,y0+c),(x1,y1-c),(x1-c,y1),(x0+c,y1),(x0,y1-c),(x0,y0+c))],fill=(24,27,32),outline=(150,160,172),width=3)
    d.rectangle([270*S,389*S,678*S,417*S],fill=(12,10,10),outline=(92,100,110),width=2);d.rounded_rectangle([685*S,389*S,783*S,417*S],5*S,fill=(58,62,68),outline=(176,186,196),width=3)
    im=text(im,'Install in',222,403,13,(205,228,245),700);return text(im,'Browse',734,403,13,(255,205,150),800)
def cross(im,x,y):
    d=ImageDraw.Draw(im)
    for c,o,wd in (((0,0,0),1.5,5),((230,220,210),0,4)):
        for a in (1,-1): d.line([((x-6)*S,(y-6*a)*S+o*S),((x+6)*S,(y+6*a)*S+o*S)],fill=c,width=wd)
    return im
def save(im,n): im=im.resize((W,H),3) if im.size==(W*S,H*S) else im;im.convert('RGB').save(O+n+'.bmp');return im
BLUE=(80,170,255);HOT=(255,140,50)
G=load('G').resize((W*S,H*S),3)
def energy(im,k): # core of the reactor and arcs over the coils
    im=add(im,glow(im.size,lambda q,s:(q.ellipse([(W/2-118)*S*s,(H/2-150)*S*s,(W/2+118)*S*s,(H/2-85)*S*s],fill=255),q.ellipse([(W/2-118)*S*s,(H/2+85)*S*s,(W/2+118)*S*s,(H/2+150)*S*s],fill=255)),70,BLUE,k));import random;random.seed(4)
    def bolt(q,s,w):
        for n in range(int(7*k)):
            a=random.uniform(0,6.283);import math;p=[];r=128
            while r<232: p.append(((W/2+math.cos(a)*r)*S*s,(H/2+math.sin(a)*r)*S*s));r+=random.uniform(9,17);a+=random.uniform(-.055,.055)
            q.line(p,fill=255,width=w)
    st=random.getstate();im=add(im,glow(im.size,lambda q,s:bolt(q,s,2),14,(120,200,255),1.5));random.setstate(st);d=ImageDraw.Draw(im)
    for n in range(0): pass
    m=Image.new('L',im.size,0);bolt(ImageDraw.Draw(m),1,2);im.paste((225,244,255),(0,0),m);beam=G.crop((0,int(182*S),W*S,int(359*S)));im.paste(beam,(0,int(182*S)));return im
w=energy(ImageEnhance.Brightness(G).enhance(.86),.45);w=frame(w,BLUE,.7);w=button(w,'Install',250,440,224,50,True);w=button(w,'Cancel',486,440,224,50,False);w=slotfield(w);w=cross(w,W-46,46);A=save(w,'welcome')
f=energy(ImageEnhance.Brightness(G).enhance(1.06),1);f=frame(f,BLUE,1.25);f=button(f,'Play now',250,440,224,50,True);f=button(f,'Close',486,440,224,50,False);f=plate(f,'Reactor online. The game is installed.',388,13,(214,238,255));f=cross(f,W-46,46);B=save(f,'finish')
u=ImageEnhance.Color(ImageEnhance.Brightness(G).enhance(.5)).enhance(.35);u=frame(u,HOT,.5);u=button(u,'Remove',250,440,224,50,True);u=button(u,'Keep',486,440,224,50,False);u=plate(u,'Remove the game from this computer? Your settings stay.',388,12.5,(255,220,190));u=cross(u,W-46,46);save(u,'remove')
u=ImageEnhance.Color(ImageEnhance.Brightness(G).enhance(.4)).enhance(.2);u=frame(u,HOT,.25);u=button(u,'Close',368,440,224,50,True);u=plate(u,'The game has been removed.',388,13,(255,220,190));u=cross(u,W-46,46);save(u,'removed')
# rail gun: lit = the render, dark = the same without its light
J=load('J').resize((W*S,H*S),3);dark=ImageEnhance.Color(ImageEnhance.Brightness(J).enhance(.42)).enhance(.25);y0,y1=246,432 # strip of the barrel
base=J.copy();base.paste(dark.crop((0,y0*S,W*S,y1*S)),(0,y0*S))
def slot(im,word): # glass tube for the progress bar
    d=ImageDraw.Draw(im);x,y,w,h=150,462,660,16;d.rounded_rectangle([(x-8)*S,(y-8)*S,(x+w+8)*S,(y+h+8)*S],8*S,fill=(30,32,36),outline=(150,158,166),width=3);d.rectangle([(x-2)*S,(y-2)*S,(x+w+2)*S,(y+h+2)*S],fill=(10,8,8),outline=(70,60,52),width=2)
    for sx in (x-20,x+w+20): d.ellipse([(sx-6)*S,(y+h/2-6)*S,(sx+6)*S,(y+h/2+6)*S],fill=(255,150,60),outline=(120,110,100),width=3)
    im=add(im,glow(im.size,lambda q,s:[q.ellipse([(sx-7)*S*s,(y+h/2-7)*S*s,(sx+7)*S*s,(y+h/2+7)*S*s],fill=255) for sx in (x-20,x+w+20)],16,HOT,1));return text(im,word,W/2,500,13,(255,220,185),600)
save(slot(frame(base,HOT,.75),'Charging the rail gun. The game is being installed.'),'install')
save(slot(frame(base,HOT,.4),'Removing the game.'),'removing')
edge=[0,154,308,462,616,772,900,960] # right end of each coil group in window pixels
full=frame(J,HOT,.75).resize((W,H),3);b0=frame(base,HOT,.75).resize((W,H),3);X0,X1=22,W-22
for n in range(8):
    im=b0.copy();im.paste(full.crop((0,y0,edge[n],y1)),(0,y0))
    if 0<n<7: im=add(im,glow((W,H),lambda q,s:q.ellipse([(edge[n]-26)*s,310*s,(edge[n]+26)*s,362*s],fill=255),26,(255,190,110),1))
    if n==7: im=add(im,glow((W,H),lambda q,s:q.rectangle([30*s,326*s,930*s,342*s],fill=170),34,HOT,.8))
    im.crop((X0,y0,X1,y1)).save(O+f'coil{n}.bmp')
# icon: steel octagon, energy ring, letters
def icon(n):
    k=4;s=256*k;im=Image.new('RGBA',(s,s),(0,0,0,0));c=int(s*.22);p=lambda o:[(o+c,o),(s-o-c,o),(s-o,o+c),(s-o,s-o-c),(s-o-c,s-o),(o+c,s-o),(o,s-o-c),(o,o+c)]
    st=Image.open(I+'G_panel.webp').convert('RGB').crop((120,120,780,520)).resize((s,s),3);m=Image.new('L',(s,s),0);ImageDraw.Draw(m).polygon(p(6),fill=255);im.paste(ImageEnhance.Brightness(st).enhance(1.25),(0,0),m);d=ImageDraw.Draw(im);d.line(p(18)+[p(18)[0],p(18)[1]],fill=(176,186,196,255),width=34,joint='curve');d.line(p(52)+[p(52)[0],p(52)[1]],fill=(255,150,60,255),width=12,joint='curve')
    f=ImageFont.truetype(ttf[0],int(s*.36))
    try: f.set_variation_by_axes([900])
    except Exception: pass
    g=Image.new('RGBA',(s,s),(255,130,40,0));gm=Image.new('L',(s,s),0);ImageDraw.Draw(gm).text((s/2,s/2),'SD',font=f,fill=255,anchor='mm');gm=gm.filter(ImageFilter.GaussianBlur(40));g.putalpha(gm);im=Image.alpha_composite(im,g);d=ImageDraw.Draw(im);d.text((s/2,s/2+8),'SD',font=f,fill=(20,16,14,255),anchor='mm');d.text((s/2,s/2),'SD',font=f,fill=(255,232,205,255),anchor='mm');return im.resize((256,256),3)
ic=icon(256);ic.save(O+'game.ico',sizes=[(256,256),(128,128),(64,64),(48,48),(32,32),(16,16)]);ic.save('/tmp/icon.png')
Z=Image.new('RGB',(1920,1080));Z.paste(A,(0,0));Z.paste(B,(960,0));i=Image.open(O+'install.bmp');i.paste(Image.open(O+'coil4.bmp'),(X0,y0));ImageDraw.Draw(i).rectangle([150,462,500,478],fill=(255,150,50));Z.paste(i,(0,540));Z.paste(Image.open(O+'remove.bmp'),(960,540));Z.paste(ic.convert('RGB').resize((96,96)),(912,492));Z.save('/tmp/ins1.png');print(ttf[0])
