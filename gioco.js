/* Partita, comandi e schermate. Lo stile grafico (film o cartone) è una vista intercambiabile. */
import { calm, pick, SPEED, GAP, FAR } from './regole.js?v=8';
const VERS='8';   // da aumentare a ogni pubblicazione, qui, negli import e in index.html
/* se il browser ha in memoria una pagina di un'altra versione, la richiede aggiornata (una volta sola) */
if(document.documentElement.dataset.v!==VERS&&!location.search.includes('v='+VERS)){location.replace(location.pathname+'?v='+VERS);throw new Error('aggiornamento')}
const $=i=>document.getElementById(i),KEYF='scopa-volante-prova-film',KEY='scopa-volante-record',KEYS='scopa-volante-stile';
const mem=(k,v)=>{try{if(v===undefined)return localStorage.getItem(k);localStorage.setItem(k,v)}catch(e){return null}};
/* record separati: nel cartone c'è il volo magico, che nel film non esiste */
const BEST={film:+mem(KEY)||0,cartone:+(mem(KEY+'-cartone')??mem(KEY))||0},LUOGHI=['Lago del tramonto','Baia dorata','Festa delle lanterne'],TAPPA=1500,PIENO=10,DURATA=6;
const S={mode:'idle',lane:0,px:0,run:0,t:0,fall:0,shake:0,intro:1,obs:[],zone:0,magic:0};
let start=0,stars=0,potions=0,smash=0,charge=0,safe=0,next=0,rows=0,open=[-1,0,1],overAt=0;
const pts=()=>Math.floor((S.run-start)/6)+stars*10+potions*50+smash*20;

/* ---------- stili ---------- */
const LOAD={film:()=>import('./film.js?v=8'),cartone:()=>import('./cartone.js?v=8')},BAR={film:'#060d11',cartone:'#5a1c3a'};
let view=null,style=null,busy=false;
/* chiude lo stile in uso e libera la memoria grafica: sui telefoni due scene 3D insieme possono bloccarsi */
function chiudi(){if(!view)return;S.obs.forEach(view.drop);const c=$(style);c.replaceWith(c.cloneNode(false));view.dispose();view=null;style=null}
async function use(name,save){
  if(busy||name===style)return;busy=true;
  if(name==='film')mem(KEYF,'1');   // se il 3D fa chiudere la pagina, al rientro si parte dal cartone
  $('msg').textContent=name==='film'?'Preparo il Film 3D…':'Preparo il Cartone…';$('load').hidden=false;$('intro').classList.add('wait');
  try{
    const m=await LOAD[name]();await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,30)));   // lascia comparire il messaggio
    chiudi();const c=$(name);
    view=m.default(c,S);style=name;records();document.documentElement.dataset.stile=name;
    c.addEventListener('webglcontextlost',e=>{e.preventDefault();if(c.isConnected)persa(name)});
    view.size();S.obs.forEach(view.put);view.frame(.001);
    document.querySelector('meta[name=theme-color]').content=BAR[name];
    for(const b of document.querySelectorAll('[data-usa]'))b.setAttribute('aria-pressed',b.dataset.usa===name);
    $('cambia').textContent=name==='film'?'Passa al Cartone':'Passa al Film 3D';
    if(save)mem(KEYS,name);
    if(name==='film')setTimeout(()=>mem(KEYF,'0'),4000);else mem(KEYF,'0');
  }catch(e){
    console.error(e);if(name!=='film')throw e;
    mem(KEYF,'0');avviso('Il Film 3D non si è avviato: puoi riprovare o giocare in Cartone.');busy=false;if(style!=='cartone')await use('cartone')
  }finally{busy=false;$('load').hidden=true;$('intro').classList.remove('wait')}
}
function avviso(x){$('avviso').textContent=x;$('avviso').hidden=!x}
/* il telefono ha tolto la grafica al gioco: dal film si passa al cartone, dal cartone si ricarica */
async function persa(name){
  if(busy)return;
  if(name==='film'){avviso('Il telefono ha chiuso il Film 3D: puoi riprovare o giocare in Cartone.');home();await use('cartone')}
  else{S.mode='idle';$('panel').hidden=true;$('intro').hidden=true;$('load').hidden=false;guasto()}}
/* cambio chiesto da chi gioca: nuovo stile e ritorno alla schermata iniziale */
async function scegli(name){if(busy)return;avviso('');if(S.mode!=='idle'){home()}await use(name,true)}

