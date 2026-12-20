"""Builds bible-study/presenter.html (the phone-friendly presenter screen) from bible-study/index.html,
so the slides, speaker notes and styles always match the deck. Run:  python build-presenter.py"""
import re, html
D = 'bible-study/'
src = open(D + 'index.html', encoding='utf-8').read()
css = src[src.index('/* ---- slide styles (from the deck) ---- */'):src.index('</style>', src.index('/* ---- slide styles'))]
slides = re.findall(r'<section id="s-[^"]+" class="slide[^"]*".*?</section>', src, re.S)
assert len(slides) > 10
bank = []
for s in slides:
    s = s.replace(' aria-roledescription="slide"', '')
    bank.append(s)
N = len(slides)
TITLE = 'Presenter: GTA VI Bible Study'
page = r'''<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>%(TITLE)s</title>
<meta name="robots" content="noindex, nofollow">
<meta name="theme-color" content="#1a1a2e">
<link rel="icon" href="../assets/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="fonts.css">
<style>
*{box-sizing:border-box}
html,body{margin:0;height:100%%;background:#0d0d1a;color:#fff;font:400 18px/1.45 Inter,Arial,sans-serif;-webkit-text-size-adjust:100%%;overscroll-behavior:none}
body{display:flex;flex-direction:column;height:100vh;height:100dvh}
button{font:inherit;color:inherit}
:focus-visible{outline:3px solid #00e5ff;outline-offset:2px}
#top{flex:none;display:flex;align-items:center;gap:8px;padding:calc(8px + env(safe-area-inset-top)) 12px 8px;border-bottom:1px solid #2a2a4a}
#top h1{margin:0;font:700 20px/1 Rajdhani,Arial,sans-serif;text-transform:uppercase;letter-spacing:.06em;flex:1;color:#00e5ff;white-space:nowrap}
.pchip{font-size:14px;font-weight:600;padding:6px 10px;border-radius:999px;background:#3d2e5e;white-space:nowrap}
.pchip.ok{background:#14532d;color:#bbf7d0}
.mini{all:unset;box-sizing:border-box;min-height:40px;padding:0 12px;border-radius:10px;background:#1f1f3a;border:1px solid #3d2e5e;font:600 15px/38px Inter,Arial,sans-serif;cursor:pointer;font-variant-numeric:tabular-nums}
#wrap{flex:1;min-height:0;display:flex;flex-direction:column;gap:10px;padding:10px 12px}
#stagecol{flex:none}
.lbl{display:flex;justify-content:space-between;align-items:baseline;font:700 15px/1 Rajdhani,Arial,sans-serif;text-transform:uppercase;letter-spacing:.12em;color:#c9b8e8;margin:2px 2px 6px}
.lbl b{color:#fff}
.pv{position:relative;width:100%%;aspect-ratio:16/9;overflow:hidden;border-radius:12px;background:#1a1a2e;border:1px solid #3d2e5e}
.pv.small{width:62%%;margin-top:0}
.pv .scaler{position:absolute;left:0;top:0;width:1920px;height:1080px;transform-origin:0 0;pointer-events:none}
.pv section.slide{position:absolute;left:0;top:0;width:1920px;height:1080px;overflow:hidden;opacity:1;visibility:visible;transform:none;transition:none}
.pv .a{animation:none!important;opacity:1!important;transform:none!important}
.pv aside{display:none}
.pv.end{display:flex;align-items:center;justify-content:center;color:#c9b8e8;font:600 16px/1 Inter,Arial,sans-serif}
#row2{display:flex;gap:10px;align-items:flex-end}
#nextcol{flex:1;min-width:0}
#notescol{flex:1;min-height:0;display:flex;flex-direction:column;background:#16162b;border:1px solid #2a2a4a;border-radius:14px;overflow:hidden}
[role=tablist]{display:flex;flex:none}
[role=tab]{all:unset;box-sizing:border-box;flex:1;text-align:center;min-height:44px;line-height:44px;font:600 15px/44px Inter,Arial,sans-serif;cursor:pointer;background:#1f1f3a;color:#c9b8e8}
[role=tab][aria-selected=true]{background:#2a2250;color:#fff;box-shadow:inset 0 -3px #7c3aed}
.panel{flex:1;min-height:0;overflow:auto;padding:12px 14px;font-size:20px;line-height:1.5;-webkit-overflow-scrolling:touch}
#mine{display:block;width:100%%;border:0;background:transparent;color:#fff;font:400 20px/1.5 Inter,Arial,sans-serif;resize:none;padding:12px 14px}
#mine::placeholder{color:#8f8aa8}
#mineNote{flex:none;font-size:13px;color:#a99fc7;padding:4px 14px 8px}
#bar{flex:none;display:flex;gap:8px;padding:8px 12px calc(10px + env(safe-area-inset-bottom));border-top:1px solid #2a2a4a;background:#0d0d1a}
#bar button{all:unset;box-sizing:border-box;cursor:pointer;min-height:64px;border-radius:16px;text-align:center;font:700 22px/64px Rajdhani,Arial,sans-serif;text-transform:uppercase;letter-spacing:.06em;-webkit-tap-highlight-color:transparent}
#bar #back{flex:1;background:#1f1f3a;border:1px solid #3d2e5e}
#bar #fwd{flex:2;background:#7c3aed}
#bar #list{flex:1;background:#1f1f3a;border:1px solid #3d2e5e;font-size:18px!important;font-variant-numeric:tabular-nums}
#bar button:active{filter:brightness(1.25)}
#bar button[disabled]{opacity:.35}
dialog{background:#1f1f3a;color:#fff;border:1px solid #3d2e5e;border-radius:16px;padding:0;width:min(92vw,520px);max-height:80dvh}
dialog::backdrop{background:rgba(0,0,0,.7)}
dialog h2{margin:0;padding:14px 16px;font:700 20px/1 Rajdhani,Arial,sans-serif;text-transform:uppercase;letter-spacing:.08em;color:#00e5ff;position:sticky;top:0;background:#1f1f3a}
dialog ol{list-style:none;margin:0;padding:0 8px 12px;overflow:auto;max-height:calc(80dvh - 56px)}
dialog li button{all:unset;box-sizing:border-box;display:flex;gap:12px;width:100%%;min-height:52px;padding:10px 12px;border-radius:10px;cursor:pointer;align-items:center;font-size:18px}
dialog li button[aria-current=true]{background:#2a2250}
dialog li span.n{min-width:28px;color:#c9b8e8;font-variant-numeric:tabular-nums}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
#bank{display:none}
@media (orientation:landscape) and (min-width:700px){
  #wrap{flex-direction:row}
  #stagecol{width:48%%;display:flex;flex-direction:column;justify-content:center}
  #notescol{flex:1}
}
@media (prefers-reduced-motion:reduce){*{scroll-behavior:auto!important}}
/* ---- slide styles (from the deck) ---- */
%(CSS)s
</style>
</head>
<body>
<header id="top">
 <h1>Presenter</h1>
 <span class="pchip" id="status" role="status">Starting&hellip;</span>
 <button class="mini" id="timer" type="button" aria-label="Timer: tap to start or pause">0:00</button>
 <button class="mini" id="treset" type="button" aria-label="Reset timer">&#8634;</button>
</header>
<main id="wrap">
 <div id="stagecol" role="region" aria-label="Slide previews">
  <div class="lbl"><b>Now</b><span id="pos">1 of %(N)d</span></div>
  <div class="pv" id="pvNow" aria-hidden="true"><div class="scaler"></div></div>
  <div class="lbl" style="margin-top:10px"><b>Next</b><span id="nextTitle"></span></div>
  <div class="pv small" id="pvNext" aria-hidden="true"><div class="scaler"></div></div>
 </div>
 <div id="notescol" role="region" aria-label="Notes">
  <div role="tablist" aria-label="Notes">
   <button role="tab" id="tabA" aria-selected="true" aria-controls="panelA" type="button">Slide notes</button>
   <button role="tab" id="tabB" aria-selected="false" aria-controls="panelB" type="button">My notes</button>
  </div>
  <div class="panel" id="panelA" role="tabpanel" aria-labelledby="tabA" tabindex="0"></div>
  <div id="panelB" role="tabpanel" aria-labelledby="tabB" hidden style="flex:1;min-height:0;display:none;flex-direction:column">
   <textarea id="mine" aria-label="Your private notes for this slide" placeholder="Type your own notes for this slide. They stay on this phone and are never shown on the big screen." style="flex:1"></textarea>
   <div id="mineNote">Saved on this phone only.</div>
  </div>
 </div>
</main>
<nav id="bar" aria-label="Slide controls">
 <button id="back" type="button" aria-label="Previous slide">&#8592; Back</button>
 <button id="list" type="button" aria-label="Choose a slide" aria-haspopup="dialog">1 / %(N)d</button>
 <button id="fwd" type="button" aria-label="Next slide">Next &#8594;</button>
</nav>
<dialog id="sheet" aria-label="All slides"><h2>Jump to slide</h2><ol id="sl"></ol></dialog>
<div class="sr" id="live" aria-live="polite" aria-atomic="true"></div>
<div id="bank">
%(SLIDES)s
</div>
<script src="config.js"></script>
<script src="sync.js"></script>
<script>
(function(){
var bank=[].slice.call(document.querySelectorAll('#bank section.slide')),N=bank.length,cur=0;
function $(i){return document.getElementById(i);}
var pvNow=$('pvNow'),pvNext=$('pvNext'),statusEl=$('status'),remoteApply=false,synced=false;
function title(el){var h=el.querySelector('h1,h2');return h?h.textContent.replace(/\s+/g,' ').trim():'';}
function noteOf(el){var a=el.querySelector('aside');return a?a.textContent.trim():'';}
var titles=bank.map(title),ids=bank.map(function(b){return b.id;});
function fill(box,idx){
  var sc=box.querySelector('.scaler');sc.textContent='';box.classList.remove('end');
  if(idx>=N){box.classList.add('end');sc.style.display='none';var m=box.querySelector('.endmsg');if(!m){m=document.createElement('div');m.className='endmsg';m.textContent='End of the show';box.appendChild(m);}m.style.display='';return;}
  var m2=box.querySelector('.endmsg');if(m2)m2.style.display='none';sc.style.display='';
  var c=bank[idx].cloneNode(true);c.removeAttribute('id');sc.appendChild(c);fit(box);
}
function fit(box){var sc=box.querySelector('.scaler');if(sc)sc.style.transform='scale('+(box.clientWidth/1920)+')';}
function fitAll(){fit(pvNow);fit(pvNext);}
addEventListener('resize',fitAll);
if(window.ResizeObserver){var ro=new ResizeObserver(fitAll);ro.observe(pvNow);ro.observe(pvNext);}
/* my notes (kept on this phone only) */
var KEY='ltn-bs-mynotes',mine=$('mine'),store={};try{store=JSON.parse(localStorage.getItem(KEY)||'{}')||{};}catch(e){store={};}
var saveT;mine.addEventListener('input',function(){store[ids[cur]]=mine.value;clearTimeout(saveT);saveT=setTimeout(function(){try{localStorage.setItem(KEY,JSON.stringify(store));}catch(e){}$('mineNote').textContent='Saved on this phone only.';},400);$('mineNote').textContent='Saving\u2026';});
function show(i,fromRemote){
  i=Math.max(0,Math.min(N-1,i));cur=i;
  fill(pvNow,i);fill(pvNext,i+1);
  $('pos').textContent=(i+1)+' of '+N;$('list').textContent=(i+1)+' / '+N;
  $('nextTitle').textContent=i+1<N?titles[i+1]:'';
  var n=noteOf(bank[i]);$('panelA').textContent=n||'No notes for this slide.';$('panelA').scrollTop=0;
  mine.value=store[ids[i]]||'';
  $('back').disabled=i===0;$('fwd').disabled=i===N-1;
  $('live').textContent='Slide '+(i+1)+' of '+N+': '+titles[i];
  var cs=document.querySelectorAll('#sl button');cs.forEach(function(b,k){if(k===i)b.setAttribute('aria-current','true');else b.removeAttribute('aria-current');});
  if(!fromRemote&&ds)ds.send({t:'goto',i:cur});
}
function go(d){show(cur+d);if(navigator.vibrate)navigator.vibrate(8);}
$('back').onclick=function(){go(-1)};$('fwd').onclick=function(){go(1)};
/* slide list */
var sl=$('sl');titles.forEach(function(t,k){var li=document.createElement('li'),b=document.createElement('button');b.type='button';
  var n=document.createElement('span');n.className='n';n.textContent=k+1;var tx=document.createElement('span');tx.textContent=t;b.appendChild(n);b.appendChild(tx);
  b.onclick=function(){$('sheet').close();show(k);};li.appendChild(b);sl.appendChild(li);});
$('list').onclick=function(){var d=$('sheet');if(d.showModal)d.showModal();else d.setAttribute('open','');var c=d.querySelector('[aria-current]');if(c)c.scrollIntoView({block:'center'});};
$('sheet').addEventListener('click',function(e){if(e.target===this)this.close();});
/* tabs */
function tab(a){var A=a==='A';$('tabA').setAttribute('aria-selected',A);$('tabB').setAttribute('aria-selected',!A);
  $('panelA').hidden=!A;$('panelB').hidden=A;$('panelB').style.display=A?'none':'flex';if(!A)mine.focus();}
$('tabA').onclick=function(){tab('A')};$('tabB').onclick=function(){tab('B')};
/* swipe on the previews */
var sx=null,sy=null;$('stagecol').addEventListener('touchstart',function(e){var t=e.changedTouches[0];sx=t.clientX;sy=t.clientY;},{passive:true});
$('stagecol').addEventListener('touchend',function(e){if(sx===null)return;var t=e.changedTouches[0],dx=t.clientX-sx,dy=t.clientY-sy;if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.5)go(dx<0?1:-1);sx=null;},{passive:true});
addEventListener('keydown',function(e){if(e.target&&(e.target.tagName==='TEXTAREA'))return;
  if(e.key==='ArrowRight'||e.key===' '||e.key==='PageDown'){go(1);e.preventDefault();}else if(e.key==='ArrowLeft'||e.key==='PageUp'){go(-1);e.preventDefault();}});
/* timer */
var tStart=0,tAcc=0,tRun=false,tb=$('timer');
function fmt(ms){var s=Math.floor(ms/1000),h=Math.floor(s/3600),m=Math.floor(s%%3600/60);s=s%%60;return (h?h+':'+String(m).padStart(2,'0'):m)+':'+String(s).padStart(2,'0');}
function tick(){tb.textContent=fmt(tAcc+(tRun?Date.now()-tStart:0));}
tb.onclick=function(){if(tRun){tAcc+=Date.now()-tStart;tRun=false;}else{tStart=Date.now();tRun=true;}tick();};
$('treset').onclick=function(){tAcc=0;tRun=false;tick();};setInterval(tick,500);
/* keep the screen awake while presenting */
var wl=null;function wake(){if(navigator.wakeLock&&document.visibilityState==='visible'){navigator.wakeLock.request('screen').then(function(l){wl=l;}).catch(function(){});}}
document.addEventListener('visibilitychange',wake);addEventListener('pointerdown',function f(){wake();removeEventListener('pointerdown',f);});wake();
/* sync with the deck */
var q=new URLSearchParams(location.search).get('room'),room=DeckSync.validRoom(q)?q:'';
if(room){try{localStorage.setItem('ltn-bs-room',room);}catch(e){}}else{try{var r2=localStorage.getItem('ltn-bs-room');if(DeckSync.validRoom(r2))room=r2;}catch(e){}}
function setStatus(t,ok){statusEl.textContent=t;statusEl.className='pchip'+(ok?' ok':'');}
var ds=new DeckSync({room:room,onMessage:function(m){
  if(m.t==='goto'||m.t==='state'){if(m.t==='goto'){synced=true;setStatus(room?'Connected':'Linked',true);}show(m.i,true);}
  else if(m.t==='hello'){ds.send({t:'goto',i:cur});}
},onStatus:function(s){if(!synced)setStatus(s==='local'?'No code: same-browser only':s==='norelay'?'Relay not set up':s==='offline'?'Offline, retrying\u2026':'Waiting for the deck\u2026',false);if(s==='online'&&room)ds.send({t:'hello'});}});
ds.connect();
var hi=0;function hello(){if(synced||hi++>40)return;ds.send({t:'hello'});setTimeout(hello,3000);}hello();
var n0=parseInt((location.hash||'').slice(1),10);show(isNaN(n0)?0:n0-1,true);
})();
</script>
</body>
</html>
'''
page = page % dict(TITLE=TITLE, CSS=css, SLIDES='\n'.join(bank), N=N)
open(D + 'presenter.html', 'w', encoding='utf-8', newline='\n').write(page)
print('presenter.html', len(page), 'bytes,', N, 'slides')
