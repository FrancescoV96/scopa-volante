import * as THREE from './lib/three.module.min.js';
import { mergeGeometries, mergeVertices } from './lib/BufferGeometryUtils.js';
import { calm, pick, R, LANE, SPEED, FLY, FAR } from './regole.js?v=6';

/* Vista "cartone": 3D con ombre a fasce e contorni, sempre a colori caldi. S è la partita, le regole stanno in gioco.js */
export default function cartone(canvas,S){
const V3=THREE.Vector3,T=Math.PI*2;
const C=h=>{const n=parseInt(h.slice(1),16);return new THREE.Vector3((n>>16)/255,(n>>8&255)/255,(n&255)/255)};   // colore così com'è, senza conversioni
const renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
renderer.autoClear=true;let ratio=Math.min(devicePixelRatio||1,2);
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(60,1,.1,900),rig=new THREE.Group();scene.add(rig);

/* ---------- tre momenti della giornata, tutti caldi ---------- */
const ZONES=[
  {top:'#c23a5e',mid:'#f4744a',low:'#ffc76e',fog:'#ffb26a',wf:'#ffbe78',wn:'#c63f5c',sun:'#fff3c4',sh:'#b0506e',star:0},
  {top:'#ef7f45',mid:'#ffae4e',low:'#ffeaa6',fog:'#ffd382',wf:'#ffe09a',wn:'#e8713f',sun:'#fffbe2',sh:'#c8705a',star:0},
  {top:'#4a1c50',mid:'#a92f5e',low:'#ff8a58',fog:'#e76c5c',wf:'#f58560',wn:'#64204f',sun:'#ffdc98',sh:'#8a3a6e',star:1}];
const U={cam:{value:new V3()},time:{value:0},star:{value:0},magic:{value:0}};
for(const k of['top','mid','low','fog','wf','wn','sun','sh'])U[k]={value:C(ZONES[0][k])};
const PAL=ZONES.map(z=>Object.fromEntries(Object.entries(z).map(([k,v])=>[k,typeof v==='string'?C(v):v])));

/* ---------- materiali ---------- */
const BEND='.00075';
const curve=b=>`vec4 w=modelMatrix*vec4(P,1.);${b?`float bz=w.z-cam.z;w.y-=bz*bz*${BEND};`:''}`;
const NEAR=`float q=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));if(dist<mix(6.2,8.2,q))discard;`;
const toon=(o={})=>new THREE.ShaderMaterial({uniforms:U,side:o.side||THREE.FrontSide,
  vertexShader:`attribute vec4 col;uniform vec3 cam;uniform float time;varying vec4 c;varying vec3 n;varying vec3 v;varying float dist;
  void main(){vec3 P=position;${curve(!o.flat)}c=col;n=mat3(modelMatrix)*normal;v=cam-w.xyz;dist=length(v);gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader:`uniform vec3 fog,sh,sun;uniform float magic;varying vec4 c;varying vec3 n;varying vec3 v;varying float dist;
  void main(){${o.near?NEAR:''}vec3 N=normalize(n)*(gl_FrontFacing?1.:-1.),V=normalize(v);float l=dot(N,normalize(vec3(-.45,.8,.5)));
    vec3 k=c.rgb,d=k*mix(sh,vec3(1.),.42);d=mix(d,k,smoothstep(-.03,.03,l));d=mix(d,min(k*1.1+.07,1.),smoothstep(.6,.65,l));
    float rim=smoothstep(.62,.7,1.-dot(N,V))*smoothstep(-.1,.5,N.y+.25);d=mix(d,sun,rim*.38);
    ${o.gloss?'float s=dot(reflect(-V,N),normalize(vec3(-.35,.8,.45)));d=mix(d,vec3(1.,.98,.9),smoothstep(.93,.95,s)*.85);':''}
    ${o.hero?'d=mix(d,vec3(1.,.93,.6),magic*.35);':''}
    d=mix(d,k,c.a);gl_FragColor=vec4(mix(d,fog,${o.flat?'.30':'smoothstep(25.,135.,dist)*.9'}*(1.-.5*c.a)),1.);}`});
const line=(o={})=>new THREE.ShaderMaterial({uniforms:U,side:THREE.BackSide,
  vertexShader:`uniform vec3 cam;varying float dist;void main(){vec3 P=position;${curve(!o.flat)}dist=length(cam-w.xyz);w.xyz+=normalize(mat3(modelMatrix)*normal)*${(o.w||1).toFixed(2)}*(.018+dist*.0016);gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader:`uniform vec3 fog;varying float dist;void main(){${o.near?NEAR:''}gl_FragColor=vec4(mix(vec3(.25,.06,.15),fog,${o.flat?'.42':'smoothstep(20.,120.,dist)*.92'}),1.);}`});
const M={world:toon(),near:toon({near:1}),two:toon({near:1,side:THREE.DoubleSide}),gloss:toon({gloss:1}),hero:toon({gloss:1,hero:1}),far:toon({flat:1})};
const O={world:line(),near:line({near:1}),two:line({near:1}),gloss:line(),hero:line({w:1.15}),far:line({flat:1,w:1.2})};

/* pezzo colorato: sfuma dal basso (b) all'alto (a); glow = si illumina da solo */
function part(g,a,b,glow=0){g=g.index?g.toNonIndexed():g;for(const k of Object.keys(g.attributes))if(k!=='position'&&k!=='normal')g.deleteAttribute(k);
  const p=g.attributes.position,c=new Float32Array(p.count*4),A=C(a),B=b?C(b):A;g.computeBoundingBox();const y0=g.boundingBox.min.y,h=g.boundingBox.max.y-y0||1;
  for(let i=0;i<p.count;i++){const f=(p.getY(i)-y0)/h;c.set([B.x+(A.x-B.x)*f,B.y+(A.y-B.y)*f,B.z+(A.z-B.z)*f,glow],i*4)}
  g.setAttribute('col',new THREE.BufferAttribute(c,4));return g}
/* unisce i pezzi e prepara il guscio per il contorno */
function model(ps,m,noLine=[]){const hull=mergeGeometries(ps.filter(p=>!noLine.includes(p)).map(p=>{const h=new THREE.BufferGeometry();h.setAttribute('position',p.attributes.position.clone());const w=mergeVertices(h,1e-3);w.computeVertexNormals();return w}));
  const g=mergeGeometries(ps);return()=>{const o=new THREE.Group();o.add(new THREE.Mesh(g,M[m]),new THREE.Mesh(hull,O[m]));return o}}
const ball=(r,x=0,y=0,z=0,sx=1,sy=1,sz=1,q=18)=>{const g=new THREE.SphereGeometry(r,q,Math.round(q*.7));g.scale(sx,sy,sz);g.translate(x,y,z);return g};
const lathe=(p,q=24)=>new THREE.LatheGeometry(p.map(a=>new THREE.Vector2(...a)),q);
/* tubo morbido con raggio variabile lungo la curva */
function rope(pts,rad,seg=20,q=8){const cu=new THREE.CatmullRomCurve3(pts.map(p=>new V3(...p))),g=new THREE.TubeGeometry(cu,seg,1,q),a=g.attributes.position,u=g.attributes.uv,c=new V3();
  for(let i=0;i<a.count;i++){const s=Math.min(1,u.getX(i)),r=rad(s);cu.getPointAt(s,c);a.setXYZ(i,c.x+(a.getX(i)-c.x)*r,c.y+(a.getY(i)-c.y)*r,c.z+(a.getZ(i)-c.z)*r)}g.computeVertexNormals();return g}
const box=(w,h,d,x,y,z)=>new THREE.BoxGeometry(w,h,d).translate(x,y,z);

/* ---------- cielo ---------- */
const SUN=new V3(Math.sin(.16),.15,-Math.cos(.16)).normalize();
const sky=new THREE.Mesh(new THREE.SphereGeometry(700,32,24),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:{...U,S:{value:SUN}},
  vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec3 d;uniform vec3 top,mid,low,sun,S;uniform float time,star;
  float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
  void main(){vec3 n=normalize(d);float e=n.y;vec3 c=mix(low,mid,smoothstep(-.06,.26,e));c=mix(c,top,smoothstep(.2,.75,e));
    vec3 r=normalize(cross(S,vec3(0,1,0))),u=cross(r,S);vec2 q=vec2(dot(n,r),dot(n,u));float D=length(q),a=atan(q.y,q.x);
    float ray=smoothstep(.25,.32,abs(fract(a*2.2282+time*.012)-.5));c=mix(c,sun,ray*.16*(1.-smoothstep(.1,.75,D)));
    c=mix(c,sun,.32*smoothstep(.2,.194,D)+.3*smoothstep(.145,.14,D));c=mix(c,sun,smoothstep(.1,.0975,D));
    vec2 g=vec2(atan(n.x,-n.z),e)*34.,id=floor(g);float k=h(id);vec2 o=fract(g)-.5-.5*(vec2(h(id+3.),h(id+8.))-.5);
    c=mix(c,vec3(1.,.93,.75),star*step(.8,k)*smoothstep(.07,.045,abs(o.x)+abs(o.y))*smoothstep(.2,.4,e)*(.6+.4*sin(time*2.+k*90.)));
    gl_FragColor=vec4(c,1.);}`}));sky.renderOrder=-10;rig.add(sky);

/* ---------- lago ---------- */
const lake=new THREE.Mesh(new THREE.PlaneGeometry(360,240,24,90).rotateX(-Math.PI/2).translate(0,0,-95),new THREE.ShaderMaterial({uniforms:U,
  vertexShader:`uniform vec3 cam;varying vec3 p;varying float dist;void main(){vec3 P=position;${curve(1)}p=(modelMatrix*vec4(P,1.)).xyz;dist=cam.z-p.z;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader:`uniform vec3 wf,wn,sun,fog,cam;uniform float time;varying vec3 p;varying float dist;
  float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
  float N(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  void main(){float f=smoothstep(2.,85.,dist);vec3 c=mix(wn,wf,pow(f,.75));vec2 q=vec2(p.x*.32,p.z*.85);
    float a=N(q+vec2(time*.25,0.))*.6+N(q*2.1-vec2(time*.3,3.))*.4,w=.02+.05*f;
    c=mix(c,c*vec3(.86,.78,.86),smoothstep(.36,.36-w,a)*(1.-f*.8));c=mix(c,mix(wf,sun,.45),smoothstep(.68,.68+w,a)*.7*(1.-f*.6)*smoothstep(3.,26.,dist));
    float x=(p.x-cam.x)-dist*.161,g=N(vec2(p.x*.55,p.z*1.7+time*.8));c=mix(c,sun,smoothstep(.5,.54,g+.2-abs(x)/(.9+dist*.13)*.5)*.85*smoothstep(4.,22.,dist));
    gl_FragColor=vec4(mix(c,fog,smoothstep(45.,120.,dist)*.6),1.);}`}));rig.add(lake);

/* ---------- banchi di nuvole all'orizzonte e castello sull'isola volante ---------- */
{
  let k=11;const r=()=>(k=k*16807%2147483647)/2147483647,puffs=[];
  for(const[z,y,a,b,n]of[[-255,-12,'#fff0cf','#ffb27c',26],[-215,-26,'#ffd9ae','#f08a6a',24]])for(let i=0;i<n;i++){const x=(i/(n-1)-.5)*420,s=11+r()*11;puffs.push(part(ball(s,x,y+r()*6,z-r()*10,1.25,1,1,14),a,b));puffs.push(part(ball(s*.62,x+s*.9,y+s*.35,z+4,1.2,1,1,12),a,b))}
  rig.add(new THREE.Mesh(mergeGeometries(puffs),M.far));
  const p=[],st='#ffdcae',sd='#d98f74',ro='#d8443c',rd='#97274a',nl=[];
  const rock=lathe([[0,-26],[3,-22],[5,-16],[10,-11],[12,-6],[19,-2],[20,0]],14),a=rock.attributes.position;for(let i=0;i<a.count;i++){const q=1+.16*Math.sin(Math.atan2(a.getZ(i),a.getX(i))*5+a.getY(i)*.5);a.setX(i,a.getX(i)*q);a.setZ(i,a.getZ(i)*q)}rock.computeVertexNormals();
  p.push(part(rock,'#c4645a','#6e2850'),part(ball(20.4,0,0,0,1,.16,1),'#ffc04e','#e07a3a'));
  const tw=(x,z,r,h,c,b=1)=>{p.push(part(lathe([[r*1.12,0],[r,h*.12],[r*.95,h*.8],[r*1.25,h*.88],[r*1.25,h]],16).translate(x,b,z),st,sd),part(lathe([[r*1.6,-.4],[r*1.2,c*.2],[r*.55,c*.52],[r*.2,c*.8],[0,c]],16).translate(x,b+h,z),ro,rd),part(ball(.6,x,b+h+c,z,1,1,1,8),'#ffd45e'));
    for(let y=.35;y<.8;y+=.22){const w=part(ball(.75,x,b+h*y,z+r*.93,.7,1.25,.4,8),'#fff0a0',null,1);p.push(w);nl.push(w)}};
  p.push(part(box(17,8,9,0,5,0),st,sd),part(new THREE.CylinderGeometry(.1,7.2,6,4,1).rotateY(Math.PI/4).scale(1.75,1,.95).translate(0,12,0),ro,rd));
  for(let i=-2;i<3;i++){const w=part(ball(.8,i*2.8,5.4,4.6,.75,1.3,.4,8),'#fff0a0',null,1);p.push(w);nl.push(w)}
  tw(0,-2,3.3,25,13);tw(-9.5,2,2.6,14,9);tw(9.5,2,2.6,16,10);tw(-5,4,1.7,17,7);tw(5.6,-4,1.9,21,8);tw(-14,-1,1.8,8,6);
  for(const[x,z,s]of[[13,5,2.6],[-13,6,2.4],[16,0,2],[-8,9,2],[7,9,2.2]])p.push(part(ball(s,x,s*1.1+1,z),'#ffa23c','#c8402f'));
  const c=new THREE.Group();c.add(model(p,'far',nl)());for(let i=0;i<7;i++){const b=new THREE.Mesh(part(ball(R(4,7),R(-20,20),R(-13,-8),R(3,9),1.7,.75,1),'#fff2d6','#ffb488'),M.far);c.add(b)}
  c.position.set(-25,12,-190);c.scale.setScalar(1.05);rig.add(c);rig.userData.castle=c;
}

/* ---------- LA SCOPA ---------- */
const broom=new THREE.Group(),body=new THREE.Group();scene.add(broom);broom.add(body);
{
  /* manico: lungo e sinuoso, con la punta che si arriccia appena */
  const wood=[part(rope([[0,.02,.8],[.02,.02,.1],[-.05,.06,-.7],[.06,.08,-1.5],[.01,.16,-2.2],[-.03,.42,-2.62],[-.02,.7,-2.62]],s=>.1-.03*s+.026*Math.exp(-(((s-.3)/.022)**2))+.022*Math.exp(-(((s-.58)/.02)**2)),80,16),'#d9854a','#9a4a28'),
    part(ball(.082,-.02,.71,-2.61,1,1,1,14),'#e89a5c','#b8602f')];
  const nl=[];for(const[x,y,z]of[[.0,.125,-.36],[.045,.165,-1.25]]){const k=part(ball(.045,x,y,z,1,.35,1.5,12),'#7a3420');wood.push(k);nl.push(k)}
  body.add(model(wood,'hero',nl)());
  /* saggina: tre gusci affusolati uno dentro l'altro, a ciocche ordinate con la punta */
  const shell=(n,len,k,ph,c1,c2,dark)=>{
    const SEG=n*10,RINGS=26,pos=[],col=[],idx=[],a=C(c1),b=C(c2),d=C(dark);
    const prof=s=>s<.1?.115+.05*s/.1:.165+.27*Math.sin(Math.min(1,(s-.1)/.5)*Math.PI/2)*(1-.42*Math.max(0,(s-.5)/.5)**1.5);
    for(let r=0;r<=RINGS;r++)for(let q=0;q<=SEG;q++){const s=r/RINGS,t=q/SEG*n,f=t-Math.floor(t),m=1-Math.abs(2*f-1),id=Math.floor(t)%n,       // m: 0 nel solco, 1 al centro della ciocca
        L=len*(1+.07*Math.sin(id*2.7+ph)),tip=s**5,z=.5+L*s-.42*tip*(1-m)**1.1*(.6+.4*s),ang=q/SEG*T+ph+.18*s*s,
        rad=prof(s)*k*(1-.13*(1-m)**2*Math.min(1,s*4))*(1-.16*tip*m);
      pos.push(Math.cos(ang)*rad,Math.sin(ang)*rad*.94,z);
      const base=id%2?a:b,g=Math.max(0,1-m*4.5)*.75*Math.min(1,s*5),h=.86+.22*s;col.push((base.x*(1-g)+d.x*g)*h,(base.y*(1-g)+d.y*g)*h,(base.z*(1-g)+d.z*g)*h,0)}
    for(let r=0;r<RINGS;r++)for(let q=0;q<SEG;q++){const o=r*(SEG+1)+q;idx.push(o,o+1,o+SEG+1,o+1,o+SEG+2,o+SEG+1)}
    /* fondo chiuso verso l'interno */
    const c=pos.length/3;pos.push(0,0,.5+len*.62);col.push(d.x,d.y,d.z,0);const e=RINGS*(SEG+1);for(let q=0;q<SEG;q++)idx.push(e+q,e+q+1,c);
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('col',new THREE.Float32BufferAttribute(col,4));g.setIndex(idx);g.computeVertexNormals();return g.toNonIndexed()};
  body.add(model([shell(13,1.85,1,0,'#ffc94f','#f7ae38','#b8601f')],'hero')(),model([shell(10,2.05,.74,.3,'#ffe08a','#ffc654','#c8702a')],'hero')(),model([shell(6,2.2,.42,.1,'#fff0b0','#ffdc7c','#d88a38')],'hero')());
  /* legature e grande fiocco rosso */
  const rb=[],ring=(z,r,t,c,d)=>rb.push(part(new THREE.TorusGeometry(r,t,12,30).translate(0,0,z),c,d));
  ring(.5,.125,.045,'#ffe07a','#e09a30');ring(.62,.17,.07,'#ff6a4c','#c22a3a');ring(.98,.345,.03,'#ff7a58','#c22a3a');
  for(const m of[-1,1]){const l=rope([[0,0,0],[m*.2,.16,-.05],[m*.46,.2,-.04],[m*.5,.02,.02],[m*.26,-.05,.03],[0,0,0]],()=>.075,30,12);l.translate(0,.3,.6);rb.push(part(l,'#ff7a58','#cf3040'));
    const f=ball(.2,0,0,0,1,.62,.22,14);f.rotateZ(m*.2);f.translate(m*.3,.37,.59);rb.push(part(f,'#c22a3e','#96203a'));
    rb.push(part(rope([[m*.04,.29,.62],[m*.2,.3,.84],[m*.3,.44,1.06],[m*.42,.42,1.3]],s=>.055+.035*s-(s>.97?.07:0),18,10),'#f4553f','#c02a42'))}
  rb.push(part(ball(.115,0,.31,.62,1.1,.95,1,16),'#ff9070','#d8343e'));
  body.add(model(rb,'hero')());
  body.scale.setScalar(1.06);
}

/* ---------- scia ---------- */
const TN=30,TB=['#e0355f','#ff7a3c','#ffc53d','#fff1b8'].map(C),tp=new Float32Array(TN*8*3),tc=new Float32Array(TN*8*4),ti=[];
for(let i=0;i<TN-1;i++)for(let b=0;b<4;b++){const a=i*8+b*2;ti.push(a,a+1,a+8,a+1,a+9,a+8)}
const tg=new THREE.BufferGeometry();tg.setAttribute('position',new THREE.BufferAttribute(tp,3));tg.setAttribute('col',new THREE.BufferAttribute(tc,4));tg.setIndex(ti);
const trail=new THREE.Mesh(tg,new THREE.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,side:THREE.DoubleSide,vertexShader:`attribute vec4 col;uniform vec3 cam;varying vec4 c;void main(){vec3 P=position;${curve(1)}c=col;gl_Position=projectionMatrix*viewMatrix*w;}`,fragmentShader:'varying vec4 c;void main(){gl_FragColor=c;}'}));trail.frustumCulled=false;scene.add(trail);
let hist=[];