/* ---------- regole ---------- */
function put(k,x,z){const o={k,x,z,p:Math.random()*6};view.put(o);S.obs.push(o)}
function row(z){rows++;const kinds=['tower','bat','cloud'];let free;
  if(rows>6&&Math.random()<.5){const from=open.length===1?open[0]:0;free=[pick([-1,0,1].filter(x=>Math.abs(x-from)<2))]}  // un solo varco, sempre raggiungibile
  else{const b=pick([-1,0,1]);free=[-1,0,1].filter(x=>x!==b)}
  for(const x of[-1,0,1])if(!free.includes(x))put(pick(kinds),x,z);
  open=free;const x=pick(free),r=Math.random();if(r<.1)put('potion',x,z+12);else if(r<.72)for(const d of[8,12,16])put('star',x,z+d)}
function step(dt){
  S.t+=dt;if(S.mode!=='over'){S.run+=SPEED*dt;S.px+=(S.lane-S.px)*Math.min(1,dt*13)}else S.fall+=dt;
  S.intro+=((S.mode==='idle'?1:0)-S.intro)*Math.min(1,dt*3.2);S.shake=Math.max(0,S.shake-dt*2);
  if(S.mode==='play'){
    while(next<S.run+FAR){row(next);next+=GAP}
    for(const o of S.obs)if(!o.hit&&Math.abs(o.z-S.run)<.85&&Math.abs(o.x-S.px)<.5){o.hit=1;view.hit(o,S.magic>0||safe>0);
      if(o.k==='star'){stars++;if(style==='cartone'&&S.magic<=0&&++charge>=PIENO){charge=0;S.magic=DURATA;toast('Volo magico!')}}
      else if(o.k==='potion')potions++;else if(S.magic>0||safe>0){smash++;o.gone=1}else{crash();break}}
    if(style==='cartone'){
      if(S.magic>0){S.magic-=dt;if(S.magic<=0){S.magic=0;safe=.5}}else safe=Math.max(0,safe-dt);
      const z=Math.floor((S.run-start)/TAPPA)%3;if(z!==S.zone){S.zone=z;if(S.magic<=0)toast(LUOGHI[z])}
      $('carica').style.transform=`scaleX(${S.magic>0?S.magic/DURATA:charge/PIENO})`;$('barra').classList.toggle('on',S.magic>0)}
    $('score').textContent=pts()}
  S.obs=S.obs.filter(o=>{const ok=o.z>S.run-10&&!(o.hit&&(o.gone||o.k==='star'||o.k==='potion'));if(!ok)view.drop(o);return ok});
}

/* ---------- schermate ---------- */
let tt;function toast(x){const e=$('avvisi');e.textContent=x;e.classList.remove('via');void e.offsetWidth;e.classList.add('via');clearTimeout(tt);tt=setTimeout(()=>e.classList.remove('via'),1900)}
function records(){const b=BEST[style];$('best').textContent=b;$('irec').textContent='Il tuo record: '+b;$('irec').hidden=!b}
function show(a,b,c,d,scelta){$('pt').textContent=a;$('ps').textContent=b;$('pd').textContent=c;$('go').textContent=d;$('cambia').hidden=!scelta;$('panel').hidden=false}
function screens(){$('panel').hidden=true;$('intro').hidden=true;$('hud').hidden=false;$('lens').classList.add('gioco');$('barra').hidden=style!=='cartone';records();$('score').textContent=pts()}
function begin(){S.obs.forEach(view.drop);S.obs=[];S.lane=S.px=S.fall=S.shake=0;start=S.run;stars=potions=rows=smash=charge=safe=0;S.magic=S.zone=0;$('carica').style.transform='scaleX(0)';$('barra').classList.remove('on');next=S.run+74;open=[-1,0,1];view.begin();avviso('');S.mode='play';screens()}
function crash(){S.mode='over';overAt=performance.now();S.fall=0;S.shake=1;const p=pts(),was=BEST[style],rec=p>was;if(rec){BEST[style]=p;mem(style==='film'?KEY:KEY+'-cartone',p)}
  setTimeout(()=>{if(S.mode!=='over')return;records();show(rec?'Nuovo record':'Fine del volo',p,`${stars===1?'1 stella':stars+' stelle'}, ${potions===1?'1 pozione':potions+' pozioni'}${smash?smash===1?', 1 ostacolo sfondato':', '+smash+' ostacoli sfondati':''}.${rec?'':' Record: '+was+'.'}`,'Vola di nuovo',true)},900)}
