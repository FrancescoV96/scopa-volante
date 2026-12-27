import * as THREE from './lib/three.module.min.js';
import { Water } from './lib/Water.js';
import { mergeGeometries } from './lib/BufferGeometryUtils.js';

const $=i=>document.getElementById(i),V3=THREE.Vector3;
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const KEY='scopa-volante-record';
const LANE=2,SPEED=28,GAP=24,FLY=1.9,FAR=165;          // misure del mondo
let best=0;try{best=+localStorage.getItem(KEY)||0}catch(e){}

/* ---------- stato di gioco ---------- */
let mode='idle',lane=0,px=0,run=0,start=0,stars=0,potions=0,next=0,rows=0,open=[-1,0,1],obs=[],t=0,overAt=0,fall=0,shake=0,intro=1;
const pick=a=>a[Math.random()*a.length|0],R=(a,b)=>a+Math.random()*(b-a);
const pts=()=>Math.floor((run-start)/6)+stars*10+potions*50;

/* ---------- scena ---------- */
const renderer=new THREE.WebGLRenderer({canvas:$('c'),antialias:true,powerPreference:'high-performance'});
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;
let ratio=Math.min(devicePixelRatio||1,1.75);
const scene=new THREE.Scene(),HAZE=new THREE.Color('#38505c');
scene.fog=new THREE.FogExp2(HAZE,.0092);
const camera=new THREE.PerspectiveCamera(60,1,.1,900);
const rig=new THREE.Group();scene.add(rig);              // tutto ciò che accompagna il volo
const MOON=new V3(Math.sin(.15),Math.tan(.27),-Math.cos(.15)).normalize();

/* ---------- texture procedurali ---------- */
const hash=(x,y)=>{const s=Math.sin(x*127.1+y*311.7)*43758.5453;return s-Math.floor(s)};
const noise=(x,y,w)=>{const i=Math.floor(x),j=Math.floor(y),f=x-i,g=y-j,u=f*f*(3-2*f),v=g*g*(3-2*g),m=a=>((a%w)+w)%w;
  return (hash(m(i),m(j))*(1-u)+hash(m(i+1),m(j))*u)*(1-v)+(hash(m(i),m(j+1))*(1-u)+hash(m(i+1),m(j+1))*u)*v};
const fbm=(x,y,w,o=5)=>{let s=0,a=.5;for(let i=0;i<o;i++){s+=a*noise(x,y,w);x*=2;y*=2;w*=2;a*=.5}return s};
function tex(n,m,fn,srgb){const c=document.createElement('canvas');c.width=n;c.height=m;const g=c.getContext('2d'),d=g.createImageData(n,m);
  for(let y=0,k=0;y<m;y++)for(let x=0;x<n;x++,k+=4){const v=fn(x/n,y/m);d.data[k]=v[0];d.data[k+1]=v[1];d.data[k+2]=v[2];d.data[k+3]=v[3]??255}
  g.putImageData(d,0,0);const T=new THREE.CanvasTexture(c);T.wrapS=T.wrapT=THREE.RepeatWrapping;if(srgb)T.colorSpace=THREE.SRGBColorSpace;T.anisotropy=4;return T}
const waveH=(x,y)=>fbm(x*6,y*6,6,5);
const waves=tex(256,256,(x,y)=>{const e=1/256,a=(waveH(x+e,y)-waveH(x-e,y))*9,b=(waveH(x,y+e)-waveH(x,y-e))*9,l=Math.hypot(a,b,1);return[(-a/l*.5+.5)*255,(-b/l*.5+.5)*255,(1/l*.5+.5)*255]});
/* muratura: altezza dei conci, con fughe irregolari */
const block=(x,y)=>{const ry=y*22+(fbm(x*4,y*4,4,2)-.4)*.5,r=Math.floor(ry),fy=ry-r,rx=x*11+(r%2)*.5+hash(r,3)*.4,c=Math.floor(rx),fx=rx-c,wob=fbm(x*30,y*30,30,3)*.3,
  e=Math.min(fx,1-fx)*1.5,h=Math.min(fy,1-fy);return[Math.min(1,Math.max(0,(Math.min(e,h)-wob*.55)*6)),hash(c%11,r)]};
