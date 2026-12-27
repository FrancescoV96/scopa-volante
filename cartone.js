import { calm, R, FLY } from './regole.js?v=5';

/* Vista "cartone": tramonto a colori caldi disegnato in 2D. S è la partita, le regole stanno in gioco.js */
export default function cartone(cv,S){
const g=cv.getContext('2d'),T=Math.PI*2,Z0=4;
let W,H,L,hy,D,bg,t=0,travel=0,px=0,fx=[];
const poly=(c,p,f)=>{c.fillStyle=f;c.beginPath();p.forEach((q,i)=>i?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1]));c.closePath();c.fill()};
const disc=(c,x,y,r,f,ry=r,a=0)=>{c.fillStyle=f;c.beginPath();c.ellipse(x,y,r,ry,a,0,T);c.fill()};


/* fondale: disegnato una volta sola */
function backdrop(){
  const r=Math.min(devicePixelRatio||1,2);W=innerWidth;H=innerHeight;cv.width=W*r;cv.height=H*r;g.setTransform(r,0,0,r,0,0);
  L=Math.min(W*.3,H*.2,150);hy=H*.43;D=H*.28/L;
  bg=document.createElement('canvas');bg.width=W*r;bg.height=H*r;const c=bg.getContext('2d');c.scale(r,r);
  let s=c.createLinearGradient(0,0,0,hy);s.addColorStop(0,'#5a1c3a');s.addColorStop(.42,'#b23a3c');s.addColorStop(.75,'#ee7b3f');s.addColorStop(1,'#ffc56b');c.fillStyle=s;c.fillRect(0,0,W,hy+1);
  let k=7;const rnd=()=>(k=k*16807%2147483647)/2147483647;
  for(let i=0;i<50;i++){const y=rnd()*hy*.4;c.globalAlpha=(.25+rnd()*.6)*(1-y/hy*2.2);disc(c,rnd()*W,y,.5+rnd()*1.1,'#ffe9c4')}c.globalAlpha=1;
  const u=Math.min(W,H*.62),mx=W/2+u*.2,my=hy*.72,mr=u*.16;
  let h=c.createRadialGradient(mx,my,mr*.8,mx,my,mr*2.8);h.addColorStop(0,'rgba(255,226,140,.75)');h.addColorStop(1,'rgba(255,200,110,0)');c.fillStyle=h;c.fillRect(0,0,W,hy);
  disc(c,mx,my,mr,'#fff0b8');
  /* nuvole basse a strisce, illuminate da sotto */
  for(const[x,y,w,q]of[[-.36,.3,.2,0],[.34,.42,.24,1],[-.12,.5,.16,0],[.12,.8,.17,1],[-.44,.68,.15,1]]){const X=W/2+x*u*1.1,Y=hy*y,B=w*u;for(const[f,d]of[['#ffd08a',.012],[q?'#d9583f':'#a8323f',0]]){c.fillStyle=f;c.beginPath();c.moveTo(X-B,Y+d*u);c.quadraticCurveTo(X-B*.7,Y-.035*u+d*u,X-B*.35,Y-.022*u+d*u);c.quadraticCurveTo(X-.05*B,Y-.075*u+d*u,X+B*.32,Y-.03*u+d*u);c.quadraticCurveTo(X+B*.75,Y-.045*u+d*u,X+B,Y+d*u);c.quadraticCurveTo(X,Y+.018*u+d*u,X-B,Y+d*u);c.fill()}}
  const hills=(f,a,b,q)=>{c.fillStyle=f;c.beginPath();c.moveTo(0,hy+1);for(let x=0;x<=W+8;x+=8)c.lineTo(x,hy-a-Math.sin(x/b+q)*a*.6-Math.sin(x/b*2.3+q)*a*.25);c.lineTo(W,hy+1);c.fill()};
  hills('#d9643f',u*.075,u*.17,1);hills('#a83c3c',u*.05,u*.11,4);
  /* castello inventato: rupe, ponte, torri storte */
  const e=u*.0027,X=v=>W/2-u*.13+v*e,Y=v=>hy-v*e,dk='#6e2036',sh='#4d142c';
  c.fillStyle=dk;c.beginPath();c.moveTo(X(-120),hy+1);c.quadraticCurveTo(X(-70),Y(8),X(-55),Y(34));c.lineTo(X(58),Y(34));c.quadraticCurveTo(X(74),Y(10),X(130),hy+1);c.fill();
  const tw=(x,w,hh,rf)=>{poly(c,[[X(x),Y(30)],[X(x+w),Y(30)],[X(x+w),Y(hh)],[X(x),Y(hh)]],dk);poly(c,[[X(x+w*.6),Y(30)],[X(x+w),Y(30)],[X(x+w),Y(hh)],[X(x+w*.6),Y(hh)]],sh);
    poly(c,[[X(x-3),Y(hh)],[X(x+w+3),Y(hh)],[X(x+w*.62),Y(hh+rf)]],sh);
    for(let y=44;y<hh-4;y+=17)if(rnd()>.25){c.fillStyle='#ffdf8f';c.fillRect(X(x+w*.28),Y(y+6),2.6*e,6*e)}};
  tw(-50,16,72,30);tw(-34,34,62,14);tw(-6,20,112,44);tw(14,24,70,12);tw(36,13,92,34);tw(48,10,58,20);
  poly(c,[[X(58),Y(44)],[X(150),Y(20)],[X(150),Y(15)],[X(58),Y(36)]],sh);for(let i=0;i<4;i++)c.fillRect(X(74+i*21),Y(36-i*6),3*e,(36-i*6)*e);
  let w=c.createLinearGradient(0,hy,0,H);w.addColorStop(0,'#ffb35c');w.addColorStop(.16,'#d65a3c');w.addColorStop(.5,'#8a2a3f');w.addColorStop(1,'#46142f');c.fillStyle=w;c.fillRect(0,hy,W,H-hy);
  for(let i=0;i<16;i++){const y=hy+4+i*i*(H-hy)/330;c.globalAlpha=.5-i*.028;disc(c,mx+Math.sin(i*2.4)*mr*.3,y,mr*(.75-i*.025),'#ffe39a',1+i*.18)}c.globalAlpha=1;
}
const P=(x,y,z)=>{const s=L*Z0/z;return[W/2+(x-px*.3)*s,hy+y*s,s]};

