'use strict';
/* ============ Ejder Vadisi · grafik motoru (Three.js) ============ */
const K=1/24;
let GFX='high';try{GFX=localStorage.getItem('ev-gfx3')||(matchMedia('(pointer:coarse)').matches?'mid':'high');}catch(e){}
const Q={high:{dpr:2,shadow:2048,grass:.42,grassR:26,bloom:true,decoShadow:true,dist:62,lights:true},
         mid:{dpr:1.5,shadow:1024,grass:.62,grassR:19,bloom:false,decoShadow:false,dist:46,lights:true},
         low:{dpr:1,shadow:0,grass:0,grassR:0,bloom:false,decoShadow:false,dist:36,lights:false}}[GFX]||{};
const sstep=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
function hAt(x,y){const d=Math.hypot(x-CX,y-CY)/TILE,u=x*K,v=y*K;
  let h=Math.sin(u*.11)*Math.cos(v*.09)*1.4+Math.sin(u*.27+1.3)*Math.sin(v*.23+.7)*.6+Math.sin((u+v)*.05)*1.1+Math.sin(u*.61+v*.43)*.16;
  const w2=sstep(18,23,d)*(1-sstep(30,34,d)),w3=sstep(30,34,d)*(1-sstep(42,46,d)),w4=sstep(42,46,d);
  h=h*(1+.8*w2-.3*w3+.6*w4)+1.6*w2-.8*w3+.6*w4;
  return h*sstep(8.2,11.5,d);}
/* --- gürültü --- */
function vn3(x,y,z){const ix=Math.floor(x),iy=Math.floor(y),iz=Math.floor(z),fx=x-ix,fy=y-iy,fz=z-iz;const s=t=>t*t*(3-2*t);const ux=s(fx),uy=s(fy),uz=s(fz);
  const h=(a,b,c)=>hash(a*31+c*17,b*57+c*13);const l=(a,b,t)=>a+(b-a)*t;
  return l(l(l(h(ix,iy,iz),h(ix+1,iy,iz),ux),l(h(ix,iy+1,iz),h(ix+1,iy+1,iz),ux),uy),l(l(h(ix,iy,iz+1),h(ix+1,iy,iz+1),ux),l(h(ix,iy+1,iz+1),h(ix+1,iy+1,iz+1),ux),uy),uz);}
function fbm2(x,y,o=4){let a=0,f=1,w=.5,n=0;for(let i=0;i<o;i++){a+=vn3(x*f,y*f,i*7.1)*w;n+=w;f*=2;w*=.5;}return a/n;}
/* --- prosedürel dokular --- */
function canvasTex(size,draw,srgb=true,rep=1){const c=document.createElement('canvas');c.width=c.height=size;const g=c.getContext('2d');draw(g,size);
  const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rep,rep);if(srgb)t.encoding=THREE.sRGBEncoding;t.anisotropy=4;return t;}
function noiseImg(g,S,fn){const im=g.createImageData(S,S);for(let y=0;y<S;y++)for(let x=0;x<S;x++){const[r,gg,b,a]=fn(x,y);const i=(y*S+x)*4;im.data[i]=r;im.data[i+1]=gg;im.data[i+2]=b;im.data[i+3]=a??255;}g.putImageData(im,0,0);}
function tileNoise(x,y,S,sc,o){const u=x/S,v=y/S;// dikişsiz döşeme
  const a=fbm2(u*sc,v*sc,o),b=fbm2((u-1)*sc,v*sc,o),c=fbm2(u*sc,(v-1)*sc,o),d=fbm2((u-1)*sc,(v-1)*sc,o);return(a*(1-u)+b*u)*(1-v)+(c*(1-u)+d*u)*v;}
function normalFromHeight(H,S,str){const c=document.createElement('canvas');c.width=c.height=S;const g=c.getContext('2d');const im=g.createImageData(S,S);
  for(let y=0;y<S;y++)for(let x=0;x<S;x++){const hL=H[y*S+((x-1+S)%S)],hR=H[y*S+((x+1)%S)],hU=H[((y-1+S)%S)*S+x],hD=H[((y+1)%S)*S+x];
    let nx=(hL-hR)*str,ny=(hU-hD)*str,nz=1;const l=Math.hypot(nx,ny,nz);const i=(y*S+x)*4;im.data[i]=(nx/l*.5+.5)*255;im.data[i+1]=(ny/l*.5+.5)*255;im.data[i+2]=(nz/l*.5+.5)*255;im.data[i+3]=255;}
  g.putImageData(im,0,0);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;return t;}
