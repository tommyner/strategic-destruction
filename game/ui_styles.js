// Steel Horizon HUD styles. Owned by the UI agent. Injected once by hud.js as <style id="shh-css">.
// Structure: shared base (.shh …) then one block per style (.shh[data-style=…]). All sizes are em so the
// whole HUD scales from the root font-size that hud.js sets from the container size.
const BASE = `
.shh{position:absolute;inset:0;z-index:5;pointer-events:none;overflow:hidden;user-select:none;-webkit-user-select:none;line-height:1.25;
 --icw:1.6;--metal:#c4ced8;--energy:#ffd24a;--good:#6fdc7a;--bad:#ff5a4e;--warn:#ffb03a;--t1:#a9b4be;--t2:#f0b43c;--t3:#c98bff;--t4:#ff5a3c;
 font-family:"Segoe UI",system-ui,sans-serif;color:var(--ink,#e8eef4);font-variant-numeric:tabular-nums;-webkit-font-smoothing:antialiased}
.shh *,.shh *::before,.shh *::after{box-sizing:border-box}
/* shield the HUD from unscoped page CSS (e.g. other tabs' .res/.tc/.tip/.card rules); everything below re-styles at higher or equal specificity */
.shh.shh :where(div,span,i,b,em,p,time,kbd,s,button,svg,canvas){margin:0;padding:0;border:0 solid;min-height:0;max-width:none;max-height:none;background:none;box-shadow:none;border-radius:0;gap:0;font-size:inherit;color:inherit;opacity:1;flex-wrap:nowrap;position:static;z-index:auto;transform:none;letter-spacing:inherit;text-transform:inherit}
.shh .dock{position:absolute;display:flex;gap:.5em;pointer-events:none}
.shh .pn{pointer-events:auto;position:relative}
.shh button{font:inherit;color:inherit;cursor:pointer;background:none;border:0;padding:0;margin:0;text-align:inherit;letter-spacing:inherit;text-transform:inherit}
.shh button:disabled{cursor:default}
.shh button:focus-visible{outline:2px solid var(--glow);outline-offset:1px}
.shh [hidden]{display:none!important}
.shh .ic{width:1.4em;height:1.4em;fill:none;stroke:currentColor;stroke-width:var(--icw);stroke-linecap:round;stroke-linejoin:round;flex:none;display:block;overflow:visible}
.shh .ic .f{fill:currentColor;stroke:none}.shh .ic .s{fill:currentColor;fill-opacity:.2;stroke:none}
.shh kbd{font:inherit}
.shh .ph{display:none}
/* menu */
.shh .b-menu .mbtn{display:flex;align-items:center;gap:.4em}
.shh .b-menu.open{z-index:8}
.shh .dock:has(.b-menu.open){z-index:8}
.shh .mdrop{position:absolute;top:calc(100% + .5em);left:0;z-index:20;display:flex;flex-direction:column;gap:.15em;min-width:12em;padding:.35em;background:#1a2028;border:1px solid #3a4652;color:#e8eef4}
.shh .d-tr .mdrop{left:auto;right:0}
.shh .mdrop button{display:flex;gap:.6em;align-items:center;padding:.55em .7em;font-size:.9em}
.shh .mdrop button:hover{background:rgba(255,255,255,.1)}
.shh .mdrop .ic{width:1.1em;height:1.1em}
.shh .scrim{position:absolute;inset:0;z-index:7;pointer-events:auto;background:rgba(0,0,0,.4)}
/* resources */
.shh .b-res{display:flex;gap:.8em;align-items:stretch}
.shh .res{display:grid;grid-template-columns:auto minmax(7em,1fr) auto;align-items:center;column-gap:.55em;position:relative;min-width:16em}
.shh .res .ri{display:grid;place-items:center}
.shh .res[data-r=m] .ri{color:var(--metal)}.shh .res[data-r=e] .ri{color:var(--energy)}
.shh .rl{display:flex;justify-content:space-between;align-items:baseline;gap:.5em;margin-bottom:.22em;white-space:nowrap}
.shh .rl b{font-size:max(11px,.76em);text-transform:uppercase;letter-spacing:.08em}
.shh .rv{font-size:.92em}.shh .rmx{opacity:.55}
.shh .bar{position:relative;height:.5em;overflow:hidden;background:rgba(0,0,0,.45)}
.shh .bar .fill{position:absolute;left:0;top:0;bottom:0;transition:width .3s}
.shh .res[data-r=m] .fill{background-color:var(--metal)}.shh .res[data-r=e] .fill{background-color:var(--energy)}
.shh .bar .tick{position:absolute;top:0;bottom:0;width:1px;background:rgba(0,0,0,.35)}
.shh .rf{display:flex;flex-direction:column;align-items:flex-end;font-size:max(11px,.8em);line-height:1.2;white-space:nowrap}
.shh .rf .in{color:var(--good)}.shh .rf .out{color:var(--bad)}
.shh .rw{position:absolute;display:none;font-style:normal;font-weight:700;text-transform:uppercase;font-size:max(11px,.68em);letter-spacing:.1em;padding:.12em .6em;left:50%;transform:translateX(-50%);bottom:-1.5em;white-space:nowrap;z-index:2;pointer-events:none}
.shh .res[data-st=stall] .rw,.shh .res[data-st=low] .rw,.shh .res[data-st=full] .rw{display:block}
.shh .res[data-st=stall] .rw{background:var(--bad);color:#fff;animation:shh-blink .9s steps(2) infinite}
.shh .res[data-st=low] .rw{background:var(--warn);color:#201400}
.shh .res[data-st=full] .rw{background:#3a9bd8;color:#fff}
.shh .res[data-st=stall] .bar{animation:shh-pulse .9s ease-in-out infinite}
.shh .res[data-st=stall] .rv{color:var(--bad)!important}
@keyframes shh-blink{50%{opacity:.35}}
@keyframes shh-pulse{50%{box-shadow:0 0 0 2px var(--bad)}}
/* sun + wind */
.shh .b-env{display:flex;align-items:center;gap:.8em}
.shh .b-env .sun,.shh .b-env .wnd{display:flex;align-items:center;gap:.45em}
.shh .dial{width:4.2em;height:2.25em;overflow:visible;flex:none}
.shh .comp{width:2.5em;height:2.5em;flex:none;overflow:visible}
.shh .et{display:flex;flex-direction:column;line-height:1.2;white-space:nowrap}
.shh .et b{font-size:max(11px,.82em)}.shh .et>span{font-size:max(11px,.78em);opacity:.85}
.shh .dial .arc{fill:none;stroke:currentColor;stroke-opacity:.35;stroke-width:1.2;stroke-dasharray:2 2.5}
.shh .dial .hz{stroke:currentColor;stroke-opacity:.6;stroke-width:1.3}
.shh .dial .sd{fill:#ffd24a}.shh .dial .sr{stroke:#ffd24a;stroke-width:1.3;stroke-linecap:round}
.shh .dial .md{fill:#d6e4ff}
.shh .comp .ring{fill:none;stroke:currentColor;stroke-opacity:.45;stroke-width:1.4}
.shh .comp .nt{stroke:currentColor;stroke-opacity:.7;stroke-width:1.4}
.shh .comp .nm{fill:currentColor}
.shh .comp .ar{fill:var(--glow)}
.shh .twl{display:flex;align-items:center;gap:.4em}
.shh .wbars{display:inline-flex;gap:2px;align-items:flex-end;height:.85em}
.shh .wbars i{width:3px;background:currentColor;opacity:.25}
.shh .wbars i:nth-child(1){height:30%}.shh .wbars i:nth-child(2){height:47%}.shh .wbars i:nth-child(3){height:64%}.shh .wbars i:nth-child(4){height:82%}.shh .wbars i:nth-child(5){height:100%}
.shh .wbars i.on{opacity:1;background:var(--glow)}
/* minimap */
.shh .b-mini{flex:none}
.shh .d-bl>.b-mini{width:100%}
.shh .b-mini .mf{position:relative;aspect-ratio:1;width:100%;overflow:hidden;background:#0b1015}
.shh .b-mini canvas{position:absolute;inset:0;width:100%;height:100%;display:block;cursor:crosshair}
.shh .gx,.shh .gy,.shh .sweep,.shh .cb{display:none;pointer-events:none}
/* selection */
.shh .b-sel{min-width:0}
.shh .sc{height:100%}
.shh .none{display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:.2em;opacity:.65;height:100%;min-height:4.5em;padding:.4em}
.shh .none .ic{width:1.5em;height:1.5em;opacity:.6}.shh .none b{font-size:.9em}.shh .none span{font-size:max(11px,.74em)}
.shh .card{display:flex;gap:.6em;align-items:flex-start}
.shh .cp{position:relative;flex:none;width:3.8em;height:3.8em;display:grid;place-items:center}
.shh .cp .ic{width:2.5em;height:2.5em}
.shh .cp .tb{position:absolute;right:-.25em;top:-.25em}
.shh .cd{flex:1;min-width:0;display:flex;flex-direction:column;gap:.2em}
.shh .cn{font-size:1em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.shh .cs{font-size:max(11px,.74em);opacity:.7;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.shh .vet{display:flex;align-items:center;gap:.05em}
.shh .vet i{display:block;opacity:.25}.shh .vet i .ic{width:.95em;height:.95em}
.shh .vet i.on{opacity:1;color:var(--t2)}
.shh .vet em{font-style:normal;font-size:max(11px,.72em);opacity:.8;margin-left:.35em}
.shh .hp,.shh .pg{height:.45em;position:relative;overflow:hidden;background:rgba(0,0,0,.45)}
.shh .hp i,.shh .pg i,.shh .mhp i{position:absolute;left:0;top:0;bottom:0;background:var(--good);transition:width .3s}
.shh .hp i[data-l=mid],.shh .mhp i[data-l=mid]{background:var(--warn)}.shh .hp i[data-l=low],.shh .mhp i[data-l=low]{background:var(--bad)}
.shh .pg i{background:var(--glow)}
.shh .hpn,.shh .cx{font-size:max(11px,.74em);opacity:.85;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.shh .cx{white-space:normal;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;line-height:1.25}
.shh .cd>:is(.cn,.cs,.hpn){flex:none}.shh .cd:has(.pg) .cx{-webkit-line-clamp:1!important} /* a progress bar below: the name and the numbers are never squeezed */
.shh .mh{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:baseline;column-gap:.6em;margin-bottom:.35em}.shh .mh b{white-space:nowrap}.shh .mh b{font-size:max(11px,.9em)}.shh .mh span{font-size:max(11px,.74em);opacity:.7}
.shh .mg{display:grid;grid-template-columns:repeat(auto-fill,minmax(2.6em,1fr));gap:.25em;max-height:6em;overflow:hidden}
.shh .tile{position:relative;aspect-ratio:1;display:grid;place-items:center}
.shh .tile .ic{width:1.5em;height:1.5em}
.shh .tile .cnt{position:absolute;right:.2em;bottom:.3em;font-size:max(11px,.68em);font-weight:700;line-height:1}
.shh .tile .tb{position:absolute;left:.1em;top:.1em;font-size:max(11px,.5em);padding:.08em .2em}
/* tier 1 is the normal case: small buttons only name the higher tiers */
.shh .bi .tb.t1,.shh .tile .tb.t1{display:none}
/* state badges: upgrading, switched off, assisting */
.shh .sb{position:absolute;display:grid;place-items:center;width:1.55em;height:1.55em;border-radius:50%;background:#1a1028;color:#ffe28a;border:1px solid #d58cff;z-index:3}
.shh .sb .ic{width:1.05em!important;height:1.05em!important;color:inherit!important;filter:none!important;stroke-width:2.6}
.shh .sb-up{animation:shh-up 1.1s ease-in-out infinite}.shh .sb-off{background:#11151b;color:#ff9a6a;border-color:#ff9a6a}.shh .sb-assist{background:#0c1c26;color:#8fe6ff;border-color:#78e1ff}
.shh .cp .sb{left:-.3em;bottom:-.3em}.shh .tile .sb{right:.05em;top:.05em;font-size:max(11px,.72em)}
@keyframes shh-up{50%{box-shadow:0 0 0 .22em rgba(213,140,255,.45)}}
.shh .mhp{position:absolute;left:.2em;right:.2em;bottom:.12em;height:.2em;background:rgba(0,0,0,.5)}
.shh .tb{display:inline-block;font-size:max(11px,.62em);font-weight:800;line-height:1;padding:.2em .34em;border-radius:.2em;color:#111;background:var(--t1);letter-spacing:.02em;font-style:normal;text-transform:none}
.shh .tb.t2{background:var(--t2)}.shh .tb.t3{background:var(--t3)}
.shh.shh .tb.t4{color:#fff;background:linear-gradient(135deg,#ff8a2a,#e0203a 60%,#8a1040);box-shadow:0 0 0 1px #ffd76a,0 0 .7em rgba(255,110,50,.8);text-shadow:0 1px 1px rgba(0,0,0,.5)}
.shh .bi:has(.tb.t4){box-shadow:inset 0 0 1.1em rgba(255,110,50,.28)}
/* orders */
.shh .og{display:grid;grid-template-columns:repeat(var(--oc,5),1fr);gap:.25em}
.shh .ob{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.12em;min-height:2.5em;padding:.25em .1em}
.shh .ob .ic{width:1.3em;height:1.3em}
.shh .ob .ol{display:none;font-size:max(11px,.6em);line-height:1.1;letter-spacing:.02em;white-space:normal;text-align:center;max-width:100%;padding:0 .2em}
.shh .ob kbd{position:absolute;right:.25em;top:.1em;font-size:max(11px,.56em);opacity:.6}
.shh .ob.tg::after{content:'';position:absolute;left:.3em;top:.3em;width:.35em;height:.35em;border-radius:50%;background:currentColor;opacity:.25}
.shh .ob.tg.on::after{opacity:1;background:var(--good)}
/* build */
.shh .b-build{display:flex;flex-direction:column;min-height:0}
.shh .tabs{display:grid;grid-template-columns:repeat(4,1fr);gap:.2em}
.shh .tabs button{position:relative;display:flex;align-items:center;justify-content:center;gap:.3em;padding:.38em .2em;font-size:max(11px,.76em);white-space:nowrap}
.shh .tabs .tc:empty{display:none}
.shh .tabs .ts{display:none}
.shh[data-style=classic] .tabs .tn,.shh[data-style=holo] .tabs .tn{display:none}.shh[data-style=classic] .tabs .ts,.shh[data-style=holo] .tabs .ts{display:inline}
.shh .tabs .tc{font-size:max(11px,.85em);min-width:1.4em;padding:0 .3em;border-radius:1em;background:var(--acc);color:#fff;line-height:1.4;text-align:center}
.shh .tabs button:disabled{opacity:.35}
.shh .bgrid{display:grid;grid-template-columns:repeat(var(--bc,3),var(--cw,4.6em));grid-auto-rows:var(--ch,6.1em);gap:var(--bgap,.25em);overflow-y:auto;overflow-x:hidden;min-height:0;scrollbar-width:thin;scrollbar-color:color-mix(in srgb,var(--glow) 60%,#777) transparent;overscroll-behavior:contain;align-content:start;padding:2px}
.shh .bwrap{position:relative;display:flex;flex-direction:column;min-height:0;flex:1;margin-top:.35em}
.shh .bwrap .bgrid{flex:0 1 auto}
.shh .bwrap.md .bgrid{-webkit-mask-image:linear-gradient(#000 calc(100% - 1.6em),rgba(0,0,0,.25));mask-image:linear-gradient(#000 calc(100% - 1.6em),rgba(0,0,0,.25))}
.shh .bwrap.ms .bgrid{margin-right:1.75em;scrollbar-width:none}
.shh .bwrap.ms .bgrid::-webkit-scrollbar{display:none}
.shh.shh .bmore{position:absolute;right:0;display:none;place-items:center;width:1.5em;height:calc(50% - .2em);max-height:4.5em;border-radius:.35em;background:rgba(127,140,155,.16);border:1px solid color-mix(in srgb,var(--glow) 65%,transparent);color:var(--glow);opacity:.25}
.shh .bmore .ic{width:1.15em;height:1.15em;stroke-width:3}
.shh .bmore.dn{bottom:.15em}.shh .bmore.dn .ic{transform:rotate(180deg)}.shh .bmore.up{top:.15em}
.shh .bwrap.ms .bmore{display:grid}
.shh.shh .bwrap.md .bmore.dn,.shh.shh .bwrap.mu .bmore.up{opacity:1;background:color-mix(in srgb,var(--glow) 22%,transparent)}
.shh .bi{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;padding-top:.4em;overflow:hidden}
.shh .bic .ic{width:1.9em;height:1.9em}
.shh .bi .tb{position:absolute;right:.2em;top:.2em}
.shh .bi kbd{position:absolute;left:.3em;top:.15em;font-size:max(11px,.62em);font-weight:700;opacity:.7}
.shh .bi .bl{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;font-size:max(11px,.6em);line-height:1.12;text-align:center;padding:.1em .25em 0;max-width:100%;overflow:hidden;white-space:normal;overflow-wrap:break-word;letter-spacing:0;text-transform:none}
.shh .bi .bc{position:absolute;left:0;right:0;bottom:0;display:flex;justify-content:space-between;gap:.2em;padding:.12em .3em;font-size:max(11px,.7em);line-height:1.2}
.shh .cm{color:var(--metal)}.shh .ce{color:var(--energy)}
.shh .bi .qn{position:absolute;right:.15em;bottom:1.45em;min-width:1.5em;padding:0 .3em;font-size:max(11px,.74em);font-weight:800;text-align:center;background:var(--acc);color:#fff;border-radius:1em;line-height:1.4}
.shh .bi.lk .bic{opacity:.6;filter:grayscale(.8)}.shh .bi.lk .bl{opacity:.75}.shh .bi.lk .tb{z-index:2}
.shh .bi .lki{position:absolute;inset:0;display:grid;justify-items:center;align-items:start;padding-top:.75em;background:rgba(0,0,0,.1)}
.shh .bi .lki .ic{width:1.3em;height:1.3em;opacity:.9}
.shh .bi.deny{animation:shh-deny .35s}
.shh .bi.pop{animation:shh-pop .25s}
@keyframes shh-deny{25%{transform:translateX(-3px)}75%{transform:translateX(3px)}}
@keyframes shh-pop{50%{transform:scale(.9)}}
.shh .empty{grid-column:1/-1;opacity:.6;font-size:max(11px,.8em);padding:1em;text-align:center}
.shh.armed .b-build .bgrid{outline:2px solid var(--glow);outline-offset:-1px}
/* tooltip */
.shh .tip{position:absolute;z-index:30;pointer-events:none;width:17em;padding:.6em .75em;font-size:.95em;background:#161c23;border:1px solid #3a4652;color:#e8eef4;text-transform:none;letter-spacing:normal}
.shh .tip .th{display:flex;align-items:center;gap:.45em}.shh .tip .th b{flex:1}
.shh .tip p{margin:.35em 0 .2em;font-size:max(11px,.82em);opacity:.85;line-height:1.35}
.shh .tip .tr{display:flex;gap:.9em;margin-top:.35em;font-size:max(11px,.85em)}
.shh .tip .tr span{display:flex;align-items:center;gap:.25em}.shh .tip .tr .ic{width:1.1em;height:1.1em}
.shh .tip .tt{opacity:.85}
.shh .tip .tl{display:flex;gap:.35em;align-items:center;margin-top:.45em;color:var(--warn);font-size:max(11px,.8em)}
.shh .tip .tl .ic{width:1em;height:1em}
.shh .tip .tk{margin-top:.45em;font-size:max(11px,.72em);opacity:.6}
/* feed */
.shh .b-feed{display:flex;flex-direction:column;gap:.3em;max-width:30em}
.shh .b-feed:not(:has(.msg)){display:none}
.shh .fl{display:flex;flex-direction:column;gap:.3em;align-items:inherit}
.shh .msg{display:flex;align-items:flex-start;gap:.45em;padding:.35em .6em;font-size:.86em;animation:shh-in .3s ease-out;transition:opacity .5s,transform .5s}
.shh .msg.out{opacity:0;transform:translateX(-1em)}
.shh .msg .ic{width:1.15em;height:1.15em;margin-top:.05em}
.shh .msg time,.shh .msg .ic{flex:none}.shh .msg time{opacity:.55;font-size:max(11px,.85em);margin-top:.1em}
.shh .msg p{margin:0}
.shh .msg.k-warn .ic{color:var(--warn)}.shh .msg.k-alert .ic{color:var(--bad)}.shh .msg.k-good .ic{color:var(--good)}.shh .msg.k-info .ic{color:var(--glow)}
/* strategic alert banners */
.shh .d-alert{left:50%;top:5em;transform:translateX(-50%);z-index:6}
.shh .al{display:flex;flex-direction:column;gap:.45em;align-items:center}
.shh .ab{--ac:var(--bad);position:relative;display:flex;align-items:center;gap:.8em;min-width:24em;max-width:min(40em,80vw);padding:.55em 1em .75em;overflow:hidden;color:#fff;background:linear-gradient(rgba(60,8,8,.93),rgba(28,4,6,.95));border:2px solid var(--ac);box-shadow:0 .4em 1.6em rgba(0,0,0,.45);animation:shh-al .35s ease-out}
.shh .ab.k-warn{--ac:var(--warn);background:linear-gradient(rgba(58,36,4,.93),rgba(28,18,4,.95))}
.shh .ab.k-friendly{--ac:var(--glow);background:linear-gradient(color-mix(in srgb,var(--acc) 45%,#0a1018),#0a1018)}
.shh .abi{color:var(--ac)}.shh .abi .ic{width:2.2em;height:2.2em}
.shh .abt{flex:1;min-width:0;display:flex;flex-direction:column}
.shh .abt b{font-size:1.1em;line-height:1.2;text-transform:uppercase;letter-spacing:.07em}
.shh .abt span{font-size:max(11px,.8em);opacity:.85}
.shh .abc{font-size:1.9em;font-weight:800;line-height:1;color:var(--ac);white-space:nowrap}
.shh .abp{position:absolute;left:0;right:0;bottom:0;height:.28em;background:rgba(0,0,0,.45)}
.shh .abp i{position:absolute;left:0;top:0;bottom:0;background:var(--ac);transition:width .1s linear}
.shh .ab.hot .abi,.shh .ab.hot .abc{animation:shh-blink .7s steps(2) infinite}
.shh .ab.hot{animation:shh-hot .7s ease-in-out infinite}
@keyframes shh-al{from{opacity:0;transform:translateY(-1em)}}
@keyframes shh-hot{50%{box-shadow:0 0 0 .25em color-mix(in srgb,var(--ac) 55%,transparent),0 .4em 1.6em rgba(0,0,0,.45)}}
@keyframes shh-in{from{opacity:0;transform:translateY(-.4em)}}
@keyframes shh-spin{to{transform:rotate(360deg)}}
/* pictures of units and buildings (ui_portraits.js); a line icon stands in until one is ready */
.shh .pi{display:grid;place-items:center;width:100%;height:100%;overflow:hidden}
.shh .pi img{display:block;width:100%;height:100%;object-fit:cover;pointer-events:none;-webkit-user-drag:none}
.shh .bic{position:relative;display:block;width:calc(100% - .5em);height:2.5em;flex:none}
.shh .bi .bic .pi.ok{border-radius:.25em}
.shh .cp .pi.ok,.shh .tile .pi.ok{position:absolute;inset:0;border-radius:inherit}
.shh .tile{overflow:hidden}
.shh .tile .cnt{z-index:1;background:rgba(6,9,12,.78);color:#fff;padding:.12em .3em;border-radius:.2em}
.shh .bsw{position:absolute;inset:0;display:none;pointer-events:none;background:conic-gradient(transparent var(--p,0%),rgba(6,9,12,.66) 0)}
.shh .bi.run .bsw,.shh .bqi.now .bsw{display:block}
/* too expensive right now: the picture stays bright, the missing resource turns red at the price */
.shh .no.no{color:#ff8d7e}
.shh .bi .lki em{display:none}
.shh .bf{display:none}
.shh .bq{display:none;gap:.25em;align-items:center;margin-top:.35em;flex:none}
.shh[data-style=classic] .bq:not([hidden]),.shh[data-style=holo] .bq:not([hidden]){display:flex}
.shh.shh .bqi{position:relative;flex:0 1 3.4em;height:2.5em;overflow:hidden;border:1px solid rgba(255,255,255,.25)}
.shh.shh .bqi b{position:absolute;right:0;bottom:0;padding:.05em .3em;font-size:max(11px,.72em);line-height:1.2;background:rgba(6,9,12,.8);color:#fff}
.shh.shh .bqi:hover{border-color:var(--bad)}
.shh .bqm{font-size:max(11px,.85em);opacity:.8}
.shh .pg b{display:none}
.shh .empty .ic,.shh .empty ul,.shh .empty b{display:none}
/* tooltip details */
.shh .tip dl{display:grid;grid-template-columns:1fr 1fr;gap:.1em .9em;margin:.5em 0 0;padding:.4em 0 0;border-top:1px solid rgba(128,140,150,.4);font-size:max(11px,.8em)}
.shh .tip dl div{display:flex;justify-content:space-between;gap:.4em}.shh .tip dt{opacity:.7;margin:0}.shh .tip dd{margin:0;text-align:right;font-weight:600}
.shh .tip :is(.tg2,.tb2){margin-top:.35em;font-size:max(11px,.8em);line-height:1.3}.shh .tip em{font-style:normal;font-weight:700;margin-right:.4em}
.shh .tip .tg2 em{color:var(--good)}.shh .tip .tb2 em{color:var(--warn)}
.shh .cx:empty{display:none}
/* plate of the selected thing: what it does */
.shh .tip.about{z-index:12;width:23em;max-width:46%}.shh .tip .th2{margin-top:.35em;font-size:max(11px,.8em);line-height:1.3}
.shh .tip .us{display:flex;flex-wrap:wrap;gap:.2em .8em;margin-top:.35em;font-size:max(11px,.8em);line-height:1.5}.shh .tip .us kbd{position:static;display:inline-block;font:inherit;font-weight:700;border:1px solid currentColor;border-radius:.2em;padding:0 .3em;margin-right:.35em;background:none;color:inherit;opacity:1}
.shh .about[data-k=mid] dl,.shh .about[data-k=min] :is(dl,.us,.th2){display:none}
.shh .tip :is(dt,dd){white-space:nowrap}.shh .tip dl{display:flex;flex-wrap:wrap}.shh .tip dl div{flex:1 1 calc(50% - .5em);min-width:max-content}.shh .tip dl div:last-child{max-width:100%}
[data-style=holo] .cp .ib.ib{right:auto;bottom:auto;left:50%;top:.1em;transform:translateX(-50%)}
.shh .cp .ib{position:absolute;right:-.2em;bottom:-.2em;width:1.7em;height:1.7em;min-width:0;padding:0;display:grid;place-items:center;border-radius:50%;border:1px solid rgba(255,255,255,.6);background:rgba(12,16,20,.7);color:#e8eef4;font:italic 700 max(11px,.8em)/1 Georgia,serif;z-index:4;cursor:pointer}.shh .cp .ib.on{background:var(--acc);color:#fff}.shh .cp .ib:hover{border-color:#fff}
`;