/* sprite: unità = distanza tra le corsie */
function pine(s,k){for(let i=0;i<4;i++){const y=-i*.55,w=.75-i*.16;poly(g,[[-w*s,y*s],[w*s,y*s],[0,(y-.95)*s]],k?'#7a2434':'#93303a')}}
function tower(s,h){
  poly(g,[[-.36*s,0],[.36*s,0],[.3*s,-h*s],[-.3*s,-h*s]],'#f3cf9b');
  poly(g,[[.06*s,0],[.36*s,0],[.3*s,-h*s],[.06*s,-h*s]],'#c98a63');
  g.fillStyle='#d9a673';for(let i=0;i<7;i++)g.fillRect((-.26+(i*37%30)/100)*s,-(.25+i*h/8)*s,.15*s,.06*s);
  g.fillStyle='#ffe2b4';g.fillRect(-.38*s,-(h+.06)*s,.76*s,.16*s);
  poly(g,[[-.46*s,-h*s-.05*s],[.46*s,-h*s-.05*s],[.05*s,-(h+.95)*s]],'#c8372f');poly(g,[[.08*s,-h*s-.05*s],[.46*s,-h*s-.05*s],[.05*s,-(h+.95)*s]],'#8f2230');
  g.fillStyle='#6b2a2c';g.beginPath();g.arc(-.04*s,-(h-.34)*s,.11*s,Math.PI,0);g.lineTo(.07*s,-(h-.58)*s);g.lineTo(-.15*s,-(h-.58)*s);g.fill();
  g.fillStyle='#ffd45e';g.fillRect(-.11*s,-(h-.32)*s,.14*s,.22*s)}
function bat(s,p){
  const f=Math.sin(t*11+p)*.2;
  for(const m of[-1,1]){g.fillStyle=m<0?'#6a1f4a':'#50153a';g.beginPath();g.moveTo(m*.06*s,-.1*s);g.quadraticCurveTo(m*.3*s,(-.42-f)*s,m*.58*s,(-.2-f)*s);g.quadraticCurveTo(m*.5*s,(0-f*.6)*s,m*.46*s,(.12-f*.6)*s);g.quadraticCurveTo(m*.36*s,0,m*.29*s,.17*s);g.quadraticCurveTo(m*.2*s,.05*s,m*.08*s,.2*s);g.fill()}
  disc(g,0,.03*s,.15*s,'#360d29',.21*s);
  poly(g,[[-.14*s,-.08*s],[-.12*s,-.32*s],[-.01*s,-.16*s]],'#360d29');poly(g,[[.14*s,-.08*s],[.12*s,-.32*s],[.01*s,-.16*s]],'#360d29');
  disc(g,-.06*s,-.05*s,.045*s,'#ffd45e');disc(g,.06*s,-.05*s,.045*s,'#ffd45e');disc(g,-.05*s,-.045*s,.018*s,'#200c1a');disc(g,.05*s,-.045*s,.018*s,'#200c1a');
  poly(g,[[-.05*s,.05*s],[-.015*s,.05*s],[-.03*s,.11*s]],'#fff');poly(g,[[.05*s,.05*s],[.015*s,.05*s],[.03*s,.11*s]],'#fff')}