/* ---------- ostacoli ---------- */
const towers=[['#e8503f','#9c2648'],['#f08a34','#b8452e'],['#d23a66','#7e2050']].map(([a,b],v)=>{
  const H=4.7+v*.5,p=[],nl=[],add=(g,...c)=>(p.push(part(g,...c)),p[p.length-1]);
  add(lathe([[1.02,-.6],[.86,.5],[.72,H*.5],[.7,H*.82],[.95,H*.9],[.98,H],[.6,H]],22),'#ffe3b6','#d58a70');
  add(lathe([[1.24,-.12],[1.16,.05],[.78,.75],[.42,1.6],[.17,2.35],[0,2.8]],22).translate(0,H,0),a,b);
  add(ball(.12,0,H+2.82,0,1,1,1,10),'#ffd45e');
  for(let i=0;i<9;i++){const q=i*2.4+v,y=.7+i*.42,r=y<H*.5?.86-(y-.5)*.06:.72;const s=ball(.17,0,0,0,1.35,.75,.35,10);s.rotateY(q);s.translate(Math.sin(q)*r,y,Math.cos(q)*r);nl.push(add(s,'#efb98e','#c98068'))}
  for(let i=0;i<8;i++){const q=i/8*T;add(ball(R(.26,.42),Math.cos(q)*1.05,.02,Math.sin(q)*1.05,1.1,.8,1.1,10),'#c06a62','#7a3352')}
  add(ball(.27,0,H*.66,.69,.8,1.3,.35,14),'#8a3a34');nl.push(add(ball(.2,0,H*.66,.76,.8,1.35,.3,14),'#fff3a4','#ffc34a',1));
  add(box(.5,.09,.2,0,H*.66-.36,.76),'#a85a3c');
  for(const x of[-.16,0,.16])add(ball(.085,x,H*.66-.27,.86,1,1,1,8),x?'#ff6a5a':'#ffd45e');
  return model([...p],'near',nl)});