const TEX={};
function buildTextures(){
  const S=256;
  // arazi detay + normal
  const H=new Float32Array(S*S);
  TEX.ground=canvasTex(S,(g)=>noiseImg(g,S,(x,y)=>{const n=tileNoise(x,y,S,8,5),gr=hash(x*3,y*7);H[y*S+x]=n+gr*.08;const v=200+n*55-gr*18;return[v,v,v];}));
  TEX.groundN=normalFromHeight(H,S,6);
  // kaya
  const H2=new Float32Array(S*S);
  TEX.rock=canvasTex(S,(g)=>noiseImg(g,S,(x,y)=>{const n=tileNoise(x,y,S,6,5),c=Math.abs(tileNoise(x,y,S,14,3)-.5)<.03?.6:1;H2[y*S+x]=n*c;const v=(150+n*100)*c;return[v,v*.97,v*.93];}));
  TEX.rockN=normalFromHeight(H2,S,9);
  // ağaç kabuğu
  TEX.bark=canvasTex(128,(g)=>noiseImg(g,128,(x,y)=>{const n=fbm2(x/128*4,y/128*24,4);const v=70+n*90;return[v,v*.78,v*.6];}));
  // ahşap
  TEX.wood=canvasTex(128,(g)=>noiseImg(g,128,(x,y)=>{const n=fbm2(x/128*30,y/128*3,3),pl=(y%32<2)?.55:1;const v=(120+n*90)*pl;return[v,v*.72,v*.48];}));
  // sıva
  TEX.plaster=canvasTex(128,(g)=>noiseImg(g,128,(x,y)=>{const n=fbm2(x/128*6,y/128*6,4);const v=215+n*35;return[v,v*.96,v*.9];}));
  // kiremit
  const H3=new Float32Array(S*S);
  TEX.roof=canvasTex(S,(g)=>noiseImg(g,S,(x,y)=>{const col=(x%32)/32,row=(y%24)/24;const curve=Math.sin(col*Math.PI);const h=curve*.8+(row<.15?-.5:0);H3[y*S+x]=h;const v=.55+curve*.45-(row<.12?.25:0);return[255*v,255*v,255*v];}),true,1);
  TEX.roofN=normalFromHeight(H3,S,3);
  // taş döşeme
  const H4=new Float32Array(S*S);
  TEX.flag=canvasTex(S,(g)=>noiseImg(g,S,(x,y)=>{const bx=Math.floor((x+(Math.floor(y/64)%2)*32)/64),by=Math.floor(y/64);const gx=(x+(Math.floor(y/64)%2)*32)%64,gy=y%64;
    const edge=gx<3||gy<3;const n=tileNoise(x,y,S,10,3),t=hash(bx,by)*.25;H4[y*S+x]=edge?0:.6+n*.4;const v=edge?90:150+n*60+t*60;return[v,v*.96,v*.9];}));
  TEX.flagN=normalFromHeight(H4,S,4);
  // bambu
  TEX.bamboo=canvasTex(64,(g)=>noiseImg(g,64,(x,y)=>{const node=(y%64)<3;const n=fbm2(x/64*8,y/64*2,2);const v=node?.6:.85+n*.2;return[120*v,170*v,70*v];}));
  // yaprak kartı (alfa)
  TEX.leaf=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');
    for(let i=0;i<26;i++){const x=rand(14,114),y=rand(14,114),a=rand(0,6.28),l=rand(18,30);g.save();g.translate(x,y);g.rotate(a);
      const gr=g.createLinearGradient(0,-l/2,0,l/2);gr.addColorStop(0,'#7ec85a');gr.addColorStop(1,'#3a7a2a');g.fillStyle=gr;g.beginPath();g.ellipse(0,0,l*.16,l/2,0,0,6.283);g.fill();g.restore();}
    const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;return t;})();
  // yaprak örtüsü (ağaç tepeleri, çalılar)
  {const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d');g.fillStyle='#8a8a8a';g.fillRect(0,0,256,256);
    for(let i=0;i<1400;i++){const x=Math.random()*256,y=Math.random()*256,a=Math.random()*6.28,l=rand(6,13),v=Math.round(rand(120,255));
      for(const ox of[-256,0,256])for(const oy of[-256,0,256]){if(x+ox<-15||x+ox>271||y+oy<-15||y+oy>271)continue;g.save();g.translate(x+ox,y+oy);g.rotate(a);g.fillStyle=`rgb(${v},${v},${v})`;g.beginPath();g.ellipse(0,0,l*.35,l,0,0,6.283);g.fill();g.restore();}}
    const d=g.getImageData(0,0,256,256).data,H=new Float32Array(256*256);for(let i=0;i<H.length;i++)H[i]=d[i*4]/255;
    TEX.foliage=new THREE.CanvasTexture(c);TEX.foliage.encoding=THREE.sRGBEncoding;TEX.foliage.wrapS=TEX.foliage.wrapT=THREE.RepeatWrapping;TEX.foliage.repeat.set(4,4);
    TEX.foliageN=normalFromHeight(H,256,3);TEX.foliageN.repeat.set(4,4);}
  // yumuşak parıltı
  TEX.glow=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d');const gr=g.createRadialGradient(32,32,0,32,32,32);
    gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(.25,'rgba(255,255,255,.6)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,64,64);return new THREE.CanvasTexture(c);})();
  // lav çatlakları
  TEX.lava=canvasTex(S,(g)=>noiseImg(g,S,(x,y)=>{const n=Math.abs(tileNoise(x,y,S,6,4)-.5);const c=n<.04?1-n/.04:0;return[255*c,120*c,20*c];}));
  // su normali
  const H5=new Float32Array(S*S);for(let y=0;y<S;y++)for(let x=0;x<S;x++)H5[y*S+x]=tileNoise(x,y,S,6,4);TEX.waterN=normalFromHeight(H5,S,5);
  // kumaş
  const H6=new Float32Array(128*128);for(let y=0;y<128;y++)for(let x=0;x<128;x++)H6[y*128+x]=((x%4<2)^(y%4<2)?.6:.4)+hash(x,y)*.2;TEX.clothN=normalFromHeight(H6,128,2);
  TEX.clothN.repeat.set(4,4);
}
/* --- malzeme önbelleği --- */
/* --- kamera ile oyuncu arasındaki bitki örtüsünü seyrelt --- */
const OCC={p:{value:null},c:{value:null}};
function occl(mat){mat.onBeforeCompile=s=>{s.uniforms.uOP=OCC.p;s.uniforms.uOC=OCC.c;
  s.vertexShader='varying vec3 vOW;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nvec4 owp=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nowp=instanceMatrix*owp;\n#endif\nvOW=(modelMatrix*owp).xyz;');
  s.fragmentShader='uniform vec3 uOP;uniform vec3 uOC;varying vec3 vOW;\n'+s.fragmentShader.replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
    vec3 oab=uOC-uOP;float ot=clamp(dot(vOW-uOP,oab)/dot(oab,oab),0.,1.);float od=length(vOW-(uOP+oab*ot));
    if(ot>.06&&od<2.8){float th=smoothstep(1.4,2.8,od);if(fract(sin(dot(floor(gl_FragCoord.xy),vec2(12.9898,78.233)))*43758.5453)>th)discard;}`);};
  mat.customProgramCacheKey=()=>'occ';return mat;}
const MC={};
function M(c,o){const k='S'+c+(o?JSON.stringify(o,(k,v)=>v&&v.isTexture?v.uuid:v):'');return MC[k]||(MC[k]=new THREE.MeshStandardMaterial(Object.assign({color:c,roughness:.8,metalness:0},o)));}
function MB(c,o){const k='B'+c+(o?JSON.stringify(o):'');return MC[k]||(MC[k]=new THREE.MeshBasicMaterial(Object.assign({color:c},o)));}
const MET=c=>M(c,{metalness:.85,roughness:.32});
const CLOTH=c=>M(c,{roughness:.9,normalMap:TEX.clothN});
let GS,GSs,GB,GC,GCT,GCo,GO,GD,GT,GR,GCi,GTH,GWING,GEDGE,GCOIN,GCAP,GSLASH,GHALF;
function initGeo(){GS=new THREE.SphereGeometry(1,18,14);GSs=new THREE.SphereGeometry(1,10,8);GB=new THREE.BoxGeometry(1,1,1);GC=new THREE.CylinderGeometry(1,1,1,12);GCT=new THREE.CylinderGeometry(.62,1,1,14);
  GCo=new THREE.ConeGeometry(1,1,12);GO=new THREE.OctahedronGeometry(1,0);GD=new THREE.DodecahedronGeometry(1,0);GT=new THREE.TorusGeometry(1,.06,8,40);
  GR=new THREE.RingGeometry(.86,1,48);GR.rotateX(-Math.PI/2);GCi=new THREE.CircleGeometry(1,48);GCi.rotateX(-Math.PI/2);GTH=new THREE.TorusGeometry(.55,.035,6,20,Math.PI);
  GEDGE=new THREE.EdgesGeometry(GO);GCOIN=new THREE.CylinderGeometry(1,1,.3,16);GCAP=new THREE.CapsuleGeometry(1,1,4,10);GHALF=new THREE.SphereGeometry(1,14,8,0,Math.PI*2,0,Math.PI/2);
  GSLASH=new THREE.RingGeometry(1.05,1.4,28,1,-1.1,2.2);GSLASH.rotateX(-Math.PI/2);
  GWING=new THREE.BufferGeometry();GWING.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,3.4,.7,-.4,2.8,0,-2.1, 0,0,0,2.8,0,-2.1,1.1,-.1,-1.7, 0,0,0,1.1,-.1,-1.7,.3,-.05,-1.2],3));GWING.computeVertexNormals();}
function A(par,geo,mat,p,s,r,noShadow){const m=new THREE.Mesh(geo,mat);m.position.set(p[0],p[1],p[2]);if(s)m.scale.set(s[0],s[1],s[2]);if(r)m.rotation.set(r[0],r[1],r[2]);m.castShadow=!noShadow&&GFX!=='low';par.add(m);return m;}
function glowSprite(par,color,size,p,op=1){const s=new THREE.Sprite(new THREE.SpriteMaterial({map:TEX.glow,color,transparent:true,opacity:op,blending:THREE.AdditiveBlending,depthWrite:false}));s.scale.set(size,size,1);if(p)s.position.set(p[0],p[1],p[2]);par.add(s);return s;}
function displace(geo,amt,freq,seed=0){const p=geo.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i);const l=Math.hypot(x,y,z)||1;
  const n=(vn3(x*freq+seed,y*freq,z*freq)-.5)*2*amt;p.setXYZ(i,x+x/l*n,y+y/l*n,z+z/l*n);}geo.computeVertexNormals();return geo;}

/* ============ Modeller (+z yönüne bakar) ============ */
function makeHuman(o){
  const g=new THREE.Group(),b=new THREE.Group();g.add(b);
  const skin=M(o.skin||'#d9a982',{roughness:.6}),body=o.metalBody?MET(o.body):CLOTH(o.body),pants=CLOTH(o.pants||'#2a2228'),dark=M('#1a1414',{roughness:.6}),hair=M(o.hair||'#17100e',{roughness:.5});
  const legs=[],arms=[];
  for(const sx of[-1,1]){const lp=new THREE.Group();lp.position.set(sx*.15,.92,0);b.add(lp);A(lp,GCAP,pants,[0,-.38,0],[.12,.5,.13]);A(lp,GCAP,M(o.boots||'#2a1c14',{roughness:.6}),[0,-.8,.04],[.13,.1,.17],[Math.PI/2,0,0]);legs.push(lp);}
  if(o.robe)A(b,GCT,body,[0,.74,0],[.42,1.05,.38]);
  A(b,GCT,body,[0,1.32,0],[.33,.72,.24],[Math.PI,0,0]);
  const armor=o.chest?A(b,GCT,MET(o.chest),[0,1.42,.02],[.35,.46,.26],[Math.PI,0,0]):null;
  A(b,GC,M(o.belt||'#3a2a1a',{roughness:.5,metalness:o.belt==='#d8b45a'?.7:0}),[0,1.0,0],[.31,.09,.22]);
  if(o.pads)for(const sx of[-1,1])A(b,GS,MET(o.pads),[sx*.36,1.68,0],[.17,.12,.18]);
  let cape=null;if(o.cape){cape=new THREE.Group();cape.position.set(0,1.68,-.18);b.add(cape);A(cape,GB,M(o.cape,{roughness:.9,side:THREE.DoubleSide}),[0,-.6,0],[.58,1.2,.03]);}
  for(const sx of[-1,1]){const ap=new THREE.Group();ap.position.set(sx*.38,1.62,0);b.add(ap);A(ap,GCAP,o.sleeve?CLOTH(o.sleeve):body,[0,-.3,0],[.09,.36,.1]);A(ap,GS,skin,[0,-.66,0],[.08,.08,.09]);arms.push(ap);}
  const hd=new THREE.Group();hd.position.set(0,1.96,0);b.add(hd);
  A(b,GC,skin,[0,1.8,0],[.08,.12,.08]);
  A(hd,GS,skin,[0,0,0],[.22,.25,.23]);A(hd,GSs,skin,[0,-.03,.21],[.04,.05,.04]);
  if(!o.bald)A(hd,GS,hair,[0,.07,-.035],[.235,.21,.245]);
  if(o.knot)A(hd,GS,hair,[0,.27,-.1],[.08,.08,.08]);
  if(o.longHair)A(hd,GCAP,hair,[0,-.15,-.15],[.18,.25,.08]);
  for(const sx of[-1,1]){A(hd,GSs,MB('#f4efe8'),[sx*.08,.03,.2],[.04,.03,.02],null,1);A(hd,GSs,MB('#1a1210'),[sx*.08,.03,.215],[.022,.022,.012],null,1);}
  if(o.hat)A(hd,GCo,M(o.hat,{roughness:.9}),[0,.27,0],[.55,.25,.55]);
  if(o.wizhat){A(hd,GC,M(o.wizhat),[0,.18,0],[.34,.04,.34]);A(hd,GCo,M(o.wizhat),[0,.5,-.05],[.2,.65,.2],[-.2,0,0]);}
  if(o.hood)A(hd,GS,CLOTH(o.hood),[0,.05,-.05],[.27,.29,.28]);
  if(o.helm){A(hd,GS,MET(o.helm),[0,.06,-.01],[.26,.25,.27]);A(hd,GB,MET(o.helm),[0,.05,.23],[.04,.2,.05]);if(o.plume)A(hd,GCAP,M(o.plume),[0,.32,-.1],[.05,.16,.05],[-.6,0,0]);}
  if(o.beard)A(hd,GCo,M('#e8e4dc'),[0,-.32,.13],[.12,.34,.07],[Math.PI,0,0]);
  if(o.horns)for(const sx of[-1,1])A(hd,GCo,M('#2a1a2a',{roughness:.4}),[sx*.15,.28,0],[.06,.32,.06],[0,0,-sx*.4]);
  if(o.crown)A(hd,GC,MET('#d8b45a'),[0,.27,0],[.2,.13,.2]);
  if(o.mask)A(hd,GB,CLOTH(o.mask),[0,-.08,.18],[.34,.12,.1]);
  if(o.band)A(hd,GC,MET(o.band),[0,.1,0],[.245,.04,.245]);
  if(o.skull){A(hd,GB,MB('#151515'),[-.08,.03,.21],[.07,.07,.03],null,1);A(hd,GB,MB('#151515'),[.08,.03,.21],[.07,.07,.03],null,1);}
  if(o.glowEyes){for(const sx of[-1,1])A(hd,GSs,MB(o.glowEyes),[sx*.08,.03,.22],[.045,.03,.02],null,1);glowSprite(hd,o.glowEyes,.5,[0,.03,.25],.6);}
  if(o.quiver){A(b,GC,M('#5a3a22'),[.18,1.45,-.24],[.08,.6,.08],[.3,0,0]);for(let i=0;i<3;i++)A(b,GC,M('#e8dcc0'),[.14+i*.04,1.8,-.32],[.01,.2,.01],[.3,0,0],1);}
  const wg=new THREE.Group();wg.position.set(0,-.66,0);arms[0].add(wg);let wmat=null,orb=null;
  if(o.weapon==='sword'||o.weapon==='bigsword'){const L=o.weapon==='bigsword'?1.5:1.15;wmat=new THREE.MeshStandardMaterial({color:'#e4ebf2',metalness:.92,roughness:.18});
    A(wg,GB,wmat,[0,0,.13+L/2],[.045,.12,L]);A(wg,GCo,wmat,[0,0,.13+L+.08],[.06,.16,.022],[Math.PI/2,0,0]);A(wg,GB,MET('#d8b45a'),[0,0,.1],[.34,.06,.07]);A(wg,GC,M('#3a2418'),[0,0,-.06],[.03,.24,.03],[Math.PI/2,0,0]);}
  else if(o.weapon==='blade')A(wg,GB,MET('#9a9a9a'),[0,0,.4],[.05,.1,.62]);
  else if(o.weapon==='staff'||o.weapon==='witchstaff'){const oc=o.weapon==='witchstaff'?'#8aff6a':'#9fc0ff';wmat=new THREE.MeshStandardMaterial({color:oc,emissive:oc,emissiveIntensity:1.2});
    A(wg,GC,M('#4a2e1a',{normalMap:TEX.clothN}),[0,.35,.05],[.035,1.9,.035]);A(wg,GS,wmat,[0,1.36,.05],[.13,.13,.13],null,1);A(wg,GT,MET('#d8b45a'),[0,1.36,.05],[.17,.17,.17],[Math.PI/2,0,0]);orb=glowSprite(wg,oc,1.1,[0,1.36,.05],.85);}
  else if(o.weapon==='bow'){const lg=new THREE.Group();lg.position.set(0,-.66,0);arms[1].add(lg);wmat=new THREE.MeshStandardMaterial({color:'#6a3e1c',roughness:.5});
    A(lg,GTH,wmat,[0,0,.08],[1,1,1],[0,Math.PI/2,Math.PI/2]);}
  if(o.shieldArm){A(arms[1],GC,MET(o.shieldArm),[-.05,-.45,.12],[.32,.05,.32],[0,0,Math.PI/2]);}
  return{g,b,legs,arms,head:hd,wmat,orb,cape,armor,h:2.35,type:'human'};
}
function makeBeast(o){
  const g=new THREE.Group(),b=new THREE.Group();g.add(b);const c=M(o.color,{roughness:.95}),dk=M(o.dark,{roughness:.95});const big=o.bear?1.25:1;
  A(b,GS,c,[0,.8*big,0],[.42*big,.4*big,.8*big]);A(b,GS,c,[0,.86*big,.4*big],[.4*big,.4*big,.42*big]);
  const hd=new THREE.Group();hd.position.set(0,1.0*big,.8*big);b.add(hd);
  A(hd,GS,c,[0,0,0],[.3,.28,.3]);A(hd,GS,c,[0,-.07,.27],[.15,.13,.24]);A(hd,GSs,M('#121010',{roughness:.3}),[0,-.03,.48],[.06,.05,.04]);
  const em=o.lava?MB('#ff8a2a'):MB('#151010');const eyes=[A(hd,GSs,em,[-.12,.08,.22],[.045,.04,.03],null,1),A(hd,GSs,em,[.12,.08,.22],[.045,.04,.03],null,1)];
  if(o.boar){for(const sx of[-1,1])A(hd,GCo,M('#f0ead8'),[sx*.11,-.14,.4],[.035,.16,.035],[-1.1,0,0]);A(b,GB,dk,[0,1.18,-.05],[.08,.16,1.0]);}
  else if(o.bear)for(const sx of[-1,1])A(hd,GS,c,[sx*.18,.24,-.04],[.08,.08,.05]);
  else for(const sx of[-1,1])A(hd,GCo,c,[sx*.14,.28,-.04],[.07,.2,.05]);
  if(o.stripes)for(let i=-2;i<=3;i++)A(b,GB,o.lava?MB('#ff6a1a'):M('#1e120c'),[0,.82,i*.22],[.86,.62,.055],null,1);
  if(o.mane)A(b,GS,M(o.mane,{roughness:1}),[0,.98,.5],[.5,.46,.34]);
  const legs=[];[[-.22,.45],[.22,.45],[-.22,-.45],[.22,-.45]].forEach(([x,z])=>{const lp=new THREE.Group();lp.position.set(x*big,.6*big,z*big);b.add(lp);A(lp,GCAP,dk,[0,-.26*big,0],[.075*big,.26*big,.08*big]);legs.push(lp);});
  if(o.tail){const tl=A(b,GCAP,c,[0,.95,-.88],[.06,.3,.06],[-.9,0,0]);if(o.tailTip)A(b,GS,M('#ffffff'),[0,.8,-1.15],[.08,.1,.08]);}
  return{g,b,legs,head:hd,eyes,h:1.5*big,type:'beast'};
}
function makeFrog(o){const g=new THREE.Group(),b=new THREE.Group();g.add(b);const c=M(o.color,{roughness:.35}),bl=M('#c8e070',{roughness:.4});
  A(b,GS,c,[0,.55,0],[.62,.42,.7]);A(b,GS,bl,[0,.45,.25],[.5,.3,.5]);
  for(const sx of[-1,1]){A(b,GS,c,[sx*.32,.92,.42],[.16,.16,.16]);A(b,GSs,MB('#ffd040'),[sx*.36,.95,.55],[.08,.08,.05],null,1);A(b,GSs,MB('#101010'),[sx*.37,.95,.59],[.035,.06,.02],null,1);}
  for(let i=0;i<6;i++)A(b,GSs,M('#ff5a2a',{emissive:'#a02000'}),[rand(-.4,.4),.85,rand(-.4,.3)],[.06,.04,.06],null,1);
  const legs=[];for(const sx of[-1,1])for(const sz of[-1,1]){const lp=new THREE.Group();lp.position.set(sx*.45,.4,sz*.35);b.add(lp);A(lp,GCAP,c,[0,-.15,0],[.09,.18,.12]);legs.push(lp);}
  return{g,b,legs,h:1.2,type:'frog'};}
function makeGhost(o){
  const g=new THREE.Group(),b=new THREE.Group();g.add(b);
  const mt=new THREE.MeshStandardMaterial({color:o.color,emissive:o.color,emissiveIntensity:o.flame?1.4:.5,transparent:true,opacity:.78,roughness:.5,depthWrite:false});
  A(b,GS,mt,[0,1.5,0],[.5,.52,.5],null,1);A(b,GCo,mt,[0,.85,0],[.5,1.0,.5],[Math.PI,0,0],1);
  for(const sx of[-1,1])A(b,GS,mt,[sx*.5,1.25,.1],[.12,.22,.12],null,1);
  for(const sx of[-1,1])A(b,GSs,MB(o.flame?'#fff0a0':'#101010'),[sx*.17,1.58,.43],[.1,.13,.05],null,1);
  if(o.leaves)for(let i=0;i<6;i++){const a=i/6*6.283;A(b,GCo,M('#3f8a3a'),[Math.cos(a)*.3,2.0,Math.sin(a)*.3],[.07,.38,.03],[Math.sin(a)*.5,0,-Math.cos(a)*.5]);}
  const gl=glowSprite(b,o.color,o.flame?4:2.6,[0,1.3,0],o.flame?.55:.3);
  return{g,b,h:2.3,type:'ghost',float:.4,flame:!!o.flame};
}
function makeGolem(o){
  const g=new THREE.Group(),b=new THREE.Group();g.add(b);const c=M(o.color,{map:TEX.rock,normalMap:TEX.rockN,roughness:.95,...(o.lava?{emissive:'#ff5a10',emissiveMap:TEX.lava,emissiveIntensity:1.4}:{})}),dk=c,moss=M(o.lava?'#2a2422':'#4f6e3a',{roughness:1});
  const tor=new THREE.Mesh(displace(new THREE.IcosahedronGeometry(1,1),.18,1.6),c);tor.position.set(0,1.45,0);tor.scale.set(.82,.75,.62);tor.castShadow=true;b.add(tor);
  A(b,GB,c,[0,2.22,.12],[.5,.42,.45]);
  const ec=o.lava?'#ffd040':'#ffae3a';for(const sx of[-1,1])A(b,GB,MB(ec),[sx*.12,2.24,.35],[.1,.06,.03],null,1);glowSprite(b,ec,.8,[0,2.24,.4],.6);
  A(b,GB,moss,[.15,2.46,.05],[.42,.08,.4]);
  const arms=[],legs=[];
  for(const sx of[-1,1]){const ap=new THREE.Group();ap.position.set(sx*.95,1.85,0);b.add(ap);A(ap,GD,dk,[0,-.45,0],[.32,.52,.32]);A(ap,GD,c,[0,-1.02,.05],[.34,.32,.34]);arms.push(ap);}
  for(const sx of[-1,1]){const lp=new THREE.Group();lp.position.set(sx*.36,.85,0);b.add(lp);A(lp,GD,dk,[0,-.42,0],[.3,.45,.32]);legs.push(lp);}
  if(o.lava)glowSprite(b,'#ff6a1a',3,[0,1.4,0],.35);
  return{g,b,arms,legs,h:2.7,type:'golem'};
}
function makeDragon(o){
  const g=new THREE.Group(),b=new THREE.Group();g.add(b);const c=M(o.color,{roughness:.45,metalness:.3,normalMap:TEX.rockN}),bel=M('#6a4a3a',{roughness:.7}),dk=M('#1e1628'),eye=MB('#ff6a2a');
  A(b,GS,c,[0,1.3,0],[.95,.8,1.7]);A(b,GS,bel,[0,1.05,.15],[.75,.55,1.4]);
  A(b,GCAP,c,[0,1.95,1.55],[.3,.6,.3],[.85,0,0]);
  const hd=new THREE.Group();hd.position.set(0,2.45,2.2);b.add(hd);
  A(hd,GB,c,[0,0,.2],[.7,.5,.9]);A(hd,GB,c,[0,-.27,.45],[.55,.18,.7]);
  for(const sx of[-1,1]){A(hd,GSs,eye,[sx*.25,.1,.52],[.1,.08,.1],null,1);A(hd,GCo,M('#d8cbb0',{roughness:.4}),[sx*.22,.35,-.25],[.07,.6,.07],[-.9,0,0]);}
  glowSprite(hd,'#ff6a2a',1.6,[0,.1,.6],.7);
  const wm=M('#2a1f33',{side:THREE.DoubleSide,roughness:.7});const wings=[];
  for(const sx of[-1,1]){const wp=new THREE.Group();wp.position.set(sx*.55,1.8,.5);wp.scale.x=sx;b.add(wp);A(wp,GWING,wm,[0,0,0]);A(wp,GC,dk,[1.7,.35,-.2],[.06,3.5,.06],[0,0,-1.37]);wp.userData.sx=sx;wings.push(wp);}
  for(let i=0;i<5;i++)A(b,GCo,c,[0,1.15-i*.06,-1.6-i*.6],[.4-i*.07,.8,.4-i*.07],[-Math.PI/2,0,0]);
  for(let i=0;i<6;i++)A(b,GCo,dk,[0,2.05-i*.05,1.0-i*.5],[.1,.35,.1]);
  const legs=[];[[-.6,.8],[.6,.8],[-.6,-.8],[.6,-.8]].forEach(([x,z])=>{const lp=new THREE.Group();lp.position.set(x,.9,z);b.add(lp);A(lp,GCAP,c,[0,-.4,0],[.16,.4,.18]);legs.push(lp);});
  return{g,b,legs,wings,head:hd,h:3.4,type:'dragon',float:1.2};
}
function makeStone(){
  const g=new THREE.Group();const cm=new THREE.MeshStandardMaterial({color:'#1e1028',emissive:'#5a10a0',emissiveIntensity:.7,roughness:.25,metalness:.3});
  const geo=displace(new THREE.OctahedronGeometry(1,1),.12,2);const cr=new THREE.Mesh(geo,cm);cr.position.set(0,2.0,0);cr.scale.set(.95,2.1,.95);cr.castShadow=true;g.add(cr);
  const ed=new THREE.LineSegments(GEDGE,new THREE.LineBasicMaterial({color:'#d8a0ff'}));ed.position.copy(cr.position);ed.scale.copy(cr.scale).multiplyScalar(1.03);g.add(ed);
  for(let i=0;i<7;i++){const a=i/7*6.283;A(g,GD,M('#2a2230',{map:TEX.rock,normalMap:TEX.rockN}),[Math.cos(a)*1.2,.15,Math.sin(a)*1.2],[.3+i%3*.1,.25,.3],[i,i*2,0]);}
  const rune=A(g,GT,MB('#c080ff',{transparent:true,opacity:.8,blending:THREE.AdditiveBlending}),[0,1.0,0],[1.8,1.8,1.8],[Math.PI/2,0,0],1);
  glowSprite(g,'#a050ff',6,[0,2.2,0],.45);
  return{g,b:g,rune,crystal:cr,edge:ed,h:4.4,type:'stone'};
}
function makeHorse(){const g=new THREE.Group(),b=new THREE.Group();g.add(b);const c=M('#6a3e22',{roughness:.6}),dk=M('#1a120c',{roughness:.8});
  A(b,GCAP,c,[0,1.25,0],[.38,.55,.38],[Math.PI/2,0,0]);
  const nk=new THREE.Group();nk.position.set(0,1.5,.75);b.add(nk);A(nk,GCAP,c,[0,.35,.15],[.17,.3,.2],[.5,0,0]);A(nk,GB,c,[0,.72,.45],[.22,.24,.55],[.35,0,0]);A(nk,GB,dk,[0,.62,.05],[.06,.5,.2],[.5,0,0]);
  A(b,GB,M('#7a1e18'),[0,1.66,-.05],[.5,.08,.6]);A(b,GB,MET('#d8b45a'),[0,1.7,-.05],[.52,.03,.62]);
  A(b,GCAP,dk,[0,1.3,-.95],[.06,.3,.06],[-.6,0,0]);
  const legs=[];[[-.2,.55],[.2,.55],[-.2,-.55],[.2,-.55]].forEach(([x,z])=>{const lp=new THREE.Group();lp.position.set(x,1.05,z);b.add(lp);A(lp,GCAP,c,[0,-.45,0],[.07,.42,.08]);A(lp,GC,dk,[0,-.98,0],[.08,.1,.09]);legs.push(lp);});
  return{g,b,legs,neck:nk};}
function makeFox(){const e=makeBeast({color:'#e0782a',dark:'#3a2010',tail:1,tailTip:1});e.g.scale.setScalar(.45);return e;}
const LOOK={
  wolf:{f:'beast',color:'#8d8f96',dark:'#5a5c62',tail:1},boar:{f:'beast',color:'#5e3e2a',dark:'#2e1e14',boar:1},
  bambu:{f:'ghost',color:'#8fd18a',leaves:1},bear:{f:'beast',color:'#5a3a22',dark:'#3a2416',bear:1},
  bandit:{f:'human',body:'#6a4630',pants:'#3a2a20',mask:'#8a2a22',weapon:'blade',hair:'#2a1a10',knot:1},
  golem:{f:'golem',color:'#8a8278'},tiger:{f:'beast',color:'#d0662a',dark:'#8a3a12',stripes:1,tail:1},
  archerb:{f:'human',body:'#4a4030',pants:'#2a2a20',hood:'#3a3226',weapon:'bow',quiver:1},
  ghost:{f:'ghost',color:'#9fb7c9'},frog:{f:'frog',color:'#3a7a3a'},
  demon:{f:'human',body:'#3a1e52',skin:'#4a2e6a',pants:'#1e1030',horns:1,glowEyes:'#d070ff',bald:1,cape:'#2a0a3a'},
  skeleton:{f:'human',body:'#cfc8b4',skin:'#e8e0c8',pants:'#a8a08c',bald:1,skull:1,glowEyes:'#7af0ff',weapon:'blade',shieldArm:'#5a5048'},
  ashgolem:{f:'golem',color:'#3a3230',lava:1},flame:{f:'ghost',color:'#ff7a2a',flame:1},
  lavatiger:{f:'beast',color:'#2a2220',dark:'#1a1412',stripes:1,tail:1,lava:1},
  knight:{f:'human',body:'#2a2a30',metalBody:1,chest:'#3a3a44',pads:'#4a4a54',helm:'#3a3a44',plume:'#8a1010',pants:'#1a1a1e',weapon:'bigsword',shieldArm:'#2a2a30',glowEyes:'#ff3a2a',cape:'#3a0a0a'},
  wolfking:{f:'beast',color:'#e4e8ee',dark:'#9aa0aa',tail:1,mane:'#f4f6fa'},
  banditking:{f:'human',body:'#7a1a14',chest:'#9a7a3a',pants:'#2a1a14',pads:'#d8b45a',crown:1,weapon:'bigsword',hair:'#1a1010',cape:'#5a1010'},
  witch:{f:'human',body:'#3a2a4a',robe:1,wizhat:'#2a1e36',skin:'#a8b890',weapon:'witchstaff',longHair:1,hair:'#d8d8d8',cape:'#1e1428'},
  dragon:{f:'dragon',color:'#2e2440'},
};
const LOOK_SC={human:16,beast:16,ghost:19,golem:22,dragon:30,frog:16};
function makeMon(m){let e;if(m.stone){e=makeStone();e.sc=1;return e;}
  const L=LOOK[MT[m.key].look];const f=L.f;e=f==='human'?makeHuman(L):f==='beast'?makeBeast(L):f==='ghost'?makeGhost(L):f==='golem'?makeGolem(L):f==='frog'?makeFrog(L):makeDragon(L);
  e.sc=m.size/LOOK_SC[f];e.g.scale.setScalar(e.sc);return e;}
const PLOOK={
  war:{body:'#5a1a16',chest:'#8a8f98',pants:'#2a2024',pads:'#c8a050',weapon:'sword',belt:'#d8b45a',knot:1,cape:'#6a1410',boots:'#3a2a1e'},
  arc:{body:'#2f5a38',sleeve:'#24452a',pants:'#3a3024',hood:'#2a4a30',weapon:'bow',belt:'#6a4a2a',quiver:1,cape:'#1e3a24'},
  mag:{body:'#1e3a7a',pants:'#14204a',robe:1,weapon:'staff',belt:'#d8b45a',band:'#d8b45a',knot:1,cape:'#14285a'},
};
const ARMOR_TINT=['#7a7a7a','#8a6a4a','#8a8f98','#9aa4b0','#b0b8c4','#c88a3a','#a02a22','#3a3a48','#e0a020','#f0d070'];

/* ============ Dünya kurulumu ============ */
let renderer,scene,camera,sun,hemi,sky,stars,moon,terrain,composer=null,pmrem=null,envRT=null,skyScene=null,grass=null,grassMat=null,ptsGeo,pts,ambPts,targetRing,moveRing,pModel=null,pModelCls=null,horse=null,fox=null,npcModels=[];
const stoneLights=[],villageLights=[],lanternMats=[];
const CAM={yaw:0,pitch:.62,dist:12.5};
const ZC=['#5e5848','#3a5e28','#7e4a2c','#2e3c32','#2e2826'];
function tcol(x,y,h,out,tmp,slope){
  const d=Math.hypot(x-CX,y-CY)/TILE;
  out.set(ZC[0]).lerp(tmp.set(ZC[1]),sstep(7.6,8.8,d)).lerp(tmp.set(ZC[2]),sstep(19,21.5,d)).lerp(tmp.set(ZC[3]),sstep(31,33.5,d)).lerp(tmp.set(ZC[4]),sstep(43,45.5,d));
  const n=fbm2(x/260,y/260,3)-.5;out.offsetHSL(n*.03,n*.1,n*.08);
  if(slope>.28)out.lerp(tmp.set(d>43?'#1e1a1a':d>19&&d<32?'#6a4030':'#5a554c'),clamp((slope-.28)*2.5,0,.85));
  const ax=Math.abs(x-CX)/TILE,ay=Math.abs(y-CY)/TILE;
  if(d>7.5&&d<28&&(ax<1.1||ay<1.1))out.lerp(tmp.set('#7a6648'),.8*(1-sstep(20,28,d))*(1-sstep(.8,1.1,Math.min(ax,ay))));
}
function buildTerrain(){
  const S=GFX==='low'?140:220,size=WW*K;const geo=new THREE.PlaneGeometry(size,size,S,S);geo.rotateX(-Math.PI/2);geo.translate(size/2,0,size/2);
  const pos=geo.attributes.position,col=new Float32Array(pos.count*3),c=new THREE.Color(),t=new THREE.Color();
  for(let i=0;i<pos.count;i++){const x=pos.getX(i)/K,y=pos.getZ(i)/K;pos.setY(i,hAt(x,y));}
  geo.computeVertexNormals();const nor=geo.attributes.normal;
  for(let i=0;i<pos.count;i++){const x=pos.getX(i)/K,y=pos.getZ(i)/K;tcol(x,y,pos.getY(i),c,t,1-nor.getY(i));col[i*3]=c.r;col[i*3+1]=c.g;col[i*3+2]=c.b;}
  geo.setAttribute('color',new THREE.BufferAttribute(col,3));
  const map=TEX.ground.clone();map.needsUpdate=true;map.repeat.set(size/3,size/3);const nm=TEX.groundN.clone();nm.needsUpdate=true;nm.repeat.set(size/3,size/3);
  terrain=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({vertexColors:true,map,normalMap:nm,normalScale:new THREE.Vector2(.8,.8),roughness:.95}));terrain.receiveShadow=true;scene.add(terrain);
  const skirt=new THREE.Mesh(new THREE.PlaneGeometry(900,900),M('#2e2c28'));skirt.rotation.x=-Math.PI/2;skirt.position.set(size/2,-1.6,size/2);scene.add(skirt);
  const wn=TEX.waterN.clone();wn.needsUpdate=true;wn.repeat.set(40,40);TEX.waterNi=wn;
  const wg=new THREE.RingGeometry(31.4*TILE*K,44.6*TILE*K,96,1);wg.rotateX(-Math.PI/2);
  const water=new THREE.Mesh(wg,new THREE.MeshStandardMaterial({color:'#1e3a3c',transparent:true,opacity:.86,roughness:.06,metalness:.1,normalMap:wn,normalScale:new THREE.Vector2(.35,.35)}));
  water.position.set(CX*K,-.36,CY*K);water.receiveShadow=true;scene.add(water);
  const lg=new THREE.RingGeometry(44.6*TILE*K,200,96,1);lg.rotateX(-Math.PI/2);const lm=TEX.lava.clone();lm.needsUpdate=true;lm.repeat.set(30,30);TEX.lavai=lm;
  const lava=new THREE.Mesh(lg,new THREE.MeshStandardMaterial({color:'#3a0a00',emissive:'#ff4a00',emissiveIntensity:1.3,emissiveMap:lm,roughness:.6}));lava.position.set(CX*K,-.6,CY*K);scene.add(lava);
}
function instanced(geo,mat,list,cast){if(!list.length)return null;const im=new THREE.InstancedMesh(geo,mat,list.length);const o=new THREE.Object3D(),c=new THREE.Color();
  list.forEach((t,i)=>{o.position.set(t.p[0],t.p[1],t.p[2]);o.rotation.set(...(t.r||[0,0,0]));o.scale.set(...t.s);o.updateMatrix();im.setMatrixAt(i,o.matrix);if(t.c)im.setColorAt(i,c.set(t.c));});
  im.castShadow=!!cast&&GFX!=='low';im.receiveShadow=true;scene.add(im);return im;}
function buildDecor(){
  const L={};const add=(k,o)=>(L[k]=L[k]||[]).push(o);
  for(let ty=1;ty<MH-1;ty++)for(let tx=1;tx<MW-1;tx++){
    const h=hash(tx*7+3,ty*13+1);const x=tx*TILE+hash(tx,ty+99)*36+6,y=ty*TILE+hash(tx+55,ty)*36+6;const d=Math.hypot(x-CX,y-CY)/TILE;
    if(d<9.3)continue;const ax=Math.abs(x-CX)/TILE,ay=Math.abs(y-CY)/TILE;if(d<29&&(ax<1.8||ay<1.8))continue;
    let skip=false;for(const k in MT){const p=MT[k].pos;if(p&&Math.hypot(x-(CX+p[0]*TILE),y-(CY+p[1]*TILE))<4*TILE)skip=true;}if(skip)continue;
    const z=zoneAt(x,y),X=x*K,Z=y*K,H=hAt(x,y),r=hash(tx+3,ty+7),ry=r*6.28;
    if(z===1){
      if(h<.05){const s=.9+r*.6;add('trunk',{p:[X,H+1.4*s,Z],s:[.22*s,2.8*s,.22*s],c:'#6a4a32'});add('pine',{p:[X,H+3.6*s,Z],s:[1.7*s,3.2*s,1.7*s],r:[0,ry,0],c:r<.5?'#24442a':'#2c5030'});add('pine',{p:[X,H+5.2*s,Z],s:[1.2*s,2.6*s,1.2*s],r:[0,ry,0],c:'#2c5030'});add('pine',{p:[X,H+6.5*s,Z],s:[.7*s,1.8*s,.7*s],r:[0,ry,0],c:'#346038'});}
      else if(h<.09){const s=.9+r*.5;add('trunk',{p:[X,H+1.2*s,Z],s:[.25*s,2.4*s,.25*s],c:'#5a4030'});add('canopy',{p:[X,H+3.2*s,Z],s:[1.8*s,1.5*s,1.8*s],r:[r,ry,0],c:r<.5?'#3a6a28':'#4a7a30'});add('canopy',{p:[X+.7*s,H+2.7*s,Z+.4],s:[1.1*s,1*s,1.1*s],r:[0,ry,0],c:'#447428'});}
      else if(h<.2){const n=3+Math.floor(r*3);for(let i=0;i<n;i++){const hh=3.2+hash(tx+i,ty-i)*2.6,ox=(hash(i,tx)-.5)*1.4,oz=(hash(ty,i)-.5)*1.4;
        add('stalk',{p:[X+ox,H+hh/2,Z+oz],s:[.08,hh,.08],r:[(hash(i,ty)-.5)*.14,0,(hash(tx,i)-.5)*.14]});
        add('card',{p:[X+ox,H+hh-.4,Z+oz],s:[1.5,1.5,1.5],r:[0,i*1.1+ry,0]});add('card',{p:[X+ox,H+hh*.72,Z+oz],s:[1.1,1.1,1.1],r:[0,i*2.3,0]});}}
      else if(h<.3)add('bush',{p:[X,H+.25,Z],s:[.6+r*.4,.5,.6+r*.4],r:[0,ry,0],c:'#36602a'});
      else if(h<.33)add('rock',{p:[X,H+.1,Z],s:[.5+r*.5,.35+r*.3,.5+r*.4],r:[r,ry,0],c:'#7a7468'});
    }else if(z===2){
      if(h<.035){const hh=3+r*6;add('mesa',{p:[X,H+hh/2-.6,Z],s:[1.7+r,hh,1.7+r],r:[0,ry,0],c:r<.5?'#8a4a30':'#9a5c3c'});}
      else if(h<.07){const s=.9+r*.5;add('trunk',{p:[X,H+1.2*s,Z],s:[.2*s,2.4*s,.2*s],c:'#4a3226'});add('canopy',{p:[X,H+3*s,Z],s:[1.7*s,1.3*s,1.7*s],r:[r,ry,0],c:r<.5?'#c0401c':'#d8742a'});}
      else if(h<.2){const s=.4+r*1.2;add('rock',{p:[X,H+s*.25,Z],s:[s*1.2,s*.8,s],r:[r,ry,0],c:r<.5?'#8a5a40':'#9a6a4a'});}
      else if(h<.3)add('bush',{p:[X,H+.18,Z],s:[.45+r*.3,.32,.45+r*.3],c:'#7a7a3a'});
    }else if(z===3){
      if(h<.07){add('dead',{p:[X,H+1.7,Z],s:[.17,3.4,.17],r:[(r-.5)*.2,0,(r-.5)*.3],c:'#2e2822'});
        add('branch',{p:[X+.4,H+2.5,Z],s:[.07,1.4,.07],r:[0,0,-.8],c:'#2e2822'});add('branch',{p:[X-.35,H+2.1,Z+.2],s:[.06,1.2,.06],r:[.3,0,.9],c:'#2e2822'});
        add('moss',{p:[X,H+3.1,Z],s:[.5,.6,.5],c:'#4a5a3a'});}
      else if(h<.14){for(let i=0;i<4;i++){const ox=(hash(i,tx)-.5)*1.1,oz=(hash(ty,i)-.5)*1.1,s=.15+hash(i,i+tx)*.25;
        add('stem',{p:[X+ox,H+s,Z+oz],s:[.05,s*2,.05]});add('mush',{p:[X+ox,H+s*2,Z+oz],s:[s,s*.7,s],c:i%2?'#4af0d0':'#7ad0ff'});}}
      else if(h<.26){for(let i=0;i<5;i++)add('reed',{p:[X+(hash(i,tx)-.5),H+.6,Z+(hash(ty,i)-.5)],s:[.035,1.4,.035],r:[(hash(i,i)-.5)*.3,0,0],c:'#5a6a3a'});}
      else if(h<.3&&H<-.3)add('lily',{p:[X,-.34,Z],s:[.5,.5,.5],r:[0,ry,0],c:'#3a7a3a'});
    }else{
      if(h<.06){add('dead',{p:[X,H+1.5,Z],s:[.2,3,.2],r:[(r-.5)*.2,0,(r-.5)*.3],c:'#141010'});add('branch',{p:[X+.4,H+2.2,Z],s:[.08,1.2,.08],r:[0,0,-.9],c:'#141010'});}
      else if(h<.18){const s=.5+r*1.3;add('lavarock',{p:[X,H+s*.3,Z],s:[s*1.2,s*.9,s],r:[r,ry,0]});}
      else if(h<.23){const hh=1.5+r*3;add('spike',{p:[X,H+hh/2-.2,Z],s:[.4+r*.3,hh,.4+r*.3],r:[(r-.5)*.3,ry,0]});}
    }
  }
  // dağ halkası
  const size=WW*K;for(let i=0;i<4;i++)for(let s=-12;s<=size+12;s+=8){const r=hash(i*31+3,Math.round(s*3)),hh=14+r*22,rad=8+r*9,off=-6-r*10;
    let X,Z;if(i===0){X=s;Z=off;}else if(i===1){X=s;Z=size-off;}else if(i===2){X=off;Z=s;}else{X=size-off;Z=s;}
    add('mtn',{p:[X,hh/2-1.8,Z],s:[rad,hh,rad],r:[0,r*6,0],c:r<.5?'#4e4842':'#5e564c'});if(hh>24)add('snow',{p:[X,hh-1.8-hh*.14,Z],s:[rad*.3,hh*.29,rad*.3],r:[0,r*6,0]});}
  const sh=Q.decoShadow;
  const pineG=displace(new THREE.ConeGeometry(1,1,10,3),.08,3);const canG=displace(new THREE.IcosahedronGeometry(1,2),.22,1.4);const rockG=displace(new THREE.IcosahedronGeometry(1,1),.25,1.2);
  const cardG=new THREE.PlaneGeometry(1,1);const leafM=new THREE.MeshStandardMaterial({map:TEX.leaf,alphaTest:.45,side:THREE.DoubleSide,roughness:.8});
  const rockM=new THREE.MeshStandardMaterial({color:'#fff',map:TEX.rock,normalMap:TEX.rockN,roughness:.95});
  instanced(GC,occl(new THREE.MeshStandardMaterial({color:'#fff',map:TEX.bark,roughness:.95})),L.trunk||[],sh);const FOL=()=>occl(new THREE.MeshStandardMaterial({color:'#fff',map:TEX.foliage,normalMap:TEX.foliageN,roughness:.85}));
  instanced(pineG,FOL(),L.pine||[],sh);instanced(canG,FOL(),L.canopy||[],sh);
  instanced(new THREE.CylinderGeometry(1,1,1,7),occl(new THREE.MeshStandardMaterial({color:'#9ac070',map:TEX.bamboo,roughness:.6})),L.stalk||[],sh);instanced(cardG,occl(leafM),L.card||[],false);
  instanced(canG,FOL(),L.bush||[],false);instanced(rockG,rockM,L.rock||[],sh);instanced(displace(new THREE.CylinderGeometry(.8,1,1,8,4),.12,1.5),rockM,L.mesa||[],sh);
  instanced(GC,occl(new THREE.MeshStandardMaterial({color:'#fff',map:TEX.bark,roughness:1})),L.dead||[],sh);instanced(GC,occl(new THREE.MeshStandardMaterial({color:'#fff',map:TEX.bark})),L.branch||[],false);instanced(canG,FOL(),L.moss||[],false);
  instanced(GC,M('#d8d0c0'),L.stem||[],false);instanced(GHALF,new THREE.MeshStandardMaterial({color:'#fff',emissive:'#30c0d0',emissiveIntensity:.9}),L.mush||[],false);
  instanced(new THREE.ConeGeometry(1,1,4),M('#ffffff'),L.reed||[],false);instanced(new THREE.CircleGeometry(1,10).rotateX(-Math.PI/2),M('#ffffff',{roughness:.4}),L.lily||[],false);
  instanced(rockG,new THREE.MeshStandardMaterial({color:'#2a2422',map:TEX.rock,normalMap:TEX.rockN,emissive:'#ff4a00',emissiveMap:TEX.lava,emissiveIntensity:1.2,roughness:.9}),L.lavarock||[],sh);
  instanced(new THREE.ConeGeometry(1,1,5),M('#141218',{roughness:.2,metalness:.4}),L.spike||[],sh);
  instanced(displace(new THREE.ConeGeometry(1,1,9,6),.1,2),new THREE.MeshStandardMaterial({color:'#fff',map:TEX.rock,normalMap:TEX.rockN,roughness:1}),L.mtn||[],false);instanced(new THREE.ConeGeometry(1,1,9),M('#eef0f4',{roughness:.6}),L.snow||[],false);
}
function buildVillage(){
  const cx=CX*K,cz=CY*K;
  const fm=TEX.flag.clone();fm.needsUpdate=true;fm.repeat.set(14,14);const fn=TEX.flagN.clone();fn.needsUpdate=true;fn.repeat.set(14,14);
  const plaza=new THREE.Mesh(GCi,new THREE.MeshStandardMaterial({color:'#b0a898',map:fm,normalMap:fn,roughness:.9}));plaza.scale.setScalar(7.6*TILE*K);plaza.position.set(cx,.04,cz);plaza.receiveShadow=true;scene.add(plaza);
  const inner=new THREE.Mesh(GR,MET('#a08a5a'));inner.scale.setScalar(3.4);inner.position.set(cx,.06,cz);scene.add(inner);
  const wall=new THREE.MeshStandardMaterial({color:'#efe6d4',map:TEX.plaster,roughness:.95}),wood=new THREE.MeshStandardMaterial({color:'#8a5a3a',map:TEX.wood,roughness:.8});
  const roofM=c=>{const t=TEX.roof.clone();t.needsUpdate=true;t.repeat.set(4,4);const n=TEX.roofN.clone();n.needsUpdate=true;n.repeat.set(4,4);return new THREE.MeshStandardMaterial({color:c,map:t,normalMap:n,roughness:.55,metalness:.1});};
  const roofR=roofM('#8a2820'),roofT=roofM('#3a4e58'),redP=M('#9a2a20',{roughness:.5});
  // pagoda
  const pg=new THREE.Group();pg.position.set(cx,0,cz);scene.add(pg);
  A(pg,GC,new THREE.MeshStandardMaterial({color:'#9a948a',map:TEX.rock,normalMap:TEX.rockN}),[0,.3,0],[1.7,.6,1.7]);
  const tiers=[[1.1,1.4,2.3],[.85,1.2,1.85],[.65,1.0,1.4]];let y=.6;
  for(const[w,h,rw] of tiers){A(pg,GB,wall,[0,y+h/2,0],[w*2,h,w*2]);for(const sx of[-1,1])for(const sz of[-1,1])A(pg,GB,redP,[sx*w,y+h/2,sz*w],[.14,h,.14]);
    A(pg,GB,wood,[0,y+h-.06,0],[w*2+.1,.12,w*2+.1]);A(pg,new THREE.ConeGeometry(1,1,4),roofT,[0,y+h+.35,0],[rw*1.41,.8,rw*1.41],[0,Math.PI/4,0]);y+=h+.55;}
  A(pg,GC,MET('#d8b45a'),[0,y+.6,0],[.06,1.6,.06]);for(let i=0;i<4;i++)A(pg,GT,MET('#d8b45a'),[0,y+.3+i*.25,0],[.18-i*.03,.18-i*.03,.18-i*.03],[Math.PI/2,0,0]);
  // evler
  HOUSES.forEach((h,i)=>{const w=h.w*K,dd=h.h*K,X=(h.x+h.w/2)*K,Z=(h.y+h.h/2)*K;const g=new THREE.Group();g.position.set(X,0,Z);scene.add(g);
    A(g,GB,new THREE.MeshStandardMaterial({color:'#8a8478',map:TEX.rock,normalMap:TEX.rockN}),[0,.2,0],[w+.3,.4,dd+.3]);
    A(g,GB,wall,[0,1.45,0],[w,2.1,dd]);
    for(const sx of[-1,1])for(const sz of[-1,1])A(g,GB,wood,[sx*w/2,1.45,sz*dd/2],[.2,2.2,.2]);
    for(const sz of[-1,1])A(g,GB,wood,[0,2.45,sz*dd/2],[w+.2,.16,.16]);for(const sz of[-1,1])A(g,GB,wood,[0,.65,sz*dd/2],[w,.12,.14]);
    A(g,GB,wood,[0,1.2,dd/2+.02],[.9,1.6,.05],null,1);
    for(const sx of[-1,1]){A(g,GB,new THREE.MeshStandardMaterial({color:'#f4e4b4',emissive:'#ffb060',emissiveIntensity:.0}),[sx*w*.3,1.6,dd/2+.02],[.8,.6,.03],null,1).userData.win=1;}
    const rm=i%2?roofT:roofR;
    A(g,new THREE.ConeGeometry(1,1,4),rm,[0,3.25,0],[(w/2+.7)*1.41,1.6,(dd/2+.7)*1.41],[0,Math.PI/4,0]);
    A(g,GB,wood,[0,4.05,0],[w*.55,.14,.14]);
    if(i%2===0){A(g,GB,wall,[0,4.45,0],[w*.45,.9,dd*.5]);A(g,new THREE.ConeGeometry(1,1,4),rm,[0,5.25,0],[(w*.25+.45)*1.41,1.05,(dd*.25+.45)*1.41],[0,Math.PI/4,0]);}
  });
  scene.traverse(o=>{if(o.userData&&o.userData.win)lanternMats.push(o.material);});
  // kiraz ağaçları
  const cher=[];const cg=displace(new THREE.IcosahedronGeometry(1,2),.2,1.5);
  [[-120,-300],[150,-320],[-330,-40],[340,-30],[120,300],[-60,-330],[330,260],[-340,260]].forEach(([dx,dy],i)=>{const X=(CX+dx)*K,Z=(CY+dy)*K;
    A(scene,GC,new THREE.MeshStandardMaterial({color:'#fff',map:TEX.bark}),[X,1.2,Z],[.22,2.4,.22]);cher.push({p:[X,3.1,Z],s:[1.7,1.3,1.7],r:[i,i,0],c:i%2?'#f0a8c0':'#f8c0d4'});cher.push({p:[X+.6,2.7,Z+.3],s:[1,.9,1],r:[0,i,0],c:'#e898b4'});});
  instanced(cg,occl(new THREE.MeshStandardMaterial({color:'#fff',map:TEX.foliage,normalMap:TEX.foliageN,roughness:.8})),cher,true);
  // çit + kapılar
  const posts=[],rails=[];const FR=8.3*TILE*K;
  for(let a=0;a<6.283;a+=.04){const k=a%(Math.PI/2);if(k<.17||k>Math.PI/2-.17)continue;const x=cx+Math.cos(a)*FR,z=cz+Math.sin(a)*FR,H=hAt(x/K,z/K);
    posts.push({p:[x,H+.75,z],s:[.13,1.5+hash(a*100|0,3)*.3,.13]});rails.push({p:[x,H+1.1,z],s:[.07,.07,.72],r:[0,-a,0]});rails.push({p:[x,H+.6,z],s:[.07,.07,.72],r:[0,-a,0]});}
  instanced(GB,wood,posts,Q.decoShadow);instanced(GB,wood,rails,false);
  for(let i=0;i<4;i++){const a=i*Math.PI/2,x=cx+Math.cos(a)*FR,z=cz+Math.sin(a)*FR;const g=new THREE.Group();g.position.set(x,hAt(x/K,z/K),z);g.rotation.y=-a+Math.PI/2;scene.add(g);
    for(const sx of[-1,1]){A(g,GC,redP,[sx*1.8,1.9,0],[.17,3.8,.17]);A(g,GC,M('#2a2a2a'),[sx*1.8,.15,0],[.24,.3,.24]);}
    A(g,GB,M('#1e1a1c'),[0,3.9,0],[4.8,.26,.34]);A(g,GB,redP,[0,3.3,0],[4,.18,.2]);A(g,GB,M('#e8d8a8'),[0,3.6,.12],[.6,.4,.04],null,1);}
  // fenerler
  for(let i=0;i<8;i++){const a=i/8*6.283+.39,x=cx+Math.cos(a)*7.2*TILE*K,z=cz+Math.sin(a)*7.2*TILE*K;
    A(scene,GC,M('#2a1a14'),[x,1.1,z],[.06,2.2,.06]);A(scene,GB,M('#2a1a14'),[x,2.15,z],[.5,.05,.05]);
    const lm=new THREE.MeshStandardMaterial({color:'#e04a2a',emissive:'#ff6a30',emissiveIntensity:.3,roughness:.6});lanternMats.push(lm);A(scene,GS,lm,[x,2.45,z],[.2,.27,.2],null,1);
    const sp=glowSprite(scene,'#ff8a40',1.6,[x,2.45,z],0);sp.userData.lantern=1;lanternMats.push(sp.material);}
  // npc dekoru
  const sh=NPCS.find(n=>n.id==='shop'),sm=NPCS.find(n=>n.id==='smith');
  {const g=new THREE.Group();g.position.set(sh.x*K,0,sh.y*K-1.4);scene.add(g);A(g,GB,wood,[0,.5,0],[2.6,1,1]);A(g,GB,CLOTH('#2e7a5a'),[0,2.25,-.1],[3,.08,1.7],[.15,0,0]);
    for(const sx of[-1,1])A(g,GC,wood,[sx*1.4,1.1,-.6],[.06,2.2,.06]);A(g,GS,M('#e0403a',{roughness:.2}),[-.7,1.14,.1],[.14,.16,.14]);A(g,GS,M('#4a7ae0',{roughness:.2}),[-.35,1.14,.1],[.14,.16,.14]);
    A(g,GB,wood,[.7,1.2,0],[.5,.4,.5]);A(g,GC,wood,[1.7,.45,.6],[.35,.9,.35]);A(g,GB,wood,[-1.8,.35,.5],[.7,.7,.7]);}
  {const g=new THREE.Group();g.position.set(sm.x*K,0,sm.y*K-1.4);scene.add(g);A(g,GB,new THREE.MeshStandardMaterial({color:'#6a645c',map:TEX.rock,normalMap:TEX.rockN}),[.9,.75,-.2],[1.5,1.5,1.3]);
    A(g,GB,MB('#ff6a1a'),[.9,1.52,-.2],[1.1,.05,.9],null,1);glowSprite(g,'#ff7a2a',2.5,[.9,1.7,-.2],.7);
    A(g,GB,MET('#2a2a2e'),[-.8,.6,.6],[.75,.3,.38]);A(g,GB,M('#3a3a3e'),[-.8,.28,.6],[.38,.5,.3]);if(Q.lights){const l=new THREE.PointLight('#ff7a2a',1.2,8,2);l.position.set(.9,2,-.2);g.add(l);}}
}
function buildNpcs(){
  const looks={elder:{body:'#5a3f8a',robe:1,beard:1,hat:'#b89058',hair:'#d8d4cc',belt:'#d8b45a',cape:'#3a2a5a'},shop:{body:'#2e7a5a',hat:'#b89058',belt:'#8a6a3a'},smith:{body:'#5a2a1a',pants:'#2a2020',sleeve:'#d9a982',bald:1,belt:'#2a1a12',chest:'#4a3a2e'}};
  npcModels=NPCS.map(n=>{const e=makeHuman(looks[n.id]);e.g.position.set(n.x*K,0,n.y*K);scene.add(e.g);return e;});
}
function buildPlayer(){if(pModel)scene.remove(pModel.g);pModel=makeHuman(PLOOK[P.cls]);pModelCls=P.cls;scene.add(pModel.g);if(pModel.armor)pModel.armor.material=pModel.armor.material.clone();}

/* --- çimen --- */
function buildGrass(){
  if(!Q.grass)return;const cell=Q.grass,R=Q.grassR,N=Math.ceil((2*R/cell)**2);
  const bg=new THREE.BufferGeometry();const W=.07;const pos=[],col=[];const segs=4;
  for(let i=0;i<=segs;i++){const t=i/segs,w=W*(1-t*.9);pos.push(-w,t,0,w,t,0);const c=.35+t*.65;col.push(c,c,c,c,c,c);}
  const idx=[];for(let i=0;i<segs;i++){const a=i*2;idx.push(a,a+1,a+2,a+1,a+3,a+2);}
  bg.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));bg.setAttribute('color',new THREE.Float32BufferAttribute(col,3));bg.setIndex(idx);bg.computeVertexNormals();
  grassMat=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.85});
  grassMat.onBeforeCompile=s=>{s.uniforms.uTime={value:0};grassMat.userData.sh=s;
    s.vertexShader='uniform float uTime;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      vec4 gw=instanceMatrix*vec4(0.,0.,0.,1.);float hh=position.y*position.y;
      transformed.x+=(sin(uTime*1.7+gw.x*.35+gw.z*.21)*.22+sin(uTime*3.1+gw.x*1.3)*.05)*hh;transformed.z+=cos(uTime*1.3+gw.z*.3)*.12*hh;`);
    s.vertexShader=s.vertexShader.replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\n objectNormal=vec3(0.,1.,0.);');};
  grass=new THREE.InstancedMesh(bg,grassMat,N);grass.receiveShadow=true;grass.castShadow=false;grass.frustumCulled=false;grass.count=0;scene.add(grass);grass.userData={cx:-999,cz:-999};
}
function updateGrass(px,pz){
  if(!grass)return;const u=grass.userData;if(Math.hypot(px-u.cx,pz-u.cz)<3)return;u.cx=px;u.cz=pz;
  const cell=Q.grass,R=Q.grassR,o=new THREE.Object3D(),c=new THREE.Color();let n=0;const max=grass.instanceMatrix.count;
  const x0=Math.floor((px-R)/cell),x1=Math.floor((px+R)/cell),z0=Math.floor((pz-R)/cell),z1=Math.floor((pz+R)/cell);
  for(let gz=z0;gz<=z1;gz++)for(let gx=x0;gx<=x1;gx++){if(n>=max)break;
    const r1=hash(gx,gz),r2=hash(gz*3+1,gx*7+2);const X=(gx+r1)*cell,Z=(gz+r2)*cell;const dx=X-px,dz=Z-pz;if(dx*dx+dz*dz>R*R)continue;
    const x=X/K,y=Z/K;if(x<TILE||y<TILE||x>WW-TILE||y>WH-TILE)continue;const d=Math.hypot(x-CX,y-CY)/TILE;
    let dens,hgt,col;
    if(d<7.7){if(d<7.2)continue;dens=.5;hgt=.35;col='#5a7a30';}
    else if(d<20){dens=.95;hgt=.55+r1*.45;col=r2<.5?'#4a7a2a':'#5e8a30';}
    else if(d<32){dens=.5;hgt=.35+r1*.3;col=r2<.5?'#9a8a4a':'#8a7a3a';}
    else if(d<44){dens=.6;hgt=.6+r1*.6;col=r2<.5?'#3a5030':'#4a5a34';}
    else{dens=.07;hgt=.3;col='#3a2e26';}
    if(r2>dens)continue;const ax=Math.abs(x-CX)/TILE,ay=Math.abs(y-CY)/TILE;if(d<28&&(ax<.9||ay<.9))continue;
    const H=hAt(x,y);if(d>31&&H<-.32)continue;
    o.position.set(X,H-.02,Z);o.rotation.set((r1-.5)*.3,r2*6.28,(r2-.5)*.3);o.scale.set(1+r1,hgt,1);o.updateMatrix();grass.setMatrixAt(n,o.matrix);grass.setColorAt(n,c.set(col).offsetHSL(0,0,(r1-.5)*.08));n++;}
  grass.count=n;grass.instanceMatrix.needsUpdate=true;if(grass.instanceColor)grass.instanceColor.needsUpdate=true;
}