const stoneC=tex(512,512,(x,y)=>{const[j,k]=block(x,y),n=fbm(x*10,y*10,10,6),s=(.62+.38*j)*(.5+.3*k)*(.3+1.35*n),moss=Math.max(0,fbm(x*5+9,y*5,5,5)-.5)*2.2;return[s*(170-70*moss),s*(162-34*moss),s*(150-80*moss)]},1);
const stoneB=tex(512,512,(x,y)=>{const[j]=block(x,y),v=(j*.4+fbm(x*20,y*20,20,6)*.75)*220;return[v,v,v]});
const rockT=tex(256,256,(x,y)=>{const v=(fbm(x*5,y*5,5,7)*.6+Math.abs(fbm(x*8+3,y*8,8,6)-.48)*1.5)*235;return[v,v,v]});
const woodC=tex(128,512,(x,y)=>{const g=fbm(x*14,y*3+fbm(x*4,y*4,4,3)*.8,14,5),k=Math.pow(Math.abs(Math.sin((x*9+g*4)*3.14)),.5),s=.4+.45*k+.35*g;return[s*132,s*84,s*50]},1);
const woodB=tex(128,512,(x,y)=>{const v=fbm(x*22,y*4,22,5)*255;return[v,v,v]});
const puffT=tex(128,128,(x,y)=>{const r=Math.hypot(x-.5,y-.5)*2,n=fbm(x*5,y*5,5,5),a=Math.max(0,Math.min(1,(1-r)*2.5-(1-n)*.8+.05)),l=150+n*105;return[l,l,l,Math.max(0,a*Math.min(1,(1-r)*4))*255]},1);
const glowT=tex(64,64,(x,y)=>{const r=Math.min(1,Math.hypot(x-.5,y-.5)*2),v=Math.pow(1-r,2.6)*255;return[v,v,v]},1);
const flareT=tex(128,128,(x,y)=>{const a=Math.abs(x-.5)*2,b=Math.abs(y-.5)*2,r=Math.min(1,Math.hypot(a,b)),v=Math.pow(1-r,5)+Math.pow(Math.max(0,1-a),3)*Math.exp(-b*55)*.8+Math.pow(Math.max(0,1-b),3)*Math.exp(-a*55)*.8;return[v*255,v*255,v*255]},1);
function pineTex(){const c=document.createElement('canvas');c.width=256;c.height=512;const g=c.getContext('2d');g.lineCap='round';
  g.strokeStyle='#0d110f';g.lineWidth=4;g.beginPath();g.moveTo(128,512);g.lineTo(128,14);g.stroke();
  for(let y=16;y<470;y+=5){const w=(y-6)*.235*(.62+.5*Math.random());for(const m of[-1,1]){const dy=w*(.28+.2*Math.random()),l=22+Math.random()*26;
    g.strokeStyle=`rgb(${l*.8|0},${l*1.15|0},${l|0})`;g.lineWidth=2;g.beginPath();g.moveTo(128,y);g.quadraticCurveTo(128+m*w*.6,y+dy*.4,128+m*w,y+dy);g.stroke();
    g.lineWidth=1.5;for(let i=.12;i<1;i+=.055){const x=128+m*w*i,q=y+dy*i*i*.8+dy*.2*i;g.beginPath();g.moveTo(x,q);g.lineTo(x+m*(3+Math.random()*7),q+7+Math.random()*9);g.stroke()}}}
  const T=new THREE.CanvasTexture(c);T.colorSpace=THREE.SRGBColorSpace;T.anisotropy=4;return T}

/* ---------- cielo: calcolato una volta sola dalla scheda grafica ---------- */
const AZ=1.6,EL0=-.12,EL1=1.25,skyRT=new THREE.WebGLRenderTarget(2048,1024,{type:THREE.HalfFloatType,depthBuffer:false});
{
  const m=new THREE.ShaderMaterial({depthTest:false,uniforms:{haze:{value:HAZE}},vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:`precision highp float;varying vec2 u;uniform vec3 haze;
  float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
  float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  float F(vec2 p){float s=0.,a=.5;for(int i=0;i<7;i++){s+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}
  void main(){
    float az=mix(-${AZ.toFixed(2)},${AZ.toFixed(2)},u.x),el=mix(${EL0.toFixed(2)},${EL1.toFixed(2)},u.y);
    vec2 q=vec2((az-.15)*.93,(el-.27)*1.04);float d=length(q);
    vec3 c=mix(haze*1.05,vec3(.012,.026,.045),smoothstep(-.02,.62,el));
    c+=vec3(.16,.2,.22)*exp(-d*5.)+vec3(.35,.38,.36)*exp(-d*17.);
    vec2 sp=vec2(az,el)*170.;vec2 id=floor(sp);float r=h(id);vec2 o=fract(sp)-.5-.3*(vec2(h(id+7.),h(id+3.))-.5);
    float st=step(.962,r)*smoothstep(.13,.0,length(o))*(.3+2.2*pow(h(id+1.7),6.));
    float R=.058,disc=smoothstep(R,R-.0022,d);
    vec2 mp=q/R;float mare=smoothstep(.42,.66,F(mp*1.5+4.)),fine=F(mp*7.+9.);
    vec3 moon=vec3(1.,.95,.84)*(1.5-.72*mare)*(.72+.5*fine)*(1.-.28*dot(mp,mp));
    vec2 cp=vec2(az*2.3,el*6.5);float w=F(cp*1.1+7.);float cl=F(cp+vec2(w*1.6,w*.5)+2.);
    float dens=smoothstep(.43,.78,cl)*smoothstep(.02,.13,el)*(1.-.35*smoothstep(.6,1.1,el));
    float e2=F(cp+vec2(w*1.6,w*.5)+2.+normalize(vec2(.15-az,(.27-el)*2.)+1e-4)*.16);
    float lit=clamp((cl-e2)*3.2+.35,0.,1.);
    vec3 cc=mix(vec3(.018,.032,.046),vec3(.36,.42,.44),lit*exp(-d*2.2))+vec3(.95,.86,.68)*exp(-d*11.)*(1.-dens*.55)*.7;
    c+=st*vec3(.9,.95,1.)*(1.-disc);c=mix(c,moon,disc);
    c=mix(c,cc,dens*mix(.94,.5,exp(-d*15.)));
    for(int i=0;i<3;i++){float k=float(i),b=.085-.024*k,rid=b*(.45+1.1*F(vec2(az*(3.2+k*1.7)+k*9.,k*5.)))+.012*F(vec2(az*32.,k));
      float mk=smoothstep(rid+.0016,rid-.0006,el);float tx=F(vec2(az*26.+k*3.,el*52.));
      vec3 mc=mix(haze*(1.02-.02*k),haze*(.66-.19*k)*(.72+.55*tx),smoothstep(-.005,rid,el));c=mix(c,mc,mk);}
    c=mix(haze,c,smoothstep(-.03,.012,el));
    gl_FragColor=vec4(c+(h(u*917.)-.5)*.004,1.);}`});
  const s=new THREE.Scene(),q=new THREE.Mesh(new THREE.PlaneGeometry(2,2),m);q.frustumCulled=false;s.add(q);
  renderer.toneMapping=THREE.NoToneMapping;renderer.setRenderTarget(skyRT);renderer.render(s,new THREE.Camera());renderer.setRenderTarget(null);renderer.toneMapping=THREE.ACESFilmicToneMapping;m.dispose();
}
const skyM=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,uniforms:{s:{value:skyRT.texture}},
  vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec3 d;uniform sampler2D s;void main(){vec3 n=normalize(d);float a=atan(n.x,-n.z),e=asin(n.y);
  vec3 c=texture2D(s,vec2(clamp(a/${(AZ*2).toFixed(2)}+.5,.001,.999),clamp((e-(${EL0.toFixed(2)}))/${(EL1-EL0).toFixed(2)},.001,.999))).rgb;
  gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  }`});
const sky=new THREE.Mesh(new THREE.SphereGeometry(600,48,32),skyM);sky.renderOrder=-10;
{ const s=new THREE.Scene();s.add(sky);const p=new THREE.PMREMGenerator(renderer);scene.environment=p.fromScene(s,0,.1,900).texture;scene.environmentIntensity=.9;p.dispose() }
rig.add(sky);

/* ---------- luci ---------- */
const moonL=new THREE.DirectionalLight('#dfe9ee',4.2);moonL.position.copy(MOON).multiplyScalar(60);rig.add(moonL,moonL.target);
const fill=new THREE.DirectionalLight('#ffc48a',1.5);fill.position.set(-9,9,16);rig.add(fill,fill.target);
scene.add(new THREE.HemisphereLight('#8fb0c0','#141d22',.7));

/* dissolvenza degli ostacoli che arrivano addosso alla camera */
const near=m=>{m.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
  { float q=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));if(length(vViewPosition)<mix(6.2,8.2,q))discard; }`)};return m};