const flagM=(()=>{const s=new THREE.Shape();s.moveTo(0,0);s.quadraticCurveTo(.4,.14,.85,0);s.lineTo(.64,-.2);s.lineTo(.85,-.4);s.quadraticCurveTo(.4,-.26,0,-.4);return model([part(new THREE.ExtrudeGeometry(s,{depth:.03,bevelEnabled:false}),'#ffd45e','#ff9a3c')],'near')})();
function tower(){const v=Math.random()*3|0,g=new THREE.Group();g.add(towers[v]());g.flag=flagM();g.flag.position.set(.02,4.7+v*.5+3.35,0);g.add(g.flag);const pole=poleM();pole.position.y=4.7+v*.5+3;g.add(pole);g.rotation.z=R(-.05,.05);return g}
const poleM=model([part(new THREE.CylinderGeometry(.03,.03,.8,6),'#8a3f22')],'near');

const batB=(()=>{const p=[],nl=[],a=(g,...c)=>(p.push(part(g,...c)),p[p.length-1]);
  a(ball(.42,0,0,0,1,.95,.85),'#a03a78','#5e1c54');a(ball(.27,0,-.12,.2,1,.85,.7),'#f0a08a','#d8707a');
  for(const m of[-1,1]){const e=new THREE.ConeGeometry(.17,.5,14);e.scale(1,1,.55);e.rotateZ(-m*.32);e.translate(m*.24,.48,0);a(e,'#a03a78','#7a2866');const i=new THREE.ConeGeometry(.1,.32,12);i.scale(1,1,.4);i.rotateZ(-m*.32);i.translate(m*.235,.44,.07);nl.push(a(i,'#ff9a8a'));
    nl.push(a(ball(.135,m*.15,.12,.31,1,1.1,.5),'#fffbe8',null,.8),a(ball(.066,m*.13,.11,.375,1,1.1,.5,12),'#3a1026',null,.8),a(ball(.024,m*.13+.03,.14,.41,1,1,.5,8),'#ffffff',null,1));
    const b=ball(.13,0,0,0,1.3,.32,.4,10);b.rotateZ(m*.42);b.translate(m*.15,.275,.31);nl.push(a(b,'#5e1c54'));
    const f=new THREE.ConeGeometry(.04,.12,8);f.rotateX(Math.PI);f.translate(m*.075,-.16,.4);nl.push(a(f,'#ffffff',null,.6));a(ball(.09,m*.14,-.42,.06,1,.8,1.2,10),'#ff9a5a')}
  nl.push(a(ball(.1,0,-.085,.38,1.5,.35,.3,10),'#5e1c40'));return model(p,'near',nl)})();