/* --- efektler --- */
const PMAX=1800;let pCol,pPos;
function makePool(make){const arr=[];return{arr,get(i){while(arr.length<=i){const m=make();m.visible=false;scene.add(m);arr.push(m);}const m=arr[i];m.visible=true;return m;},hideFrom(i){for(let k=i;k<arr.length;k++)arr[k].visible=false;}};}
let ringPool,telePool,teleEdge,boltPool,slashPool,pillarPool;
function initFx(){
  ptsGeo=new THREE.BufferGeometry();pPos=new Float32Array(PMAX*3);pCol=new Float32Array(PMAX*3);
  ptsGeo.setAttribute('position',new THREE.BufferAttribute(pPos,3));ptsGeo.setAttribute('color',new THREE.BufferAttribute(pCol,3));
  pts=new THREE.Points(ptsGeo,new THREE.PointsMaterial({size:.42,map:TEX.glow,vertexColors:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));pts.frustumCulled=false;scene.add(pts);
  const ag=new THREE.BufferGeometry();ag.setAttribute('position',new THREE.BufferAttribute(new Float32Array(160*3),3));
  ambPts=new THREE.Points(ag,new THREE.PointsMaterial({size:.25,map:TEX.glow,color:'#ffe080',transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:0}));ambPts.frustumCulled=false;scene.add(ambPts);ambPts.userData.p=[];
  ringPool=makePool(()=>new THREE.Mesh(GR,new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending})));
  telePool=makePool(()=>new THREE.Mesh(GCi,new THREE.MeshBasicMaterial({color:'#d02a1a',transparent:true,depthWrite:false})));
  teleEdge=makePool(()=>new THREE.Mesh(GR,new THREE.MeshBasicMaterial({color:'#ff5a30',transparent:true,opacity:.9,depthWrite:false})));
  boltPool=makePool(()=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(30),3));return new THREE.Line(g,new THREE.LineBasicMaterial({color:'#e8f4ff'}));});
  slashPool=makePool(()=>new THREE.Mesh(GSLASH,new THREE.MeshBasicMaterial({color:'#fff0c8',transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending})));
  pillarPool=makePool(()=>new THREE.Mesh(new THREE.CylinderGeometry(1,1,1,24,1,true),new THREE.MeshBasicMaterial({color:'#ffd34d',transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending})));
  targetRing=new THREE.Mesh(GR,MB('#ff4a3a',{transparent:true,opacity:.95,depthWrite:false}));scene.add(targetRing);
  moveRing=new THREE.Mesh(GR,MB('#d8b45a',{transparent:true,opacity:.8,depthWrite:false}));scene.add(moveRing);
  if(Q.lights){for(let i=0;i<2;i++){const l=new THREE.PointLight('#b070ff',0,15,2);scene.add(l);stoneLights.push(l);}
    for(let i=0;i<2;i++){const l=new THREE.PointLight('#ffa060',0,22,2);l.position.set(CX*K+(i?5:-5),3,CY*K+(i?4:-4));scene.add(l);villageLights.push(l);}}
}
const REG=new Map();let frameNo=0;
function sync(o,make){let e=REG.get(o);if(!e){e=make(o);scene.add(e.g);REG.set(o,e);}e.f=frameNo;e.g.visible=true;return e;}
function makeLoot(l){const g=new THREE.Group();
  if(l.kind==='gold'){for(let i=0;i<3;i++)A(g,GCOIN,MET('#ffd34d'),[i*.08-.08,.08+i*.09,0],[.2,1,.2]);glowSprite(g,'#ffd34d',.7,[0,.2,0],.4);}
  else if(l.kind==='mat'){const c=MATS[l.mat].col;A(g,GS,M(c,{emissive:c,emissiveIntensity:.5,roughness:.2}),[0,.32,0],[.18,.2,.18]);A(g,GC,M('#ddd'),[0,.55,0],[.06,.13,.06]);glowSprite(g,c,1,[0,.35,0],.5);}
  else{const c=RCOL[l.item.rarity];A(g,GO,M(c,{emissive:c,emissiveIntensity:.8,metalness:.5,roughness:.3}),[0,.55,0],[.24,.36,.24]);glowSprite(g,c,1.4,[0,.55,0],.6);
    if(l.item.rarity>=2)A(g,GC,MB(c,{transparent:true,opacity:.25,depthWrite:false,blending:THREE.AdditiveBlending}),[0,4,0],[.15,8,.15],null,1);}
  return{g};}