const stone=near(new THREE.MeshStandardMaterial({map:stoneC,bumpMap:stoneB,bumpScale:2.6,roughness:.93,side:THREE.DoubleSide}));
const rockM=new THREE.MeshStandardMaterial({map:rockT,color:'#6a7270',bumpMap:rockT,bumpScale:5,roughness:1});
const rockN=near(rockM.clone());
const lampM=near(new THREE.MeshStandardMaterial({color:'#000',emissive:'#ffa548',emissiveIntensity:3.2}));
const addS=(tx,c,o=1)=>new THREE.SpriteMaterial({map:tx,color:c,opacity:o,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,fog:false});
const sprite=(m,s,x=0,y=0,z=0)=>{const p=new THREE.Sprite(m);p.scale.setScalar(s);p.position.set(x,y,z);return p};

/* ---------- acqua ---------- */
const water=new Water(new THREE.PlaneGeometry(900,900),{textureWidth:512,textureHeight:512,waterNormals:waves,sunDirection:MOON,sunColor:'#cfd6cf',waterColor:'#04141a',distortionScale:1.5,fog:true});
water.material.uniforms.size.value=7;water.rotation.x=-Math.PI/2;rig.add(water);

/* ---------- castello lontano ---------- */
{
  const gs=[],wn=[],P=(g,x,y,z)=>{g.translate(x,y,z);gs.push(g.index?g.toNonIndexed():g)};
  const crag=new THREE.CylinderGeometry(13,46,26,72,16,false),a=crag.attributes.position;
  for(let i=0;i<a.count;i++){const x=a.getX(i),y=a.getY(i),z=a.getZ(i),r=Math.hypot(x,z)||1,q=Math.atan2(z,x)*5+20,k=1+(fbm(q,y*.16+9,999,5)-.48)*1.1*(y>12.9?.25:1);a.setXYZ(i,x*k,y+(y>12.9?0:fbm(q*2,y*.3,999,3)*3-1.5),z*k)}
  P(crag,0,8,0);
  const tw=(x,z,r,b,h,c)=>{P(new THREE.CylinderGeometry(r,r*1.12,h,14),x,b+h/2,z);P(new THREE.CylinderGeometry(r*1.22,r,1.5,14),x,b+h,z);P(new THREE.ConeGeometry(r*1.32,c,14),x,b+h+c/2+.7,z);P(new THREE.CylinderGeometry(.06,.1,3,4),x,b+h+c+1.6,z);
    for(let y=b+5;y<b+h-1;y+=3.4)for(const q of[-.55,.35])if(Math.random()>.42)wn.push([x+Math.sin(q)*r,y+R(-.4,.4),z+Math.cos(q)*r+.12])};
  const hall=(x,z,w,h,d,b=18)=>{P(new THREE.BoxGeometry(w,h,d),x,b+h/2,z);const p=new THREE.CylinderGeometry(.01,d*.72,h*.55,4,1);p.rotateY(Math.PI/4);p.scale(w/d,1,1);P(p,x,b+h+h*.27,z);
    for(let i=-w/2+1.4;i<w/2-1;i+=2)if(Math.random()>.25)wn.push([x+i,b+h*.55,z+d/2+.1])};
  hall(-5,2,15,9,8);hall(8,0,13,7,8);hall(1,-6,16,13,7);hall(-15,3,9,5,6,16);
  tw(-13,2,2.3,16,16,8);tw(-2,-3,3.1,18,30,13);tw(4.5,2,2,18,20,9);tw(10,-5,2.5,18,24,10);tw(15.5,3,1.9,16,12,7);tw(-8,-6,1.7,18,24,8);tw(-20,4,1.6,13,9,5);tw(1,4,1.1,24,9,5);
  for(let i=0;i<5;i++){P(new THREE.BoxGeometry(1.8,22,2.4),21+i*7,5-i*.5,3);}P(new THREE.BoxGeometry(40,1.8,3),36,16,3);
  for(const g of gs)for(const k of Object.keys(g.attributes))if(!['position','normal','uv'].includes(k))g.deleteAttribute(k);
  const m=new THREE.MeshStandardMaterial({color:'#39464d',roughness:1,fog:false,envMapIntensity:.4});
  m.onBeforeCompile=s=>{s.uniforms.hz={value:HAZE};s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying float wy;').replace('#include <begin_vertex>','#include <begin_vertex>\nwy=position.y;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying float wy;uniform vec3 hz;').replace('#include <opaque_fragment>','outgoingLight=mix(min(outgoingLight,hz*.62),hz*.93,mix(.8,.16,smoothstep(-2.,24.,wy)));\n#include <opaque_fragment>')};
  const c=new THREE.Group();c.add(new THREE.Mesh(mergeGeometries(gs),m));
  const w=mergeGeometries(wn.map(p=>new THREE.PlaneGeometry(.55,1.15).translate(...p)));
  c.add(new THREE.Mesh(w,new THREE.MeshBasicMaterial({color:new THREE.Color(3.4,1.75,.62),fog:false})));
  const lm=addS(glowT,'#ff9a3c',.16);for(let i=0;i<wn.length;i+=3)c.add(sprite(lm,4.5,wn[i][0],wn[i][1],wn[i][2]+1));
  c.position.set(-24,0,-250);rig.add(c);
}

/* ---------- la scopa ---------- */
const broom=new THREE.Group(),body=new THREE.Group();scene.add(broom);broom.add(body);
{
  const cu=new THREE.CatmullRomCurve3([[0,.03,.75],[.012,.0,.2],[-.02,.03,-.5],[.03,.08,-1.2],[-.005,.1,-1.9],[.012,.17,-2.55]].map(p=>new V3(...p)));
  const h=new THREE.TubeGeometry(cu,90,.056,12),a=h.attributes.position,u=h.attributes.uv,c=new V3();
  for(let i=0;i<a.count;i++){const s=u.getX(i);cu.getPointAt(Math.min(1,s),c);const knot=Math.exp(-(((s-.42)/.018)**2))*.3+Math.exp(-(((s-.71)/.015)**2))*.26,k=1.12-.34*s+knot+(fbm(s*30,u.getY(i)*6,999,3)-.45)*.32;
    a.setXYZ(i,c.x+(a.getX(i)-c.x)*k,c.y+(a.getY(i)-c.y)*k,c.z+(a.getZ(i)-c.z)*k);u.setXY(i,u.getY(i),s*3)}
  h.computeVertexNormals();
  const wood=new THREE.MeshStandardMaterial({map:woodC,bumpMap:woodB,bumpScale:2.2,roughness:.5});body.add(new THREE.Mesh(h,wood));
  const tip=new THREE.Mesh(new THREE.SphereGeometry(.046,12,8),wood);tip.position.copy(cu.getPointAt(1));body.add(tip);
  /* saggina: centinaia di rametti, ognuno con la sua curva e il suo colore */
  const gs=[],col=new THREE.Color();
  for(let i=0;i<560;i++){
    const q=Math.random()*6.283,o=Math.sqrt(Math.random()),L=R(1.15,1.6)*(1-.14*o),dx=Math.cos(q),dy=Math.sin(q),b=.035+.055*o,m=.27*o+R(-.02,.02),e=.17*o+R(-.045,.045),tw=R(-.35,.35),
      ex=Math.cos(q+tw),ey=Math.sin(q+tw),loose=Math.random()<.07?R(.05,.13):0;
    const k=new THREE.CatmullRomCurve3([new V3(dx*b,dy*b,.5),new V3(dx*(b+.02),dy*(b+.02),.68),new V3(dx*m,dy*m,.68+L*.36),new V3(ex*(m*.92+loose),ey*(m*.92+loose),.68+L*.68),new V3(ex*(e+loose*1.6),ey*(e+loose*1.6)+.03,.68+L)]);
    const g=new THREE.TubeGeometry(k,7,R(.0065,.0115),3),p=g.attributes.position,uv=g.attributes.uv,cc=new Float32Array(p.count*3);col.setHSL(R(.07,.105),R(.38,.62),R(.17,.37));
    for(let j=0;j<p.count;j++){const f=(.35+.65*o)*(.75+.45*uv.getX(j));cc[j*3]=col.r*f;cc[j*3+1]=col.g*f;cc[j*3+2]=col.b*f}
    g.setAttribute('color',new THREE.BufferAttribute(cc,3));g.deleteAttribute('uv');gs.push(g)}
  body.add(new THREE.Mesh(mergeGeometries(gs),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.72})));
  /* legature di spago e fascia di rame */
  const cord=[];for(let i=0;i<9;i++){const g=new THREE.TorusGeometry(.098+Math.sin(i*.4)*.012,.0115,6,28);g.rotateX(R(-.07,.07));g.translate(0,.012,.55+i*.021);cord.push(g)}
  body.add(new THREE.Mesh(mergeGeometries(cord),new THREE.MeshStandardMaterial({color:'#8d6f47',roughness:.95})));
  const cop=new THREE.MeshStandardMaterial({color:'#c07a4a',metalness:1,roughness:.28}),band=(z,r,l)=>{const m=new THREE.Mesh(new THREE.CylinderGeometry(r,r*.9,l,28,1),cop);m.rotation.x=Math.PI/2;m.position.set(0,.012,z);body.add(m)};
  band(.49,.092,.07);band(.4,.075,.025);
  body.scale.setScalar(1.12);
}