function cloud(s,p){
  g.strokeStyle='#ffd9a8';g.lineWidth=.025*s;g.lineCap='round';g.beginPath();for(let i=0;i<5;i++){const y=((t*1.6+i*.37+p)%1)*.45+.12;g.moveTo((-.32+i*.16)*s,y*s);g.lineTo((-.35+i*.16)*s,(y+.1)*s)}g.stroke();
  for(const[x,y,r]of[[-.26,.02,.2],[.27,.03,.19],[0,-.1,.28],[-.13,.08,.2],[.14,.08,.2]])disc(g,x*s,y*s,r*s,'#8c3f58');
  for(const[x,y,r]of[[-.29,-.04,.15],[-.05,-.18,.2],[.22,-.02,.13]])disc(g,x*s,y*s,r*s,'#e08f7c');
  g.strokeStyle='#3a0f28';g.lineWidth=.035*s;g.beginPath();g.moveTo(-.17*s,-.08*s);g.lineTo(-.06*s,-.03*s);g.moveTo(.17*s,-.08*s);g.lineTo(.06*s,-.03*s);g.moveTo(-.08*s,.16*s);g.quadraticCurveTo(0,.08*s,.08*s,.16*s);g.stroke();
  disc(g,-.1*s,.03*s,.032*s,'#3a0f28');disc(g,.1*s,.03*s,.032*s,'#3a0f28')}
function star(s,p){
  disc(g,0,0,.3*s,'rgba(255,240,150,.28)');const a=calm?0:Math.sin(t*3+p)*.35;
  const q=(r,f,n)=>{const v=[];for(let i=0;i<10;i++){const b=a-Math.PI/2+i*T/10,k=i%2?r*.48:r;v.push([Math.cos(b)*k*s,Math.sin(b)*k*s+n*s])}poly(g,v,f)};q(.21,'#d9731f',.025);q(.2,'#ffe45c',0)}
function potion(s){
  disc(g,0,.02*s,.32*s,'rgba(255,170,190,.3)');disc(g,0,.06*s,.19*s,'#fff0e2');disc(g,0,.08*s,.155*s,'#e02f5f');disc(g,-.05*s,.02*s,.05*s,'#ff9db0');
  g.fillStyle='#fff0e2';g.fillRect(-.06*s,-.24*s,.12*s,.16*s);g.fillStyle='#a85a2c';g.fillRect(-.075*s,-.31*s,.15*s,.09*s)}
/* la scopa, da sola */
function broom(s){
  s*=1.18;const w=calm?0:Math.sin(t*9)*.018;
  /* manico: si assottiglia allontanandosi */
  const stick=(a,b,f)=>{g.fillStyle=f;g.beginPath();g.moveTo(a*.05*s,.02*s);g.quadraticCurveTo((a*.045-.05)*s,-.42*s,(a*.026+.02)*s,-.92*s);g.lineTo((b*.026+.02)*s,-.92*s);g.quadraticCurveTo((b*.045-.05)*s,-.42*s,b*.05*s,.02*s);g.fill()};
  stick(-1,1,'#a04e24');stick(.15,1,'#6e2e1a');stick(-.75,-.35,'#d9854a');
  disc(g,.02*s,-.92*s,.027*s,'#c06a35',.02*s);
  disc(g,-.022*s,-.36*s,.052*s,'#8a3f1f',.034*s);disc(g,-.03*s,-.365*s,.022*s,'#c06a35',.014*s);
  /* saggina */
  const tuft=(k,f)=>{g.fillStyle=f;g.beginPath();g.moveTo(-.075*s,.03*s);g.bezierCurveTo(-.3*k*s,.14*s,-.31*k*s,.34*s,(-.21*k+w)*s,.58*s);
    for(const[x,y]of[[-.15,.5],[-.1,.62],[-.045,.53],[.01,.65],[.06,.53],[.115,.61],[.155,.5]])g.lineTo((x*k+w)*s,y*s);
    g.lineTo((.21*k+w)*s,.57*s);g.bezierCurveTo(.31*k*s,.34*s,.3*k*s,.14*s,.075*s,.03*s);g.fill()};
  tuft(1.06,'#c9782a');tuft(.96,'#f2b040');
  g.fillStyle='#ffd270';g.beginPath();g.moveTo(-.055*s,.06*s);g.bezierCurveTo(-.2*s,.18*s,-.21*s,.32*s,(-.15+w)*s,.47*s);g.bezierCurveTo(-.13*s,.32*s,-.1*s,.18*s,-.02*s,.06*s);g.fill();
  g.strokeStyle='#b8651f';g.lineWidth=.014*s;g.lineCap='round';g.beginPath();for(const x of[-.7,-.32,.05,.4,.75]){g.moveTo(x*.07*s,.12*s);g.quadraticCurveTo(x*.26*s,.27*s,(x*.17+w)*s,.47*s)}g.stroke();
  /* nastro rosso */
  g.fillStyle='#c8372f';g.beginPath();g.ellipse(0,.045*s,.098*s,.042*s,0,0,T);g.fill();g.fillRect(-.098*s,.01*s,.196*s,.035*s);disc(g,0,.01*s,.098*s,'#e8604c',.034*s);
  stick(-1,1,'#a04e24');stick(.15,1,'#6e2e1a');stick(-.75,-.35,'#d9854a');disc(g,-.022*s,-.36*s,.052*s,'#8a3f1f',.034*s);disc(g,-.03*s,-.365*s,.022*s,'#c06a35',.014*s)}