function makeProjM(p){const g=new THREE.Group();
  if(p.kind==='arrow'||p.kind==='bigarrow'){const s=p.kind==='bigarrow'?2.2:1;A(g,GC,M('#c8b080'),[0,0,0],[.025*s,.9*s,.025*s],[Math.PI/2,0,0],1);A(g,GCo,MET('#ddd'),[0,0,.5*s],[.05*s,.16*s,.05*s],[Math.PI/2,0,0],1);glowSprite(g,p.color,.6*s,[0,0,.3],.6);}
  else{const s=(p.size||5)*K*2;A(g,GSs,MB(p.color),[0,0,0],[s,s,s],null,1);glowSprite(g,p.color,s*8,[0,0,0],.9);}
  return{g};}
function sweep(){for(const[o,e]of REG){if(e.f===frameNo)continue;if(o.key&&mons.includes(o)){e.g.visible=false;continue;}scene.remove(e.g);REG.delete(o);}}

/* --- kurulum --- */
function init3D(){
  THREE.ColorManagement.legacyMode=false;
  renderer=new THREE.WebGLRenderer({canvas:document.getElementById('gl'),antialias:GFX!=='low',powerPreference:'high-performance'});
  renderer.outputEncoding=THREE.sRGBEncoding;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.85;
  renderer.shadowMap.enabled=!!Q.shadow;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  scene=new THREE.Scene();scene.fog=new THREE.Fog('#b8c8d0',40,140);
  camera=new THREE.PerspectiveCamera(52,1,.1,600);
  buildTextures();initGeo();OCC.p.value=new THREE.Vector3();OCC.c.value=new THREE.Vector3();
  hemi=new THREE.HemisphereLight('#cfe0ff','#4a3a2a',.55);scene.add(hemi);
  sun=new THREE.DirectionalLight('#fff0d8',2.2);sun.castShadow=!!Q.shadow;if(Q.shadow){sun.shadow.mapSize.set(Q.shadow,Q.shadow);const sc=sun.shadow.camera;sc.left=-26;sc.right=26;sc.top=26;sc.bottom=-26;sc.near=1;sc.far=120;sun.shadow.bias=-.0005;sun.shadow.normalBias=.03;}
  scene.add(sun);scene.add(sun.target);
  // gökyüzü
  if(THREE.Sky){sky=new THREE.Sky();sky.scale.setScalar(4000);const u=sky.material.uniforms;u.turbidity.value=6;u.rayleigh.value=1.6;u.mieCoefficient.value=.005;u.mieDirectionalG.value=.82;scene.add(sky);
    skyScene=new THREE.Scene();const s2=new THREE.Sky();s2.scale.setScalar(4000);s2.material=sky.material;skyScene.add(s2);}
  else scene.background=new THREE.Color('#9fc0d8');
  const sg=new THREE.BufferGeometry(),sp=[];for(let i=0;i<1500;i++){const a=Math.random()*6.283,b=Math.acos(Math.random()*.95);sp.push(Math.sin(b)*Math.cos(a)*500,Math.cos(b)*500,Math.sin(b)*Math.sin(a)*500);}
  sg.setAttribute('position',new THREE.Float32BufferAttribute(sp,3));stars=new THREE.Points(sg,new THREE.PointsMaterial({size:1.6,color:'#ffffff',transparent:true,opacity:0,sizeAttenuation:false,depthWrite:false,fog:false}));scene.add(stars);
  moon=glowSprite(scene,'#dfe8ff',40,[0,0,0],0);moon.material.fog=false;
  if(GFX!=='low')pmrem=new THREE.PMREMGenerator(renderer);
  buildTerrain();buildDecor();buildVillage();buildNpcs();buildGrass();initFx();
  if(Q.bloom&&THREE.EffectComposer&&THREE.UnrealBloomPass){composer=new THREE.EffectComposer(renderer);composer.addPass(new THREE.RenderPass(scene,camera));
    composer.addPass(new THREE.UnrealBloomPass(new THREE.Vector2(256,256),.45,.5,.88));if(THREE.GammaCorrectionShader)composer.addPass(new THREE.ShaderPass(THREE.GammaCorrectionShader));}
  resize3D();
}
let VW=innerWidth,VH=innerHeight,ODPR=1;
function resize3D(){VW=innerWidth;VH=innerHeight;ODPR=Math.min(2,devicePixelRatio||1);const cv=document.getElementById('cv');cv.width=VW*ODPR;cv.height=VH*ODPR;
  if(renderer){renderer.setPixelRatio(Math.min(devicePixelRatio||1,Q.dpr));renderer.setSize(VW,VH,false);camera.aspect=VW/VH;camera.updateProjectionMatrix();if(composer){composer.setPixelRatio(Math.min(devicePixelRatio||1,Q.dpr));composer.setSize(VW,VH);}}}