/* ---------- ostacoli ---------- */
const strip=g=>{const n=g.index?g.toNonIndexed():g;for(const k of Object.keys(n.attributes))if(!['position','normal','uv'].includes(k))n.deleteAttribute(k);return n};
const towers=[0,1,2].map(v=>{
  const H=6.6+v*.7,g=[],s=new THREE.CylinderGeometry(.74,.98,H,40,26,true),a=s.attributes.position;
  for(let i=0;i<a.count;i++){const x=a.getX(i),y=a.getY(i),z=a.getZ(i),q=Math.atan2(z,x),cut=H/2-Math.max(0,Math.sin(q+v*2)*.9+Math.sin(q*3+v)*.35),k=1+(noise(Math.cos(q)*3+9+v,y*1.6+Math.sin(q)*3+9,999)-.5)*.1;a.setXYZ(i,x*k,Math.min(y,cut),z*k)}
  const u=s.attributes.uv;for(let i=0;i<u.count;i++)u.setXY(i,u.getX(i)*1,u.getY(i)*1.35);
  s.computeVertexNormals();s.translate(0,H/2-.5,0);g.push(strip(s));
  for(let i=0;i<10;i++){const q=i*.628,low=Math.sin(q+v*2)*.9+Math.sin(q*3+v)*.35;if(low>.05)continue;const b=new THREE.BoxGeometry(.3,.52,.24);b.rotateY(-q+1.57);b.translate(Math.cos(q)*.72,H-.3,Math.sin(q)*.72);const uu=b.attributes.uv;for(let j=0;j<uu.count;j++)uu.setXY(j,uu.getX(j)*.12+.1*i,uu.getY(j)*.1);g.push(strip(b))}
  const ring=new THREE.CylinderGeometry(.88,.79,.2,40,1);ring.translate(0,H-1.75,0);for(let j=0,uu=ring.attributes.uv;j<uu.count;j++)uu.setY(j,uu.getY(j)*.04);g.push(strip(ring));const rk=[];
  for(let i=0;i<9;i++){const r=new THREE.IcosahedronGeometry(R(.3,.62),3),p=r.attributes.position;for(let j=0;j<p.count;j++){const k=.78+.45*noise(p.getX(j)*4+9,p.getY(j)*4+p.getZ(j)*3+9,999);p.setXYZ(j,p.getX(j)*k,p.getY(j)*k*.7,p.getZ(j)*k)}r.computeVertexNormals();const q=i*.7;r.translate(Math.cos(q)*1.02,.05,Math.sin(q)*1.02);rk.push(strip(r))}
  return{g:mergeGeometries(g),k:mergeGeometries(rk),H}});
