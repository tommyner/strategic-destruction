// "Worn war machine": rendered steel parts over the classic sidebar. Same layout, same class names. Pictures: ui/m_*.webp (made with Blender).
const U = n => `url(${new URL('./ui/m_' + n + '.webp', import.meta.url).href})`, C = '[data-style=classic]', KEYS = ':is(.ob,.bi,.tabs button,.mbtn,.mdrop button)';
export const WAR = `
.shh${C}{--ink:#dde2e6;--metal:#d5dce2;--energy:#ffcf57;--amber:#ffc868;--sw:19em}
.shh${C}[data-compact="1"]{--sw:17.6em}
/* top bar: one armour plate with a bolted rail */
${C} .d-top{height:4.1em;padding:0 .8em .42em;gap:1.1em;border:0;background:#1a1d22 ${U('top')} 0 100%/auto 100% repeat-x;box-shadow:0 .35em .9em rgba(0,0,0,.6)}
${C} .d-side{top:4em;gap:.42em;padding:.5em 1.62em .5em .42em;border:0;background:#14171b ${U('side')} 100% 0/100% auto repeat-y;box-shadow:.3em 0 .9em rgba(0,0,0,.55)}
${C} .d-feed{top:4.8em;left:calc(var(--sw) + .8em)}${C} .d-alert{top:5em}
/* fields sunk into the plate */
${C} .d-side>.pn{background:none;border:.5em solid transparent;border-image:${U('well')} 20 fill/.5em stretch;padding:.18em .14em}
/* minimap: heavy bolted frame, dark glass on top of the picture */
${C} .d-side>.b-mini{border:0;border-image:none;padding:0!important}
${C} .b-mini .mf{background:#05070a;overflow:visible}
${C} .b-mini .mf>canvas{inset:5.4%;width:89.2%;height:89.2%}
${C} .b-mini .mf::after{content:'';position:absolute;inset:0;pointer-events:none;background:${U('map')} 0 0/100% 100%}
${C} .b-mini .mf::before{content:'';position:absolute;inset:5.4%;z-index:1;pointer-events:none;box-shadow:inset 0 0 1.4em rgba(0,0,0,.75),inset 0 .15em .3em #000;background:linear-gradient(155deg,rgba(255,255,255,.07),transparent 32%)}
/* keys: worn caps in a socket. Pressed or active keys sit lower and light their lamp */
${C} ${KEYS}{background:none;border:.55em solid transparent;border-image:${U('key')} 30 fill/.55em stretch;color:#e6eaee;text-shadow:0 1px 1px #000,0 0 3px rgba(0,0,0,.6);box-shadow:none}
${C} ${KEYS}:hover:not(:disabled){background:none;filter:brightness(1.28)}
${C} :is(.ob,.bi,.tabs button,.mbtn):active,${C} .ob.on,${C} .tabs button.on{background:none;border-image-source:${U('keyon')};color:#ffe2ac;box-shadow:none}
${C} .tabs button:disabled{opacity:1;color:#767d86;filter:brightness(.72)}
${C} .tabs button{padding:.18em 0;font-size:max(12px,.7em)}
${C} .ob{min-height:2.65em;padding:0!important}${C} .ob kbd{right:0;top:-.28em;opacity:.95;color:#ffd48a;font-size:max(12px,.6em)}
${C}.shh .bi .bc{padding:1px 2px 2px;letter-spacing:-.045em}${C}.shh .bi{overflow:visible}${C}.shh .bi .bl{padding:.15em 0 0;margin-inline:-.3em;letter-spacing:-.04em}${C}.shh .bq .bqm{margin-right:.35em}${C} .tabs .tc{background:#0b0e12;box-shadow:0 0 0 1px var(--glow);margin-right:.2em}${C} .tabs .tc,${C} .bi .qn,${C} .tf button{color:#fff}${C} .bi .qn{background:#0b0e12;box-shadow:0 0 0 1px var(--glow)}${C} .tb.t4{color:#fff}
${C}.shh.shh .ob[data-id=upgrade]{background:linear-gradient(rgba(255,190,70,.30),rgba(190,110,10,.34)) padding-box;border:.55em solid transparent;border-image:${U('key')} 30 fill/.55em stretch;border-radius:0;color:#ffc65a;box-shadow:inset 0 0 1.2em rgba(255,170,40,.22);text-shadow:0 1px 2px #000,0 0 .5em rgba(255,160,30,.45);animation:none;filter:none}${C}.shh.shh .ob[data-id=upgrade]:hover{filter:brightness(1.25)}${C}.shh.shh .ob[data-id=upgrade] kbd{background:rgba(0,0,0,.5);color:#ffd48a}
${C}.shh.shh .tf button{border:.36em solid transparent;border-image:${U('key')} 30 fill/.36em stretch;border-radius:0;background:none;padding:0 .3em}${C}.shh.shh .tf button[aria-pressed=true]:not(.by){background:none;border-image-source:${U('keyon')};color:#ffd48a}
${C} .ob[data-id=destroy] .ic{width:1em;height:1em;margin-left:-.1em}${C} .ob[data-id=destroy] kbd{letter-spacing:-.05em}
${C} .mbtn{padding:.12em .55em;font-size:max(12px,.82em)}
.shh${C} .bgrid{--ch:max(6.9em,99px);gap:.16em}
${C} .bi{padding:0;border-width:.42em;border-image-width:.42em}
${C} .bi .bic{width:100%;height:max(2.55em,33px);box-shadow:0 0 0 1px #000,inset 0 0 .5em #000}${C} .bi .bic .pi.ok{border-radius:0}
${C} .bi .bc{background:rgba(4,5,7,.72);border:0}
${C} .tile{background:#07090c;border:1px solid;border-color:#050608 #6b727b #7d848d #0a0b0e;box-shadow:0 1px 2px #000}
${C} .bi .bl{padding:.12em 0 0;overflow-wrap:break-word;letter-spacing:-.03em;padding-inline:0;margin-inline:-.28em;max-width:none}${C} .bi kbd{left:.1em;top:0;z-index:2;text-shadow:0 0 3px #000,0 0 3px #000}
.shh${C} .bmore{border:.42em solid transparent;border-image:${U('key')} 30 fill/.42em stretch;border-radius:0;background:none;color:#ffd48a}.shh${C} .bwrap:is(.md .bmore.dn,.mu .bmore.up){background:none}
/* gauges: metal casing round a lit scale */
${C} .res{max-width:27em;padding:.12em .5em .2em;border:.36em solid transparent;border-image:${U('well')} 20 fill/.36em stretch}${C} .rl{margin-bottom:.15em}${C} .rw{bottom:-2.1em}
${C} .res .bar{height:1.12em;padding:0;border:0;background:#050608;overflow:hidden}
${C} .res .bar::after{content:'';position:absolute;inset:0;pointer-events:none;border:.25em solid transparent;border-width:.24em .72em;border-image:${U('gauge')} 13 38/.24em .72em stretch}
${C} .res .bar::before{content:'';position:absolute;inset:.24em .7em;z-index:1;pointer-events:none;background:linear-gradient(rgba(255,255,255,.34),transparent 45%,rgba(0,0,0,.4))}
${C} .bar .tick{display:none}
${C} .res[data-r=m] .fill{background:#aeb8c2}${C} .res[data-r=e] .fill{background:#f2b632}
${C} .res[data-st=stall] .fill{background:var(--bad)}
${C} .rl b{color:#c3c9d0;text-shadow:0 1px 1px #000}${C} .rv{text-shadow:0 1px 1px #000,0 0 .5em rgba(255,190,80,.25)}${C} .rf{text-shadow:0 1px 1px #000}
${C} .b-env{padding:.1em .7em;border:.36em solid transparent;border-image:${U('well')} 20 fill/.36em stretch;gap:.9em}
${C} .stk{height:auto;border:.36em solid transparent;border-image:${U('well')} 20 fill/.36em stretch;background:none;padding:0 .5em}
/* unit card */
${C} .cp{border:1px solid #05060a;background:#07090c;box-shadow:0 0 0 .14em #4d545d,0 0 0 .2em #0a0b0e}
${C} .hp,${C} .pg{height:.72em;background:#050608;border:1px solid;border-color:#030406 #59606a #6a717b #050608}
${C} .hp i,${C} .pg i{background-image:linear-gradient(rgba(255,255,255,.4),transparent 50%,rgba(0,0,0,.35)),repeating-linear-gradient(90deg,transparent 0 calc(.5em - 1px),rgba(4,5,7,.75) calc(.5em - 1px) .5em)}
${C} .hp{box-shadow:0 1px 0 rgba(255,255,255,.08)}
/* plates that float over the battlefield */
${C} .tip,${C} .mdrop{color:#e3e7eb;background:none;border:.55em solid transparent;border-image:${U('well')} 20 fill/.55em stretch;box-shadow:0 .4em 1.2em rgba(0,0,0,.6);padding:.35em .5em}
${C} .mdrop{gap:.1em}
${C} .none{opacity:.9;color:#aab1b9}
/* clock, speed and hints at the top right */
.pl-root[data-hud=classic]{--pb:none;--pl:transparent;--pi:#e0e4e8}
.pl-root[data-hud=classic] :is(.pl-bar,.pl-hint){border:7px solid transparent;border-image:${U('well')} 20 fill/7px stretch;border-radius:0;height:auto;min-height:34px;opacity:1}
.pl-root[data-hud=classic] .pl-speed div{background:#15181d}
`;