const batW=(()=>{const s=new THREE.Shape();s.moveTo(0,.12);s.quadraticCurveTo(.3,.55,.72,.42);s.quadraticCurveTo(1.02,.3,1.08,-.12);s.quadraticCurveTo(.92,-.02,.8,-.22);s.quadraticCurveTo(.64,-.06,.5,-.28);s.quadraticCurveTo(.32,-.08,0,-.18);
  return model([part(new THREE.ExtrudeGeometry(s,{depth:.02,bevelEnabled:true,bevelSize:.025,bevelThickness:.025,bevelSegments:2,curveSegments:8}),'#d6508a','#8a2a6a')],'near')})();
function bat(){const g=new THREE.Group(),r=batW(),mir=batWL();g.add(batB(),r,mir);r.position.set(.3,.05,-.05);mir.position.set(-.3,.05,-.05);g.l=mir;g.r=r;return g}
const batWL=(()=>{const s=new THREE.Shape();s.moveTo(0,.12);s.quadraticCurveTo(-.3,.55,-.72,.42);s.quadraticCurveTo(-1.02,.3,-1.08,-.12);s.quadraticCurveTo(-.92,-.02,-.8,-.22);s.quadraticCurveTo(-.64,-.06,-.5,-.28);s.quadraticCurveTo(-.32,-.08,0,-.18);
  return model([part(new THREE.ExtrudeGeometry(s,{depth:.02,bevelEnabled:true,bevelSize:.025,bevelThickness:.025,bevelSegments:2,curveSegments:8}),'#d6508a','#8a2a6a')],'near')})();