const winG=(()=>{const s=new THREE.Shape();s.moveTo(-.11,-.24);s.lineTo(.11,-.24);s.lineTo(.11,.12);s.absarc(0,.12,.11,0,Math.PI);return new THREE.ShapeGeometry(s)})();
const lampG=addS(glowT,'#ff9238',.55);
function tower(){const v=pick(towers),g=new THREE.Group(),m=new THREE.Mesh(v.g,stone);g.add(m,new THREE.Mesh(v.k,rockN));
  const w=new THREE.Mesh(winG,lampM);w.position.set(0,v.H-2.9,.86);g.add(w,sprite(lampG,1.7,0,v.H-2.9,1));g.rotation.z=R(-.045,.045);return g}

const furM=near(new THREE.MeshStandardMaterial({color:'#2a2220',roughness:.85})),memM=near(new THREE.MeshStandardMaterial({color:'#4a302c',roughness:.55,side:THREE.DoubleSide}));
const wingG=(()=>{const s=new THREE.Shape();s.moveTo(0,.1);s.quadraticCurveTo(.25,.34,.52,.3);s.quadraticCurveTo(.85,.28,1.12,-.02);s.quadraticCurveTo(.96,-.06,.88,-.24);s.quadraticCurveTo(.72,-.13,.58,-.32);s.quadraticCurveTo(.42,-.18,.28,-.34);s.quadraticCurveTo(.14,-.2,0,-.16);
  const g=new THREE.ShapeGeometry(s,10),a=g.attributes.position;for(let i=0;i<a.count;i++)a.setZ(i,Math.sin(a.getX(i)*2.6)*.1);
  const b=[strip(g)],bone=(p,r)=>b.push(strip(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map(q=>new V3(q[0],q[1],Math.sin(q[0]*2.6)*.1+.012))),8,r,5)));
  bone([[0,.08],[.26,.29],[.52,.29]],.022);bone([[.52,.29],[.86,.22],[1.12,-.02]],.012);bone([[.52,.29],[.76,.05],[.88,-.23]],.009);bone([[.52,.29],[.57,0],[.58,-.31]],.009);bone([[.52,.29],[.36,0],[.28,-.33]],.009);
  const m=mergeGeometries(b);m.computeVertexNormals();return m})();
const batG=(()=>{const g=[],E=(r,sx,sy,sz,x,y,z)=>{const s=new THREE.SphereGeometry(r,14,10);s.scale(sx,sy,sz);s.translate(x,y,z);g.push(strip(s))};E(.17,.85,1.25,.85,0,-.03,0);E(.115,1,.95,1,0,.22,.07);E(.055,1,.8,1.2,0,.19,.17);
  for(const m of[-1,1]){const c=new THREE.ConeGeometry(.05,.19,8);c.scale(1,1,.5);c.rotateZ(-m*.25);c.translate(m*.075,.37,.05);g.push(strip(c))}return mergeGeometries(g)})();