// 0. Iron console (default) — riveted steel panel on the right with picture buttons, minimap bolted to its foot, supply rail on top
const CONSOLE = `
.shh[data-style=console]{--ink:#eef0ea;--sw:22.8em;--rail:3.1em;--metal:#d3dbe0;--energy:#ffd257;--good:#74d67c;--bad:#ff6a58;--warn:#ffb648;--plate:#e8e1cb;--edge:#7f8c92;--deep:#14191b;--t1:#aeb9be;
 --steel:linear-gradient(180deg,#434d52,#333c40 45%,#2a3236);--rv:radial-gradient(circle at 40% 35%,#aab5ba 0 .09em,#5b666b .11em .2em,#12171a .22em .27em,transparent .29em);
 font-family:Bahnschrift,"DIN Alternate","Roboto Condensed","Segoe UI","Liberation Sans Narrow","Arial Narrow",sans-serif}
/* supply rail */
[data-style=console] .d-tr{left:0;right:0;top:0;height:var(--rail);align-items:stretch;gap:0;pointer-events:auto;background:var(--steel);border-bottom:.2em solid var(--deep);box-shadow:inset 0 1px #8d9a9f,inset 0 -.18em 0 var(--acc),0 .2em .6em rgba(0,0,0,.45)}
[data-style=console] .d-tr>.pn{display:flex;align-items:center}
[data-style=console] .d-tr .b-res{flex:1;gap:.5em;padding:.28em .5em .45em}
[data-style=console] .res{flex:1 1 0;min-width:0;grid-template-columns:auto minmax(5em,1fr) 4.6em;padding:.1em .6em;background:var(--deep);border:1px solid #0b0e10;border-bottom-color:#69757b;border-radius:.25em}
[data-style=console] .res .ri .ic{width:1.6em;height:1.6em}
[data-style=console] .rl{margin-bottom:.12em}
[data-style=console] .rl b{color:#b9c4c8;letter-spacing:.05em}
[data-style=console] .rv{font-weight:700;font-size:1em}
[data-style=console] .bar{height:.5em;background:#2b3336;border-radius:.1em}
[data-style=console] .rf{font-weight:600}
[data-style=console] .rw{bottom:-1.95em;border-radius:.2em}
[data-style=console] .d-tr .b-env{padding:0 1em .15em;gap:1.1em;border-left:1px solid #1b2124;box-shadow:inset 1px 0 #59656a}
[data-style=console] .d-tr .b-menu{padding:.3em .5em .45em;border-left:1px solid #1b2124;box-shadow:inset 1px 0 #59656a}
[data-style=console] .mbtn{height:100%;padding:0 .8em;font-weight:700;font-size:max(11px,.9em)}
[data-style=console] .mdrop{background:#2b3337;border:1px solid var(--edge);box-shadow:0 .4em 1em rgba(0,0,0,.5);gap:.25em}
/* side panel */
[data-style=console] .d-panel{right:0;top:var(--rail);bottom:0;width:var(--sw);flex-direction:column;gap:.45em;padding:.8em .5em .6em;pointer-events:auto;
 background:var(--rv) 0 0/1em 1em no-repeat,var(--rv) 100% 0/1em 1em no-repeat,var(--rv) 0 100%/1em 1em no-repeat,var(--rv) 100% 100%/1em 1em no-repeat,linear-gradient(90deg,#272f32,#3a4449 12%,#3a4449 88%,#2c3438);
 border-left:.2em solid var(--deep);box-shadow:inset 1px 0 var(--edge),-.2em 0 .7em rgba(0,0,0,.4)}
[data-style=console] .d-panel>.pn{flex:none}
[data-style=console] .b-sel{height:8.6em;padding:.45em;background:var(--deep);border:1px solid #0b0e10;border-bottom-color:#69757b;border-radius:.3em}
[data-style=console] .card{height:100%;gap:.65em;align-items:stretch}
[data-style=console] .cp{width:8.8em;height:100%;border-radius:.2em;border:1px solid var(--edge);background:#263035;box-shadow:inset 0 0 0 1px #000}
[data-style=console] .cp .ic{color:#cfd8dc}
[data-style=console] .cp .tb{right:.25em;top:.25em;z-index:1}
[data-style=console] .cp .sb{left:.25em;bottom:.25em}
[data-style=console] .cd{gap:.18em;justify-content:flex-start}
[data-style=console] .cn{background:var(--plate);color:#1d2224;font-weight:700;font-size:1em;padding:.1em .45em;border-radius:.15em;box-shadow:inset 0 -1px rgba(0,0,0,.35)}
[data-style=console] .cs{opacity:.85}
[data-style=console] .hp{height:.6em;flex:none;background:#2b3336;border-radius:.1em}
[data-style=console] .hpn{font-weight:700;opacity:1}
[data-style=console] .cx{-webkit-line-clamp:2;opacity:1;color:#cfd8dc;line-height:1.18;flex:none}
[data-style=console] .vet{display:none}[data-style=console] .vet:has(.on){display:flex}
[data-style=console] .pg{height:1.2em;flex:none;margin-top:auto;background:#2b3336;border-radius:.1em}
[data-style=console] .pg i{background:var(--acc);box-shadow:inset 0 .3em rgba(255,255,255,.18)}
[data-style=console] .pg b{display:block;position:absolute;inset:0;text-align:center;font-size:max(11px,.8em);line-height:1.45;color:#fff;text-shadow:0 1px 2px #000}
[data-style=console] .mh{margin-bottom:.3em}
[data-style=console] .mg{grid-template-columns:repeat(6,1fr);gap:.25em;max-height:6.1em;overflow-y:auto;scrollbar-width:thin}
[data-style=console] .tile{aspect-ratio:auto;height:2.9em}
[data-style=console] .tile .mhp{left:0;right:0;bottom:0;height:.3em;z-index:1;background:#000}
[data-style=console] .tile .cnt{right:.1em;bottom:.45em}
/* orders */
[data-style=console] .b-ord:not(:has(.ob)){display:none}
[data-style=console] .og{grid-template-columns:repeat(var(--on,5),1fr);gap:.3em}
[data-style=console] .ob{min-height:3.1em;padding:.2em .1em;gap:.08em}
[data-style=console] .ob .ic{width:1.25em;height:1.25em}
[data-style=console] .ob .ol{display:block;font-size:max(11px,.8em);line-height:1.02;font-weight:600;padding:0}
[data-style=console] .ob:is([data-id=dismantle],[data-id=form]) .ol{font-size:10px;letter-spacing:-.03em;overflow-wrap:normal;word-break:normal;hyphens:none}
[data-style=console] .ob[data-id=destroy] svg{margin-left:1.3em}[data-style=console] .ob kbd{left:.2em;right:auto;top:.1em;font-size:max(11px,.78em);font-weight:700;color:var(--energy);opacity:1}
[data-style=console] .ob:disabled{opacity:.45}
[data-style=console] .ob[data-id=upgrade]:not(:disabled){background:linear-gradient(#6d5a2b,#4a3c1c);border-color:#d8b860 #2a2210 #2a2210 #d8b860;color:#ffeab0}
[data-style=console] .ob[data-id=power].on .ic{color:var(--good)}[data-style=console] .ob[data-id=power]:not(.on) .ic{color:var(--bad)}
/* build */
[data-style=console] .b-build{flex:1 1 0!important;gap:0}
[data-style=console] .tabs{gap:.25em}
[data-style=console] .tabs button{padding:.42em .1em;font-weight:700;font-size:max(11px,.84em);border-radius:.3em .3em 0 0!important;border-bottom:0!important}
[data-style=console] .bwrap{margin:0;padding:.25em;flex:1 1 0;background:var(--deep);border:1px solid #0b0e10;border-top:.18em solid var(--acc)}
[data-style=console] .bgrid{grid-template-columns:repeat(3,1fr);grid-auto-rows:var(--ch,7em);gap:.3em;overflow:hidden;flex:1 1 auto}
[data-style=console] .mt .bgrid{display:block}
[data-style=console] .bwrap .bmore{display:none!important}
[data-style=console] .bwrap .bgrid{margin:0!important;-webkit-mask-image:none!important;mask-image:none!important}
[data-style=console] .bi{padding:.18em;align-items:stretch}
[data-style=console] .bi .bic{flex:1 1 0;min-height:0;width:100%;height:auto;background:#263035}
[data-style=console] .bi .bic .pi{position:absolute;inset:0}
[data-style=console] .bi .bic .pi.ok{border-radius:.12em}
[data-style=console] .bi .bic .ic{width:2.4em;height:2.4em;color:#b8c4c9}
[data-style=console] .bi kbd{left:.3em;top:.3em;min-width:1.45em;text-align:center;font-size:max(11px,.84em);line-height:1.35;color:#fff;background:rgba(10,14,16,.8);border-radius:.15em;opacity:1;z-index:2}
[data-style=console] .bi .tb{right:.35em;top:.35em;z-index:2}
[data-style=console] .bi .bl{display:block;flex:none;font-size:max(11px,.88em);font-weight:600;line-height:1.3;white-space:nowrap;text-overflow:ellipsis;padding:.08em 0 0;letter-spacing:-.01em;color:#fff}
[data-style=console] .bi .bc{position:static;flex:none;justify-content:space-around;font-size:max(11px,.86em);font-weight:700;line-height:1.25;padding:0 .1em}
[data-style=console] :is(.bc,.tr) .cm,[data-style=console] .bc .ce{white-space:nowrap}
[data-style=console] .bc .cm::before,[data-style=console] .bc .ce::before{content:'';display:inline-block;width:.68em;height:.72em;margin-right:.25em;background:currentColor;clip-path:polygon(50% 0,100% 25%,100% 75%,50% 100%,0 75%,0 25%)}
[data-style=console] .bc .ce::before{height:.85em;margin-bottom:-.06em;clip-path:polygon(62% 0,10% 58%,45% 58%,34% 100%,92% 38%,56% 38%)}
[data-style=console] .bi .qn{right:.3em;bottom:auto;top:calc(100% - 5em);font-size:max(12px,1.05em);min-width:1.6em;border-radius:.15em;border:1px solid #fff;z-index:2}
[data-style=console] .bi.lk{background:#2a3134}
[data-style=console] .bi.lk .bic{opacity:.55}
[data-style=console] .bi.lk :is(.bl,.bc){opacity:.7}
[data-style=console] .bi .lki{inset:0 0 2.6em;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.1em;padding:.6em 0 0;background:none;z-index:2;pointer-events:none}
[data-style=console] .bi .lki em{display:block;font-style:normal;font-size:max(11px,.8em);font-weight:700;line-height:1.3;padding:0 .4em;color:#ffe3a6;background:rgba(10,14,16,.82);border-radius:.15em}
[data-style=console] .bf{display:flex;align-items:center;justify-content:space-between;min-height:2em;margin-top:.35em;flex:none;font-size:max(11px,.9em);color:#c4cfd3}
[data-style=console] .mt .bf{visibility:hidden}
[data-style=console] .bpg{display:flex;gap:.3em}
[data-style=console] .bpg button{min-width:2.6em;height:2em;text-align:center;font-weight:700}
[data-style=console] .bq:not([hidden]){display:flex;padding:.3em;background:var(--deep);border:1px solid #0b0e10;border-bottom-color:#69757b;border-radius:.2em}
[data-style=console] .bqi{border-color:var(--edge);border-radius:.15em}
[data-style=console] .bqi.now{border-color:var(--energy);flex-basis:4.2em}
[data-style=console] .empty{display:flex;flex-direction:column;align-items:center;gap:.3em;padding:2.4em 1em;opacity:1;color:#b9c5ca;font-size:max(11px,.95em)}
[data-style=console] .empty .ic{display:block;width:2.6em;height:2.6em;opacity:.5}[data-style=console] .empty b{display:block;color:#eef0ea;font-size:1.1em}
[data-style=console] .empty ul{display:grid;gap:.5em;margin:1em 0 0;padding:0;list-style:none;text-align:left}[data-style=console] .empty kbd{display:inline-block;min-width:1.7em;margin-right:.6em;text-align:center;font-weight:700;color:var(--energy);border:1px solid #5f6c72;border-radius:.2em}
/* one kind of button everywhere */
[data-style=console] :is(.ob,.bi,.tabs button,.mbtn,.tile,.bpg button,.mdrop button){background:linear-gradient(#59656b,#414b50);border:1px solid;border-color:#93a0a6 #1a2023 #1a2023 #93a0a6;border-radius:.22em;color:#f2f4ef}
[data-style=console] :is(.ob,.bi,.tabs button,.mbtn,.tile,.bpg button,.mdrop button):not(:disabled):hover{background:linear-gradient(#6d7b82,#505c62);border-color:#c4ced2 #1a2023 #1a2023 #c4ced2}
[data-style=console] :is(.ob,.bi,.mbtn,.tile,.bpg button):not(:disabled):active{background:#353e42;border-color:#1a2023 #7f8c92 #7f8c92 #1a2023}
[data-style=console] :is(.ob.on:not([data-id=power]),.tabs button.on,.bpg button.on){background:var(--acc);color:#fff;border-color:#1a2023 #93a0a6 #93a0a6 #1a2023}
[data-style=console] .tabs button:disabled{opacity:.4}
[data-style=console] .tabs .tc{position:absolute;right:-.3em;top:-.85em;z-index:1;background:var(--plate);color:#1d2224}
[data-style=console] .bi.qd{border-color:var(--energy)}
/* minimap: bolted to the foot of the panel */
[data-style=console] .d-foot{right:var(--sw);bottom:0;pointer-events:auto;padding:.6em;background:var(--rv) 0 0/1em 1em no-repeat,var(--rv) 0 100%/1em 1em no-repeat,linear-gradient(#434d52,#2a3236);border:.2em solid var(--deep);border-width:.2em 0 0 .2em;border-radius:.6em 0 0 0;box-shadow:inset 1px 1px var(--edge),0 0 .7em rgba(0,0,0,.4)}
[data-style=console] .d-foot .b-mini{width:14em;border:1px solid #0b0e10;outline:1px solid #69757b}
/* messages, alerts, tooltip */
[data-style=console] .d-feed{left:.8em;bottom:.8em;max-width:29em}
[data-style=console] .empty>span{opacity:.9}
[data-style=console] .msg{background:rgba(20,25,27,.88);border-left:.25em solid var(--acc);border-radius:.15em;padding:.3em .7em}
[data-style=console] .msg.k-alert{border-left-color:var(--bad)}[data-style=console] .msg.k-warn{border-left-color:var(--warn)}[data-style=console] .msg.k-good{border-left-color:var(--good)}
[data-style=console] .msg time{opacity:.8}
[data-style=console] .d-alert{left:calc(50% - var(--sw)/2);top:4.4em}
[data-style=console] .ab{border-radius:.3em}
[data-style=console] .tip{width:20em;background:#1b2124;border:1px solid var(--edge);border-top:.25em solid var(--acc);border-radius:.25em;box-shadow:0 .4em 1.2em rgba(0,0,0,.55)}
[data-style=console] .tip .th b{font-size:1.1em}[data-style=console] .tip p{opacity:1;font-size:max(12px,.92em)}
[data-style=console] .tip .tr{font-weight:700;font-size:max(12px,1em)}[data-style=console] .tip dl,[data-style=console] .tip :is(.tg2,.tb2,.tl){font-size:max(11px,.88em)}[data-style=console] .tip .tk{opacity:.8;font-size:max(11px,.84em)}
/* the pieces play_tab.js puts beside the HUD */
.pl-root[data-hud=console]{--pb:#2b3337f2;--pl:#7f8c92;--pi:#eef0ea;--pa:#ffd257;--pt:#1d2224;--pr:4px}
.pl-root[data-hud=console] .pl-side{right:auto;left:10px;top:60px;align-items:flex-start}
.pl-root[data-hud=console] :is(.pl-speed,.pl-tag){align-self:flex-start}
.pl-root[data-hud=console] .pl-tip{left:calc(50% - var(--hud-fs,13px)*11.4);top:104px}
[data-style=console] .ob .ol{overflow-wrap:anywhere;letter-spacing:-.02em}
`;

