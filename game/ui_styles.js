import './font_game.js';
import {WAR} from './ui_war.js';
import {STRIKE_CSS} from './ui_strike.js';
// Strategic Destruction HUD styles. Owned by the UI agent. Injected once by hud.js as <style id="shh-css">.
// Structure: shared base (.shh …) then one block per style (.shh[data-style=…]). All sizes are em so the
// whole HUD scales from the root font-size that hud.js sets from the container size.
const BASE = `
.shh{position:absolute;inset:0;z-index:5;pointer-events:none;overflow:hidden;user-select:none;-webkit-user-select:none;line-height:1.25;
 --icw:1.6;--metal:#c4ced8;--energy:#ffd24a;--good:#6fdc7a;--bad:#ff5a4e;--warn:#ffb03a;--t1:#a9b4be;--t2:#f0b43c;--t3:#c98bff;--t4:#ff5a3c;
 font-family:Saira,"Segoe UI",system-ui,sans-serif;color:var(--ink,#e8eef4);font-variant-numeric:tabular-nums;-webkit-font-smoothing:antialiased}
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
.shh .mdrop button{display:flex;gap:.6em;align-items:center;padding:.55em .7em;font-size:max(12px,.9em)}
.shh .mdrop button:hover{background:rgba(255,255,255,.1)}
.shh .mdrop .ic{width:1.1em;height:1.1em}
.shh .scrim{position:absolute;inset:0;z-index:7;pointer-events:auto;background:rgba(0,0,0,.4)}
/* resources */
.shh .b-res{display:flex;gap:.8em;align-items:stretch}
.shh .res{display:grid;grid-template-columns:auto minmax(7em,1fr) auto;align-items:center;column-gap:.55em;position:relative;min-width:16em}
.shh .res .ri{display:grid;place-items:center}
.shh .res[data-r=m] .ri{color:var(--metal)}.shh .res[data-r=e] .ri{color:var(--energy)}
.shh .rl{display:flex;justify-content:space-between;align-items:baseline;gap:.5em;margin-bottom:.22em;white-space:nowrap}
.shh :is(.mbtn,.rl b,.cn,.tabs button,.bh,.abt b,.abc){font-family:Orbitron,system-ui,sans-serif}
.shh .rl b{font-size:max(12px,.76em);text-transform:uppercase;letter-spacing:.08em}
.shh .rv{font-size:max(12px,.92em)}.shh .rmx{opacity:.85}
.shh .bar{position:relative;height:.5em;overflow:hidden;background:rgba(0,0,0,.45)}
.shh .bar .fill{position:absolute;left:0;top:0;bottom:0;transition:width .3s}
.shh .res[data-r=m] .fill{background-color:var(--metal)}.shh .res[data-r=e] .fill{background-color:var(--energy)}
.shh .bar .tick{position:absolute;top:0;bottom:0;width:1px;background:rgba(0,0,0,.35)}
.shh .rf{display:flex;flex-direction:column;align-items:flex-end;font-size:max(12px,.8em);line-height:1.2;white-space:nowrap}
.shh .rf .in{color:var(--good)}.shh .rf .out{color:var(--bad)}
.shh .rw{position:absolute;display:none;font-style:normal;font-weight:700;text-transform:uppercase;font-size:max(12px,.68em);letter-spacing:.1em;padding:.12em .6em;left:50%;transform:translateX(-50%);bottom:-1.5em;white-space:nowrap;z-index:2;pointer-events:none}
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
.shh .et b{font-size:max(12px,.82em)}.shh .et>span{font-size:max(12px,.78em);opacity:.85}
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
.shh .none .ic{width:1.5em;height:1.5em;opacity:.6}.shh .none b{font-size:max(12px,.9em)}.shh .none span{font-size:max(12px,.74em)}
.shh .card{display:flex;gap:.6em;align-items:flex-start}
.shh .cp{position:relative;flex:none;width:3.8em;height:3.8em;display:grid;place-items:center}
.shh .cp .ic{width:2.5em;height:2.5em}
.shh .cp .tb{position:absolute;right:-.25em;top:-.25em}
.shh .cd{flex:1;min-width:0;display:flex;flex-direction:column;gap:.2em}
.shh .cn{font-size:1em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.shh .cs{font-size:max(12px,.74em);opacity:.7;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.shh .vet{display:flex;align-items:center;gap:.05em}
.shh .vet i{display:block;opacity:.25}.shh .vet i .ic{width:.95em;height:.95em}
.shh .vet i.on{opacity:1;color:var(--t2)}
.shh .vet em{font-style:normal;font-size:max(12px,.72em);opacity:.8;margin-left:.35em}
.shh .hp,.shh .pg{height:.45em;position:relative;overflow:hidden;background:rgba(0,0,0,.45)}
.shh .hp i,.shh .pg i,.shh .mhp i{position:absolute;left:0;top:0;bottom:0;background:var(--good);transition:width .3s}
.shh .hp i[data-l=mid],.shh .mhp i[data-l=mid]{background:var(--warn)}.shh .hp i[data-l=low],.shh .mhp i[data-l=low]{background:var(--bad)}
.shh .pg i{background:var(--glow)}
.shh .hpn,.shh .cx{font-size:max(12px,.74em);opacity:.85;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.shh .cx{white-space:normal;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;line-height:1.25}
.shh .cd>:is(.cn,.cs,.hpn){flex:none}.shh .cd:has(.pg) .cx{-webkit-line-clamp:2!important} /* a progress bar below: the name and the numbers are never squeezed */
.shh .mh{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:baseline;column-gap:.6em;margin-bottom:.35em}.shh .mh b{white-space:nowrap}.shh .mh b{font-size:max(12px,.9em)}.shh .mh span{font-size:max(12px,.74em);opacity:.7}
.shh .mg{display:grid;grid-template-columns:repeat(auto-fill,minmax(2.6em,1fr));gap:.25em;max-height:6em;overflow:hidden}
.shh .tile{position:relative;aspect-ratio:1;display:grid;place-items:center}
.shh .tile .ic{width:1.5em;height:1.5em}
.shh .tile .cnt{position:absolute;right:.2em;bottom:.3em;font-size:max(12px,.68em);font-weight:700;line-height:1}
.shh .tile .tb{position:absolute;left:.1em;top:.1em;font-size:max(12px,.5em);padding:.08em .2em}
/* tier 1 is the normal case: small buttons only name the higher tiers */
.shh .bi .tb.t1,.shh .tile .tb.t1{display:none}
/* state badges: upgrading, switched off, assisting */
.shh .sb{position:absolute;display:grid;place-items:center;width:1.55em;height:1.55em;border-radius:50%;background:#1a1028;color:#ffe28a;border:1px solid #d58cff;z-index:3}
.shh .sb .ic{width:1.05em!important;height:1.05em!important;color:inherit!important;filter:none!important;stroke-width:2.6}
.shh .sb-up{animation:shh-up 1.1s ease-in-out infinite}.shh .sb-off{background:#11151b;color:#ff9a6a;border-color:#ff9a6a}.shh .sb-assist{background:#0c1c26;color:#8fe6ff;border-color:#78e1ff}
.shh .cp .sb{left:-.3em;bottom:-.3em}.shh .tile .sb{right:.05em;top:.05em;font-size:max(12px,.72em)}
@keyframes shh-up{50%{box-shadow:0 0 0 .22em rgba(213,140,255,.45)}}
.shh .mhp{position:absolute;left:.2em;right:.2em;bottom:.12em;height:.2em;background:rgba(0,0,0,.5)}
.shh .tb{display:inline-block;font-size:max(12px,.62em);font-weight:800;line-height:1;padding:.2em .34em;border-radius:.2em;color:#111;background:var(--t1);letter-spacing:.02em;font-style:normal;text-transform:none}
.shh .tb.t2{background:var(--t2)}.shh .tb.t3{background:var(--t3)}
.shh.shh .tb.t4{color:#fff;background:linear-gradient(135deg,#ff8a2a,#e0203a 60%,#8a1040);box-shadow:0 0 0 1px #ffd76a,0 0 .7em rgba(255,110,50,.8);text-shadow:0 1px 1px rgba(0,0,0,.5)}
.shh .bi:has(.tb.t4){box-shadow:inset 0 0 1.1em rgba(255,110,50,.28)}
/* orders */
.shh .og{display:grid;grid-template-columns:repeat(var(--oc,5),1fr);gap:.25em}
.shh .ob{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.12em;min-height:2.5em;padding:.25em .1em}
.shh .ob .ic{width:1.3em;height:1.3em}
.shh .ob .ol{display:none;font-size:max(12px,.6em);line-height:1.1;letter-spacing:.02em;white-space:normal;text-align:center;max-width:100%;padding:0 .2em}
.shh .ob kbd{position:absolute;right:.25em;top:.1em;font-size:max(12px,.56em);opacity:.9}
.shh .ob.tg::after{content:'';position:absolute;left:.3em;top:.3em;width:.35em;height:.35em;border-radius:50%;background:currentColor;opacity:.25}
.shh .ob.tg.on::after{opacity:1;background:var(--good)}
/* build */
.shh .b-build{display:flex;flex-direction:column;min-height:0}
.shh .tabs{display:grid;grid-template-columns:repeat(4,1fr);gap:.2em}
.shh .tabs button{position:relative;display:flex;align-items:center;justify-content:center;gap:.3em;padding:.38em .2em;font-size:max(12px,.76em);white-space:nowrap}
.shh .tabs .tc:empty{display:none}
.shh .tabs .ts{display:none}
.shh[data-style=classic] .tabs .tn{display:none}.shh[data-style=classic] .tabs .ts{display:inline}
.shh .tabs .tc{font-size:max(12px,.85em);min-width:1.4em;padding:0 .3em;border-radius:1em;background:var(--acc);color:#fff;line-height:1.4;text-align:center}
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
.shh .bi kbd{position:absolute;left:.3em;top:.15em;font-size:max(12px,.62em);font-weight:700;opacity:.7}
.shh .bi .bl{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;font-size:max(12px,.6em);line-height:1.12;text-align:center;padding:.1em .25em 0;max-width:100%;overflow:hidden;white-space:normal;overflow-wrap:break-word;letter-spacing:0;text-transform:none}
.shh .bi .bc{position:absolute;left:0;right:0;bottom:0;display:flex;justify-content:space-between;gap:.2em;padding:.12em .3em;font-size:max(12px,.7em);line-height:1.2}
.shh .cm{color:var(--metal)}.shh .ce{color:var(--energy)}
.shh .bi .qn{position:absolute;right:.15em;bottom:1.45em;min-width:1.5em;padding:0 .3em;font-size:max(12px,.74em);font-weight:800;text-align:center;background:var(--acc);color:#fff;border-radius:1em;line-height:1.4}
.shh .bi.lk .bic{opacity:.6;filter:grayscale(.8)}.shh .bi.lk .bl{opacity:.75}.shh .bi.lk .tb{z-index:2}
.shh .bi .lki{position:absolute;inset:0;display:grid;justify-items:center;align-items:start;padding-top:.75em;background:rgba(0,0,0,.1)}
.shh .bi .lki .ic{width:1.3em;height:1.3em;opacity:.9}
.shh .bi.deny{animation:shh-deny .35s}
.shh .bi.pop{animation:shh-pop .25s}
@keyframes shh-deny{25%{transform:translateX(-3px)}75%{transform:translateX(3px)}}
@keyframes shh-pop{50%{transform:scale(.9)}}
.shh .empty{grid-column:1/-1;opacity:.6;font-size:max(12px,.8em);padding:1em;text-align:center}
.shh.armed .b-build .bgrid{outline:2px solid var(--glow);outline-offset:-1px}
/* tooltip */
.shh .tip{position:absolute;z-index:30;pointer-events:none;width:17em;padding:.6em .75em;font-size:.95em;background:#161c23;border:1px solid #3a4652;color:#e8eef4;text-transform:none;letter-spacing:normal}
.shh .tip .th{display:flex;align-items:center;gap:.45em}.shh .tip .th b{flex:1}
.shh .tip p{margin:.35em 0 .2em;font-size:max(12px,.82em);opacity:.85;line-height:1.35}
.shh .tip .tr{display:flex;gap:.9em;margin-top:.35em;font-size:max(12px,.85em)}
.shh .tip .tr span{display:flex;align-items:center;gap:.25em}.shh .tip .tr .ic{width:1.1em;height:1.1em}
.shh .tip .tt{opacity:.85}
.shh .tip .tl{display:flex;gap:.35em;align-items:center;margin-top:.45em;color:var(--warn);font-size:max(12px,.8em)}
.shh .tip .tl .ic{width:1em;height:1em}
.shh .tip .tk{margin-top:.45em;font-size:max(12px,.72em);opacity:.8}
/* feed */
.shh .b-feed{display:flex;flex-direction:column;gap:.3em;max-width:30em}
.shh .b-feed:not(:has(.msg)){display:none}
.shh .fl{display:flex;flex-direction:column;gap:.3em;align-items:inherit}
.shh .msg{display:flex;align-items:flex-start;gap:.45em;padding:.35em .6em;font-size:max(12px,.86em);animation:shh-in .3s ease-out;transition:opacity .5s,transform .5s}
.shh .msg.out{opacity:0;transform:translateX(-1em)}
.shh .msg .ic{width:1.15em;height:1.15em;margin-top:.05em}
.shh .msg time,.shh .msg .ic{flex:none}.shh .msg time{opacity:.85;font-size:max(12px,.85em);margin-top:.1em}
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
.shh .abt span{font-size:max(12px,.8em);opacity:.85}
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
.shh[data-style=classic] .bq:not([hidden]){display:flex}
.shh.shh .bqi{position:relative;flex:0 1 3.4em;height:2.5em;overflow:hidden;border:1px solid rgba(255,255,255,.25)}
.shh.shh .bqi b{position:absolute;right:0;bottom:0;padding:.05em .3em;font-size:max(12px,.72em);line-height:1.2;background:rgba(6,9,12,.8);color:#fff}
.shh.shh .bqi:hover{border-color:var(--bad)}
.shh .bqm{font-size:max(12px,.85em);opacity:.8}
.shh .pg b{display:none}
.shh .empty .ic,.shh .empty ul,.shh .empty b{display:none}
/* tooltip details */
.shh .tip dl{display:grid;grid-template-columns:1fr 1fr;gap:.1em .9em;margin:.5em 0 0;padding:.4em 0 0;border-top:1px solid rgba(128,140,150,.4);font-size:max(12px,.8em)}
.shh .tip dl div{display:flex;justify-content:space-between;gap:.4em}.shh .tip dt{opacity:.85;margin:0}.shh .tip dd{margin:0;text-align:right;font-weight:600}
.shh .tip :is(.tg2,.tb2){margin-top:.35em;font-size:max(12px,.8em);line-height:1.3}.shh .tip em{font-style:normal;font-weight:700;margin-right:.4em}
.shh .tip .tg2 em{color:var(--good)}.shh .tip .tb2 em{color:var(--warn)}
.shh .cx:empty{display:none}
/* plate of the selected thing: what it does */
.shh .tip.about{z-index:12;width:23em;max-width:46%}.shh .tip .th2{margin-top:.35em;font-size:max(12px,.8em);line-height:1.3}
.shh .tip .us{display:flex;flex-wrap:wrap;gap:.2em .8em;margin-top:.35em;font-size:max(12px,.8em);line-height:1.5}.shh .tip .us kbd{position:static;display:inline-block;font:inherit;font-weight:700;border:1px solid currentColor;border-radius:.2em;padding:0 .3em;margin-right:.35em;background:none;color:inherit;opacity:1}
.shh .about[data-k=mid] dl,.shh .about[data-k=min] :is(dl,.us,.th2){display:none}
.shh .tip :is(dt,dd){white-space:nowrap}.shh .tip dl{display:flex;flex-wrap:wrap}.shh .tip dl div{flex:1 1 calc(50% - .5em);min-width:max-content}.shh .tip dl div:last-child{max-width:100%}
.shh .cp .ib{position:absolute;right:-.2em;bottom:-.2em;width:1.7em;height:1.7em;min-width:0;padding:0;display:grid;place-items:center;border-radius:50%;border:1px solid rgba(255,255,255,.6);background:rgba(12,16,20,.7);color:#e8eef4;font:italic 700 max(12px,.8em)/1 Saira,serif;z-index:4;cursor:pointer}.shh .cp .ib.on{background:var(--acc);color:#fff}.shh .cp .ib:hover{border-color:#fff}
`;