const eyeM=new THREE.MeshBasicMaterial({color:new THREE.Color(3,1.1,.3)}),eyeG=mergeGeometries([-1,1].map(m=>new THREE.SphereGeometry(.014,6,5).translate(m*.045,.245,.17)));
function bats(){const g=new THREE.Group();g.wings=[];
  for(const[x,y,z,s]of[[0,0,0,1.02],[-.5,.95,-.9,.56],[.55,.75,.5,.5]]){const b=new THREE.Group();b.add(new THREE.Mesh(batG,furM),new THREE.Mesh(eyeG,eyeM));const l=new THREE.Mesh(wingG,memM),r=new THREE.Mesh(wingG,memM);const lp=new THREE.Group();lp.scale.x=-1;lp.add(l);b.add(r,lp);l.position.x=r.position.x=.09;b.position.set(x,y,z);b.scale.setScalar(s);b.rotation.x=.25;g.wings.push([l,r,Math.random()*6,s,b,y]);g.add(b)}return g}

const puffM=[['#93a3ae',.9],['#4d5a64',.97],['#262f37',1]].map(([c,o])=>new THREE.SpriteMaterial({map:puffT,color:c,opacity:o,transparent:true,depthWrite:false}));
function storm(){const g=new THREE.Group();g.puffs=[];
  for(let i=0;i<13;i++){const q=i*2.4,r=.18+.05*i,m=(i<4?puffM[2]:i<9?puffM[1]:puffM[0]).clone();m.rotation=Math.random()*6.28;const p=sprite(m,i>8?R(.95,1.3):R(1.35,1.75),Math.cos(q)*r*1.25,i>8?.28+Math.abs(Math.sin(q))*.3:Math.sin(q)*r*.5-.08,R(-.3,.3));m.userData={o:m.opacity,v:R(-.25,.25)};g.puffs.push(m);g.add(p)}
  g.flash=sprite(addS(glowT,'#a9ccff',0),2.6,0,0,.35);g.add(g.flash);g.ph=Math.random()*3;return g}

/* ---------- cose da raccogliere ---------- */
const gold=new THREE.MeshStandardMaterial({color:'#ffc65c',metalness:1,roughness:.22,emissive:'#ff9d1f',emissiveIntensity:.55});
const starG=(()=>{const s=new THREE.Shape();for(let i=0;i<10;i++){const q=i*.6283+1.5708,r=i%2?.1:.235;s[i?'lineTo':'moveTo'](Math.cos(q)*r,Math.sin(q)*r)}s.closePath();const g=new THREE.ExtrudeGeometry(s,{depth:.03,bevelEnabled:true,bevelSize:.028,bevelThickness:.045,bevelSegments:3});g.translate(0,0,-.015);return g})();
const starF=addS(flareT,'#ffcf7a',.95);
function star(){const g=new THREE.Group();g.spin=new THREE.Mesh(starG,gold);g.add(g.spin,sprite(starF,1.7,0,0,.36));return g}
const L2=p=>p.map(q=>new THREE.Vector2(...q));
const glass=new THREE.MeshStandardMaterial({color:'#cfeee6',transparent:true,opacity:.3,roughness:.05,metalness:.3,envMapIntensity:3,depthWrite:false}),liq=new THREE.MeshStandardMaterial({color:'#0b5a48',emissive:'#1fe0a8',emissiveIntensity:1.5,roughness:.2}),corkM=new THREE.MeshStandardMaterial({color:'#8a6040',roughness:1});
const flaG=new THREE.LatheGeometry(L2([[0,-.27],[.17,-.26],[.25,-.14],[.25,-.02],[.17,.1],[.075,.18],[.07,.32],[.095,.34]]),28),liG=new THREE.LatheGeometry(L2([[0,-.25],[.155,-.24],[.232,-.13],[.232,-.03],[.215,.01],[0,.01]]),28),coG=new THREE.CylinderGeometry(.068,.06,.13,14).translate(0,.37,0);
const potF=addS(glowT,'#2ff0b4',.75);
function potion(){const g=new THREE.Group();g.spin=new THREE.Group();g.spin.add(new THREE.Mesh(liG,liq),new THREE.Mesh(coG,corkM),new THREE.Mesh(flaG,glass));g.spin.rotation.z=.2;g.add(sprite(potF,1.9,0,0,-.1),g.spin);return g}
const MAKE={tower,bat:bats,cloud:storm,star,potion},pool={};
function put(k,x,z){const m=(pool[k]||=[]).pop()||MAKE[k]();m.position.set(x*LANE,k==='tower'?0:FLY,-z);scene.add(m);obs.push({k,x,z,m,p:Math.random()*6})}
const drop=o=>{scene.remove(o.m);pool[o.k].push(o.m)};

/* ---------- rive, nebbia, scintille ---------- */
const pineT=pineTex(),pineM=new THREE.MeshBasicMaterial({map:pineT,alphaTest:.35,side:THREE.DoubleSide,color:'#8fa09c'});
const isles=[...Array(16)].map((_,i)=>{const g=new THREE.Group(),r=new THREE.IcosahedronGeometry(1,4),a=r.attributes.position;
  for(let j=0;j<a.count;j++){const k=.7+.6*fbm(a.getX(j)*2.2+9+i,a.getZ(j)*2.2+a.getY(j)*2+9,999,4);a.setXYZ(j,a.getX(j)*k*5.2,a.getY(j)*k*1.5,a.getZ(j)*k*6.5)}r.computeVertexNormals();g.add(new THREE.Mesh(r,rockM));
  const t=[];for(let n=0;n<7;n++){const h=R(4.5,9.5),x=R(-3.1,3.1),z=R(-4.2,4.2);for(const q of[0,1.57]){const p=new THREE.PlaneGeometry(h*.46,h);p.rotateY(q+n);p.translate(x,h/2+.45,z);t.push(p)}}
  g.add(new THREE.Mesh(mergeGeometries(t),pineM));g.side=i%2?1:-1;g.off=R(11,25);g.position.set(g.side*g.off,0,-i*11-10);scene.add(g);return g});