addEventListener('resize',resize3D);

/* --- kare çizimi --- */
const _v=()=>(_v.v=_v.v||new THREE.Vector3());
function scr(x,h,z){const v=_v();v.set(x,h,z).project(camera);if(v.z>1)return null;return[(v.x+1)/2*VW,(1-v.y)/2*VH];}
const FOGZ=[[50,170],[42,150],[40,150],[16,85],[22,95]],FOGC=['#c4cfd4','#b8ccc4','#d8c0a4','#7a8a84','#6a4a3a'];
let lastNow=0,envT=-99,dayLight=1;
function animHuman(e,moving,t,atk,tm,run){const sp=run?14:11,s=moving?Math.sin(t*sp):0;e.legs[0].rotation.x=s*.75;e.legs[1].rotation.x=-s*.75;e.arms[1].rotation.x=-s*.55;
  e.arms[0].rotation.x=atk!=null?atk:s*.55;e.b.position.y=moving?Math.abs(Math.cos(t*sp))*.07:Math.sin(tm*2)*.012;if(e.cape)e.cape.rotation.x=moving?.35+Math.sin(t*sp*2)*.08:.08+Math.sin(tm*1.5)*.04;}
function render3D(){
  if(!renderer)return;frameNo++;const fdt=Math.max(0,Math.min(.1,now-lastNow));lastNow=now;
  if(pModelCls!==P.cls)buildPlayer();
  const px=R.x*K,pz=R.y*K,py=hAt(R.x,R.y);const mounted=R.mounted&&P.perm&&P.perm.mount;
  const cp=Math.cos(CAM.pitch),sp=Math.sin(CAM.pitch);let sx=0,sy=0;if(R.shakeT>0&&SET.shake){sx=rand(-1,1)*R.shakeA*.03;sy=rand(-1,1)*R.shakeA*.03;}
  camera.position.set(px+Math.sin(CAM.yaw)*CAM.dist*cp+sx,py+1.6+CAM.dist*sp+sy,pz+Math.cos(CAM.yaw)*CAM.dist*cp);
  const ch=hAt(camera.position.x/K,camera.position.z/K)+.8;if(camera.position.y<ch)camera.position.y=ch;camera.lookAt(px,py+1.6,pz);
  // gün döngüsü
  const ph0=(now/900+.12)%1,ph=R.timeOfDay??(ph0<.72?ph0/.72*.5:.5+(ph0-.72)/.28*.5);const el=Math.sin(ph*6.283);const az=ph*6.283;dayLight=clamp(el*2+.2,0,1);
  const sunDir=new THREE.Vector3(Math.cos(az)*Math.cos(Math.asin(el)),el,.45).normalize();
  if(sky){sky.material.uniforms.sunPosition.value.copy(sunDir);sky.position.set(px,0,pz);}
  const moonDir=sunDir.clone().multiplyScalar(-1);const lightDir=el>-.05?sunDir:moonDir;
  sun.position.set(px+lightDir.x*60,py+Math.max(.15,lightDir.y)*60,pz+lightDir.z*60);sun.target.position.set(px,py,pz);
  sun.intensity=el>-.05?.3+2.1*clamp(el*2.5,0,1):.35;sun.color.set(el>.25?'#fff2dc':el>-.05?'#ffb070':'#9ab0ff');
  hemi.intensity=.15+.5*dayLight;hemi.color.set(dayLight>.4?'#cfe0ff':'#5a6a9a');
  stars.material.opacity=clamp(-el*3,0,1);stars.position.set(px,0,pz);moon.position.set(px+moonDir.x*400,moonDir.y*400,pz+moonDir.z*400);moon.material.opacity=clamp(-el*3,0,.9);
  const z=R.zone,fc=new THREE.Color(FOGC[z]).lerp(new THREE.Color('#0a0e18'),1-dayLight);scene.fog.color.lerp(fc,.05);
  scene.fog.near+=(FOGZ[z][0]*(.5+.5*dayLight)-scene.fog.near)*.04;scene.fog.far+=(FOGZ[z][1]*(.6+.4*dayLight)-scene.fog.far)*.04;
  if(!sky)scene.background=scene.fog.color;
  renderer.toneMappingExposure=.55+.35*dayLight;
  if(pmrem&&sky&&now-envT>(GFX==='high'?20:45)){envT=now;if(envRT)envRT.dispose();envRT=pmrem.fromScene(skyScene,0,.1,1000);scene.environment=envRT.texture;}
  const night=1-dayLight;for(const lm of lanternMats){if(lm.isSpriteMaterial)lm.opacity=.15+night*.85;else{lm.emissiveIntensity=.25+night*2.2;}}
  villageLights.forEach(l=>l.intensity=night*2.5*(R.zone===0?1:.3));
  if(grassMat&&grassMat.userData.sh)grassMat.userData.sh.uniforms.uTime.value=now;
  if(TEX.waterNi){TEX.waterNi.offset.x=now*.01;TEX.waterNi.offset.y=now*.006;}if(TEX.lavai){TEX.lavai.offset.x=now*.004;}
  updateGrass(px,pz);
  OCC.p.value.set(px,py+1.3,pz);OCC.c.value.copy(camera.position);
  // oyuncu
  const pm=pModel;pm.g.visible=!R.dead;
  const moving=Math.hypot(R.x-(pm.lx??R.x),R.y-(pm.ly??R.y))>.5;pm.lx=R.x;pm.ly=R.y;pm.t=(pm.t||0)+(moving?fdt:0);
  if(moving&&!mounted&&Math.sin(pm.t*11)>.95)sfx('step');
  let ry=Math.PI/2-R.face;if(R.spin>now)ry+=(R.spin-now)*30;
  if(mounted){if(!horse){horse=makeHorse();scene.add(horse.g);}horse.g.visible=!R.dead;horse.g.position.set(px,py,pz);horse.g.rotation.y=Math.PI/2-R.face;
    const s=moving?Math.sin(pm.t*13):0;horse.legs[0].rotation.x=s*.8;horse.legs[3].rotation.x=s*.8;horse.legs[1].rotation.x=-s*.8;horse.legs[2].rotation.x=-s*.8;horse.b.position.y=moving?Math.abs(s)*.12:0;horse.neck.rotation.x=moving?Math.sin(pm.t*13)*.08:0;
    pm.g.position.set(px,py+1.0+(moving?Math.abs(s)*.12:0),pz);pm.legs[0].rotation.z=.5;pm.legs[1].rotation.z=-.5;}
  else{if(horse)horse.g.visible=false;pm.g.position.set(px,py,pz);pm.legs[0].rotation.z=0;pm.legs[1].rotation.z=0;}
  pm.g.rotation.y=ry;
  let atk=null;if(R.swing>now){const p=(R.swing-now)/.22;atk=P.cls==='war'?-.2-2.6*p:-1.5;}
  animHuman(pm,moving&&!mounted,pm.t,atk,now);
  const wp=P.equip.weapon?P.equip.weapon.plus:0;
  if(pm.wmat){if(P.cls==='mag'){pm.wmat.emissiveIntensity=1+wp*.3;if(pm.orb)pm.orb.scale.setScalar(1+wp*.12);}else{pm.wmat.emissive.set(wp>=7?'#ffa020':wp>=4?'#4a8aff':'#000');pm.wmat.emissiveIntensity=wp>=4?(wp-3)/3:0;}}
  if(pm.armor){const at=P.equip.armor?P.equip.armor.t:0;pm.armor.material.color.set(ARMOR_TINT[at]);const ap=P.equip.armor?P.equip.armor.plus:0;pm.armor.material.emissive.set(ap>=7?'#ff9a20':'#000');pm.armor.material.emissiveIntensity=ap>=7?(ap-6)*.25:0;}
  if(wp>=7&&!paused&&Math.random()<.35)fx.push({x:R.x+rand(-14,14),y:R.y+rand(-14,14),z:py+rand(.6,2),vx:0,vy:0,vz:rand(.5,1.5),g:0,life:.7,max:.7,c:wp>=9?'#ff8a2a':'#ffd34d',sz:2});
  // evcil
  if(P.perm&&P.perm.pet&&!R.dead){if(!fox){fox=makeFox();scene.add(fox.g);fox.x=R.x-40;fox.y=R.y;}const fdx=R.x-fox.x,fdy=R.y-fox.y,fd=Math.hypot(fdx,fdy);
    let tx=R.x-Math.cos(R.face)*45,ty=R.y-Math.sin(R.face)*45;if(R.petTarget){tx=R.petTarget.x;ty=R.petTarget.y;}
    const ddx=tx-fox.x,ddy=ty-fox.y,dd=Math.hypot(ddx,ddy);const mv=dd>10;if(mv){const spd=Math.min(dd,(dd>200?600:S.speed*1.1)*fdt);fox.x+=ddx/dd*spd;fox.y+=ddy/dd*spd;fox.face=Math.atan2(ddy,ddx);}
    if(fd>900){fox.x=R.x;fox.y=R.y;}fox.t=(fox.t||0)+fdt;fox.g.visible=true;fox.g.position.set(fox.x*K,hAt(fox.x,fox.y),fox.y*K);fox.g.rotation.y=Math.PI/2-(fox.face||0);
    const s=mv?Math.sin(fox.t*16)*.7:0;fox.legs[0].rotation.x=s;fox.legs[3].rotation.x=s;fox.legs[1].rotation.x=-s;fox.legs[2].rotation.x=-s;}
  else if(fox)fox.g.visible=false;
  // npc
  npcModels.forEach((e,i)=>{e.t=(e.t||0)+fdt;animHuman(e,false,e.t,null,now);const n=NPCS[i];if(Math.hypot(n.x-R.x,n.y-R.y)<220)e.g.rotation.y=Math.atan2(R.x-n.x,R.y-n.y);});
  // canavarlar
  const stones=[],lim=Q.dist/K;
  for(const m of mons){if(m.dead)continue;if(Math.abs(m.x-R.x)>lim||Math.abs(m.y-R.y)>lim)continue;
    const e=sync(m,makeMon);const H=hAt(m.x,m.y);e.g.position.set(m.x*K,H,m.y*K);
    const mv=Math.hypot(m.x-(e.lx??m.x),m.y-(e.ly??m.y))>.2;e.lx=m.x;e.ly=m.y;e.t=(e.t||0)+(mv?fdt:fdt*.15);
    if(m.face!==undefined&&!m.stone)e.g.rotation.y=Math.PI/2-m.face;
    const fl=now-m.hitT<.1?1.1:1;e.g.scale.setScalar(e.sc*fl);const lunge=m.lunge>now;
    if(e.type==='human')animHuman(e,mv,e.t,lunge?-1.6:null,now);
    else if(e.type==='beast'||e.type==='frog'){const s=mv?Math.sin(e.t*(e.type==='frog'?8:14))*.7:0;e.legs[0].rotation.x=s;e.legs[3].rotation.x=s;e.legs[1].rotation.x=-s;e.legs[2].rotation.x=-s;
      if(e.head)e.head.position.z=(e.head.userData.z0??(e.head.userData.z0=e.head.position.z))+(lunge?.3:0);e.b.position.y=mv?Math.abs(Math.sin(e.t*14))*(e.type==='frog'?.25:.05):0;
      if(e.eyes&&!MT[m.key].look.includes('lava')&&m.key!=='lavkaplan'){const em=m.angry?MB('#ff3a20'):MB('#151010');if(e.eyes[0].material!==em){e.eyes[0].material=em;e.eyes[1].material=em;}}}
    else if(e.type==='ghost'){e.b.position.y=e.float+Math.sin(now*3+m.hx)*.15;e.b.rotation.z=Math.sin(now*2+m.hy)*.08;if(e.flame&&Math.random()<.3)fx.push({x:m.x+rand(-8,8),y:m.y+rand(-8,8),z:H+rand(1,2.4)*e.sc,vx:0,vy:0,vz:rand(1,2.5),g:0,life:.5,max:.5,c:'#ff8a2a',sz:2});}
    else if(e.type==='golem'){const s=mv?Math.sin(e.t*6)*.5:0;e.legs[0].rotation.x=s;e.legs[1].rotation.x=-s;e.arms[0].rotation.x=lunge?-1.8:-s*.6;e.arms[1].rotation.x=lunge?-1.8:s*.6;}
    else if(e.type==='dragon'){const w=Math.sin(now*4)*.45;for(const wg of e.wings)wg.rotation.z=wg.userData.sx*w;e.b.position.y=e.float+Math.sin(now*2)*.25;e.head.position.z=2.2+(lunge?.4:0);}
    else if(e.type==='stone'){e.rune.rotation.z+=fdt*1.5;e.rune.position.y=1+Math.sin(now*2)*.3;e.crystal.position.y=e.edge.position.y=2+Math.sin(now*1.5)*.08;e.crystal.rotation.y+=fdt*.3;e.edge.rotation.y=e.crystal.rotation.y;stones.push(m);}
  }
  stones.sort((a,b)=>dist(a,R)-dist(b,R));
  stoneLights.forEach((l,i)=>{const s=stones[i];if(s){l.position.set(s.x*K,hAt(s.x,s.y)+2.5,s.y*K);l.intensity=2.2+Math.sin(now*3+i)*.5;}else l.intensity=0;});
  const t=R.target;if(t&&!t.dead){targetRing.visible=true;targetRing.position.set(t.x*K,hAt(t.x,t.y)+.08,t.y*K);targetRing.scale.setScalar(t.size*K*1.6+.3);targetRing.rotation.y=now;}else targetRing.visible=false;
  if(R.moveTo){moveRing.visible=true;moveRing.position.set(R.moveTo.x*K,hAt(R.moveTo.x,R.moveTo.y)+.08,R.moveTo.y*K);moveRing.scale.setScalar(.4+Math.sin(now*6)*.08);}else moveRing.visible=false;
  for(const l of loot){const e=sync(l,makeLoot);e.g.position.set(l.x*K,hAt(l.x,l.y)+Math.sin(now*3+l.x)*.08,l.y*K);e.g.rotation.y=now*1.5;}
  for(const p of projs){const e=sync(p,makeProjM);const h=hAt(p.x,p.y)+(p.from==='e'&&p.src&&p.src.boss?2.4:1.3);e.g.position.set(p.x*K,h,p.y*K);
    const vx=p.vx||0,vy=p.vy||0;if(vx||vy)e.g.lookAt(p.x*K+vx,h,p.y*K+vy);}
  sweep();
  // parçacıklar
  let n=0;for(const f of fx){if(f.ring||f.slash||f.pillar||n>=PMAX)continue;if(f.z===undefined)f.z=hAt(f.x,f.y)+1;const a=clamp(f.life/f.max,0,1);
    if(!f.rgb)f.rgb=new THREE.Color(f.c);pPos[n*3]=f.x*K;pPos[n*3+1]=f.z;pPos[n*3+2]=f.y*K;pCol[n*3]=f.rgb.r*a;pCol[n*3+1]=f.rgb.g*a;pCol[n*3+2]=f.rgb.b*a;n++;}
  ptsGeo.setDrawRange(0,n);ptsGeo.attributes.position.needsUpdate=true;ptsGeo.attributes.color.needsUpdate=true;
  // ortam parçacıkları: ateş böcekleri / kor
  {const ap=ambPts.userData.p,arr=ambPts.geometry.attributes.position.array;const mode=R.zone===4?'ember':(night>.5&&(R.zone===1||R.zone===3))?'fly':R.zone===0?'petal':null;
    ambPts.material.opacity+=((mode?1:0)-ambPts.material.opacity)*.03;if(mode){ambPts.material.color.set(mode==='ember'?'#ff7a2a':mode==='fly'?'#d8ff80':'#ffc0d8');ambPts.material.size=mode==='petal'?.16:.22;}
    for(let i=0;i<160;i++){let q=ap[i];if(!q||Math.hypot(q.x-px,q.z-pz)>30){q=ap[i]={x:px+rand(-28,28),z:pz+rand(-28,28),y:0,ph:rand(0,6)};q.y=hAt(q.x/K,q.z/K)+rand(.3,4);}
      if(mode==='ember'){q.y+=fdt*rand(.5,1.5);if(q.y>hAt(q.x/K,q.z/K)+8)q.y=hAt(q.x/K,q.z/K);}else if(mode==='petal'){q.y-=fdt*.5;q.x+=fdt*.6;if(q.y<hAt(q.x/K,q.z/K))q.y+=5;}
      arr[i*3]=q.x+Math.sin(now+q.ph)*.4;arr[i*3+1]=q.y+Math.sin(now*1.7+q.ph)*.2;arr[i*3+2]=q.z+Math.cos(now*.8+q.ph)*.4;}ambPts.geometry.attributes.position.needsUpdate=true;}
  let ri=0,si=0,pi=0;
  for(const f of fx){
    if(f.ring){const p=f.t/f.max,m=ringPool.get(ri++);m.material.color.set(f.c);m.material.opacity=1-p;m.position.set(f.x*K,hAt(f.x,f.y)+.12,f.y*K);m.scale.setScalar((f.r0+(f.r1-f.r0)*p)*K);}
    else if(f.slash){const p=f.t/f.max,m=slashPool.get(si++);m.material.color.set(f.c);m.material.opacity=(1-p)*.55;m.position.set(f.x*K,hAt(f.x,f.y)+1.25,f.y*K);m.rotation.set(f.tilt||0,Math.PI/2-f.a+p*1.2*(f.dir||1),0);m.scale.setScalar(f.r*K*.62*(1+p*.25));}
    else if(f.pillar){const p=f.t/f.max,m=pillarPool.get(pi++);m.material.color.set(f.c);m.material.opacity=(1-p)*(1-p)*.3;m.position.set(f.x*K,hAt(f.x,f.y)+2.5,f.y*K);m.scale.set(f.r*K*.7*(1-p*.6),5+p*4,f.r*K*.7*(1-p*.6));}
  }
  for(const a of areas){if(a.noRing)continue;const m=ringPool.get(ri++);m.material.color.set(a.color);m.material.opacity=.5;m.position.set(a.x*K,hAt(a.x,a.y)+.12,a.y*K);m.scale.setScalar(a.r*K);}
  ringPool.hideFrom(ri);slashPool.hideFrom(si);pillarPool.hideFrom(pi);
  teles.forEach((tl,i)=>{const p=clamp((now-tl.t0)/(tl.at-tl.t0),0,1),H=hAt(tl.x,tl.y)+.1;const f=telePool.get(i);f.material.opacity=.15+.25*p;f.position.set(tl.x*K,H,tl.y*K);f.scale.setScalar(tl.r*K);
    const r=teleEdge.get(i);r.position.set(tl.x*K,H+.02,tl.y*K);r.scale.setScalar(Math.max(.05,tl.r*K*p));});
  telePool.hideFrom(teles.length);teleEdge.hideFrom(teles.length);
  bolts.forEach((b,i)=>{const l=boltPool.get(i),a=l.geometry.attributes.position.array;for(let k=0;k<10;k++){const q=k/9,x=b.x1+(b.x2-b.x1)*q,y=b.y1+(b.y2-b.y1)*q;const j=k&&k<9;
    a[k*3]=x*K+(j?rand(-.45,.45):0);a[k*3+1]=hAt(x,y)+1.3+(j?rand(-.45,.45):0);a[k*3+2]=y*K+(j?rand(-.45,.45):0);}l.geometry.attributes.position.needsUpdate=true;l.geometry.computeBoundingSphere();});
  boltPool.hideFrom(bolts.length);
  if(composer)composer.render();else renderer.render(scene,camera);
}