// 1. Classic sidebar — bevelled gunmetal, amber readouts
const CLASSIC = `
.shh[data-style=classic]{--ink:#dfe6ec;--metal:#c9d3dc;--energy:#ffcd3c;--amber:#ffc24a;--sw:16.8em;font-family:Tahoma,Verdana,"DejaVu Sans",sans-serif}
.shh[data-style=classic][data-compact="1"]{--sw:15.6em}
[data-style=classic] .d-top{left:0;right:0;top:0;height:2.9em;align-items:center;gap:.8em;padding:0 .5em;pointer-events:auto;
 background:linear-gradient(#4a525c,#2b3138 55%,#22272d);border-bottom:1px solid #0a0c0f;box-shadow:inset 0 1px #6d7884,0 2px 0 var(--acc),0 4px 8px rgba(0,0,0,.45)}
[data-style=classic] .d-top .b-res{flex:1;justify-content:center;gap:1.6em}
[data-style=classic] .res{min-width:14em;max-width:23em;flex:1}
[data-style=classic] .bar{height:.62em;background:#07090b;border:1px solid;border-color:#05070a #59636e #59636e #05070a}
[data-style=classic] .res[data-r=m] .fill{background-image:linear-gradient(#f4f7fa,#a3afbb 55%,#77838f)}
[data-style=classic] .res[data-r=e] .fill{background-image:linear-gradient(#fff3ad,#ffcc33 55%,#d39410)}
[data-style=classic] .rv{color:var(--amber);text-shadow:0 0 4px rgba(255,180,40,.35)}
[data-style=classic] .rl b{color:#9fadba}
[data-style=classic] .rw{bottom:-1.75em;box-shadow:2px 2px 0 rgba(0,0,0,.5)}
[data-style=classic] .b-env{gap:1em;color:#cfd8e0}
[data-style=classic] .et b{color:var(--amber)}
[data-style=classic] .d-side{left:0;top:2.9em;bottom:0;width:var(--sw);flex-direction:column;gap:.4em;padding:.5em .45em .45em;pointer-events:auto;
 background:repeating-linear-gradient(0deg,rgba(255,255,255,.018) 0 2px,transparent 2px 4px),linear-gradient(90deg,#272d34,#363d46 50%,#272d34);
 border-right:1px solid #0a0c0f;box-shadow:inset -1px 0 #5a6470,3px 0 10px rgba(0,0,0,.4)}
[data-style=classic] .d-side>.pn{background:#12161b;border:1px solid;border-color:#07090b #4f5964 #4f5964 #07090b;padding:.3em;flex:none}
[data-style=classic] .b-mini{padding:.2em!important}
[data-style=classic] .b-sel{min-height:6.3em}
[data-style=classic][data-low="1"] .b-mini .mf{width:50%;margin:0 auto}[data-style=classic][data-low="1"] .b-sel{min-height:4em}[data-style=classic][data-low="1"] .d-side{gap:.2em;padding:.3em .45em .2em}
[data-style=classic] .b-build{flex:1 1 auto!important;min-height:7em}
[data-style=classic] .bgrid{--bc:3;--cw:1fr;--ch:6.2em}
[data-style=classic] .bi .bl{font-size:max(11px,.54em);font-family:"Segoe UI","Arial Narrow",system-ui,sans-serif}
[data-style=classic] .ob{padding-right:.55em!important}[data-style=classic] .ob kbd{right:.2em;top:.05em}
[data-style=classic] .d-alert{left:calc(50% + var(--sw)/2);top:3.8em}
[data-style=classic] .ab{border-style:outset;border-width:3px}
[data-style=classic] .abc{color:var(--amber)}
[data-style=classic].has-alert .d-feed{top:9em}
[data-style=classic] :is(.ob,.bi,.tabs button,.mbtn,.tile,.mdrop button){background:linear-gradient(#4b545f,#2f363e);border:1px solid;border-color:#8792a0 #14181c #14181c #8792a0;color:#dbe3ea}
[data-style=classic] :is(.ob,.bi,.tabs button,.mbtn,.tile,.mdrop button):hover{background:linear-gradient(#5d6875,#3a434c)}
[data-style=classic] :is(.ob,.bi,.tabs button,.mbtn,.tile):active,[data-style=classic] .ob.on,[data-style=classic] .tabs button.on{background:linear-gradient(#1c2126,#2a3138);border-color:#14181c #8792a0 #8792a0 #14181c}
[data-style=classic] .ob.on,[data-style=classic] .tabs button.on{color:#fff;box-shadow:inset 0 -3px 0 var(--acc)}
[data-style=classic] .tabs button{font-weight:700;font-size:max(11px,.7em);padding:.5em .1em}
[data-style=classic] .bi .bc{background:rgba(0,0,0,.6);border-top:1px solid #000}
[data-style=classic] .bi .bic{color:#eef2f6}
[data-style=classic] .bi kbd{color:var(--amber);opacity:.9}
[data-style=classic] .mbtn{padding:.4em .7em;font-size:max(11px,.8em);font-weight:700;text-transform:uppercase;letter-spacing:.06em}
[data-style=classic] .og{--oc:5}
[data-style=classic] .ob{min-height:2.35em}
[data-style=classic] .cp{background:#07090b;border:1px solid #39424c;box-shadow:inset 0 0 0 1px #000}
[data-style=classic] .cp .ic{color:color-mix(in srgb,var(--acc) 55%,#fff)}
[data-style=classic] .cn{color:var(--amber)}
[data-style=classic] .hp{height:.55em;border:1px solid #000}
[data-style=classic] .d-feed{left:calc(var(--sw) + .7em);top:3.7em}
[data-style=classic] .msg{background:linear-gradient(90deg,rgba(0,0,0,.6),rgba(0,0,0,0));color:#f1f4f6;text-shadow:0 1px 1px #000;padding-right:3em}
[data-style=classic] .msg time{color:var(--amber);opacity:.8}
[data-style=classic] .tip{background:#161b21;border:1px solid;border-color:#8792a0 #07090b #07090b #8792a0;box-shadow:3px 3px 0 rgba(0,0,0,.5)}
[data-style=classic] .tip b{color:var(--amber)}
[data-style=classic] .mdrop{background:#2a3037;border:1px solid #07090b;box-shadow:3px 3px 0 rgba(0,0,0,.5);gap:.25em}
`;