// 1. Classic sidebar — bevelled gunmetal, amber readouts
const CLASSIC = `
.shh[data-style=classic]{--ink:#dfe6ec;--metal:#c9d3dc;--energy:#ffcd3c;--amber:#ffc24a;--sw:16.8em;font-family:Saira,"Segoe UI",system-ui,sans-serif}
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
[data-style=classic] .bi .bl{font-weight:600;font-size:max(12px,.58em);font-family:Saira,"Segoe UI",system-ui,sans-serif}
[data-style=classic] .ob{padding-right:.55em!important}[data-style=classic] .ob kbd{right:.2em;top:.05em}
[data-style=classic] .d-alert{left:calc(50% + var(--sw)/2);top:3.8em}
[data-style=classic] .ab{border-style:outset;border-width:3px}
[data-style=classic] .abc{color:var(--amber)}
[data-style=classic].has-alert .d-feed{top:9em}
[data-style=classic] :is(.ob,.bi,.tabs button,.mbtn,.tile,.mdrop button){background:linear-gradient(#4b545f,#2f363e);border:1px solid;border-color:#8792a0 #14181c #14181c #8792a0;color:#dbe3ea}
[data-style=classic] :is(.ob,.bi,.tabs button,.mbtn,.tile,.mdrop button):hover{background:linear-gradient(#5d6875,#3a434c)}
[data-style=classic] :is(.ob,.bi,.tabs button,.mbtn,.tile):active,[data-style=classic] .ob.on,[data-style=classic] .tabs button.on{background:linear-gradient(#1c2126,#2a3138);border-color:#14181c #8792a0 #8792a0 #14181c}
[data-style=classic] .ob.on,[data-style=classic] .tabs button.on{color:#fff;box-shadow:inset 0 -3px 0 var(--acc)}
[data-style=classic] .tabs button{font-weight:700;font-size:max(12px,.7em);padding:.5em .1em}
[data-style=classic] .bi .bc{background:rgba(0,0,0,.6);border-top:1px solid #000}
[data-style=classic] .bi .bic{color:#eef2f6}
[data-style=classic] .bi kbd{color:var(--amber);opacity:.9}
[data-style=classic] .mbtn{padding:.4em .7em;font-size:max(12px,.8em);font-weight:700;text-transform:uppercase;letter-spacing:.06em}
[data-style=classic] .og{--oc:5}
[data-style=classic] .ob{min-height:2.35em}
[data-style=classic] .cp{background:#07090b;border:1px solid #39424c;box-shadow:inset 0 0 0 1px #000}
[data-style=classic] .cp .ic{color:color-mix(in srgb,var(--acc) 55%,#fff)}
[data-style=classic] .cn{color:var(--amber)}
[data-style=classic] .hp{height:.55em;border:1px solid #000}
[data-style=classic] .d-feed{left:calc(var(--sw) + .7em);top:4.6em}
[data-style=classic] .msg{background:linear-gradient(90deg,rgba(0,0,0,.6),rgba(0,0,0,0));color:#f1f4f6;text-shadow:0 1px 1px #000;padding-right:3em}
[data-style=classic] .msg time{color:var(--amber);opacity:.8}
[data-style=classic] .tip{background:#161b21;border:1px solid;border-color:#8792a0 #07090b #07090b #8792a0;box-shadow:3px 3px 0 rgba(0,0,0,.5)}
[data-style=classic] .tip b{color:var(--amber)}
[data-style=classic] .mdrop{background:#2a3037;border:1px solid #07090b;box-shadow:3px 3px 0 rgba(0,0,0,.5);gap:.25em}
`;