function azzera(){if(view)S.obs.forEach(view.drop);S.obs=[];S.mode='idle';S.lane=S.px=S.fall=S.shake=S.magic=S.zone=0;S.intro=1}
function home(){azzera();view.begin();$('avvisi').classList.remove('via');
  $('panel').hidden=true;$('hud').hidden=true;$('barra').hidden=true;$('lens').classList.remove('gioco');$('intro').hidden=false;records()}
function pause(){if(S.mode==='play'){S.mode='pause';show('In pausa',pts(),'Fai swipe quando sei pronto.','Riprendi')}}
function act(d){if(!view||busy)return;
  if(S.mode==='play')S.lane=Math.max(-1,Math.min(1,S.lane+d));else if(S.mode==='pause'){S.mode='play';screens()}else if(S.mode==='idle'||performance.now()-overAt>1300)begin()}

/* ---------- comandi ---------- */
let sx=null,sy=0,pid;
addEventListener('pointerdown',e=>{if(e.target.closest('button')||!e.isPrimary)return;sx=e.clientX;sy=e.clientY;pid=e.pointerId});
addEventListener('pointermove',e=>{if(sx===null||zoom()||e.pointerId!==pid)return;const d=e.clientX-sx;if(Math.abs(d)>24&&Math.abs(d)>Math.abs(e.clientY-sy)){sx=null;act(Math.sign(d))}});
for(const n of['pointerup','pointercancel'])addEventListener(n,()=>sx=null);
/* niente zoom per sbaglio: pizzico e doppio tocco sono bloccati. Se però la pagina è già ingrandita,
   i gesti tornano liberi, il gioco va in pausa e un tasto riporta alla vista normale */
const vv=window.visualViewport,zoom=()=>!!vv&&vv.scale>1.02,ferma=e=>{if(!zoom()&&e.cancelable)e.preventDefault()},NP={passive:false};
document.addEventListener('touchmove',ferma,NP);
document.addEventListener('touchstart',e=>{if(e.touches.length>1){sx=null;ferma(e)}},NP);
for(const n of['gesturestart','gesturechange','dblclick'])document.addEventListener(n,ferma,NP);
let tocco=0;document.addEventListener('touchend',e=>{const n=performance.now();if(n-tocco<350&&!e.target.closest('button'))ferma(e);tocco=n},NP);
const metaV=document.querySelector('meta[name=viewport]'),VISTA=metaV.content;
function normale(){metaV.content='width=device-width,initial-scale=1,minimum-scale=1,maximum-scale=1.001,user-scalable=no';setTimeout(()=>{metaV.content=VISTA},120)}
function controllaZoom(){const z=zoom(),b=$('zoom');document.documentElement.classList.toggle('ingrandita',z);b.hidden=!z;if(!z)return;
  pause();const k=1/vv.scale;b.style.transform=`translate(${vv.offsetLeft+vv.width/2}px,${vv.offsetTop+vv.height-20*k}px) scale(${k}) translate(-50%,-100%)`}
let eraZoom=false;
if(vv)for(const n of['resize','scroll'])vv.addEventListener(n,()=>{controllaZoom();if(zoom()&&!eraZoom)setTimeout(normale,350);eraZoom=zoom()});
$('zoom').addEventListener('click',()=>{normale();setTimeout(()=>{if(zoom())location.replace(location.pathname+'?r='+Date.now())},600)});
addEventListener('keydown',e=>{const d={ArrowLeft:-1,ArrowRight:1}[e.key];if(d&&!e.repeat){e.preventDefault();act(d)}});
$('go').addEventListener('click',()=>act(0));
for(const b of document.querySelectorAll('[data-usa]'))b.addEventListener('click',()=>scegli(b.dataset.usa));
$('cambia').addEventListener('click',()=>scegli(style==='film'?'cartone':'film'));
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
addEventListener('resize',()=>{if(view&&!busy){view.size();view.frame(.001)}});
addEventListener('pagehide',()=>mem(KEYF,'0'));   // uscita normale: non è un blocco del 3D

/* ---------- avvio ---------- */
let last=0;
function loop(n){const raw=(n-last)/1000||0,dt=Math.min(.04,raw);last=n;if(!busy){if(S.mode!=='pause')step(dt);view.frame(dt);view.pace?.(raw)}requestAnimationFrame(loop)}
const crollo=mem(KEYF)==='1';
if(crollo)avviso('Il Film 3D si era bloccato: puoi riprovare o giocare in Cartone.');
use(crollo||mem(KEYS)==='cartone'?'cartone':'film').then(()=>{$('intro').hidden=false;requestAnimationFrame(loop)}).catch(e=>{$('load').hidden=false;guasto(e)});