// 2. Clean modern — frosted glass, floating cards, bottom-centre command card
const MODERN = `
.shh[data-style=modern]{--ink:#f3f6f9;--glass:rgba(18,24,32,.52);--gl:rgba(255,255,255,.14);--metal:#d8e0e8;--energy:#ffd54d;
 font-family:"Segoe UI Variable Text","Segoe UI",Inter,system-ui,-apple-system,"Helvetica Neue",sans-serif}
[data-style=modern] .pn,[data-style=modern] .d-cmd,[data-style=modern] .msg,[data-style=modern] .tip,[data-style=modern] .mdrop{background:var(--glass);-webkit-backdrop-filter:blur(16px) saturate(1.4);backdrop-filter:blur(16px) saturate(1.4);
 border:1px solid var(--gl);border-radius:1em;box-shadow:0 .5em 1.6em rgba(0,0,0,.28),inset 0 1px rgba(255,255,255,.08)}
[data-style=modern] .d-cmd>.pn{background:none;border:0;box-shadow:none;-webkit-backdrop-filter:none;backdrop-filter:none;border-radius:0}
[data-style=modern] .d-top{top:.8em;left:50%;transform:translateX(-50%)}
[data-style=modern] .b-res{padding:.55em 1em;gap:1.3em;border-radius:1.6em!important}
[data-style=modern] .res{min-width:15em}
[data-style=modern][data-compact="1"] .res{min-width:13em}
[data-style=modern] .res+.res{padding-left:1.3em;border-left:1px solid var(--gl)}
[data-style=modern] .bar{height:.32em;border-radius:1em;background:rgba(255,255,255,.13)}
[data-style=modern] .bar .fill{border-radius:1em}
[data-style=modern] .bar .tick{display:none}
[data-style=modern] .rl b{font-weight:600;opacity:.65;letter-spacing:.12em}
[data-style=modern] .rv{font-weight:600}
[data-style=modern] .rw{border-radius:1em;bottom:-1.9em}
[data-style=modern] .d-tr{top:.8em;right:.8em;align-items:flex-start}
[data-style=modern] .b-env{padding:.45em 1em;border-radius:1.6em!important}
[data-style=modern] .et b{font-weight:600}
[data-style=modern] .b-menu{border-radius:50%!important}
[data-style=modern] .mbtn{width:3em;height:3em;display:grid!important;place-items:center;border-radius:50%}
[data-style=modern] .mbtn:hover{background:rgba(255,255,255,.1)}
[data-style=modern] .mbtn span{display:none}
[data-style=modern] .d-bl{left:.8em;bottom:.8em;width:14em}
[data-style=modern] .b-mini{padding:.4em}
[data-style=modern] .b-mini .mf{border-radius:.7em}
[data-style=modern] .d-cmd{bottom:.8em;left:50%;transform:translateX(-50%);pointer-events:auto;padding:.7em;gap:0;align-items:stretch;border-radius:1.3em}
[data-style=modern] .d-cmd>.pn+.pn{border-left:1px solid var(--gl);margin-left:.7em;padding-left:.7em}
[data-style=modern] .b-sel{width:15em}
[data-style=modern][data-compact="1"] .b-sel{width:12.5em}
[data-style=modern] .og{--oc:3;gap:.3em}
[data-style=modern] .ob{width:2.9em;min-height:2.9em;border-radius:.75em;background:rgba(255,255,255,.06);transition:background .15s}
[data-style=modern] .ob:hover{background:rgba(255,255,255,.15)}
[data-style=modern] .ob.on{background:var(--acc);color:#fff;box-shadow:inset 0 0 0 1px rgba(255,255,255,.25)}
[data-style=modern] .ob kbd{opacity:.75}
[data-style=modern] .tabs{display:flex;gap:.2em;background:rgba(0,0,0,.22);border-radius:2em;padding:.2em}
[data-style=modern] .tabs button{flex:1;border-radius:2em;padding:.38em .9em;opacity:.7;font-weight:600}
[data-style=modern] .tabs button:hover{opacity:1}
[data-style=modern] .tabs button.on{background:rgba(255,255,255,.17);opacity:1}
[data-style=modern] .bgrid{--bc:8;--cw:4.7em;--ch:6.1em;--bgap:.3em;max-height:calc(12.2em + .3em + 4px)}
[data-style=modern][data-compact="1"] .bgrid{--bc:6}
[data-style=modern] .bwrap{flex:none}
[data-style=modern] .d-alert{top:5.2em}
[data-style=modern] .ab{border-width:1px;border-radius:1.4em;-webkit-backdrop-filter:blur(16px);backdrop-filter:blur(16px)}
[data-style=modern] .bi{border-radius:.75em;background:rgba(255,255,255,.06);transition:background .15s,transform .15s}
[data-style=modern] .bi:hover{background:rgba(255,255,255,.16);transform:translateY(-2px)}
[data-style=modern] .bi .bl{opacity:.9}
[data-style=modern] .bi .bc{justify-content:center;gap:.45em}
[data-style=modern] .bi kbd{opacity:.45}
[data-style=modern] .tb{border-radius:1em}
[data-style=modern] .cp{border-radius:.9em;background:linear-gradient(145deg,color-mix(in srgb,var(--acc) 65%,transparent),rgba(255,255,255,.04))}
[data-style=modern] .cn{font-weight:600}
[data-style=modern] .hp{border-radius:1em;height:.35em;background:rgba(255,255,255,.13)}
[data-style=modern] .hp i,[data-style=modern] .pg i{border-radius:1em}
[data-style=modern] .tile{border-radius:.6em;background:rgba(255,255,255,.07)}
[data-style=modern] .tile:hover{background:rgba(255,255,255,.16)}
[data-style=modern] .d-feed{left:.8em;bottom:16.4em}
[data-style=modern] .msg{border-radius:2em;padding:.45em .95em}
[data-style=modern] .msg time{display:none}
[data-style=modern] .tip{background:rgba(14,18,25,.85)}
[data-style=modern] .mdrop{background:rgba(14,18,25,.85);border-radius:.9em}
[data-style=modern] .mdrop button{border-radius:.6em}
`;