const mist=[...Array(12)].map((_,i)=>{const m=new THREE.SpriteMaterial({map:puffT,color:'#7d97a1',transparent:true,opacity:0,depthWrite:false,fog:false,rotation:Math.random()*6});const s=new THREE.Sprite(m);s.position.set(R(-22,22),R(.4,2),-i*13-10);s.scale.set(R(20,34),R(5,9),1);m.rotation=0;scene.add(s);return s});
const NP=220,pp=new Float32Array(NP*3),pc=new Float32Array(NP*3),pv=[...Array(NP)].map(()=>({l:0}));let pi=0;
const pg=new THREE.BufferGeometry();pg.setAttribute('position',new THREE.BufferAttribute(pp,3));pg.setAttribute('color',new THREE.BufferAttribute(pc,3));
const sparks=new THREE.Points(pg,new THREE.PointsMaterial({map:glowT,size:.17,vertexColors:true,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,fog:false}));sparks.frustumCulled=false;scene.add(sparks);
function emit(x,y,z,vx,vy,vz,c,l=1,g=3){const i=pi++%NP,p=pv[i];pp.set([x,y,z],i*3);Object.assign(p,{vx,vy,vz,l,d:1/l,g,c})}
function burst(x,y,z,c,n,s=4,g=3){for(let i=0;i<n;i++)emit(x,y,z,R(-s,s),R(-s*.5,s),R(-s,s)-SPEED*.7,c,R(.4,1),g)}
const GOLD=[1.6,1,.35],MINT=[.3,1.6,1.1],DUST=[.75,.72,.65],WET=[.55,.7,.75];

/* ---------- regole ---------- */
function row(z){rows++;const kinds=['tower','bat','cloud'];let free;
  if(rows>6&&Math.random()<.5){const from=open.length===1?open[0]:0;free=[pick([-1,0,1].filter(x=>Math.abs(x-from)<2))]}  // un solo varco, sempre raggiungibile
  else{const b=pick([-1,0,1]);free=[-1,0,1].filter(x=>x!==b)}
  for(const x of[-1,0,1])if(!free.includes(x))put(pick(kinds),x,z);
  open=free;const x=pick(free),r=Math.random();if(r<.1)put('potion',x,z+12);else if(r<.72)for(const d of[8,12,16])put('star',x,z+d)}
function step(dt){
  t+=dt;const fly=mode!=='over';
  if(fly){run+=SPEED*dt;px+=(lane-px)*Math.min(1,dt*13)}else fall+=dt;
  intro+=((mode==='idle'?1:0)-intro)*Math.min(1,dt*3.2);shake=Math.max(0,shake-dt*2);
  if(mode==='play'){
    while(next<run+FAR){row(next);next+=GAP}
    for(const o of obs){const d=o.z-run;if(!o.hit&&Math.abs(d)<.85&&Math.abs(o.x-px)<.5){o.hit=1;const X=o.x*LANE;
      if(o.k==='star'){stars++;burst(X,FLY,-run,GOLD,16)}else if(o.k==='potion'){potions++;burst(X,FLY,-run,MINT,34)}else{burst(X,FLY,-run,DUST,46,5);crash();break}}}
    $('score').textContent=pts()}
  obs=obs.filter(o=>{const ok=o.z>run-10&&!(o.hit&&(o.k==='star'||o.k==='potion'));if(!ok)drop(o);return ok});
  const slow=calm?.25:1;
  for(const o of obs){const m=o.m,far=Math.min(1,Math.max(0,(FAR-(o.z-run))/40)),cl=Math.min(1,Math.max(0,(o.z-run+6.5)/4));
    if(o.k==='bat')for(const[l,r,p,s,b,y]of m.wings){const f=Math.sin(t*13*slow/Math.sqrt(s)+p);l.rotation.y=r.rotation.y=-f*.75;b.position.y=y-f*.07}
    else if(o.k==='cloud'){for(const p of m.puffs){p.rotation+=p.userData.v*dt*slow;p.opacity=p.userData.o*far*cl}const f=(t*.7+m.ph)%2.4;m.flash.material.opacity=calm?.15*cl:cl*far*(f<.08?.95:f>.14&&f<.2?.7:.2)}
    else if(m.spin){m.spin.rotation.y=o.k==='star'?Math.sin(t*2*slow+o.p)*.75:t*2*slow;m.position.y=FLY+(calm?0:Math.sin(t*2.4+o.p)*.09)}}
  for(const g of isles)if(g.position.z>-run+14){g.position.z-=176;g.position.x=g.side*R(11,25)}
  for(const s of mist){if(s.position.z>-run+4){s.position.z-=156;s.position.x=R(-24,24)}const d=-run-s.position.z;s.material.opacity=.13*Math.min(1,Math.max(0,(d-4)/28))*Math.min(1,Math.max(0,(152-d)/30))}
  /* scia di pulviscolo */
  if(fly&&!calm&&Math.random()<dt*26)emit(broom.position.x+R(-.2,.2),broom.position.y+R(-.15,.15),-run+2.1,R(-.3,.3),R(-.1,.4),-SPEED*.55,[.55,.4,.2],R(.35,.8),.4);
  for(let i=0;i<NP;i++){const p=pv[i];if(p.l<=0){pc[i*3]=pc[i*3+1]=pc[i*3+2]=0;continue}p.l-=dt;p.vy-=p.g*dt;pp[i*3]+=p.vx*dt;pp[i*3+1]+=p.vy*dt;pp[i*3+2]+=p.vz*dt;const k=Math.max(0,p.l*p.d);for(let j=0;j<3;j++)pc[i*3+j]=p.c[j]*k}
  pg.attributes.position.needsUpdate=pg.attributes.color.needsUpdate=true;
  /* scopa */
  const w=calm?0:1,dx=lane-px,y0=FLY+w*Math.sin(t*1.9)*.07;
  if(fly){broom.position.set(px*LANE,y0,-run);body.rotation.set(.05+w*Math.sin(t*1.9+1)*.025,-dx*.42,-dx*.75+w*Math.sin(t*1.3)*.05)}
  else{const y=y0-fall*fall*5.5;if(broom.position.y>-1&&y<=-.3&&!broom.wet){broom.wet=1;burst(px*LANE,.1,-run,WET,44,3.2,7)}broom.position.y=Math.max(-3,y);body.rotation.x=.05-fall*1.7;body.rotation.z+=dt*4*w}
  rig.position.z=-run;water.material.uniforms.time.value=t*.55;
}
const A=new V3(),B=new V3(),C=new V3(),E=new V3();let asp=1;
function shoot(){
  const k=intro*intro*(3-2*intro),wide=asp>.9,q=calm?0:t*.12;
  A.set(px*LANE*.4,5.15,8.9);B.set(px*LANE*.3,2.6,-9);                                   // in volo: dietro e dall'alto
  C.set((wide?2.5:1.75)+Math.sin(q)*.3,3.15,wide?5.6:7.2);E.set(wide?.55:.5,wide?2.75:2.95,-3);   // apertura: di tre quarti
  A.lerp(C,k);B.lerp(E,k);const s=calm?0:shake*shake*.35;
  camera.position.set(A.x+R(-s,s),A.y+R(-s,s),A.z-run);camera.lookAt(B.x,B.y,B.z-run);
  if(!calm)camera.rotateZ((lane-px)*-.025);
  renderer.render(scene,camera)}