// 2. Clean modern — frosted glass, floating cards, bottom-centre command card
const MODERN = `
.shh[data-style=modern]{--ink:#f3f6f9;--glass:rgba(18,24,32,.52);--gl:rgba(255,255,255,.14);--metal:#d8e0e8;--energy:#ffd54d;
 font-family:Saira,"Segoe UI",system-ui,sans-serif}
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
[data-style=modern] .rl b{font-weight:600;opacity:.85;letter-spacing:.12em}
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
[data-style=modern] .tabs button{flex:1;border-radius:2em;padding:.38em .9em;opacity:.88;font-weight:600}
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
[data-style=modern] .bi kbd{opacity:.95}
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




// tiers, group headings and the upgrade button, in both styles
const PLUS = `
.shh .tf{display:flex;gap:.2em;margin-top:.3em;flex:none}.shh .tf[hidden]{display:none}
.shh.shh .tf button{text-align:center;justify-content:center;flex:1 1 0;min-width:0;padding:.24em .2em;font-size:max(12px,.72em);font-weight:700;line-height:1.25;white-space:nowrap;border-radius:.3em;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.12);color:inherit}
.shh.shh .tf button:hover{background:rgba(255,255,255,.16)}.shh.shh .tf button[aria-pressed=true]:not(.by){background:var(--acc);border-color:rgba(255,255,255,.45);color:#fff}
.shh.shh .tf .t2{color:var(--t2)}.shh.shh .tf .t3{color:var(--t3)}.shh.shh .tf .t4{color:#ffb27a}
.shh.shh .tf .by{flex:1.9 1 0;margin-left:.25em;background:none}.shh.shh .tf .by::before{content:'⇅ ';opacity:.75}
.shh .bgrid{grid-auto-rows:auto}.shh .bgrid .bi{height:var(--ch,6.1em)}
.shh .bh{grid-column:1/-1;margin:.25em 0 0;padding:0 .1em;display:flex;align-items:center;gap:.5em;font-size:max(12px,.7em);line-height:1.25;font-weight:700;letter-spacing:.03em;color:color-mix(in srgb,var(--glow) 45%,#e8eef4)}
.shh .bg1{display:contents}.shh .bg1:first-child .bh{margin-top:0}.shh .bh::after{content:'';flex:1;height:1px;background:currentColor;opacity:.3}
.shh.shh .ob[data-id=upgrade]{grid-column:1/-1;order:-1;width:auto;flex-direction:row;gap:.55em;min-height:2.7em;padding:.3em .8em!important;border-radius:.45em;border:1px solid #ffe9a8;background:linear-gradient(#ffd75e,#f0a51c);color:#241800;box-shadow:0 0 0 1px rgba(0,0,0,.55),0 0 .9em rgba(255,190,60,.55)}
.shh.shh .ob[data-id=upgrade]:not(:disabled):hover{background:linear-gradient(#ffe48c,#ffb937)}
.shh.shh .ob[data-id=upgrade]:not(:disabled){animation:shh-upg 2s ease-in-out infinite}
.shh.shh .ob[data-id=upgrade] .ic{width:1.5em;height:1.5em;stroke-width:2.8;color:inherit}
.shh.shh .ob[data-id=upgrade] .ol{display:block;font-size:max(12px,.92em);font-weight:800;letter-spacing:0;white-space:nowrap}
.shh.shh .ob[data-id=upgrade] kbd{position:static;margin-left:auto;font-size:max(12px,.75em);font-weight:800;opacity:1;color:inherit;background:rgba(36,24,0,.16);border-radius:.25em;padding:.1em .45em}
.shh.shh .ob[data-id=upgrade]:disabled{background:#3b3524;color:#cdbd8c;border-color:#7d6d3d;box-shadow:none;opacity:.85}
@keyframes shh-upg{50%{box-shadow:0 0 0 1px rgba(0,0,0,.55),0 0 1.5em rgba(255,205,90,.95)}}
@media (prefers-reduced-motion:reduce){.shh.shh .ob[data-id=upgrade]{animation:none!important}}
[data-style=modern] .tf{padding:0 .1em}[data-style=modern].shh .tf button{border-radius:1em}[data-style=modern].shh .ob[data-id=upgrade]{border-radius:.75em}
[data-style=modern] .bgrid{display:flex;flex-wrap:wrap;width:39.6em;gap:.3em;max-height:calc(12.2em + .3em + 4px)}[data-style=modern][data-compact="1"] .bgrid{width:30em}[data-style=modern] .bgrid .bi{width:4.6em;flex:none}[data-style=modern] .bgrid .empty{width:100%}
[data-style=modern] .bg1{display:flex;gap:.3em;flex:none}[data-style=modern] .bh{writing-mode:vertical-rl;transform:rotate(180deg);height:var(--ch);margin:0;justify-content:center;gap:.3em;font-size:12px;padding:0 .1em;flex:none;white-space:nowrap;overflow:hidden}[data-style=modern] .bh::after{flex:0 1 1px;width:auto;height:auto;align-self:stretch}
[data-style=classic]{--sw:21em!important}[data-style=classic][data-compact="1"]{--sw:18.4em!important}[data-style=classic] .bgrid{--bc:4}[data-style=classic][data-compact="1"] .bgrid{--bc:4}
[data-style=classic] .ob:not([data-id=upgrade]){min-height:2.2em}
/* room for the text: nothing is cut off, nothing touches, whatever the size of the window. Only sizes and places, no looks */
.shh .bi kbd{left:5px;top:3px;opacity:1;z-index:2;line-height:1;text-shadow:0 0 2px #000,0 0 3px #000,0 1px 2px #000}
.shh .bi .bl{padding:.15em 3px 0;hyphens:manual;overflow-wrap:normal;line-height:1.1}.shh .bi .bc{padding:1px 5px 2px}
.shh .bgrid{--ch:max(6.2em,2.9em + 48px)}
.shh .bi .qn{right:auto;left:5px;bottom:auto;top:calc(2.9em - 1px);transform:translateY(-100%);z-index:2} /* on the picture, never on the name */
.shh .ob kbd,[data-style=classic].shh .ob kbd{right:5px;top:4px;line-height:1}
.shh .ob:not([data-id=upgrade]):has(kbd){padding-right:calc(.2em + 12px)!important}.shh .ob[data-id=destroy]:has(kbd){padding-right:calc(.2em + 24px)!important}
.shh .tile .cnt{right:3px;bottom:.4em}.shh .bqi b{padding:1px 4px}
.shh .bqm{padding-right:4px}
.shh .mg{max-height:9.2em;overflow-y:auto;scrollbar-width:thin;scrollbar-color:#6b7683 transparent} /* every selected type can be reached */
.shh .tip p,.shh .cx,.shh .msg p,.shh .abt span{text-wrap:pretty}.shh .none span,.shh .empty{text-wrap:balance}
[data-style=classic] .b-build{container-type:inline-size}@container (max-width:285px){[data-style=classic] .bgrid{--bc:3!important}}
@media(max-height:800px){[data-style=classic]:not([data-low="1"]) .b-mini .mf{width:78%;margin:0 auto}.pl-root[data-hud=classic] .nt-chat{left:calc(var(--hud-fs,13px)*21 + 14px)!important}} /* the chat stands beside the column, not beside the smaller map */
.pl-root:has(.shh.menu-open) :is(.pl-side,.pl-tip){visibility:hidden}
`;
export const CSS = BASE + STRIKE_CSS + CLASSIC + WAR + MODERN + PLUS;