// 3. Military tactical — olive drab, khaki stencil, segmented gauges, grid references
const TACTICAL = `
.shh[data-style=tactical]{--ink:#e6dcb4;--kh:#cdbd8c;--ol:#3c4128;--ol2:#2c301d;--ln:#6f7448;--blk:#1b1d12;--metal:#dcd6bc;--energy:#f2c230;--good:#9bd35a;--bad:#ff5b3a;--warn:#ff9f1c;--t1:#cdbd8c;--t2:#f2c230;--t3:#ff8f4a;
 --stencil:Impact,Anton,"Arial Black",sans-serif;--mono:"Courier New",ui-monospace,"DejaVu Sans Mono",monospace;
 font-family:"Bahnschrift SemiCondensed",Bahnschrift,"Arial Narrow","Roboto Condensed","DejaVu Sans Condensed","Liberation Sans Narrow",sans-serif;text-transform:uppercase;letter-spacing:.05em}
[data-style=tactical] .pn{background-color:var(--ol);background-image:linear-gradient(rgba(205,189,140,.06) 1px,transparent 1px),linear-gradient(90deg,rgba(205,189,140,.06) 1px,transparent 1px);background-size:.8em .8em;border:2px solid var(--blk);box-shadow:inset 0 0 0 1px var(--ln)}
[data-style=tactical] .ph{display:block;position:absolute;left:0;top:0;padding:.22em 1.1em .22em .55em;font:400 max(11px,.72em)/1.2 var(--stencil);letter-spacing:.16em;background:var(--kh);color:#22251a;clip-path:polygon(0 0,100% 0,calc(100% - .8em) 100%,0 100%)}
[data-style=tactical] .pn:has(>.ph){padding-top:1.75em!important}
[data-style=tactical] .d-top{left:0;right:0;top:0;height:2.9em;gap:0;align-items:stretch;pointer-events:auto;background:var(--ol2);border-bottom:2px solid var(--blk);box-shadow:inset 0 3px 0 var(--acc),0 1px 0 var(--ln),0 4px 0 rgba(0,0,0,.25)}
[data-style=tactical] .d-top>.pn{border:0;border-right:2px solid var(--blk);box-shadow:inset -1px 0 var(--ln);background-color:transparent;display:flex;align-items:center;padding:0 .7em}
[data-style=tactical] .d-top .b-res{flex:1;gap:0;padding:0}
[data-style=tactical] .res{flex:1;padding:0 .8em;min-width:0}
[data-style=tactical] .res+.res{border-left:2px solid var(--blk);box-shadow:inset 1px 0 var(--ln)}
[data-style=tactical] .rl b,[data-style=tactical] .et b,[data-style=tactical] .mh b{font-family:var(--stencil);font-weight:400;letter-spacing:.14em;color:var(--kh)}
[data-style=tactical] :is(.rv,.rf,.hpn,.cx,.msg,.bc,.et>span,.twl,.tip .tr,.cnt,.tc){font-family:var(--mono);letter-spacing:0;font-weight:700}
[data-style=tactical] .bar{height:.75em;background:#14160d;border:1px solid var(--ln)}
[data-style=tactical] .bar .fill,[data-style=tactical] .hp i{-webkit-mask:repeating-linear-gradient(90deg,#000 0 .45em,transparent .45em .6em);mask:repeating-linear-gradient(90deg,#000 0 .45em,transparent .45em .6em)}
[data-style=tactical] .bar .tick{background:var(--ln);width:2px}
[data-style=tactical] .rw{bottom:-1.85em;border:1px solid var(--blk)}
[data-style=tactical] .res[data-st=stall] .rw{background:repeating-linear-gradient(-45deg,#e8a200 0 .5em,var(--blk) .5em 1em);color:#fff;text-shadow:0 0 2px #000,0 0 3px #000;animation:none;font-family:var(--stencil);font-weight:400;letter-spacing:.2em}
[data-style=tactical] .mbtn{height:100%;padding:0 .2em;font:400 max(11px,.82em) var(--stencil);letter-spacing:.16em;color:var(--kh)}
[data-style=tactical] .mbtn:hover{color:#fff}
[data-style=tactical] .b-env{gap:1.2em;color:var(--kh)}
[data-style=tactical] .comp .ar{fill:var(--kh)}[data-style=tactical] .wbars i.on{background:var(--kh)}
[data-style=tactical] .dial .sd{fill:#f2c230}
[data-style=tactical] .d-strip{left:0;right:0;bottom:0;height:15.6em;gap:0;align-items:stretch;pointer-events:auto;background:var(--ol2);border-top:2px solid var(--blk);box-shadow:0 -1px 0 var(--ln),0 -4px 0 rgba(0,0,0,.25)}
[data-style=tactical] .d-strip>.pn{padding:.5em;border-width:0 2px 0 0}
[data-style=tactical] .b-sel{width:18em;flex:none}
[data-style=tactical][data-compact="1"] .b-sel{width:15.5em}
[data-style=tactical] .b-ord{width:14.4em;flex:none}
[data-style=tactical] .og{--oc:3;gap:.3em}
[data-style=tactical] .b-ord[data-w="4"]{width:18.8em}[data-style=tactical] .b-ord[data-w="4"] .og{--oc:4}[data-style=tactical] .b-ord[data-w="5"]{width:23.2em}[data-style=tactical] .b-ord[data-w="5"] .og{--oc:5}
[data-style=tactical] .ob{min-height:3.75em}
[data-style=tactical] .ob .ol{display:block;font-size:max(11px,.58em);letter-spacing:-.01em;padding:0}
[data-style=tactical] .ob{overflow:hidden}[data-style=tactical] .ob .ic{width:1.15em;height:1.15em}
[data-style=tactical] .b-build{flex:1}
[data-style=tactical] .bgrid{grid-template-columns:repeat(auto-fill,minmax(4.9em,1fr));--ch:6.3em;--bgap:.3em}
[data-style=tactical] .d-alert{top:3.9em}
[data-style=tactical] .ab{border:2px solid var(--blk);outline:1px solid var(--ac);background:linear-gradient(90deg,transparent 1.1em,var(--ol2) 1.1em),repeating-linear-gradient(-45deg,var(--ac) 0 .5em,var(--blk) .5em 1em);padding-left:2em;color:#f3ead0}
[data-style=tactical] .abt b{font-family:var(--stencil);font-weight:400;letter-spacing:.14em}
[data-style=tactical] .abc{font-family:var(--mono)}
[data-style=tactical].has-alert .d-feed{top:9.5em}
[data-style=tactical] .b-mini{flex:none;border-right:0!important}
[data-style=tactical] .b-mini .mf{width:auto;height:12.75em;outline:1px solid var(--ln)}
[data-style=tactical] .mf::after{content:'';position:absolute;inset:0;pointer-events:none;background-image:linear-gradient(rgba(235,225,185,.22) 1px,transparent 1px),linear-gradient(90deg,rgba(235,225,185,.22) 1px,transparent 1px);background-size:12.5% 12.5%}
[data-style=tactical] .gx,[data-style=tactical] .gy{display:flex;position:absolute;z-index:2;font:700 max(11px,.6em)/1 var(--mono);color:#f3ead0;text-shadow:0 0 2px #000,0 0 2px #000}
[data-style=tactical] .gx{left:0;right:0;top:.2em}[data-style=tactical] .gx span{flex:1;text-align:center}
[data-style=tactical] .gy{top:0;bottom:0;left:.25em;flex-direction:column}[data-style=tactical] .gy span{flex:1;display:flex;align-items:center}
[data-style=tactical] .cb{display:block;position:absolute;z-index:2;width:.9em;height:.9em;border:2px solid var(--kh)}
[data-style=tactical] .c1{left:0;top:0;border-width:2px 0 0 2px}[data-style=tactical] .c2{right:0;top:0;border-width:2px 2px 0 0}[data-style=tactical] .c3{left:0;bottom:0;border-width:0 0 2px 2px}[data-style=tactical] .c4{right:0;bottom:0;border-width:0 2px 2px 0}
[data-style=tactical] :is(.ob,.bi,.tabs button,.tile,.mdrop button){background:#2a2e1c;border:1px solid var(--ln);color:var(--kh);border-radius:0}
[data-style=tactical] :is(.ob,.bi,.tabs button,.tile,.mdrop button):hover{background:#474d2f;color:#f6eed4}
[data-style=tactical] .ob.on,[data-style=tactical] .tabs button.on{background:var(--kh);color:#1e2114;border-color:var(--kh)}
[data-style=tactical] .tabs button.on{box-shadow:inset 0 -3px 0 var(--acc)}
[data-style=tactical] .ob.on{box-shadow:inset 0 0 0 2px var(--acc)}
[data-style=tactical] .tabs button{font-family:var(--stencil);font-weight:400;letter-spacing:.12em;font-size:max(11px,.72em)}
[data-style=tactical] .tabs .tc{border-radius:0;background:var(--warn);color:var(--blk)}
[data-style=tactical] .bi .bc{background:var(--blk);border-top:1px solid var(--ln)}
[data-style=tactical] .tb{border-radius:0;font-family:var(--mono);font-weight:700;color:var(--blk)}
[data-style=tactical] .bi .qn{border-radius:0;background:var(--warn);color:var(--blk);font-family:var(--mono)}
[data-style=tactical] .cp{background:var(--blk);border:1px solid var(--ln)}
[data-style=tactical] .cp .ic,[data-style=tactical] .bi .bic{color:var(--kh)}
[data-style=tactical] .cn{font-family:var(--stencil);font-weight:400;letter-spacing:.1em;font-size:1.05em;color:#f3ead0}
[data-style=tactical] .hp,[data-style=tactical] .pg{height:.65em;background:#14160d;border:1px solid var(--ln)}
[data-style=tactical] .vet i.on{color:var(--warn)}
[data-style=tactical] .d-feed{right:.6em;top:3.6em;align-items:flex-end}
[data-style=tactical] .b-feed .ph{font-size:max(11px,.66em)}
[data-style=tactical] .b-feed{position:relative;background:rgba(27,29,18,.86);border:2px solid var(--blk);box-shadow:inset 0 0 0 1px var(--ln);padding:1.75em .2em .35em;min-width:25em}
[data-style=tactical] .msg{padding:.12em .6em;font-size:max(11px,.78em);color:var(--kh);animation:none}
[data-style=tactical] .msg p::before{content:'> '}
[data-style=tactical] .msg.k-alert p{color:#ff8a6a}[data-style=tactical] .msg.k-warn p{color:#ffc46a}
[data-style=tactical] .tip{background:#2a2e1c;border:2px solid var(--blk);box-shadow:inset 0 0 0 1px var(--ln),4px 4px 0 rgba(0,0,0,.45);color:var(--kh)}
[data-style=tactical] .tip b{font-family:var(--stencil);font-weight:400;letter-spacing:.1em;color:#f3ead0;text-transform:uppercase}
[data-style=tactical] .mdrop{background:var(--ol);border:2px solid var(--blk);color:var(--kh)}
`;

