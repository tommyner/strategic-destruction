(scope)=>{ // measures all visible text of the page; used by ui_fit.py
 const out=[],W=innerWidth,H=innerHeight,cv=window.__cv??=document.createElement('canvas').getContext('2d',{willReadFrequently:true}),memo=window.__col??=new Map();
 const col=c=>{let r=memo.get(c);if(r)return r;cv.canvas.width=cv.canvas.height=1;cv.clearRect(0,0,1,1);cv.fillStyle='#000';cv.fillStyle=c;cv.fillRect(0,0,1,1);const d=cv.getImageData(0,0,1,1).data;r=[d[0],d[1],d[2],d[3]/255];memo.set(c,r);return r};
 const mix=(t,b)=>[0,1,2].map(i=>t[i]*t[3]+b[i]*(1-t[3])).concat(1);
 const lum=c=>{const f=c.slice(0,3).map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return .2126*f[0]+.7152*f[1]+.0722*f[2]},ratio=(a,b)=>{const x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
 const cs=new Map(),CS=e=>{let s=cs.get(e);if(!s)cs.set(e,s=getComputedStyle(e));return s};
 const rc=new Map(),R=e=>{let r=rc.get(e);if(!r){const q=e.getBoundingClientRect();rc.set(e,r={l:q.left,t:q.top,r:q.right,b:q.bottom,w:q.width,h:q.height})}return r};
 const hit=(a,b,p=0)=>Math.min(a.r,b.r)-Math.max(a.l,b.l)>p&&Math.min(a.b,b.b)-Math.max(a.t,b.t)>p;
 const name=e=>{const q=[];for(let n=e;n&&n!==document.body&&q.length<4;n=n.parentElement){let s=n.tagName.toLowerCase();if(n.id)s='#'+n.id;else if(typeof n.className==='string'&&n.className.trim())s+='.'+n.className.trim().split(/\s+/).slice(0,2).join('.');q.unshift(s)}return q.join('>')};
 const kOf=e=>{const m=e.closest('.mn-st');return m?new DOMMatrix(CS(m).transform).a||1:1};
 const roots=scope?[...document.querySelectorAll(scope)]:[],top=roots.length?roots:[document.body];
 const shown=e=>e.checkVisibility({opacityProperty:true,visibilityProperty:true,contentVisibilityAuto:true});
 // what is left of a box after its scrolling and clipping ancestors
 const seen=(e,b)=>{let q={...b},cut='',scroll=false;for(let n=e;n&&n!==document.documentElement;n=n.parentElement){const s=CS(n);
   if((s.overflowX!=='visible'||s.overflowY!=='visible')&&s.display!=='inline'){const r=R(n),k=/auto|scroll/.test(s.overflowY),kx=/auto|scroll/.test(s.overflowX);if((r.l>q.l+1||r.r<q.r-1)&&!(kx&&s.scrollbarWidth==='none'&&n.tagName==='HEADER'))cut=cut||name(n);if(r.t>q.t+1||r.b<q.b-1){if(k)scroll=true;else cut=cut||name(n)}q={l:Math.max(q.l,r.l),t:Math.max(q.t,r.t),r:Math.min(q.r,r.r),b:Math.min(q.b,r.b)}}}
   return {q,cut,scroll,gone:q.r-q.l<2||q.b-q.t<2}};
 const side=['Left','Right','Top','Bottom'],framed=e=>{const s=CS(e);if(/^(INPUT|SELECT)$/.test(e.tagName))return true;return s.borderImageSource!=='none'||col(s.backgroundColor)[3]>.12||s.backgroundImage!=='none'||side.filter(k=>parseFloat(s['border'+k+'Width'])>0&&s['border'+k+'Style']!=='none'&&col(s['border'+k+'Color'])[3]>.12).length>2};
 // colours behind an element, nearest first, until something opaque; null when a photo or the 3D view is behind it
 const grad=(img,r,y0,y1)=>{ // a gradient from top to bottom: only its colours behind the text
   const top1=img.split(/,\s*(?=(?:repeating-)?(?:linear|radial|conic)-gradient\()/).filter(q=>!q.startsWith('repeating')).pop()||'',m=/^linear-gradient\((?!\d|to |-)(.*)\)$/s.exec(top1.trim());if(!m)return null;const st=[...m[1].matchAll(/((?:rgba?|color)\([^)]*\))\s*([\d.]+%)?/g)].map(q=>[col(q[1]),q[2]?parseFloat(q[2])/100:null]);if(st.length<2)return null;
   st[0][1]??=0;st.at(-1)[1]??=1;for(let i=1;i<st.length-1;i++)if(st[i][1]===null){let j=i;while(st[j][1]===null)j++;st[i][1]=st[i-1][1]+(st[j][1]-st[i-1][1])/(j-i+1)}
   return [y0,(y0+y1)/2,y1].map(y=>{const f=Math.max(0,Math.min(1,(y-r.t)/(r.h||1)));let i=1;while(i<st.length-1&&st[i][1]<f)i++;const a=st[i-1],b=st[i],k=Math.max(0,Math.min(1,(f-a[1])/((b[1]-a[1])||1)));return a[0].map((v,j)=>v+(b[0][j]-v)*k)})};
 const bgOf=(e,box)=>{const L=[];for(let n=e;n;n=n.parentElement){const s=CS(n),c=col(s.backgroundColor);
   if(s.borderImageSource!=='none'){L.push([/chip|btn|hot|big/.test(s.borderImageSource)?[34,35,40,1]:[23,24,26,1]]);return L}
   if(s.backgroundImage.includes('gradient(')){const g=grad(s.backgroundImage,R(n),box.t,box.b)||[...s.backgroundImage.matchAll(/rgba?\([^)]*\)|color\([^)]*\)/g)].map(m=>col(m[0]));if(g.length){L.push(g);if(g.every(q=>q[3]>.95))return L}}
   if(s.backgroundImage.includes('url('))return null;if(c[3]>0){L.push([c]);if(c[3]>.95)return L}
   if(s.position==='absolute'&&n.parentElement?.matches('.shh,.pl-root,.mn-st,#overlays,.ov,.lb,.dock'))return L.length&&L.flat().every(q=>q[3]>.68)?[...L,[[90,96,90,1]]]:null}
   return L};
 // all lines of text, as boxes around what is really drawn
 const lines=[];
 for(const rt of top){const w=document.createTreeWalker(rt,NodeFilter.SHOW_TEXT);
  for(let n;n=w.nextNode();){const t=n.data.trim().replace(/\s+/g,' ');if(!t||/^[|·]$/.test(t))continue;const e=n.parentElement;if(!e||/^(SCRIPT|STYLE|OPTION|TITLE|TEXTAREA)$/.test(e.tagName)||!shown(e))continue;
   const s=CS(e),k=kOf(e),fs=parseFloat(s.fontSize)*k,r=document.createRange();r.selectNodeContents(n);
   cv.font=`${s.fontStyle} ${s.fontWeight} ${fs}px ${s.fontFamily}`;const m=cv.measureText(s.textTransform==='uppercase'?t.toUpperCase():t),vert=s.writingMode!=='horizontal-tb',rows=[];
   for(const q of r.getClientRects()){if(q.width<1||q.height<1)continue;const p=rows[rows.length-1];if(p&&Math.abs(p.t0-q.top)<3){p.r=Math.max(p.r,q.right);p.l=Math.min(p.l,q.left);continue}
    const base=q.top+(q.height-m.fontBoundingBoxAscent-m.fontBoundingBoxDescent)/2+m.fontBoundingBoxAscent;rows.push(vert?{l:q.left+2,r:q.right-2,t:q.top,b:q.bottom,t0:q.top}:{l:q.left,r:q.right,t:base-m.actualBoundingBoxAscent,b:base+m.actualBoundingBoxDescent,t0:q.top})}
   rows.forEach((b,i)=>lines.push({n,e,t,b,i,rows,fs,s,k}))}
  for(const e of rt.querySelectorAll('input:not([type=checkbox]):not([type=range]):not([type=color]),select')){if(!shown(e))continue;const s=CS(e),b=R(e),fs=parseFloat(s.fontSize)*kOf(e),t=e.tagName==='SELECT'?e.selectedOptions[0]?.text||'':e.value||e.placeholder;if(!t||seen(e,b).gone)continue;
   cv.font=`${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;const w=cv.measureText(t).width,room=e.clientWidth-parseFloat(s.paddingLeft)-parseFloat(s.paddingRight)-(e.tagName==='SELECT'&&s.appearance!=='none'?20:0);
   if(fs<11.95)out.push(['small',name(e),t,+fs.toFixed(1)]);if(w>room+1&&!e.readOnly)out.push(['clip',name(e),t,Math.round(w-room)+' px too wide']);if(b.l<-.5||b.r>W+.5||b.b>H+.5&&!seen(e,b).scroll)out.push(['out',name(e),t,''])}}
 const live=[];
 const split=L=>{if(L.rows.length<2)return 0;const r=document.createRange(),d=L.n.data;for(let i=1;i<d.length;i++)if(/[\p{L}\d]/u.test(d[i-1])&&/[\p{L}\d]/u.test(d[i])){r.setStart(L.n,i-1);r.setEnd(L.n,i);const a=r.getBoundingClientRect();r.setStart(L.n,i);r.setEnd(L.n,i+1);const b=r.getBoundingClientRect();if(b.top-a.top>a.height*.5&&b.left<a.left)return 1}return 0};
 for(const L of lines){const v=seen(L.e,L.b);if(v.gone){if(!v.scroll&&v.cut)out.push(['clip',name(L.e),L.t,'hidden by '+v.cut]);continue}L.v=v;L.p={l:Math.max(L.b.l,v.q.l),r:Math.min(L.b.r,v.q.r),t:Math.max(L.b.t,v.q.t),b:Math.min(L.b.b,v.q.b)};live.push(L);
  if(v.cut&&(L.b.l<v.q.l-1||L.b.r>v.q.r+1||!v.scroll&&(L.b.t<v.q.t-1||L.b.b>v.q.b+1)))out.push(['clip',name(L.e),L.t,'by '+v.cut]);
  if(!v.scroll&&(L.b.t<-.5||L.b.b>H+.5)||L.b.r>W+.5||L.b.l<-.5)out.push(['out',name(L.e),L.t,'']);
  // distance to the frame
  for(let n=L.e;n&&n!==document.body;n=n.parentElement){const s=CS(n);if(!framed(n))continue;const r=R(n);if(r.w<4||r.h<4)break;const u=s.borderImageSource,rim=u==='none'?1:/panel/.test(u)?.39:/chip/.test(u)?.35:/btn|hot/.test(u)?.43:.3,bw=k=>(parseFloat(s['border'+k+'Width'])||0)*rim*L.k,need=r.h<=24||r.w<=24?2:4,d=[L.b.l-r.l-bw('Left'),r.r-bw('Right')-L.b.r,L.b.t-r.t-bw('Top'),r.b-bw('Bottom')-L.b.b],use=v.scroll||/auto|scroll/.test(s.overflowY)?d.slice(0,2):d,k=Math.min(...use);
   if(k<need-.6)out.push(['edge',name(L.e),L.t,`${side[d.indexOf(k)]} ${k.toFixed(1)} of ${name(n).split('>').pop()}`]);break}
  if(L.i)continue;
  for(let n=L.e,d=0;n&&d<2;n=n.parentElement,d++){const s=CS(n);if(s.textOverflow==='ellipsis'&&s.overflowX!=='visible'&&n.scrollWidth>n.clientWidth+1||s.webkitLineClamp!=='none'&&L.rows.some(z=>(z.t+z.b)/2>R(n).b)){out.push(['dots',name(n),L.t,'']);break}}
  if(split(L)&&!L.e.matches('input,.log *'))out.push(['split',name(L.e),L.t,'a word is broken']);
  if(L.fs<11.95)out.push(['small',name(L.e),L.t,+L.fs.toFixed(1)]);
  if(L.rows.length>1&&L.n===L.e.lastChild){const last=L.rows.at(-1),wide=Math.max(...L.rows.map(z=>z.r-z.l)),w1=L.t.split(' ').pop();cv.font=`${L.s.fontStyle} ${L.s.fontWeight} ${L.fs}px ${L.s.fontFamily}`;if(wide>130&&last.r-last.l<=cv.measureText(w1).width+3&&last.r-last.l<wide*.3)out.push(['lone',name(L.e),L.t,w1])}
  if(!L.e.closest(':disabled,.deny')){let a=1;for(let n=L.e;n;n=n.parentElement)a*=+CS(n).opacity;const B=bgOf(L.e,L.b);if(B?.length){let bs=[[0,0,0,1]];for(const lay of [...B].reverse())bs=lay.flatMap(c=>bs.map(b=>mix(c,b))).slice(0,12);const c=col(L.s.color),z=Math.min(...bs.map(b=>ratio(mix([c[0],c[1],c[2],c[3]*a],b),b)));if(z<4.45)out.push(['pale',name(L.e),L.t,z.toFixed(1)])}}}
 // text against text, and against other parts. A layer above everything may cover what is below it
 const lay='[data-own] section.p,.tip,.mdrop,.pl-modal,.pal,.cnt,.gl-pop,.nt-ask,section.p[style*="z-index:5"],.pl-speed div',sameLay=(a,b)=>a.closest(lay)===b.closest(lay);
 for(let i=0;i<live.length;i++)for(let j=i+1;j<live.length;j++){const a=live[i],b=live[j];if(a.e===b.e||!hit(a.p,b.p,.6)||!sameLay(a.e,b.e))continue;out.push(['over',name(a.e),a.t,'text “'+b.t.slice(0,40)+'” '+name(b.e).split('>').slice(-2).join('>')])}
 const parts=[];for(const rt of top)for(const e of rt.querySelectorAll('*')){if(e.parentElement?.closest('svg')||/^(STYLE|SCRIPT|OPTION|CANVAS|IMG)$/.test(e.tagName)||!shown(e))continue;const icon=e.tagName==='svg'&&!e.matches('.dial,.comp');if(e.matches('.pi,.bic,.bsw,.lki,.mn-bg,.mn-bg *,.scrim,.pick,.hd,#view,#pages,.im,.bc')||!icon&&!framed(e)||icon&&e.closest('.lki,.bic,.fc,.cp,.tile'))continue;const r=R(e),v=seen(e,r);if(v.gone||r.w<4||r.h<4||r.w>W*.95&&r.h>H*.9)continue;parts.push({e,b:v.q})}
 for(const L of live)for(const x of parts){if(x.e.contains(L.e)||L.e.contains(x.e)&&!x.e.matches('svg')||!hit(L.p,x.b,.8)||!sameLay(x.e,L.e))continue;out.push(['over',name(L.e),L.t,'part '+name(x.e).split('>').slice(-2).join('>')])}
 // panels with the steel picture: 14 px of clear space inside its inner edge and inside its cut corners (window.__steel, measured from ui/panel.webp by ui_fit.py)
 const F=window.__steel;if(F){const all=live.map(L=>({e:L.e,b:L.p,t:L.t,s:L.v.scroll}));for(const rt of top)for(const e of rt.querySelectorAll('button,input:not([type=range]),select,.big,.sv,.gm,.sl')){if(!shown(e))continue;const r=R(e),v=seen(e,r);if(!v.gone&&r.w>3)all.push({e,b:v.q,t:(e.textContent||e.name||e.className).trim().slice(0,30),s:v.scroll})}
  for(const A of all){let n=A.e.parentElement;while(n&&!/panel/.test(CS(n).borderImageSource))n=n.parentElement;if(!n)continue;const s=CS(n),k=kOf(n),r=R(n),fx=parseFloat(s.borderLeftWidth)/F.slice*k,fy=parseFloat(s.borderTopWidth)/F.slice*k,need=14*k-.6,b=A.b,x=[b.l-r.l,r.r-b.r],y=[b.t-r.t,r.b-b.b],sc=A.s||/auto|scroll/.test(s.overflowY);
   const d=[['left',x[0]-F.left*fx],['right',x[1]-F.right*fx],...(sc?[]:[['top',y[0]-F.top*fy],['bottom',y[1]-F.bottom*fy]])];if(!sc)for(const[i,a]of x.entries())for(const[j,c]of y.entries())d.push([(j?'bottom':'top')+' '+(i?'right':'left')+' corner',(a/fx+c/fy-F.cut)/Math.SQRT2*Math.min(fx,fy)]);
   const m=d.reduce((a,c)=>c[1]<a[1]?c:a);if(m[1]<need)out.push(['frame',name(A.e),A.t,`${m[0]}: ${m[1].toFixed(1)} px, ${(14*k).toFixed(1)} needed`])}}
 const u=new Map();for(const o of out){const k=o.slice(0,3).join('|')+(o[0]==='over'?o[3]:'');if(!u.has(k))u.set(k,o)}return [...u.values()]}