const cloudM=(()=>{const p=[],nl=[],a=(g,...c)=>(p.push(part(g,...c)),p[p.length-1]);
  for(const[x,y,r]of[[0,.14,.56],[-.52,-.04,.4],[.54,-.02,.42],[-.26,.36,.36],[.3,.38,.33],[-.22,-.2,.36],[.24,-.2,.36]])a(ball(r,x,y,0,1,1,.8),'#e88a8c','#8e3a68');
  for(const m of[-1,1]){nl.push(a(ball(.125,m*.2,.08,.45,1,1.15,.4),'#fffbe8',null,.8),a(ball(.062,m*.18,.06,.5,1,1.15,.4,10),'#3a1026',null,.8));const b=ball(.15,0,0,0,1.25,.3,.4,10);b.rotateZ(m*.45);b.translate(m*.21,.255,.46);nl.push(a(b,'#5a1c4c'));nl.push(a(ball(.1,m*.42,-.09,.4,1,.6,.3,10),'#ff7a7a'))}
  nl.push(a(rope([[-.12,-.24,.45],[0,-.16,.47],[.12,-.24,.45]],()=>.028,10,6),'#4a1440'));
  return model(p,'near',nl)})();
const boltM=(()=>{const s=new THREE.Shape();[[.06,.3],[-.16,-.04],[-.02,-.04],[-.1,-.36],[.18,.05],[.04,.05],[.16,.3]].forEach((q,i)=>s[i?'lineTo':'moveTo'](...q));return model([part(new THREE.ExtrudeGeometry(s,{depth:.07,bevelEnabled:false}),'#fff3a0','#ffb52e',.8)],'near')})();
function cloud(){const g=new THREE.Group();g.add(cloudM());g.bolts=[-.34,.32].map(x=>{const b=boltM();b.position.set(x,-.72,0);g.add(b);return b});return g}

/* ---------- premi ---------- */
const starM=(()=>{const s=new THREE.Shape();for(let i=0;i<=10;i++){const q=i%10*.6283+1.5708,r=i%2?.2:.34;s[i?'lineTo':'moveTo'](Math.cos(q)*r,Math.sin(q)*r)}return model([part(new THREE.ExtrudeGeometry(s,{depth:.06,bevelEnabled:true,bevelSize:.06,bevelThickness:.09,bevelSegments:4}).translate(0,0,-.03),'#fff08a','#ffb42e',.25)],'gloss')})();
const potM=(()=>{const p=[part(lathe([[0,-.34],[.2,-.32],[.33,-.16],[.33,0],[.2,.16],[.1,.24],[.1,.38],[.15,.4]],22),'#ff9ab0','#e02a62'),part(new THREE.CylinderGeometry(.1,.08,.16,12).translate(0,.46,0),'#d8945a','#a05a32'),part(new THREE.TorusGeometry(.12,.035,8,18).rotateX(Math.PI/2).translate(0,.23,0),'#ffe07a')];
  const nl=[part(ball(.05,-.1,.0,.29,1,1,.5,8),'#ffe6ec',null,1),part(ball(.035,.08,-.12,.31,1,1,.5,8),'#ffe6ec',null,1),part(ball(.03,.02,.06,.29,1,1,.5,8),'#ffe6ec',null,1)];return model([...p,...nl],'gloss',nl)})();