// 4. Sci-fi holographic — dark glass, glowing cut-corner frames, scanlines, radar sweep
const HOLO = `
.shh[data-style=holo]{--ink:#d6f6ff;--hl:var(--glow);--cut:.9em;--warn:#ffb347;--bad:#ff4d6a;--good:#5cffb0;--metal:#bfe9ff;--energy:#ffd166;--t1:#8fd8ff;--t2:#ffd166;--t3:#ff7ad9;
 font-family:Bahnschrift,"DIN Alternate",Eurostile,"Fira Sans","Segoe UI",sans-serif;letter-spacing:.03em}
[data-style=holo] .pn{isolation:isolate;padding:.65em .8em;clip-path:polygon(var(--cut) 0,100% 0,100% calc(100% - var(--cut)),calc(100% - var(--cut)) 100%,0 100%,0 var(--cut));
 background:color-mix(in srgb,var(--hl) 65%,transparent);text-shadow:0 0 .45em color-mix(in srgb,var(--hl) 55%,transparent)}
[data-style=holo] .pn::before{content:'';position:absolute;inset:1.5px;z-index:-1;background:linear-gradient(165deg,rgba(8,28,44,.9),rgba(3,10,18,.82));clip-path:polygon(var(--cut) 0,100% 0,100% calc(100% - var(--cut)),calc(100% - var(--cut)) 100%,0 100%,0 var(--cut))}
[data-style=holo] .pn::after{content:'';position:absolute;inset:0;z-index:-1;pointer-events:none;
 background:repeating-linear-gradient(0deg,color-mix(in srgb,var(--hl) 7%,transparent) 0 1px,transparent 1px 3px),linear-gradient(180deg,transparent,color-mix(in srgb,var(--hl) 13%,transparent) 50%,transparent);
 background-size:100% 3px,100% 7em;background-repeat:repeat,no-repeat;animation:shh-scan 6s linear infinite}
@keyframes shh-scan{from{background-position:0 0,0 -7em}to{background-position:0 0,0 calc(100% + 7em)}}
[data-style=holo] .ph{display:flex;align-items:center;gap:.6em;font-size:max(11px,.64em);letter-spacing:.24em;text-transform:uppercase;color:var(--hl);margin:0 0 .5em .4em}
[data-style=holo] .ph::after{content:'';flex:1;height:1px;background:linear-gradient(90deg,var(--hl),transparent)}
[data-style=holo] :is(.rl b,.et b,.mh b,.tabs button,.vet em,.cs){text-transform:uppercase;letter-spacing:.14em}
[data-style=holo] .d-tl{left:.8em;top:.8em;flex-direction:column}
[data-style=holo] .b-res{flex-direction:column;gap:.5em;width:21em}
[data-style=holo][data-compact="1"] .b-res{width:19em}
[data-style=holo] .res{min-width:0}
[data-style=holo] .res .ri{width:2.2em;height:2.2em;border:1px solid color-mix(in srgb,var(--hl) 50%,transparent);clip-path:polygon(30% 0,100% 0,100% 70%,70% 100%,0 100%,0 30%)}
[data-style=holo] .rl b{color:var(--hl)}
[data-style=holo] .rw{position:static;transform:none;grid-column:2;justify-self:start;margin-top:.3em;clip-path:polygon(.4em 0,100% 0,calc(100% - .4em) 100%,0 100%);padding:.1em .9em}
[data-style=holo] .bar{height:.6em;background:color-mix(in srgb,var(--hl) 8%,transparent);border:1px solid color-mix(in srgb,var(--hl) 40%,transparent)}
[data-style=holo] .bar .fill{box-shadow:0 0 .6em currentColor;-webkit-mask:repeating-linear-gradient(90deg,#000 0 .32em,transparent .32em .44em);mask:repeating-linear-gradient(90deg,#000 0 .32em,transparent .32em .44em)}
[data-style=holo] .bar .tick{display:none}
[data-style=holo] .d-tr{right:.8em;top:.8em;align-items:flex-start}
[data-style=holo] .b-env{padding:.5em 1em}
[data-style=holo] .dial .arc,[data-style=holo] .comp .ring{stroke:var(--hl)}
[data-style=holo] .mbtn{padding:.55em .7em;color:var(--hl)}
[data-style=holo] .mbtn span{font-size:max(11px,.72em);letter-spacing:.2em;text-transform:uppercase}
[data-style=holo] .d-right{right:.8em;top:5.8em;bottom:.8em;flex-direction:column;align-items:flex-end;justify-content:flex-end}
[data-style=holo] .b-build{width:21em;flex:0 1 auto}
[data-style=holo][data-compact="1"] .b-build{width:16.6em}
[data-style=holo] .bgrid{--bc:4;--cw:1fr;--ch:6.2em;--bgap:.3em}
[data-style=holo][data-compact="1"] .bgrid{--bc:3}
[data-style=holo] .d-alert{top:.8em}
[data-style=holo] .ab{border:0;border-left:.3em solid var(--ac);clip-path:polygon(0 0,calc(100% - 1em) 0,100% 1em,100% 100%,1em 100%,0 calc(100% - 1em));background:repeating-linear-gradient(0deg,color-mix(in srgb,var(--ac) 12%,transparent) 0 1px,transparent 1px 3px),rgba(12,6,14,.93);text-shadow:0 0 .5em var(--ac)}
[data-style=holo].has-alert .d-feed{top:6.4em}
[data-style=holo][data-compact="1"] .ab{min-width:20em;max-width:27em;padding:.45em .8em .65em}
[data-style=holo][data-compact="1"] .msg{max-width:27em}
[data-style=holo] .b-mini{width:16.6em;flex:none}
[data-style=holo] .b-mini .mf{clip-path:polygon(1em 0,100% 0,100% calc(100% - 1em),calc(100% - 1em) 100%,0 100%,0 1em)}
[data-style=holo] .sweep{display:block;position:absolute;inset:-50%;background:conic-gradient(from 0deg,transparent 0 290deg,color-mix(in srgb,var(--hl) 45%,transparent) 360deg);animation:shh-spin 4s linear infinite;mix-blend-mode:screen}
[data-style=holo] .mf::after{content:'';position:absolute;inset:0;pointer-events:none;background:radial-gradient(circle,transparent 0 24%,color-mix(in srgb,var(--hl) 25%,transparent) 24.4% 24.8%,transparent 25.2% 49%,color-mix(in srgb,var(--hl) 25%,transparent) 49.4% 49.8%,transparent 50.2%)}
[data-style=holo] .d-bl{left:.8em;bottom:.8em;flex-direction:column;width:21em}
[data-style=holo][data-compact="1"] .d-bl{width:19em}
[data-style=holo] .og{--oc:5;gap:.3em}
[data-style=holo] :is(.ob,.bi,.tabs button,.tile,.mdrop button){background:color-mix(in srgb,var(--hl) 6%,transparent);border:1px solid color-mix(in srgb,var(--hl) 32%,transparent);clip-path:polygon(.45em 0,100% 0,100% calc(100% - .45em),calc(100% - .45em) 100%,0 100%,0 .45em)}
[data-style=holo] :is(.ob,.bi,.tabs button,.tile,.mbtn,.mdrop button):hover{background:color-mix(in srgb,var(--hl) 22%,transparent);border-color:var(--hl)}
[data-style=holo] .ob.on,[data-style=holo] .tabs button.on{background:color-mix(in srgb,var(--hl) 30%,transparent);border-color:var(--hl);color:#fff;box-shadow:inset 0 0 .9em color-mix(in srgb,var(--hl) 55%,transparent)}
[data-style=holo] .tabs button{font-size:max(11px,.62em);padding:.6em .1em}
[data-style=holo] .tabs .tc{background:var(--warn);color:#1a0d00}
[data-style=holo] .bi .bic,[data-style=holo] .ob .ic,[data-style=holo] .cp .ic,[data-style=holo] .tile .ic{color:var(--hl);filter:drop-shadow(0 0 .25em color-mix(in srgb,var(--hl) 70%,transparent))}
[data-style=holo] .bi .bc{background:rgba(0,0,0,.4)}
[data-style=holo] .bi kbd{color:var(--hl)}
[data-style=holo] .bi .qn{background:var(--warn);color:#1a0d00;border-radius:0;clip-path:polygon(.3em 0,100% 0,calc(100% - .3em) 100%,0 100%);padding:0 .5em}
[data-style=holo] .tb{background:none;border:1px solid currentColor;color:var(--t1);border-radius:0}
[data-style=holo] .tb.t2{background:none;color:var(--t2)}[data-style=holo] .tb.t3{background:none;color:var(--t3)}[data-style=holo] .tb.t4{border-color:#ffd76a}
[data-style=holo] .cp{clip-path:polygon(25% 0,75% 0,100% 50%,75% 100%,25% 100%,0 50%);background:radial-gradient(circle,color-mix(in srgb,var(--hl) 30%,transparent),color-mix(in srgb,var(--hl) 8%,transparent))}
[data-style=holo] .cp .tb{right:auto;left:50%;top:auto;bottom:-.1em;transform:translateX(-50%);background:#020a12}
[data-style=holo] .cn{color:#fff;letter-spacing:.06em}
[data-style=holo] .hp{height:.5em;background:color-mix(in srgb,var(--hl) 10%,transparent)}
[data-style=holo] .hp i{-webkit-mask:repeating-linear-gradient(90deg,#000 0 .32em,transparent .32em .44em);mask:repeating-linear-gradient(90deg,#000 0 .32em,transparent .32em .44em);box-shadow:0 0 .5em currentColor}
[data-style=holo] .vet i.on{color:var(--hl)}
[data-style=holo] .d-feed{left:50%;top:.8em;transform:translateX(-50%);align-items:center}
[data-style=holo] .msg{background:rgba(3,12,20,.78);border-left:2px solid var(--hl);clip-path:polygon(0 0,calc(100% - .6em) 0,100% .6em,100% 100%,0 100%);text-shadow:0 0 .4em color-mix(in srgb,var(--hl) 50%,transparent)}
[data-style=holo] .msg.k-warn{border-left-color:var(--warn)}[data-style=holo] .msg.k-alert{border-left-color:var(--bad)}
[data-style=holo] .msg time{color:var(--hl);opacity:.9}
[data-style=holo] .tip{background:rgba(3,12,20,.92);border:1px solid var(--hl);clip-path:polygon(.8em 0,100% 0,100% calc(100% - .8em),calc(100% - .8em) 100%,0 100%,0 .8em);color:var(--ink);box-shadow:inset 0 0 1.2em color-mix(in srgb,var(--hl) 25%,transparent)}
[data-style=holo] .tip b{color:var(--hl);text-transform:uppercase;letter-spacing:.1em}
[data-style=holo] .mdrop{background:rgba(3,12,20,.94);border:1px solid var(--hl)}
`;