function size(){const w=innerWidth,h=innerHeight;asp=w/h;renderer.setPixelRatio(ratio);renderer.setSize(w,h,false);camera.aspect=asp;camera.fov=2*Math.atan(Math.min(.86,Math.max(.36/asp,.5)))*57.2958;camera.updateProjectionMatrix()}

/* ---------- schermate ---------- */
function show(a,b,c,d){$('pt').textContent=a;$('ps').textContent=b;$('pd').textContent=c;$('go').textContent=d;$('panel').hidden=false}
function screens(){$('panel').hidden=true;$('intro').hidden=true;$('hud').hidden=false;$('best').textContent=best;$('score').textContent=pts()}
function begin(){obs.forEach(drop);obs=[];lane=0;px=0;start=run;stars=potions=rows=fall=shake=0;next=run+74;open=[-1,0,1];broom.wet=0;body.rotation.set(0,0,0);mode='play';screens()}
function crash(){mode='over';overAt=performance.now();fall=0;shake=1;const p=pts(),rec=p>best;if(rec){best=p;try{localStorage.setItem(KEY,best)}catch(e){}}
  setTimeout(()=>{if(mode!=='over')return;$('best').textContent=best;show(rec?'Nuovo record':'Fine del volo',p,`${stars===1?'1 stella':stars+' stelle'}, ${potions===1?'1 pozione':potions+' pozioni'}.${rec?'':' Record: '+best+'.'}`,'Vola di nuovo')},900)}
function pause(){if(mode==='play'){mode='pause';show('In pausa',pts(),'Fai swipe quando sei pronto.','Riprendi')}}
function act(d){if(mode==='play')lane=Math.max(-1,Math.min(1,lane+d));else if(mode==='pause'){mode='play';screens()}else if(mode==='idle'||performance.now()-overAt>1300)begin()}

let sx=null,sy=0,pid;
addEventListener('pointerdown',e=>{if(e.target.closest('button'))return;sx=e.clientX;sy=e.clientY;pid=e.pointerId});
addEventListener('pointermove',e=>{if(sx===null||e.pointerId!==pid)return;const d=e.clientX-sx;if(Math.abs(d)>24&&Math.abs(d)>Math.abs(e.clientY-sy)){sx=null;act(Math.sign(d))}});
for(const n of['pointerup','pointercancel'])addEventListener(n,()=>sx=null);
document.addEventListener('touchmove',e=>e.preventDefault(),{passive:false});
addEventListener('keydown',e=>{const d={ArrowLeft:-1,ArrowRight:1}[e.key];if(d&&!e.repeat){e.preventDefault();act(d)}});
$('go').addEventListener('click',()=>act(0));
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
addEventListener('resize',size);
$('c').addEventListener('webglcontextlost',e=>{e.preventDefault();pause()});

/* ---------- avvio ---------- */
if(best){$('irec').textContent='Il tuo record: '+best;$('irec').hidden=false}
size();step(.001);
/* prepara ogni oggetto prima della partita, così il primo ostacolo non fa scattare il gioco */
const warm=Object.keys(MAKE).map(k=>{const m=MAKE[k]();m.position.set(0,FLY,-20);scene.add(m);return[k,m]});shoot();
for(const[k,m]of warm){scene.remove(m);(pool[k]||=[]).push(m)}
shoot();$('load').hidden=true;$('intro').hidden=false;
let last=0,acc=0,cnt=0;
renderer.setAnimationLoop(n=>{const raw=(n-last)/1000||0,dt=Math.min(.04,raw);last=n;if(mode!=='pause')step(dt);shoot();
  /* se il telefono fatica, abbassa la risoluzione invece dei fotogrammi */
  if(raw<.2){acc+=raw;if(++cnt===50){if(acc/50>.0225&&ratio>.8){ratio=Math.max(.8,ratio*.8);size()}acc=cnt=0}}});