const star=()=>{const g=new THREE.Group();g.spin=starM();g.add(g.spin);return g},potion=()=>{const g=new THREE.Group();g.spin=potM();g.spin.rotation.z=.2;g.add(g.spin);return g};
const MAKE={tower,bat,cloud,star,potion},pool={};
function put(o){const m=(pool[o.k]=pool[o.k]||[]).pop()||MAKE[o.k]();m.position.set(o.x*LANE,o.k==='tower'?0:FLY,-o.z);scene.add(m);o.m=m}
function drop(o){if(!o.m)return;scene.remove(o.m);pool[o.k].push(o.m);o.m=null}

/* ---------- mondo che scorre: isolotti, isole volanti con casette, mongolfiere, pesci, lanterne ---------- */
const AUT=[['#ffb03c','#d85a2c'],['#ff7a45','#b8302f'],['#ffd45e','#e88a30'],['#f0566a','#a02850']];
function tree(p,x,y,z,s){const[a,b]=pick(AUT);p.push(part(new THREE.CylinderGeometry(.13*s,.2*s,1.4*s,8).translate(x,y+.6*s,z),'#a0522e','#6e2c2c'),part(ball(.95*s,x,y+1.9*s,z,1,1.05,1,14),a,b),part(ball(.6*s,x+.6*s,y+1.5*s,z+.2*s,1,1,1,12),a,b),part(ball(.55*s,x-.6*s,y+1.6*s,z+.1*s,1,1,1,12),a,b))}
function house(p,nl,x,y,z,s){p.push(part(box(1.7*s,1.3*s,1.4*s,x,y+.65*s,z),'#fff0d0','#e8b48c'),part(new THREE.CylinderGeometry(.06*s,1.5*s,1.25*s,4,1).rotateY(Math.PI/4).translate(x,y+1.9*s,z),'#e8503f','#a82c46'),part(box(.28*s,.8*s,.28*s,x+.55*s,y+2.2*s,z-.1),'#c8705a'));
  for(const m of[-1,1]){const w=part(ball(.2*s,x+m*.45*s,y+.75*s,z+.71*s,1,1.15,.3,10),'#fff2a0','#ffc44e',1);p.push(w);nl.push(w)}p.push(part(ball(.24*s,x,y+.32*s,z+.7*s,.9,1.5,.3,10),'#9a4a30'))}
const isleK=[0,1,2,3].map(()=>{const p=[],nl=[];p.push(part(ball(4.2,0,-.2,0,1,.26,1.25,20),'#ffc65a','#c8604c'),part(ball(2.4,2.4,-.15,2.2,1.1,.3,1,16),'#ffb550','#c8604c'));for(let i=0;i<4;i++)tree(p,R(-2.6,2.6),.6,R(-3,2.6),R(.9,1.7));return model(p,'world',nl)});
const skyK=[0,1].map(v=>{const p=[],nl=[],r=lathe([[0,-4],[.6,-3.3],[1.3,-2.2],[2.6,-1.2],[3.3,0]],12);p.push(part(r,'#d07a62','#7a3056'),part(ball(3.4,0,0,0,1,.2,1),'#ffc65a','#e88440'));house(p,nl,v?.6:-.5,.5,.3,1);tree(p,v?-1.8:1.7,.5,-.3,.85);tree(p,v?2:-2.1,.4,-1,.65);return model(p,'world',nl)});
const balK=[['#ff6a4c','#fff0c8'],['#ffc23d','#e8405a'],['#f08a34','#ffe6b0']].map(([a,b])=>{const p=[];for(let i=0;i<10;i++){const g=new THREE.SphereGeometry(2,4,16,i/10*T,T/10),q=g.attributes.position;for(let j=0;j<q.count;j++){const y=q.getY(j);if(y<0){const k=1-.45*Math.pow(-y/2,1.6);q.setX(j,q.getX(j)*k);q.setZ(j,q.getZ(j)*k);q.setY(j,y*1.25)}}g.computeVertexNormals();p.push(part(g,i%2?a:b))}
  p.push(part(new THREE.CylinderGeometry(.5,.4,.6,12).translate(0,-3.6,0),'#c87a42','#8a4028'));for(const[x,z]of[[.4,.4],[-.4,.4],[.4,-.4],[-.4,-.4]])p.push(part(rope([[x*1.4,-2.4,z*1.4],[x,-3.3,z]],()=>.03,2,5),'#8a4028'));return model(p,'world')});
const items=[],spawn=(mk,n,span,fx,fy)=>{for(let i=0;i<n;i++){const g=mk(i);g.span=span;g.side=i%2?1:-1;g.fx=fx;g.fy=fy;g.ph=Math.random()*6;g.position.set(g.side*fx(),fy(),-i*span/n-12);g.y0=g.position.y;scene.add(g);items.push(g)}};
spawn(i=>isleK[i%4](),12,168,()=>R(9.5,21),()=>0);
spawn(i=>skyK[i%2](),5,190,()=>R(8,17),()=>R(7,12));
spawn(i=>{const g=balK[i%3]();g.bal=1;g.scale.setScalar(R(.8,1.15));return g},4,220,()=>R(8,24),()=>R(12,20));
const fishK=model([part(ball(.34,0,0,0,.6,.75,1.5,14),'#ff9a4a','#ffe0b0'),part(ball(.26,0,0,.62,.25,1.2,.6,10),'#ff6a4c'),part(ball(.18,0,.27,.05,.25,.9,1,8),'#ff6a4c'),part(ball(.06,.17,.08,-.3,1,1,1,8),'#3a1026'),part(ball(.06,-.17,.08,-.3,1,1,1,8),'#3a1026')],'world');
const fish=[0,1,2].map(i=>{const g=fishK();g.t=-i*1.3;g.visible=false;scene.add(g);return g});
const lanK=(()=>{const a=part(lathe([[.2,-.42],[.36,-.3],[.4,.1],[.3,.42],[0,.46]],14),'#ffb84a','#fff2b0',.9),b=part(new THREE.CylinderGeometry(.22,.22,.07,12).translate(0,-.45,0),'#c8402f');return model([a,b],'world')})();
const lan=[...Array(18)].map((_,i)=>{const g=lanK();g.ph=i*.7;g.position.set((i%2?1:-1)*R(4.5,17),R(3,14),-i*7);g.scale.setScalar(.01);scene.add(g);return g});