// 5. Cartoon chunky — ink outlines, big rounded buttons, bright colours, hard shadows
const CARTOON = `
.shh[data-style=cartoon]{--ink:#24202e;--ink2:#5d566b;--line:#1d1a26;--cream:#fff5dc;--good:#3fcf4f;--bad:#ff4b3e;--warn:#ffb020;--metal:#8fa6bf;--energy:#ffc61a;--t1:#c7d0d9;--t2:#ffc61a;--t3:#c48bff;--icw:2.1;
 font-family:"Arial Rounded MT Bold",Nunito,"Varela Round","Trebuchet MS",Verdana,sans-serif;font-weight:700}
[data-style=cartoon] .pn,[data-style=cartoon] .tip,[data-style=cartoon] .msg,[data-style=cartoon] .mdrop{background:var(--cream);border:.18em solid var(--line);border-radius:1.1em;box-shadow:0 .3em 0 var(--line);color:var(--ink)}
[data-style=cartoon] .pn{padding:.55em .6em}
[data-style=cartoon] .ph{display:block;font-size:max(11px,.72em);color:var(--ink2);margin:0 0 .35em .2em;text-transform:uppercase;letter-spacing:.08em}
[data-style=cartoon] .d-tl{left:.7em;top:.7em}
[data-style=cartoon] .b-res{background:none!important;border:0!important;box-shadow:none!important;padding:0!important;gap:.7em}
[data-style=cartoon] .res{background:var(--cream);border:.18em solid var(--line);border-radius:2em;box-shadow:0 .3em 0 var(--line);padding:.35em 1em .35em .35em;min-width:16em}
[data-style=cartoon][data-compact="1"] .res{min-width:13.5em}
[data-style=cartoon] .res .ri{width:2.6em;height:2.6em;border-radius:50%;border:.18em solid var(--line);background:#dfe7ef;color:var(--line)!important}
[data-style=cartoon] .res[data-r=e] .ri{background:var(--energy)}
[data-style=cartoon] .res .ri .ic{width:1.55em;height:1.55em}
[data-style=cartoon] .rl b{color:var(--ink2)}
[data-style=cartoon] .bar{height:.85em;border-radius:1em;border:.14em solid var(--line);background:#fff}
[data-style=cartoon] .bar .fill{border-radius:1em;background-image:repeating-linear-gradient(-45deg,rgba(255,255,255,.4) 0 .35em,transparent .35em .7em)}
[data-style=cartoon] .bar .tick{display:none}
[data-style=cartoon] .rf .in{color:#1f9a2c}[data-style=cartoon] .rf .out{color:#d8352a}
[data-style=cartoon] .rw{border:.14em solid var(--line);border-radius:1em;bottom:-1.6em}
[data-style=cartoon] .d-tr{right:.7em;top:.7em;align-items:flex-start}
[data-style=cartoon] .b-env{border-radius:2em;padding:.35em .9em .35em .4em}
[data-style=cartoon] .b-env .sun{background:linear-gradient(#8fd3ff,#dff5ff);border:.14em solid var(--line);border-radius:1.2em;padding:.2em .6em .2em .4em}
[data-style=cartoon] .b-env[data-night="1"] .sun{background:linear-gradient(#1d2557,#3d4c8e);color:#fff}
[data-style=cartoon] .dial .sd{fill:#ffcf1a;stroke:var(--line);stroke-width:1.2}
[data-style=cartoon] .dial .md{stroke:var(--line);stroke-width:1}
[data-style=cartoon] .comp .ring{fill:#fff;stroke:var(--line);stroke-opacity:1;stroke-width:2}
[data-style=cartoon] .comp .ar{fill:var(--acc);stroke:var(--line);stroke-width:1.2}
[data-style=cartoon] .wbars i{width:4px;border-radius:2px}
[data-style=cartoon] .wbars i.on{background:var(--acc)}
[data-style=cartoon] .b-menu{background:none!important;border:0!important;box-shadow:none!important;padding:0!important}
[data-style=cartoon] .mbtn{width:3em;height:3em;border-radius:50%;display:grid!important;place-items:center;background:var(--acc);color:#fff;border:.18em solid var(--line);box-shadow:0 .3em 0 var(--line)}
[data-style=cartoon] .mbtn span{display:none}
[data-style=cartoon] .d-bl{left:.7em;bottom:1em;width:13.5em}
[data-style=cartoon] .b-mini{padding:.4em!important}
[data-style=cartoon] .b-mini .mf{border-radius:.8em;border:.14em solid var(--line)}
[data-style=cartoon] .d-bottom{bottom:1em;left:14.9em;right:22.4em;justify-content:center}
[data-style=cartoon][data-compact="1"] .d-bottom{right:20.4em}
[data-style=cartoon] .b-build{padding:.55em .65em .7em!important}
[data-style=cartoon] .tabs{display:flex;gap:.35em}
[data-style=cartoon] .tabs button{flex:1;background:#ffe08a;border:.16em solid var(--line);border-radius:2em;padding:.35em .7em;box-shadow:0 .2em 0 var(--line);font-size:max(11px,.78em)}
[data-style=cartoon] .tabs button.on{background:var(--acc);color:#fff}
[data-style=cartoon] .tabs .tc{background:#ff5a8a;border:.12em solid var(--line)}
[data-style=cartoon] .bgrid{--bc:8;--cw:4.8em;--ch:6.5em;--bgap:.6em;padding:.6em .5em .45em;max-height:15.2em}
[data-style=cartoon][data-compact="1"] .bgrid{--bc:7;--cw:4.7em}
[data-style=cartoon] .bwrap{flex:none;margin-top:.1em}
[data-style=cartoon] .bmore{background:var(--acc)!important;color:#fff!important;border:.14em solid var(--line)!important;border-radius:.6em!important}
[data-style=cartoon] .d-alert{top:5.4em}
[data-style=cartoon] .ab{border:.22em solid var(--line);border-radius:1.4em;box-shadow:0 .35em 0 var(--line);background:#ffdcd2;color:var(--line)}
[data-style=cartoon] .ab.k-warn{background:#ffefb8}[data-style=cartoon] .ab.k-friendly{background:#d6ecff;--ac:var(--acc)}
[data-style=cartoon] .ab.k-warn :is(.abi,.abc){color:#c25a00}
[data-style=cartoon].has-alert .d-feed{top:10.4em}
[data-style=cartoon] :is(.ob,.bi,.tile){background:#fff;border:.16em solid var(--line);border-radius:.9em;box-shadow:0 .25em 0 var(--line);transition:transform .08s,box-shadow .08s}
[data-style=cartoon] :is(.ob,.bi,.tile):hover{background:#fff7c2;transform:translateY(-.1em)}
[data-style=cartoon] :is(.ob,.bi,.tile,.tabs button,.mbtn):active{transform:translateY(.2em);box-shadow:0 .05em 0 var(--line)}
[data-style=cartoon] .ob.on{background:var(--acc);color:#fff}
[data-style=cartoon] .bi{overflow:visible;padding-top:.45em}
[data-style=cartoon] .bi .bic{color:var(--acc)}
[data-style=cartoon] .bi .bl{color:var(--ink)}
[data-style=cartoon] .bi .bc{position:static;margin-top:auto;justify-content:center;gap:.45em;padding-bottom:.25em}
[data-style=cartoon] .cm{color:#4f6a88}[data-style=cartoon] .ce{color:#c08300}
[data-style=cartoon] .bi .qn{border:.14em solid var(--line);top:-.7em;right:-.6em;bottom:auto;background:#ff5a8a;font-size:max(11px,.8em)}
[data-style=cartoon] .tb{border:.13em solid var(--line);border-radius:1em}
[data-style=cartoon] .bi .tb{top:-.55em;right:auto;left:-.45em}
[data-style=cartoon] .bi kbd{left:auto;right:.35em;top:.2em;color:var(--ink2)}
[data-style=cartoon] .bi.lk{background:#ece4cf}
[data-style=cartoon] .bi .lki{background:none}
[data-style=cartoon] .bi .lki .ic{color:var(--line)}
[data-style=cartoon] .d-br{right:.7em;bottom:1em;flex-direction:column;width:21em}
[data-style=cartoon][data-compact="1"] .d-br{width:19em}
[data-style=cartoon] .og{--oc:5;gap:.4em}
[data-style=cartoon] .ob{min-height:2.8em}
[data-style=cartoon] .ob kbd{color:inherit}
[data-style=cartoon] .cp{background:var(--acc);color:#fff;border:.16em solid var(--line);border-radius:50%;box-shadow:0 .2em 0 var(--line)}
[data-style=cartoon] .cp .tb{right:-.4em;top:-.4em}
[data-style=cartoon] .cn{font-size:1.05em}
[data-style=cartoon] .hp,[data-style=cartoon] .pg{height:.8em;border:.14em solid var(--line);border-radius:1em;background:#fff}
[data-style=cartoon] .hp i,[data-style=cartoon] .pg i{border-radius:1em}
[data-style=cartoon] .mhp{background:#fff;border-radius:1em}
[data-style=cartoon] .vet i.on{color:#ffb300}
[data-style=cartoon] .vet i .ic{width:1.1em;height:1.1em}
[data-style=cartoon] .tile .ic{color:var(--acc)}
[data-style=cartoon] .d-feed{left:.7em;top:5.2em}
[data-style=cartoon] .msg{border-radius:1.4em;padding:.4em .85em;box-shadow:0 .2em 0 var(--line);font-size:max(11px,.84em)}
[data-style=cartoon] .msg.k-info .ic{color:var(--acc)}
[data-style=cartoon] .tip{font-weight:700}
[data-style=cartoon] .tip .cm{color:#4f6a88}[data-style=cartoon] .tip .ce{color:#c08300}
[data-style=cartoon] .tip .tl{color:#c25a00}
[data-style=cartoon] .mdrop button{border-radius:.7em}
[data-style=cartoon] .mdrop button:hover{background:#ffe08a}
`;

export const CSS = BASE + CONSOLE + CLASSIC + MODERN + TACTICAL + HOLO + CARTOON;