function burst(x,y,c,n){for(let i=0;i<n;i++){const a=Math.random()*T,v=60+Math.random()*170;fx.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,l:1,c,r:2+Math.random()*3})}}
function hit(o){const[x,y]=P(o.x,D,Z0);if(o.k==='star')burst(x,y,'#ffe45c',10);else if(o.k==='potion')burst(x,y,'#ff9db0',18);else burst(x,y,'#fff0d0',26)}
const menu=document.getElementById('scelta1');let lift=0;
function me(G){
  let[x,y,s]=P(px,D+(calm?0:Math.sin(t*2.6)*.04),Z0);
  /* nella schermata iniziale la scopa sta sopra il selettore, poi scende al suo posto */
  if(S.mode==='idle'){const q=menu.getBoundingClientRect().top;lift=q?Math.max(0,P(0,D,Z0)[1]+.8*s+10-q):0}
  y-=lift*S.intro;const w=P(px,G,Z0),over=S.mode==='over',drop=over?S.fall*S.fall*5*s:0;if(y+drop>H+s)return;
  g.globalAlpha=.35;disc(g,w[0],w[1],.3*s,'#1f0718',.07*s);g.globalAlpha=1;
  g.save();g.translate(x,y+drop);g.rotate((S.lane-px)*.5+(over&&!calm?S.fall*4:0));broom(s);g.restore()}
function frame(dt){
  if(S.mode!=='pause'){for(const f of fx){f.x+=f.vx*dt;f.y+=f.vy*dt;f.vy+=220*dt;f.l-=dt*1.6}fx=fx.filter(f=>f.l>0)}
  t=S.t;px=S.px;travel=S.run/2;
  g.save();if(S.shake&&!calm)g.translate(R(-8,8)*S.shake,R(-8,8)*S.shake);
  g.drawImage(bg,-10,-10,W+20,H+20);
  const G=D+1.25;
  /* riflessi che scorrono: danno velocità e segnano le corsie */
  for(let i=0;i<26;i++){const z=((i*2.7-travel)%70+70)%70+2;for(const m of[-1.5,-.5,.5,1.5]){const[x,y,s]=P(m,G,z);if(y>H+20)continue;g.globalAlpha=Math.min(.5,9/z);disc(g,x,y,.13*s,'#ffc37a',Math.max(.6,.018*s))}}g.globalAlpha=1;
  const list=[];
  for(let i=0;i<22;i++)for(const m of[-1,1])list.push({k:'pine',x:m*(3.4+(i*7%5)*.55),z:((i*4+(m>0?2:0)-travel)%88+88)%88+1.6,p:i});
  for(const o of S.obs){const z=(o.z-S.run)/2+Z0;if(z>1.3)list.push({k:o.k,x:o.x,z,p:o.p})}
  list.push({k:'me',z:Z0});list.sort((a,b)=>b.z-a.z);
  for(const o of list){
    if(o.k==='me'){me(G);continue}
    const low=o.k==='tower'||o.k==='pine',bob=low||calm?0:Math.sin(t*3+o.p)*.05,[x,y,s]=P(o.x,low?G:D+bob,o.z);
    if(x<-s*1.5||x>W+s*1.5)continue;
    g.globalAlpha=Math.max(0,Math.min(1,(84-o.z)/14,o.z<Z0-.6?(o.z-1.3)/2.1:1));
    if(!low){g.save();g.globalAlpha*=.3;const q=P(o.x,G,o.z);disc(g,q[0],q[1],.3*s,'#1f0718',.07*s);g.restore()}
    g.save();g.translate(x,y);
    if(o.k==='pine')pine(s,o.p%2);else if(o.k==='tower')tower(s,2);else if(o.k==='bat')bat(s,o.p);else if(o.k==='cloud')cloud(s,o.p);else if(o.k==='star')star(s,o.p);else potion(s);
    g.restore()}
  g.globalAlpha=1;for(const f of fx){g.globalAlpha=f.l;disc(g,f.x,f.y,f.r,f.c)}g.globalAlpha=1;g.restore();
}
backdrop();
return{frame,size:backdrop,put(){},drop(){},hit,begin(){fx=[]}};
}