/* ---------- coriandoli e scintille ---------- */
const NP=260,pp=new Float32Array(NP*3),pc=new Float32Array(NP*3),ps=new Float32Array(NP*2),pv=[...Array(NP)].map(()=>({l:0}));let pi=0;
const pg=new THREE.BufferGeometry();pg.setAttribute('position',new THREE.BufferAttribute(pp,3));pg.setAttribute('pc',new THREE.BufferAttribute(pc,3));pg.setAttribute('ps',new THREE.BufferAttribute(ps,2));
const PS={value:1};const dots=new THREE.Points(pg,new THREE.ShaderMaterial({uniforms:{PS},transparent:true,depthWrite:false,
  vertexShader:'attribute vec3 pc;attribute vec2 ps;uniform float PS;varying vec3 c;varying float k;void main(){c=pc;k=ps.y;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=ps.x*PS/max(.5,-m.z);}',
  fragmentShader:'varying vec3 c;varying float k;void main(){vec2 p=gl_PointCoord-.5;float a=atan(p.y,p.x)+k*5.,r=length(p),e=k>10.?mix(.19,.47,pow(abs(fract(a*.7958)*2.-1.),1.25)):.3+.12*cos(a*2.);if(r>e)discard;gl_FragColor=vec4(c,1.);}'}));dots.frustumCulled=false;scene.add(dots);
function emit(x,y,z,vx,vy,vz,c,l,s,g=5,st=0){const i=pi++%NP;pp.set([x,y,z],i*3);pc.set([c.x,c.y,c.z],i*3);Object.assign(pv[i],{vx,vy,vz,l,d:1/l,s,g,a:st?12:Math.random()*6})}
const CONF=['#e8405a','#ff8a3c','#ffd23d','#fff3d0','#c8347a'].map(C),GOLD=['#ffe45c','#fff6c8','#ffb42e'].map(C),PINK=['#ff7a9a','#ffd0dc','#e02a62'].map(C),FOAM=['#fff0d8','#ffc08a'].map(C);
function burst(x,y,z,c,n,s,st,sz=.26){for(let i=0;i<n;i++)emit(x,y,z,R(-s,s),R(-s*.3,s),R(-s,s)-SPEED*.75,pick(c),R(.5,1.1),sz*R(.7,1.3),6,st)}
let pop=0;
function hit(o,smash){const X=o.x*LANE,z=-S.run;pop=1;
  if(o.k==='star')burst(X,FLY,z,GOLD,12,3.4,1);else if(o.k==='potion')burst(X,FLY,z,PINK,24,4,1);
  else burst(X,FLY+.5,z-(smash?2:0),CONF,smash?60:46,smash?8:5,0,.34)}

/* ---------- fotogramma ---------- */
const A=new V3(),B=new V3(),K=new V3(),E=new V3();let asp=1,zone=0,mg=0,wet=0,vw=1,vh=1;
function shoot(){
  const i=S.intro,k=i*i*(3-2*i),wide=asp>.9,q=calm?0:S.t*.15;
  A.set(S.px*LANE*.4,5,8.9);B.set(S.px*LANE*.3,2.5,-9);
  K.set((wide?2.7:1.9)+Math.sin(q)*.25,3.9,wide?7.4:7.6+Math.max(0,asp-.5)*22);E.set(wide?.5:.5,wide?2.1:2.3,-3);A.lerp(K,k);B.lerp(E,k);
  const s=calm?0:S.shake*S.shake*.35;camera.position.set(A.x+R(-s,s),A.y+R(-s,s),A.z-S.run);camera.lookAt(B.x,B.y,B.z-S.run);if(!calm)camera.rotateZ((S.lane-S.px)*-.03);
  camera.fov+=((base+(calm?0:mg*7))-camera.fov)*.15;
  const up=k*(asp>.9?.03:Math.max(0,Math.min(.16,(asp-.46)*1.1+.03)));camera.setViewOffset(vw,vh,wide?k*.17*vw:0,up*vh,vw,vh);
  U.cam.value.copy(camera.position);renderer.render(scene,camera)}
let base=60;
function size(){vw=innerWidth;vh=innerHeight;asp=vw/vh;renderer.setPixelRatio(ratio);renderer.setSize(vw,vh,false);camera.aspect=asp;base=2*Math.atan(Math.min(.86,Math.max(.36/asp,.5)))*57.2958;camera.fov=base;camera.updateProjectionMatrix();PS.value=vh*ratio/Math.tan(base/114.6)*.75}
function frame(dt){
  if(S.mode==='pause')return shoot();
  const t=S.t,run=S.run,over=S.mode==='over',slow=calm?.25:1,w=calm?0:1;U.time.value=t*slow;
  /* colori della zona, sfumati */
  const P=PAL[S.zone||0],f=S.mode==='idle'?1:Math.min(1,dt*.9);for(const k of['top','mid','low','fog','wf','wn','sun','sh'])U[k].value.lerp(P[k],f);U.star.value+=(P.star-U.star.value)*f;
  mg+=((S.magic>0?1:0)-mg)*Math.min(1,dt*7);U.magic.value=S.magic>0&&S.magic<1.2?mg*(.5+.5*Math.sin(t*26)):mg;pop=Math.max(0,pop-dt*4);
  for(const o of S.obs){const m=o.m;if(!m)continue;
    if(o.k==='bat'){const a=Math.sin(t*10*slow+o.p);m.r.rotation.y=-a*.65;m.l.rotation.y=a*.65;m.position.y=FLY-a*.12}
    else if(o.k==='cloud'){const a=Math.sin(t*5*slow+o.p)*.05;m.scale.set(1+a,1-a,1);m.position.y=FLY+.15;m.bolts.forEach((b,i)=>{b.visible=Math.sin(t*6*slow+o.p+i*2.6)>-.2;b.position.y=-.72-Math.abs(Math.sin(t*8*slow+i))*.08})}
    else if(o.k==='tower')m.flag.rotation.y=Math.sin(t*4*slow+o.p)*.4;
    else{m.spin.rotation.y=o.k==='star'?Math.sin(t*2.6*slow+o.p)*.6:t*1.6*slow;m.position.y=FLY+w*Math.sin(t*3+o.p)*.1;const s=1+w*Math.sin(t*6+o.p)*.05;m.scale.setScalar(s)}}
  for(const g of items){if(g.position.z>-run+14){g.position.z-=g.span;g.position.x=g.side*g.fx();g.y0=g.fy()}if(g.y0>1)g.position.y=g.y0+w*Math.sin(t*.8+g.ph)*.4;if(g.bal)g.rotation.y=t*.2*slow+g.ph}
  for(const g of fish){g.t+=dt;if(g.t>1.15){g.t=-R(.6,3);g.x=pick([-1,1])*R(4.6,8);g.z=-run-R(30,50);g.visible=false}if(g.t>0&&g.z!==undefined){if(!g.visible){g.visible=true;burst(g.x,.1,g.z,FOAM,7,1.6,0,.2)}const a=g.t/1.15;g.position.set(g.x,Math.sin(a*Math.PI)*2.4-.3,g.z);g.rotation.x=(a-.5)*-2.4}}
  for(const g of lan){const s=U.star.value;g.visible=s>.02;g.scale.setScalar(Math.max(.01,s*2.1));g.position.y+=dt*.35;if(g.position.z>-run+8||g.position.y>19){g.position.z=-run-R(60,125);g.position.y=R(1.5,12);g.position.x=pick([-1,1])*R(4.5,18)}g.rotation.z=Math.sin(t*1.2+g.ph)*.12}
  /* scopa */
  const dx=S.lane-S.px,y0=FLY+w*Math.sin(t*2.2)*.09;
  if(!over){wet=0;const st=Math.min(.22,Math.abs(dx)*.2);broom.position.set(S.px*LANE,y0,-run);broom.scale.set(1+st*.3+pop*.12,1-st*.25+pop*.12,1+st*.35-pop*.06);body.rotation.set(.36-.14*S.intro+w*Math.sin(t*2.2+1)*.04,-dx*.5+w*Math.sin(t*1.1)*.04,-dx*.95+w*Math.sin(t*1.5)*.07)}
  else{const y=y0-S.fall*S.fall*5+S.fall*2.4;broom.scale.setScalar(1);if(y<-.2&&!wet){wet=1;burst(S.px*LANE,.1,-run,FOAM,40,4,0,.36)}broom.position.y=Math.max(-3,y);body.rotation.x=.36-S.fall*2;body.rotation.z+=dt*7*w}
  /* scia: ripercorre le posizioni appena passate */
  if(!over){hist.push([run,S.px]);while(hist.length>90)hist.shift()}
  let j=hist.length-1;for(let i=0;i<TN;i++){const d=2.3+i*.22,rr=run-d;while(j>0&&hist[j][0]>rr)j--;const x=(hist[j]?hist[j][1]:S.px)*LANE,e=i/(TN-1),wd=(.1+.36*mg)*(1-e*.35),y=y0-.55+w*Math.sin(t*9-i*.45)*.07*(.4+mg);
    for(let b=0;b<4;b++)for(let s=0;s<2;s++){const n=(i*8+b*2+s),u=(b+s)/4*2-1;tp[n*3]=x+u*wd;tp[n*3+1]=y;tp[n*3+2]=-run+d;const c=TB[b],a=(1-e)*(over?0:.35+.6*mg)*Math.min(1,i/2);tc[n*4]=c.x;tc[n*4+1]=c.y;tc[n*4+2]=c.z;tc[n*4+3]=a}}
  tg.attributes.position.needsUpdate=tg.attributes.col.needsUpdate=true;
  if(!over&&!calm&&Math.random()<dt*(10+60*mg))emit(broom.position.x+R(-.3,.3),y0+R(-.2,.3),-run+2,R(-.6,.6),R(-.2,1.2),-SPEED*.6,pick(mg>.5?CONF:GOLD),R(.4,.8),R(.12,.24),1,1);
  for(let i=0;i<NP;i++){const p=pv[i];if(p.l<=0){ps[i*2]=0;continue}p.l-=dt;p.vy-=p.g*dt;pp[i*3]+=p.vx*dt;pp[i*3+1]+=p.vy*dt;pp[i*3+2]+=p.vz*dt;const k=Math.max(0,p.l*p.d);ps[i*2]=p.s*Math.min(1,k*2.2);ps[i*2+1]=p.a>10?12+p.l*.4:p.a*.6+p.l*1.5}
  for(const k in pg.attributes)pg.attributes[k].needsUpdate=true;
  rig.position.z=-run;rig.userData.castle.position.y=12+w*Math.sin(t*.5)*1.2;
  shoot();
}
size();
const warm=Object.keys(MAKE).map(k=>{const m=MAKE[k]();m.position.set(0,FLY,-S.run-20);scene.add(m);return[k,m]});frame(.001);
for(const[k,m]of warm){scene.remove(m);(pool[k]=pool[k]||[]).push(m)}
let acc=0,cnt=0;
function pace(raw){if(raw>=.2)return;acc+=raw;if(++cnt===50){if(acc/50>.0225&&ratio>.9){ratio=Math.max(.9,ratio*.8);size()}acc=cnt=0}}
return{frame,size,put,drop,hit,pace,begin(){hist=[];body.rotation.set(0,0,0);wet=0}};
}
