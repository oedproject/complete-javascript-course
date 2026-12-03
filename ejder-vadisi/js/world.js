'use strict';
/* ============ Ejder Vadisi · grafik motoru v4 (Three.js r170, gerçek modeller) ============ */
const K=1/24;
let GFX='high';try{GFX=localStorage.getItem('ev-gfx4')||'high';}catch(e){}
const Q={high:{dpr:2,shadow:4096,grassR:30,grassCell:.42,water:true,bloom:true,dist:48,view:105,lights:true,msaa:4,trees:1},
         mid:{dpr:1.5,shadow:2048,grassR:22,grassCell:.55,water:true,bloom:true,dist:40,view:85,lights:true,msaa:2,trees:.8},
         low:{dpr:1,shadow:1024,grassR:14,grassCell:.8,water:false,bloom:false,dist:32,view:65,lights:false,msaa:0,trees:.55}}[GFX]||{};
const sstep=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
function hAt(x,y){const d=Math.hypot(x-CX,y-CY)/TILE,u=x*K,v=y*K;
  let h=Math.sin(u*.11)*Math.cos(v*.09)*1.4+Math.sin(u*.27+1.3)*Math.sin(v*.23+.7)*.6+Math.sin((u+v)*.05)*1.1+Math.sin(u*.61+v*.43)*.16+Math.sin(u*1.7+v*.9)*.04;
  const w2=sstep(18,23,d)*(1-sstep(30,34,d)),w3=sstep(30,34,d)*(1-sstep(42,46,d)),w4=sstep(42,46,d);
  h=h*(1+.8*w2-.3*w3+.6*w4)+1.6*w2-.8*w3+.6*w4;
  return h*sstep(8.2,11.5,d);}
/* --- gürültü + prosedürel dokular (yalnızca köy yapıları ve efektler için) --- */
function vn3(x,y,z){const ix=Math.floor(x),iy=Math.floor(y),iz=Math.floor(z),fx=x-ix,fy=y-iy,fz=z-iz;const s=t=>t*t*(3-2*t);const ux=s(fx),uy=s(fy),uz=s(fz);
  const h=(a,b,c)=>hash(a*31+c*17,b*57+c*13);const l=(a,b,t)=>a+(b-a)*t;
  return l(l(l(h(ix,iy,iz),h(ix+1,iy,iz),ux),l(h(ix,iy+1,iz),h(ix+1,iy+1,iz),ux),uy),l(l(h(ix,iy,iz+1),h(ix+1,iy,iz+1),ux),l(h(ix,iy+1,iz+1),h(ix+1,iy+1,iz+1),ux),uy),uz);}
function fbm2(x,y,o=4){let a=0,f=1,w=.5,n=0;for(let i=0;i<o;i++){a+=vn3(x*f,y*f,i*7.1)*w;n+=w;f*=2;w*=.5;}return a/n;}
function canvasTex(size,draw,srgb=true){const c=document.createElement('canvas');c.width=c.height=size;const g=c.getContext('2d');draw(g,size);
  const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t;}
function noiseImg(g,S,fn){const im=g.createImageData(S,S);for(let y=0;y<S;y++)for(let x=0;x<S;x++){const[r,gg,b,a]=fn(x,y);const i=(y*S+x)*4;im.data[i]=r;im.data[i+1]=gg;im.data[i+2]=b;im.data[i+3]=a??255;}g.putImageData(im,0,0);}
function tileNoise(x,y,S,sc,o){const u=x/S,v=y/S;const a=fbm2(u*sc,v*sc,o),b=fbm2((u-1)*sc,v*sc,o),c=fbm2(u*sc,(v-1)*sc,o),d=fbm2((u-1)*sc,(v-1)*sc,o);return(a*(1-u)+b*u)*(1-v)+(c*(1-u)+d*u)*v;}
function normalFromHeight(H,S,str){const c=document.createElement('canvas');c.width=c.height=S;const g=c.getContext('2d');const im=g.createImageData(S,S);
  for(let y=0;y<S;y++)for(let x=0;x<S;x++){const hL=H[y*S+((x-1+S)%S)],hR=H[y*S+((x+1)%S)],hU=H[((y-1+S)%S)*S+x],hD=H[((y+1)%S)*S+x];
    let nx=(hL-hR)*str,ny=(hU-hD)*str,nz=1;const l=Math.hypot(nx,ny,nz);const i=(y*S+x)*4;im.data[i]=(nx/l*.5+.5)*255;im.data[i+1]=(ny/l*.5+.5)*255;im.data[i+2]=(nz/l*.5+.5)*255;im.data[i+3]=255;}
  g.putImageData(im,0,0);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;return t;}
const TEX={};
function buildTextures(){
  const S=256;
  TEX.noise=canvasTex(S,g=>noiseImg(g,S,(x,y)=>{const a=tileNoise(x,y,S,4,5)*255,b=tileNoise(x+77,y+31,S,16,3)*255,c=Math.abs(tileNoise(x,y,S,7,4)-.5)*510;return[a,b,c];}),false);
  TEX.wood=canvasTex(128,g=>noiseImg(g,128,(x,y)=>{const n=fbm2(x/128*30,y/128*3,3),pl=(y%32<2)?.55:1;const v=(120+n*90)*pl;return[v,v*.72,v*.48];}));
  TEX.plaster=canvasTex(128,g=>noiseImg(g,128,(x,y)=>{const n=fbm2(x/128*6,y/128*6,4);const v=215+n*35;return[v,v*.96,v*.9];}));
  const H3=new Float32Array(S*S);
  TEX.roof=canvasTex(S,g=>noiseImg(g,S,(x,y)=>{const col=(x%32)/32,row=(y%24)/24;const curve=Math.sin(col*Math.PI);H3[y*S+x]=curve*.8+(row<.15?-.5:0);const v=.55+curve*.45-(row<.12?.25:0);return[255*v,255*v,255*v];}));
  TEX.roofN=normalFromHeight(H3,S,3);
  const H4=new Float32Array(S*S);
  TEX.flag=canvasTex(S,g=>noiseImg(g,S,(x,y)=>{const bx=Math.floor((x+(Math.floor(y/64)%2)*32)/64),by=Math.floor(y/64);const gx=(x+(Math.floor(y/64)%2)*32)%64,gy=y%64;
    const edge=gx<3||gy<3;const n=tileNoise(x,y,S,10,3),t=hash(bx,by)*.25;H4[y*S+x]=edge?0:.6+n*.4;const v=edge?90:150+n*60+t*60;return[v,v*.96,v*.9];}));
  TEX.flagN=normalFromHeight(H4,S,4);
  TEX.glow=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d');const gr=g.createRadialGradient(32,32,0,32,32,32);
    gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(.25,'rgba(255,255,255,.6)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,64,64);return new THREE.CanvasTexture(c);})();
  TEX.lava=canvasTex(S,g=>noiseImg(g,S,(x,y)=>{const n=Math.abs(tileNoise(x,y,S,6,4)-.5);const c=n<.04?1-n/.04:0;return[255*c,120*c,20*c];}));
  const H6=new Float32Array(128*128);for(let y=0;y<128;y++)for(let x=0;x<128;x++)H6[y*128+x]=((x%4<2)^(y%4<2)?.6:.4)+hash(x,y)*.2;TEX.clothN=normalFromHeight(H6,128,2);TEX.clothN.repeat.set(4,4);
}
/* --- varlıklar --- */
const AS={};
async function loadAssets(onP){
  const gl=new THREE.GLTFLoader(),tl=new THREE.TextureLoader();
  const J=[['soldier','Soldier.json'],['xbot','Xbot.json'],['horse','Horse.json'],['fox','Fox.json'],['parrot','Parrot.json'],['rock1','rock1.json'],['rock2','rock2.json'],['rock3','rock3.json'],
    ['grass','grass.json'],['fw','flower_white.json'],['fb','flower_blue.json'],['fy','flower_yellow.json'],
    ['mossB','ph/rock_moss_set_02.json'],['fern','ph/fern_02.json'],['stump','ph/tree_stump_01.json'],['barrel','ph/wine_barrel_01.json'],['crate','ph/wooden_crate_01.json'],
    ['lantern','ph/wooden_lantern_01.json'],['shield','ph/kite_shield.json'],['estoc','ph/antique_estoc.json'],['bucket','ph/wooden_bucket_01.json']];
  const TX=[['grassT','grass.jpg',1],['dirt','ph/brown_mud_leaves_01_diff.jpg',1],['dirtN','ph/brown_mud_leaves_01_nor.jpg',0],['rockT','ph/rocky_terrain_02_diff.jpg',1],['ashT','ph/burned_ground_01_diff.jpg',1],
    ['roofT','ph/clay_roof_tiles_02_diff.jpg',1],['roofN','ph/clay_roof_tiles_02_nor.jpg',0],['wallT','ph/plastered_stone_wall_diff.jpg',1],['wallN','ph/plastered_stone_wall_nor.jpg',0],
    ['woodT','ph/medieval_wood_diff.jpg',1],['woodN','ph/medieval_wood_nor.jpg',0],['cobT','ph/cobblestone_floor_01_diff.jpg',1],['cobN','ph/cobblestone_floor_01_nor.jpg',0],['waterN','waternormals.jpg',0]];
  let n=0;const tot=J.length+TX.length+1;const step=()=>onP&&onP(++n/tot);
  await Promise.all([...J.map(async([k,f])=>{AS[k]=await loadGL(gl,'assets/'+f);step();}),
    ...TX.map(async([k,f,srgb])=>{const t=await tl.loadAsync('assets/'+f);t.wrapS=t.wrapT=THREE.RepeatWrapping;if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;AS[k]=t;step();}),
    (async()=>{const r=await fetch('assets/quarry_01_1k.json');const bin=Uint8Array.from(atob((await r.json()).hdr),c=>c.charCodeAt(0));const ld=new THREE.RGBELoader();const d=ld.parse(bin.buffer);const t=new THREE.DataTexture(d.data,d.width,d.height,THREE.RGBAFormat,d.type);t.colorSpace=THREE.LinearSRGBColorSpace;t.minFilter=t.magFilter=THREE.LinearFilter;t.generateMipmaps=false;t.flipY=true;t.needsUpdate=true;AS.hdr=t;AS.hdr.mapping=THREE.EquirectangularReflectionMapping;step();})()]);
}
/* glTF JSON → bellekte GLB: data: adreslerini fetch etmeden çöz (Artifact görüntüleyicisi ve file:// için) */
const b64=s=>{const bin=atob(s);const u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return u;};
async function loadGL(gl,url){const r=await fetch(url);if(!r.ok)throw new Error(url+' '+r.status);const j=await r.json();
  const buf=j.buffers&&j.buffers[0];let bin=new Uint8Array(0);
  if(buf&&buf.uri&&buf.uri.startsWith('data:')){bin=b64(buf.uri.slice(buf.uri.indexOf(',')+1));delete buf.uri;}
  const enc=new TextEncoder().encode(JSON.stringify(j));const jl=(enc.length+3)&~3,bl=(bin.length+3)&~3;
  const out=new Uint8Array(12+8+jl+(bl?8+bl:0));const dv=new DataView(out.buffer);
  dv.setUint32(0,0x46546C67,true);dv.setUint32(4,2,true);dv.setUint32(8,out.length,true);
  dv.setUint32(12,jl,true);dv.setUint32(16,0x4E4F534A,true);out.fill(0x20,20,20+jl);out.set(enc,20);
  if(bl){dv.setUint32(20+jl,bl,true);dv.setUint32(24+jl,0x004E4942,true);out.set(bin,28+jl);}
  return gl.parseAsync(out.buffer,url.slice(0,url.lastIndexOf('/')+1));}
const firstMesh=gl=>{let m=null;gl.scene.traverse(o=>{if(!m&&o.isMesh)m=o;});return m;};
/* Poly Haven (CC0) modelleri: parçaları dünya dönüşümüyle pişir */
function parts(gl,opt={}){gl.scene.updateMatrixWorld(true);const out=[];gl.scene.traverse(o=>{if(!o.isMesh)return;const g=o.geometry.clone();g.applyMatrix4(o.matrixWorld);
  if(opt.center){g.computeBoundingBox();const b=g.boundingBox;g.translate(-(b.min.x+b.max.x)/2,-b.min.y-(opt.sink||0)*(b.max.y-b.min.y),-(b.min.z+b.max.z)/2);}
  const m=o.material;if(m.map)m.map.anisotropy=8;out.push({g,m,name:o.name});});return out;}
function propMesh(key,s=1){const g=new THREE.Group();for(const p of parts(AS[key])){const m=new THREE.Mesh(p.g,p.m);m.castShadow=m.receiveShadow=true;m.name=p.name;g.add(m);}g.scale.setScalar(s);return g;}
function prop(par,key,pos,ry=0,s=1){const g=propMesh(key,s);g.position.set(...pos);g.rotation.y=ry;par.add(g);return g;}
const rep=(t,x,y=x)=>{const c=t.clone();c.needsUpdate=true;c.repeat.set(x,y);c.wrapS=c.wrapT=THREE.RepeatWrapping;return c;};
const meshes=gl=>{const a=[];gl.scene.updateMatrixWorld(true);gl.scene.traverse(o=>{if(o.isMesh)a.push(o);});return a;};

/* --- kamera ile oyuncu arasındaki bitki örtüsünü seyrelt --- */
const OCC={p:{value:new THREE.Vector3()},c:{value:new THREE.Vector3()}};
const WIND={value:0};
function occl(mat){const prev=mat.onBeforeCompile;mat.onBeforeCompile=(s,r)=>{if(prev)prev(s,r);s.uniforms.uOP=OCC.p;s.uniforms.uOC=OCC.c;
  s.vertexShader='varying vec3 vOW;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nvec4 owp=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nowp=instanceMatrix*owp;\n#endif\nvOW=(modelMatrix*owp).xyz;');
  s.fragmentShader='uniform vec3 uOP;uniform vec3 uOC;varying vec3 vOW;\n'+s.fragmentShader.replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
    vec3 oab=uOC-uOP;float ot=clamp(dot(vOW-uOP,oab)/dot(oab,oab),0.,1.);float od=length(vOW-(uOP+oab*ot));
    if(ot>.06&&ot<.97&&od<2.4){float th=smoothstep(.9,2.4,od)*.85+.08;vec2 bp=mod(floor(gl_FragCoord.xy),4.);
      float by=mod(bp.x*4.+bp.y*11.+bp.y*bp.x*2.,16.)/16.;if(by>th)discard;}`);};
  const k=mat.customProgramCacheKey?mat.customProgramCacheKey():'';mat.customProgramCacheKey=()=>k+'occ';return mat;}
function windMat(mat,amp,hRef){mat.onBeforeCompile=s=>{s.uniforms.uTime=WIND;
  s.vertexShader='uniform float uTime;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    vec3 ip=vec3(0.);
    #ifdef USE_INSTANCING
    ip=instanceMatrix[3].xyz;
    #endif
    float wph=uTime*1.7+ip.x*.23+ip.z*.19;float wa=clamp(position.y/${hRef.toFixed(2)},0.,1.);wa*=wa*${amp.toFixed(3)};
    transformed.x+=(sin(wph+position.x*.13)*.7+sin(wph*2.7+position.z*.2)*.3)*wa;transformed.z+=(cos(wph*.8+position.z*.13)*.5)*wa;`);};
  mat.customProgramCacheKey=()=>'wind'+amp+hRef;return mat;}
const MC={};
function M(c,o){const k='S'+c+(o?JSON.stringify(o,(k,v)=>v&&v.isTexture?v.uuid:v):'');return MC[k]||(MC[k]=new THREE.MeshStandardMaterial(Object.assign({color:c,roughness:.8,metalness:0},o)));}
function MB(c,o){const k='B'+c+(o?JSON.stringify(o):'');return MC[k]||(MC[k]=new THREE.MeshBasicMaterial(Object.assign({color:c},o)));}
const MET=c=>M(c,{metalness:.9,roughness:.28});
let GS,GSs,GB,GC,GCo,GO,GD,GT,GR,GCi,GCOIN,GSLASH,GCAP;
function initGeo(){GS=new THREE.SphereGeometry(1,20,14);GSs=new THREE.SphereGeometry(1,10,8);GB=new THREE.BoxGeometry(1,1,1);GC=new THREE.CylinderGeometry(1,1,1,14);
  GCo=new THREE.ConeGeometry(1,1,14);GO=new THREE.OctahedronGeometry(1,0);GD=new THREE.DodecahedronGeometry(1,0);GT=new THREE.TorusGeometry(1,.06,8,40);GCAP=new THREE.CapsuleGeometry(1,1,4,10);
  GR=new THREE.RingGeometry(.86,1,48);GR.rotateX(-Math.PI/2);GCi=new THREE.CircleGeometry(1,48);GCi.rotateX(-Math.PI/2);GCOIN=new THREE.CylinderGeometry(1,1,.3,16);
  GSLASH=new THREE.RingGeometry(1.05,1.4,28,1,-1.1,2.2);GSLASH.rotateX(-Math.PI/2);}
function A(par,geo,mat,p,s,r,noShadow){const m=new THREE.Mesh(geo,mat);m.position.set(p[0],p[1],p[2]);if(s)m.scale.set(s[0],s[1],s[2]);if(r)m.rotation.set(r[0],r[1],r[2]);m.castShadow=!noShadow;m.receiveShadow=true;par.add(m);return m;}
function glowSprite(par,color,size,p,op=1){const s=new THREE.Sprite(new THREE.SpriteMaterial({map:TEX.glow,color,transparent:true,opacity:op,blending:THREE.AdditiveBlending,depthWrite:false}));s.scale.set(size,size,1);if(p)s.position.set(p[0],p[1],p[2]);par.add(s);return s;}
function displace(geo,amt,freq,seed=0){const p=geo.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i);const l=Math.hypot(x,y,z)||1;
  const n=(vn3(x*freq+seed,y*freq,z*freq)-.5)*2*amt;p.setXYZ(i,x+x/l*n,y+y/l*n,z+z/l*n);}geo.computeVertexNormals();return geo;}

/* ============ Karakterler (iskeletli, animasyonlu) ============ */
const TPL={};
function prepTemplates(){
  const clips=(gl,map)=>{const o={};for(const a of gl.animations){const k=a.name.toLowerCase();o[map&&map[k]||k]=a;}return o;};
  TPL.soldier={src:AS.soldier.scene,clips:clips(AS.soldier),s:1,h:1.83,biped:1,flip:1};
  TPL.xbot={src:AS.xbot.scene,clips:clips(AS.xbot),s:1,h:1.8,biped:1};
  TPL.fox={src:AS.fox.scene,clips:clips(AS.fox,{survey:'idle'}),s:.0105,h:.85,quad:1};
  // eyer yüksekliği: atın gövde ortasındaki en yüksek nokta
  const hm=firstMesh(AS.horse);const p=hm.geometry.attributes.position;let top=0,zmin=1e9,zmax=-1e9;for(let i=0;i<p.count;i++){zmin=Math.min(zmin,p.getZ(i));zmax=Math.max(zmax,p.getZ(i));}
  const zc=zmin+(zmax-zmin)*.42;for(let i=0;i<p.count;i++)if(Math.abs(p.getZ(i)-zc)<(zmax-zmin)*.08)top=Math.max(top,p.getY(i));TPL.horseSaddle=top;
}
const _q=new THREE.Quaternion(),_q2=new THREE.Quaternion(),_v3=new THREE.Vector3(),_ax=new THREE.Vector3();
function rotBone(b,axis,ang){if(!b||!ang)return;b.parent.getWorldQuaternion(_q2);_q.setFromAxisAngle(axis,ang);const t=_q2.clone().invert().multiply(_q).multiply(_q2);b.quaternion.premultiply(t);b.updateMatrixWorld(true);}
function desat(mat,amt,lava){mat.onBeforeCompile=s=>{s.uniforms.uDs={value:amt};s.uniforms.uTime=WIND;
  s.fragmentShader='uniform float uDs;uniform float uTime;\n'+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
    float lum=dot(diffuseColor.rgb,vec3(.3,.59,.11));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(lum)*1.25,uDs);`)
  +'';if(lava)s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
    totalEmissiveRadiance+=vec3(1.,.35,.05)*pow(1.-lum,6.)*(1.4+sin(uTime*3.)*.4);`);};mat.customProgramCacheKey=()=>'ds'+amt+(lava?'l':'');}
function makeChar(t,o={}){
  const tp=TPL[t];const root=THREE.SkeletonUtils.clone(tp.src);const holder=new THREE.Group();holder.add(root);const g=new THREE.Group();g.add(holder);
  const sc=tp.s*(o.s||1);holder.scale.setScalar(sc);if(tp.flip)root.rotation.y=Math.PI;const mats=[];
  root.traverse(m=>{if(!m.isMesh)return;m.castShadow=true;m.receiveShadow=true;m.frustumCulled=false;
    let mt=m.material.clone();
    if(o.ghost){mt=new THREE.MeshStandardMaterial({color:o.ghost,emissive:o.ghost,emissiveIntensity:o.flame?1.6:.55,transparent:true,opacity:o.flame?.8:.55,roughness:.4,depthWrite:false});m.castShadow=false;}
    else if(o.stone){mt=new THREE.MeshStandardMaterial({color:o.lava?'#3a3230':'#8a8278',map:TPL.rockMap,normalMap:TPL.rockN,roughness:1,
      ...(o.lava?{emissive:'#ff5a10',emissiveMap:TEX.lava,emissiveIntensity:1.6}:{})});}
    else{if(o.col)mt.color=new THREE.Color(o.col);if(o.metal){mt.metalness=.75;mt.roughness=.35;}
      if(o.visor&&/visor/i.test(m.name+mt.name)){mt.emissive=new THREE.Color(o.visor);mt.emissiveIntensity=1.4;mt.color=new THREE.Color('#111');}
      if(o.emis&&!/visor/i.test(m.name)){mt.emissive=new THREE.Color(o.emis);mt.emissiveIntensity=.35;}
      if(o.desat||o.lava)desat(mt,o.desat||0,o.lava);}
    m.material=mt;mats.push(mt);});
  const mixer=new THREE.AnimationMixer(root);const AC={};for(const k in tp.clips)AC[k]=mixer.clipAction(tp.clips[k]);
  const bones={};root.traverse(b=>{if(b.isBone)bones[b.name.replace(/^mixamorig:?/,'')]=b;});
  const e={g,holder,root,mixer,A:AC,bones,mats,cur:null,type:tp.quad?'quad':'biped',tpl:t,h:tp.h*(o.s||1),sc:1,o,yaw:0,spd:0,float:o.float||0};
  e.idle=o.idle&&AC[o.idle]?o.idle:'idle';play(e,e.idle,0);e.mixer.update(Math.random()*3);
  g.updateMatrixWorld(true);
  if(o.weapon)attachWeapon(e,o.weapon);
  if(o.eyes&&bones.Head)eyes(e,o.eyes);
  if(o.cape&&bones.Spine2)cape(e,o.cape);
  return e;}
function play(e,name,fade=.22){const a=e.A[name]||e.A.idle;if(!a||e.cur===a)return;a.enabled=true;a.setEffectiveWeight(1);a.reset().play();if(e.cur&&fade)a.crossFadeFrom(e.cur,fade,false);else if(e.cur)e.cur.stop();e.cur=a;}
function boneAttach(e,bone,obj){const ws=bone.getWorldScale(_v3).x/(e.holder.scale.x||1);obj.scale.multiplyScalar(1/ws);bone.add(obj);return obj;}
function weaponMesh(kind){const g=new THREE.Group();let glowMat=null,orb=null;
  if((kind==='sword'||kind==='bigsword')&&AS.estoc){const L=kind==='bigsword'?1.05:.82;for(const p of parts(AS.estoc)){const m=new THREE.Mesh(p.g,p.m.clone());m.castShadow=true;m.scale.setScalar(L);m.position.y=-.02;g.add(m);glowMat=m.material;}return{g,glowMat,orb};}
  if(kind==='sword'||kind==='bigsword'||kind==='blade'){const L=kind==='bigsword'?1.35:kind==='blade'?.75:1.0;
    const steel=new THREE.MeshStandardMaterial({color:'#dfe6ee',metalness:1,roughness:.16});glowMat=steel;
    const bl=new THREE.BoxGeometry(.05,L,.012);bl.translate(0,L/2+.12,0);A(g,bl,steel,[0,0,0]);
    A(g,new THREE.ConeGeometry(.036,.12,4),steel,[0,L+.18,0],[1,1,.24],[0,Math.PI/4,0]);
    A(g,GB,MET(kind==='blade'?'#5a5a5a':'#c9a24a'),[0,.1,0],[.26,.035,.05]);A(g,GC,M('#3a2418',{roughness:.6}),[0,-.02,0],[.022,.2,.022]);A(g,GS,MET('#c9a24a'),[0,-.13,0],[.035,.035,.035]);}
  else if(kind==='staff'){const oc='#9fc0ff';glowMat=new THREE.MeshStandardMaterial({color:oc,emissive:oc,emissiveIntensity:2});
    A(g,GC,M('#4a2e1a',{roughness:.7}),[0,.35,0],[.022,1.7,.022]);A(g,GS,glowMat,[0,1.27,0],[.08,.08,.08],null,1);A(g,GT,MET('#d8b45a'),[0,1.27,0],[.11,.11,.11],[Math.PI/2,0,0]);orb=glowSprite(g,oc,.8,[0,1.27,0],.8);}
  else if(kind==='bow'){glowMat=new THREE.MeshStandardMaterial({color:'#5a3418',roughness:.5});const c=new THREE.TorusGeometry(.62,.018,6,24,Math.PI*.9);c.rotateZ(Math.PI/2-Math.PI*.45);A(g,c,glowMat,[0,0,-.3],null,[0,Math.PI/2,0]);
    const sg=new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0,.6,-.1),new THREE.Vector3(0,-.6,-.1)]);g.add(new THREE.Line(sg,new THREE.LineBasicMaterial({color:'#ddd'})));}
  return{g,glowMat,orb};}
function attachWeapon(e,kind){const w=weaponMesh(kind);const hand=kind==='bow'?e.bones.LeftHand:e.bones.RightHand;if(!hand)return;
  w.g.position.set(0,.09,.03);if(kind!=='bow')w.g.rotation.set(Math.PI/2,0,0);else w.g.rotation.set(0,0,Math.PI/2);
  boneAttach(e,hand,w.g);w.g.position.multiplyScalar(1/(hand.getWorldScale(_v3).x/(e.holder.scale.x||1)));e.weapon=w;
  if((kind==='sword'||kind==='bigsword')&&AS.shield)attachShield(e);}
/* kalkan: sol ön kola bağlı, yüzü dışarı bakar (Poly Haven kite_shield) */
function attachShield(e){const b=e.bones.LeftForeArm;if(!b)return;const s=propMesh('shield',.62);e.g.updateMatrixWorld(true);
  const bq=b.getWorldQuaternion(new THREE.Quaternion()),hq=e.holder.getWorldQuaternion(new THREE.Quaternion());
  const along=new THREE.Vector3(0,1,0).applyQuaternion(bq),face=new THREE.Vector3(SHIELD_SIDE,0,0).applyQuaternion(hq);face.addScaledVector(along,-face.dot(along)).normalize();
  const Y=along.clone().negate(),X=new THREE.Vector3().crossVectors(Y,face).normalize();const wq=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X,Y,face));
  s.quaternion.copy(bq.clone().invert().multiply(wq));const ws=b.getWorldScale(_v3).x;
  s.position.copy(along.clone().multiplyScalar(.16).addScaledVector(face,.07)).applyQuaternion(bq.clone().invert()).multiplyScalar(e.holder.scale.x/ws);
  s.scale.multiplyScalar(e.holder.scale.x/ws);b.add(s);e.shield=s;}
const SHIELD_SIDE=1;
function eyes(e,c){const h=e.bones.Head;const g=new THREE.Group();for(const sx of[-1,1])A(g,GSs,MB(c),[sx*.035,.08,.1],[.018,.012,.01],null,1);glowSprite(g,c,.3,[0,.08,.11],.7);boneAttach(e,h,g);g.position.multiplyScalar(1/(h.getWorldScale(_v3).x/(e.holder.scale.x||1)));}
function cape(e,c){const b=e.bones.Spine2;const geo=new THREE.PlaneGeometry(.46,.92,6,10);geo.translate(0,-.5,0);
  const mat=new THREE.MeshStandardMaterial({color:c,roughness:.85,side:THREE.DoubleSide,normalMap:TEX.clothN});
  mat.onBeforeCompile=s=>{s.uniforms.uTime=WIND;s.uniforms.uSw=e.capeSw={value:0};s.vertexShader='uniform float uTime;uniform float uSw;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    float cy=-position.y;transformed.z-=cy*cy*(.16+uSw*.3)+sin(uTime*4.+cy*3.)*.03*cy;transformed.x*=1.+cy*.3;transformed.z+=sin(position.x*30.)*.022*(.25+cy);`);};
  const m=new THREE.Mesh(geo,mat);m.castShadow=true;const g=new THREE.Group();g.add(m);g.position.set(0,1.47*(e.o.s||1),-.17);g.scale.setScalar(e.o.s||1);e.g.add(g);e.cape=g;}
/* hareket + animasyon: hız ölçülür, yürüme/koşma seçilir, yön yumuşak döner */
function lerpAng(a,b,t){let d=((b-a+Math.PI)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)-Math.PI;return a+d*t;}
function driveChar(e,x,z,y,targetYaw,dt,opt={}){
  if(e.px===undefined){e.px=x;e.pz=z;e.yaw=targetYaw;}
  const v=Math.hypot(x-e.px,z-e.pz)/Math.max(dt,1e-4);e.px=x;e.pz=z;e.spd+=(v-e.spd)*Math.min(1,dt*10);
  e.yaw=lerpAng(e.yaw,targetYaw,Math.min(1,dt*(opt.turn||12)));e.g.position.set(x,y,z);e.g.rotation.y=e.yaw;
  const sp=opt.forceIdle?0:e.spd,s=e.o.s||1;
  if(sp<.25)play(e,e.idle);else if(e.type==='quad'){if(sp<2.6*s){play(e,'walk');e.A.walk.timeScale=clamp(sp/(1.3*s),.6,2);}else{play(e,'run');e.A.run.timeScale=clamp(sp/(5.2*s),.6,1.8);}}
  else if(sp<3*s){play(e,'walk');if(e.A.walk)e.A.walk.timeScale=clamp(sp/(1.5*s),.6,1.9);}else{play(e,'run');if(e.A.run)e.A.run.timeScale=clamp(sp/(5.5*s),.7,1.5);}
  e.mixer.update(dt);e.g.updateMatrixWorld(true);}
/* saldırı: kemik üzerine işlem sonrası el ile hareket */
function attackPose(e,p,kind){if(p<=0)return;const B=e.bones,s=Math.sin(p*Math.PI);
  e.g.getWorldQuaternion(_q2);const right=_ax.set(1,0,0).applyQuaternion(_q2).clone(),up=new THREE.Vector3(0,1,0),fwd=new THREE.Vector3(0,0,1).applyQuaternion(_q2);
  if(e.type==='quad'){rotBone(B.b_Spine02_03||B.b_Spine01_02,right,s*.25);rotBone(B.b_Neck_04,right,s*.5);e.holder.position.z=s*.25;return;}
  if(kind==='bow'||kind==='cast'){rotBone(B.Spine2,up,-s*.5);rotBone(B.LeftArm,right,-s*1.3);rotBone(B.RightArm,right,-s*1.1);return;}
  // kılıç: yukarıdan çapraz kesik
  const ph=p<.35?p/.35:1-(p-.35)/.65;rotBone(B.Spine1,up,(.5-ph)*.9*s+.0);rotBone(B.Spine2,right,ph*.25);
  rotBone(B.RightArm,right,-ph*2.3);rotBone(B.RightArm,fwd,-ph*.6);rotBone(B.RightForeArm,right,-ph*.6);}
function sitPose(e,bob){const B=e.bones;e.g.getWorldQuaternion(_q2);const right=new THREE.Vector3(1,0,0).applyQuaternion(_q2),fwd=new THREE.Vector3(0,0,1).applyQuaternion(_q2);
  for(const[sd,ul,l,f]of[[1,B.LeftUpLeg,B.LeftLeg,B.LeftFoot],[-1,B.RightUpLeg,B.RightLeg,B.RightFoot]]){rotBone(ul,right,-1.35);rotBone(ul,fwd,-sd*.42);rotBone(l,right,1.55);rotBone(f,right,-.3);}
  rotBone(B.Spine,right,.12+bob*.05);rotBone(B.LeftArm,right,-.55);rotBone(B.RightArm,right,-.55);rotBone(B.LeftForeArm,right,-.7);rotBone(B.RightForeArm,right,-.7);}

/* ============ Ağaçlar (ez-tree üretici) ============ */
const TV={};
function treeVariant(key,preset,seed,mod,targetH){
  const t=new THREE.Tree();t.options.copy(THREE.TreePreset[preset]);t.options.seed=seed;if(mod)mod(t.options);t.generate();
  const bg=t.branchesMesh.geometry,lg=t.leavesMesh.geometry,bm0=t.branchesMesh.material,lm0=t.leavesMesh.material;
  bg.computeBoundingBox();const h=Math.max(bg.boundingBox.max.y,lg.attributes.position?(lg.computeBoundingBox(),lg.boundingBox.max.y):0);
  const bm=occl(new THREE.MeshStandardMaterial({color:bm0.color,map:bm0.map,normalMap:bm0.normalMap,aoMap:bm0.aoMap,roughness:.95,roughnessMap:bm0.roughnessMap}));
  let lm=null;if(lg.attributes.position&&lg.attributes.position.count){
    const p=lg.attributes.position,n=lg.attributes.normal,c=new THREE.Vector3(0,h*.62,0),v=new THREE.Vector3();
    for(let i=0;i<p.count;i++){v.set(p.getX(i),p.getY(i),p.getZ(i)).sub(c).normalize();v.y=v.y*.6+.5;v.normalize();n.setXYZ(i,v.x,v.y,v.z);}n.needsUpdate=true;
    lm=occl(windMat(new THREE.MeshStandardMaterial({color:lm0.color,map:lm0.map,side:THREE.DoubleSide,alphaTest:.5,roughness:.7}),.55*h/40,h));}
  TV[key]={bg,lg,bm,lm,h,targetH,list:[]};t.branchesMesh.material.dispose();}
function buildTreeVariants(){
  const leafless=o=>{o.leaves.count=0;};
  treeVariant('oakA','Oak Medium',101,null,9);treeVariant('oakB','Oak Medium',777,null,10);treeVariant('ash','Ash Medium',33,null,11);
  treeVariant('aspen','Aspen Medium',55,null,12);treeVariant('pine','Pine Medium',9,null,13);treeVariant('pineS','Pine Small',19,null,7);
  treeVariant('bush1','Bush 1',3,null,1.3);treeVariant('bush2','Bush 2',4,null,1.1);
  treeVariant('autumn','Oak Medium',4242,o=>{o.leaves.tint=0xff7a30;},8.5);treeVariant('autumn2','Ash Medium',88,o=>{o.leaves.tint=0xffc040;},10);
  treeVariant('dryBush','Bush 2',8,o=>{o.leaves.tint=0xc8a050;},1);
  treeVariant('swamp','Aspen Medium',1234,o=>{o.leaves.tint=0x9aa060;o.leaves.count=Math.round(o.leaves.count*.45);o.bark.tint=0x8a8a7a;},10);
  treeVariant('dead','Ash Medium',616,o=>{leafless(o);o.bark.tint=0x6a625a;},9);
  treeVariant('char','Oak Small',666,o=>{leafless(o);o.bark.tint=0x2a2624;},6);
  treeVariant('cherry','Ash Small',21,o=>{o.leaves.tint=0xffb4cc;},6);
}
function placeTree(k,X,Y,Z,s,ry){const v=TV[k];v.list.push([X,Y,Z,v.targetH/v.h*s,ry]);}
function flushTrees(){
  for(const k in TV){const v=TV[k];if(!v.list.length)continue;const L=v.list.map(t=>({p:[t[0],t[1]-.15,t[2]],r:[0,t[4],0],s:t[3]}));
    instanced(v.bg,v.bm,L,true,{reflect:1});if(v.lm)instanced(v.lg,v.lm,L,true,{reflect:1});}}

/* ============ Dünya ============ */
let renderer,scene,camera,sun,hemi,sky,stars,moon,terrain,composer=null,bloomPass=null,water=null,lavaMat=null,grass=null,ptsGeo,pts,ambPts,targetRing,moveRing,pModel=null,pModelCls=null,horse=null,fox=null,npcModels=[],birds=[];
const stoneLights=[],villageLights=[],lanternMats=[];
const CAM={yaw:0,pitch:.3,dist:7.5};
function buildTerrain(){
  const S=GFX==='low'?200:300,size=WW*K;const geo=new THREE.PlaneGeometry(size,size,S,S);geo.rotateX(-Math.PI/2);geo.translate(size/2,0,size/2);
  const pos=geo.attributes.position,uv=geo.attributes.uv,N=pos.count;for(let i=0;i<N;i++){const x=pos.getX(i)/K,y=pos.getZ(i)/K;pos.setY(i,hAt(x,y));uv.setXY(i,pos.getX(i),pos.getZ(i));}
  geo.computeVertexNormals();const nor=geo.attributes.normal;
  const tint=new Float32Array(N*3),sp=new Float32Array(N*4),c=new THREE.Color(),t=new THREE.Color();
  const ZT=['#c8c890','#ffffff','#e8cc78','#90a070','#5a4e46'];
  for(let i=0;i<N;i++){const x=pos.getX(i)/K,y=pos.getZ(i)/K,d=Math.hypot(x-CX,y-CY)/TILE,slope=1-nor.getY(i),H=pos.getY(i);
    c.set(ZT[0]).lerp(t.set(ZT[1]),sstep(7.6,9.5,d)).lerp(t.set(ZT[2]),sstep(19,22,d)).lerp(t.set(ZT[3]),sstep(31,33.5,d)).lerp(t.set(ZT[4]),sstep(43,45.5,d));
    const n=fbm2(x/300,y/300,3)-.5;c.offsetHSL(n*.04,n*.15,n*.08);tint[i*3]=c.r;tint[i*3+1]=c.g;tint[i*3+2]=c.b;
    const ax=Math.abs(x-CX)/TILE,ay=Math.abs(y-CY)/TILE;const road=d>7.5&&d<29?(1-sstep(.7,1.3,Math.min(ax,ay)))*(1-sstep(24,29,d)):0;
    let dirt=[.3,.08,.42,.25,.85][Math.min(4,Math.floor(zoneF(d)))]+road*.9;dirt=Math.max(dirt,d<7.7?.25:0);
    const rock=clamp((slope-.12)*5,0,1)+(d>43?.15:0),ash=sstep(43,46,d),wet=sstep(31,33.5,d)*(1-sstep(43,45.5,d))*(H<-.15?1:.4);
    sp[i*4]=Math.min(1,dirt);sp[i*4+1]=rock;sp[i*4+2]=ash;sp[i*4+3]=wet;}
  geo.setAttribute('aTint',new THREE.BufferAttribute(tint,3));geo.setAttribute('aSp',new THREE.BufferAttribute(sp,4));
  const nm=AS.dirtN.clone();nm.needsUpdate=true;nm.repeat.set(.45,.45);
  const mat=new THREE.MeshStandardMaterial({color:'#ffffff',normalMap:nm,normalScale:new THREE.Vector2(.9,.9),roughness:.95,metalness:0});
  mat.onBeforeCompile=s=>{Object.assign(s.uniforms,{tG:{value:AS.grassT},tD:{value:AS.dirt},tR:{value:AS.rockT},tA:{value:AS.ashT},tN:{value:TEX.noise},uTime:WIND});
    s.vertexShader='attribute vec3 aTint;attribute vec4 aSp;varying vec3 vTint;varying vec4 vSp;varying vec3 vWP;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvTint=aTint;vSp=aSp;vWP=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader='uniform sampler2D tG,tD,tR,tA,tN;uniform float uTime;varying vec3 vTint;varying vec4 vSp;varying vec3 vWP;\n'+s.fragmentShader
      .replace('#include <map_fragment>',`vec2 w=vWP.xz;vec3 nz=texture2D(tN,w*.017).rgb;vec3 nz2=texture2D(tN,w*.093).rgb;
        vec3 gr=texture2D(tG,w*.31).rgb*.55+texture2D(tG,w*.067+.37).rgb*.45;gr*=vTint*(.78+.45*nz2.r);
        vec3 dr=texture2D(tD,w*.37).rgb*(.85+.3*nz.g);dr=mix(dr,texture2D(tA,w*.29).rgb*vec3(.62,.56,.54)*(.8+.4*nz.g),vSp.z);dr=mix(dr,dr*vec3(.55,.6,.5),vSp.w);
        vec3 rk=(texture2D(tR,w*.11).rgb*.6+texture2D(tR,w*.031+.5).rgb*.4)*mix(vec3(1.),vec3(.45,.4,.4),vSp.z);
        float dw=smoothstep(.42,.62,vSp.x+(nz.r-.5)*.85+(nz2.g-.5)*.25);float rw=smoothstep(.35,.6,vSp.y+(nz.g-.5)*.35);
        vec3 tc=mix(mix(gr,dr,dw),rk,rw);diffuseColor.rgb*=tc;float tRough=mix(mix(.92,.97,dw),.85,rw);tRough=mix(tRough,.35,vSp.w*smoothstep(.3,.7,nz.b));
        float crack=smoothstep(.93,1.,1.-abs(nz2.b-.5)*2.)*vSp.z*(1.-rw*.5);`)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=tRough;')
      .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vec3(1.,.32,.04)*crack*(2.2+sin(uTime*2.+w.x)*.6);');};
  terrain=new THREE.Mesh(geo,mat);terrain.receiveShadow=true;terrain.layers.enable(1);scene.add(terrain);
  const skirt=new THREE.Mesh(new THREE.PlaneGeometry(1400,1400),new THREE.MeshStandardMaterial({color:'#3a3530',roughness:1}));skirt.rotation.x=-Math.PI/2;skirt.position.set(size/2,-2.5,size/2);scene.add(skirt);
  // bataklık suyu
  const wg=new THREE.RingGeometry(31.4*TILE*K,44.6*TILE*K,160,1);
  if(Q.water&&THREE.Water){water=new THREE.Water(wg,{textureWidth:512,textureHeight:512,waterNormals:AS.waterN,sunDirection:new THREE.Vector3(0,1,0),sunColor:0xfff0d0,waterColor:0x0e2a26,distortionScale:1.6,fog:true});
    water.material.uniforms.size.value=2.5;water.rotation.x=-Math.PI/2;
    water.material.fragmentShader=water.material.fragmentShader.replace('( vec3( 0.1 ) + reflectionSample * 0.9 + reflectionSample * specularLight )','( waterColor * 0.6 + reflectionSample * 0.3 + reflectionSample * specularLight * 0.8 )');}
  else{const wn=AS.waterN.clone();wn.needsUpdate=true;wn.repeat.set(30,30);TEX.waterNi=wn;wg.rotateX(-Math.PI/2);
    water=new THREE.Mesh(wg,new THREE.MeshStandardMaterial({color:'#12302c',roughness:.05,metalness:.3,normalMap:wn,normalScale:new THREE.Vector2(.3,.3),transparent:true,opacity:.92}));}
  water.position.set(CX*K,-.38,CY*K);scene.add(water);
  // lav denizi
  const lg=new THREE.RingGeometry(44.6*TILE*K,260,128,1);lg.rotateX(-Math.PI/2);const lm=TEX.lava.clone();lm.needsUpdate=true;lm.repeat.set(36,36);TEX.lavai=lm;
  lavaMat=new THREE.MeshStandardMaterial({color:'#1a0600',emissive:'#ff4a00',emissiveIntensity:2.2,emissiveMap:lm,roughness:.55});const lava=new THREE.Mesh(lg,lavaMat);lava.position.set(CX*K,-.75,CY*K);scene.add(lava);
}
function zoneF(d){return d<8?0:d<20?1:d<32?2:d<44?3:4;}
/* örnekli çizim: dünya 22 m'lik parçalara bölünür; görünmeyen ve uzak parçalar çizilmez, gölgeye de girmez */
const CHUNKS=[],CH=30;
function instanced(geo,mat,list,cast,opt={}){if(!list.length)return null;const o=new THREE.Object3D(),c=new THREE.Color();const groups=new Map();
  for(const t of list){const k=opt.one?'all':Math.floor(t.p[0]/CH)+','+Math.floor(t.p[2]/CH);let g=groups.get(k);if(!g)groups.set(k,g=[]);g.push(t);}
  for(const[k,arr]of groups){const im=new THREE.InstancedMesh(geo,mat,arr.length);let cx=0,cz=0;
    arr.forEach((t,i)=>{o.position.set(t.p[0],t.p[1],t.p[2]);o.rotation.set(...(t.r||[0,0,0]));if(t.s.length)o.scale.set(...t.s);else o.scale.setScalar(t.s);o.updateMatrix();im.setMatrixAt(i,o.matrix);if(t.c)im.setColorAt(i,c.set(t.c));cx+=t.p[0];cz+=t.p[2];});
    im.castShadow=!!cast;im.receiveShadow=true;im.computeBoundingSphere();if(opt.reflect)im.layers.enable(1);scene.add(im);
    if(!opt.one)CHUNKS.push({m:im,x:cx/arr.length,z:cz/arr.length,far:opt.far||1});}
}
function cullChunks(px,pz){const R=Q.view;for(const c of CHUNKS){const d=Math.hypot(c.x-px,c.z-pz);c.m.visible=d<R*c.far;}}
let ROCKS=[];
function buildDecor(){
  const L={};const add=(k,o)=>(L[k]=L[k]||[]).push(o);const td=Q.trees;
  for(let ty=1;ty<MH-1;ty++)for(let tx=1;tx<MW-1;tx++){
    const h=hash(tx*7+3,ty*13+1);const x=tx*TILE+hash(tx,ty+99)*36+6,y=ty*TILE+hash(tx+55,ty)*36+6;const d=Math.hypot(x-CX,y-CY)/TILE;
    if(d<9.3)continue;const ax=Math.abs(x-CX)/TILE,ay=Math.abs(y-CY)/TILE;if(d<29&&(ax<1.9||ay<1.9))continue;
    let skip=false;for(const k in MT){const p=MT[k].pos;if(p&&Math.hypot(x-(CX+p[0]*TILE),y-(CY+p[1]*TILE))<4*TILE)skip=true;}if(skip)continue;
    const z=zoneAt(x,y),X=x*K,Z=y*K,H=hAt(x,y),r=hash(tx+3,ty+7),ry=r*6.28,keep=hash(tx*5,ty*3)<td;
    const rk=i=>'rock'+(1+Math.floor(hash(tx+i,ty*2)*3));
    if(z===1){
      if(h<.085&&keep)placeTree(['oakA','oakB','ash','aspen','pine','oakA'][Math.floor(r*6)],X,H,Z,.8+hash(tx,ty)*.45,ry);
      else if(h<.16&&keep)placeTree(r<.5?'bush1':'bush2',X,H,Z,.8+r*.6,ry);
      else if(h<.2){const sz=.16+r*.3;add('moss'+Math.floor(hash(tx,ty*3)*4),{p:[X,H,Z],s:[sz,sz*(.8+r*.4),sz],r:[0,ry,0]});}
      else if(h<.215){const sz=.55+r*.7;add('moss'+Math.floor(hash(tx*3,ty)*4),{p:[X,H,Z],s:[sz,sz*(.7+r*.5),sz],r:[0,ry,0]});}
      else if(h<.228)add('stump',{p:[X,H,Z],s:[1+r*.5,1+r*.6,1+r*.5],r:[0,ry,0]});
      else if(h<.36&&keep){const n=1+Math.floor(r*3);for(let i=0;i<n;i++){const s=1.1+hash(i,tx+ty)*.9;add('fern'+Math.floor(hash(tx+i,ty)*4),{p:[X+(hash(i,ty)-.5)*1.6,H,Z+(hash(tx,i)-.5)*1.6],s:[s,s,s],r:[0,ry+i*2,0]});}}
    }else if(z===2){
      if(h<.04&&keep)placeTree(['pine','pineS','autumn','autumn2','pineS'][Math.floor(r*5)],X,H,Z,.8+hash(tx,ty)*.4,ry);
      else if(h<.075){const s=1+r*2.4;add(rk(0),{p:[X,H+s*.25,Z],s:[s*1.1,s*(.7+r*.6),s],r:[r*.3,ry,0],c:r<.5?'#c8957a':'#d0a888'});}
      else if(h<.15)add(rk(1),{p:[X,H+.06,Z],s:[.2+r*.35,.16+r*.3,.2+r*.35],r:[r,ry,0],c:'#c8a088'});
      else if(h<.22&&keep)placeTree('dryBush',X,H,Z,.7+r*.6,ry);
    }else if(z===3){
      if(h<.05&&keep)placeTree(r<.55?'swamp':'dead',X,H,Z,.8+hash(tx,ty)*.4,ry);
      else if(h<.12){for(let i=0;i<4;i++){const ox=(hash(i,tx)-.5)*1.1,oz=(hash(ty,i)-.5)*1.1,s=.12+hash(i,i+tx)*.18;
        add('stem',{p:[X+ox,H+s,Z+oz],s:[.035,s*2,.035]});add('mush',{p:[X+ox,H+s*2,Z+oz],s:[s,s*.65,s],c:i%2?'#4af0d0':'#7ad0ff'});}}
      else if(h<.3){for(let i=0;i<7;i++)add('reed',{p:[X+(hash(i,tx)-.5)*1.2,H+.45,Z+(hash(ty,i)-.5)*1.2],s:[.02,.9+hash(i,ty)*.6,.02],r:[(hash(i,i)-.5)*.3,0,(hash(tx,i)-.5)*.3],c:'#3e4a26'});}
      else if(h<.34&&H<-.3)add('lily',{p:[X,-.36,Z],s:[.45,.45,.45],r:[0,ry,0],c:'#3a7a3a'});
      else if(h<.43&&keep){const s=1+r*.8;add('fern'+Math.floor(hash(tx,ty+5)*4),{p:[X,H,Z],s:[s,s*.8,s],r:[0,ry,0],c:'#9aa880'});}
      else if(h<.47)add(rk(2),{p:[X,H+.05,Z],s:[.3+r*.4,.2+r*.3,.3+r*.4],r:[r,ry,0],c:'#7a8270'});
    }else{
      if(h<.04&&keep)placeTree('char',X,H,Z,.8+r*.5,ry);
      else if(h<.15){const s=.4+r*1.4;add('lava'+(1+Math.floor(r*3)),{p:[X,H+s*.2,Z],s:[s*1.2,s*.8,s],r:[r,ry,0]});}
      else if(h<.2){const hh=1.5+r*3.5;add(rk(1),{p:[X,H+hh*.35,Z],s:[.5+r*.4,hh,.5+r*.4],r:[(r-.5)*.25,ry,0],c:'#3a3434'});}
    }
  }
  // dağ halkası: dev kayalar
  const size=WW*K;for(let ring=0;ring<2;ring++)for(let i=0;i<4;i++)for(let s=-14;s<=size+14;s+=7+ring*3){const r=hash(i*31+3+ring*7,Math.round(s*3)),hh=10+r*18+ring*10,rad=7+r*7+ring*4,off=-5-r*6-ring*14;
    let X,Z;if(i===0){X=s;Z=off;}else if(i===1){X=s;Z=size-off;}else if(i===2){X=off;Z=s;}else{X=size-off;Z=s;}
    const zf=zoneAt(X/K,Z/K);add('mtn'+(1+(i+Math.floor(r*9))%3),{p:[X,hh*.25-2,Z],s:[rad,hh,rad],r:[r*.3,r*6,(r-.5)*.3],c:zf===4?'#4a403c':zf===2?'#b88a70':'#9a958c'});}
  // örnekli kayalar (taranmış modeller)
  const rockMat=k=>{const m=firstMesh(AS[k]).material;m.roughness=1;return m;};
  for(let i=1;i<=3;i++){const g=firstMesh(AS['rock'+i]).geometry;const m=rockMat('rock'+i);
    instanced(g,m,(L['rock'+i]||[]).filter(t=>t.s[1]>.6),true);instanced(g,m,(L['rock'+i]||[]).filter(t=>t.s[1]<=.6),false,{far:.6});
    instanced(g,m,L['mtn'+i]||[],false,{one:1,reflect:1});
    const lm=m.clone();lm.color.set('#3a302c');lm.emissive=new THREE.Color('#ff4a00');lm.emissiveMap=TEX.lava;lm.emissiveIntensity=2;instanced(g,lm,L['lava'+i]||[],true);}
  // Poly Haven: yosunlu kayalar, eğrelti otları, kütükler
  const MP=parts(AS.mossB,{center:1,sink:.1}).filter(p=>/rock(08|09|10|12)$/.test(p.name));
  MP.forEach((p,i)=>{p.m.roughness=1;instanced(p.g,p.m,(L['moss'+i]||[]).filter(t=>t.s[0]>.4),true);instanced(p.g,p.m,(L['moss'+i]||[]).filter(t=>t.s[0]<=.4),false,{far:.75});});
  parts(AS.fern,{center:1}).forEach((p,i)=>{p.m.side=THREE.DoubleSide;p.m.alphaTest=.45;p.m.transparent=false;instanced(p.g,p.m,L['fern'+i]||[],GFX==='high',{far:.6});});
  for(const p of parts(AS.stump,{center:1,sink:.12}))instanced(p.g,p.m,L.stump||[],true,{far:.8});
  instanced(GC,M('#d8d0c0'),L.stem||[],false);
  instanced(new THREE.SphereGeometry(1,14,8,0,Math.PI*2,0,Math.PI/2),new THREE.MeshStandardMaterial({color:'#fff',emissive:'#30c0d0',emissiveIntensity:1.2}),L.mush||[],false);
  instanced(new THREE.ConeGeometry(1,1,4),M('#ffffff',{roughness:.8}),L.reed||[],false);instanced(new THREE.CircleGeometry(1,10).rotateX(-Math.PI/2),M('#ffffff',{roughness:.4}),L.lily||[],false);
  // çiçekler (orman + köy kenarı)
  const fl={fw:[],fb:[],fy:[]};for(let i=0;i<(GFX==='low'?120:380);i++){const a=hash(i,7)*6.283,rr=(8.4+hash(i,9)*11)*TILE;const x=CX+Math.cos(a)*rr,y=CY+Math.sin(a)*rr;
    const ax=Math.abs(x-CX)/TILE,ay=Math.abs(y-CY)/TILE;if(ax<1.5||ay<1.5)continue;const k=['fw','fb','fy'][i%3];fl[k].push([x*K,hAt(x,y),y*K,.7+hash(i,3)*.6,hash(i,5)*6.28]);}
  for(const k in fl){const ms=meshes(AS[k]);const root=AS[k].scene.children[0];const sc=root.scale.x;const o=new THREE.Object3D();
    let maxY=0;for(const m of ms){m.geometry.computeBoundingBox();maxY=Math.max(maxY,m.geometry.boundingBox.max.y);}const base=.38/(maxY*sc||1);
    for(const m of ms){const im=new THREE.InstancedMesh(m.geometry,m.material,fl[k].length);fl[k].forEach((t,i)=>{o.position.set(t[0],t[1],t[2]);o.rotation.set(0,t[4],0);o.scale.setScalar(sc*base*t[3]);o.updateMatrix();im.setMatrixAt(i,o.matrix);});
      im.receiveShadow=true;im.computeBoundingSphere();scene.add(im);}}
  flushTrees();
}
function buildVillage(){
  const cx=CX*K,cz=CY*K;
  const fm=TEX.flag.clone();fm.needsUpdate=true;fm.repeat.set(16,16);const fn=TEX.flagN.clone();fn.needsUpdate=true;fn.repeat.set(16,16);
  const plaza=new THREE.Mesh(GCi,new THREE.MeshStandardMaterial({color:'#d8d0c4',map:rep(AS.cobT,26),normalMap:rep(AS.cobN,26),roughness:.9}));plaza.scale.setScalar(7.6*TILE*K);plaza.position.set(cx,.05,cz);plaza.receiveShadow=true;scene.add(plaza);
  const inner=new THREE.Mesh(GR,MET('#a08a5a'));inner.scale.setScalar(3.4);inner.position.set(cx,.07,cz);scene.add(inner);
  const stone=new THREE.MeshStandardMaterial({color:'#c8c2b8',map:rep(AS.wallT,1.5),normalMap:rep(AS.wallN,1.5),roughness:1});
  const wall=new THREE.MeshStandardMaterial({color:'#fff4e4',map:rep(TEX.plaster,1),roughness:.95}),wood=new THREE.MeshStandardMaterial({color:'#b89a80',map:rep(AS.woodT,1),normalMap:rep(AS.woodN,1),roughness:.8});
  const roofM=c=>new THREE.MeshStandardMaterial({color:c,map:rep(AS.roofT,3),normalMap:rep(AS.roofN,3),normalScale:new THREE.Vector2(1.4,1.4),roughness:.7});
  const roofR=roofM('#d89080'),roofT=roofM('#8aa0a8'),redP=M('#8a2018',{roughness:.45});
  const pg=new THREE.Group();pg.position.set(cx,0,cz);scene.add(pg);
  A(pg,GC,stone,[0,.3,0],[1.7,.6,1.7]);
  const tiers=[[1.1,1.4,2.3],[.85,1.2,1.85],[.65,1.0,1.4]];let y=.6;
  for(const[w,h,rw] of tiers){A(pg,GB,wall,[0,y+h/2,0],[w*2,h,w*2]);for(const sx of[-1,1])for(const sz of[-1,1])A(pg,GB,redP,[sx*w,y+h/2,sz*w],[.14,h,.14]);
    A(pg,GB,wood,[0,y+h-.06,0],[w*2+.1,.12,w*2+.1]);A(pg,new THREE.ConeGeometry(1,1,4),roofT,[0,y+h+.35,0],[rw*1.41,.8,rw*1.41],[0,Math.PI/4,0]);y+=h+.55;}
  A(pg,GC,MET('#d8b45a'),[0,y+.6,0],[.06,1.6,.06]);for(let i=0;i<4;i++)A(pg,GT,MET('#d8b45a'),[0,y+.3+i*.25,0],[.18-i*.03,.18-i*.03,.18-i*.03],[Math.PI/2,0,0]);
  HOUSES.forEach((h,i)=>{const w=h.w*K,dd=h.h*K,X=(h.x+h.w/2)*K,Z=(h.y+h.h/2)*K;const g=new THREE.Group();g.position.set(X,0,Z);scene.add(g);
    A(g,GB,stone,[0,.25,0],[w+.4,.5,dd+.4]);A(g,GB,wall,[0,1.55,0],[w,2.1,dd]);
    for(const sx of[-1,1])for(const sz of[-1,1])A(g,GB,wood,[sx*w/2,1.55,sz*dd/2],[.2,2.2,.2]);
    for(const sz of[-1,1])A(g,GB,wood,[0,2.55,sz*dd/2],[w+.2,.16,.16]);for(const sz of[-1,1])A(g,GB,wood,[0,.75,sz*dd/2],[w,.12,.14]);
    A(g,GB,wood,[0,1.3,dd/2+.02],[.9,1.6,.05],null,1);
    for(const sx of[-1,1]){const wm=new THREE.MeshStandardMaterial({color:'#f4e4b4',emissive:'#ffb060',emissiveIntensity:0});lanternMats.push(wm);A(g,GB,wm,[sx*w*.3,1.7,dd/2+.02],[.8,.6,.03],null,1);}
    const rm=i%2?roofT:roofR;A(g,new THREE.ConeGeometry(1,1,4),rm,[0,3.35,0],[(w/2+.75)*1.41,1.6,(dd/2+.75)*1.41],[0,Math.PI/4,0]);
    A(g,GB,wood,[0,4.15,0],[w*.55,.14,.14]);
    if(i%2===0){A(g,GB,wall,[0,4.55,0],[w*.45,.9,dd*.5]);A(g,new THREE.ConeGeometry(1,1,4),rm,[0,5.35,0],[(w*.25+.45)*1.41,1.05,(dd*.25+.45)*1.41],[0,Math.PI/4,0]);}
    prop(g,'barrel',[w/2+.55,0,dd/2-.3],i,.78);if(i%2)prop(g,'barrel',[w/2+.6,0,dd/2-1],i*2,.7);
    prop(g,'crate',[-w/2-.6,0,dd/2-.5],.3+i,1.1);if(i%3===0)prop(g,'crate',[-w/2-.6,.36,dd/2-.5],.6+i,.9);prop(g,'bucket',[.9,0,dd/2+.5],i);});
  [[-120,-300],[150,-320],[-330,-40],[340,-30],[120,300],[-60,-330],[330,260],[-340,260]].forEach(([dx,dy],i)=>{const x=CX+dx,y=CY+dy;placeTree('cherry',x*K,hAt(x,y),y*K,.9+hash(i,2)*.3,i*1.3);});
  const posts=[],rails=[];const FR=8.3*TILE*K;
  for(let a=0;a<6.283;a+=.04){const k=a%(Math.PI/2);if(k<.17||k>Math.PI/2-.17)continue;const x=cx+Math.cos(a)*FR,z=cz+Math.sin(a)*FR,H=hAt(x/K,z/K);
    posts.push({p:[x,H+.75,z],s:[.13,1.5+hash(a*100|0,3)*.3,.13]});rails.push({p:[x,H+1.1,z],s:[.07,.07,.72],r:[0,-a,0]});rails.push({p:[x,H+.6,z],s:[.07,.07,.72],r:[0,-a,0]});}
  instanced(GB,wood,posts,true);instanced(GB,wood,rails,false);
  for(let i=0;i<4;i++){const a=i*Math.PI/2,x=cx+Math.cos(a)*FR,z=cz+Math.sin(a)*FR;const g=new THREE.Group();g.position.set(x,hAt(x/K,z/K),z);g.rotation.y=-a+Math.PI/2;scene.add(g);
    for(const sx of[-1,1]){A(g,GC,redP,[sx*1.8,1.9,0],[.17,3.8,.17]);A(g,GC,stone,[sx*1.8,.15,0],[.26,.3,.26]);}
    A(g,GB,M('#1e1a1c'),[0,3.9,0],[4.8,.26,.34]);A(g,GB,redP,[0,3.3,0],[4,.18,.2]);A(g,GB,M('#e8d8a8'),[0,3.6,.12],[.6,.4,.04],null,1);}
  for(let i=0;i<8;i++){const a=i/8*6.283+.39,x=cx+Math.cos(a)*7.2*TILE*K,z=cz+Math.sin(a)*7.2*TILE*K;
    A(scene,GC,M('#2a1a14'),[x,1.1,z],[.06,2.2,.06]);A(scene,GB,M('#2a1a14'),[x,2.15,z],[.5,.05,.05]);
    const ln=prop(scene,'lantern',[x+.2,1.18,z],a,1.7);ln.traverse(o=>{if(o.isMesh&&/glass|door/i.test(o.name+(o.material.name||''))){o.material=o.material.clone();o.material.emissive=new THREE.Color('#ffa040');o.material.emissiveIntensity=.3;lanternMats.push(o.material);}});
    const sp=glowSprite(scene,'#ff8a40',1.4,[x+.2,1.5,z],0);lanternMats.push(sp.material);}
  const sh=NPCS.find(n=>n.id==='shop'),sm=NPCS.find(n=>n.id==='smith');
  {const g=new THREE.Group();g.position.set(sh.x*K,0,sh.y*K-1.4);scene.add(g);A(g,GB,wood,[0,.5,0],[2.6,1,1]);A(g,GB,M('#2e7a5a',{roughness:.9,normalMap:TEX.clothN}),[0,2.25,-.1],[3,.08,1.7],[.15,0,0]);
    for(const sx of[-1,1])A(g,GC,wood,[sx*1.4,1.1,-.6],[.06,2.2,.06]);A(g,GS,M('#e0403a',{roughness:.15}),[-.7,1.14,.1],[.14,.16,.14]);A(g,GS,M('#4a7ae0',{roughness:.15}),[-.35,1.14,.1],[.14,.16,.14]);
    A(g,GB,wood,[.7,1.2,0],[.5,.4,.5]);A(g,GC,wood,[1.7,.45,.6],[.35,.9,.35]);A(g,GB,wood,[-1.8,.35,.5],[.7,.7,.7]);}
  {const g=new THREE.Group();g.position.set(sm.x*K,0,sm.y*K-1.4);scene.add(g);A(g,GB,stone,[.9,.75,-.2],[1.5,1.5,1.3]);
    A(g,GB,MB('#ff6a1a'),[.9,1.52,-.2],[1.1,.05,.9],null,1);glowSprite(g,'#ff7a2a',2.5,[.9,1.7,-.2],.7);
    A(g,GB,MET('#2a2a2e'),[-.8,.6,.6],[.75,.3,.38]);A(g,GB,M('#3a3a3e'),[-.8,.28,.6],[.38,.5,.3]);if(Q.lights){const l=new THREE.PointLight('#ff7a2a',6,9,2);l.position.set(.9,2,-.2);g.add(l);}}
}
function buildNpcs(){
  const looks={elder:{col:'#6a4a9a',visor:'#ffd34d',cape:'#3a2a5a'},shop:{col:'#3a8a6a',visor:'#a0ffd0'},smith:{col:'#6a3a22',visor:'#ff8a3a'}};
  npcModels=NPCS.map(n=>{const e=makeChar('soldier',looks[n.id]);e.g.position.set(n.x*K,0,n.y*K);scene.add(e.g);return e;});
}
const PLOOK={war:{col:'#b89a8a',visor:'#ff6a3a',weapon:'sword',cape:'#6a1410'},arc:{col:'#9ab08a',visor:'#8affb0',weapon:'bow',cape:'#1e3a24'},mag:{col:'#8a9ac8',visor:'#7ab0ff',weapon:'staff',cape:'#14285a'}};
const ARMOR_TINT=['#c0b8b0','#c8a888','#b8c0c8','#a8b4c4','#d0d4dc','#e0b070','#d06a5a','#6a6a80','#f0c040','#fff0b0'];
function buildPlayer(){if(pModel)scene.remove(pModel.g);pModel=makeChar('soldier',PLOOK[P.cls]);pModelCls=P.cls;scene.add(pModel.g);pModel.body=pModel.mats.find(m=>!/visor/i.test(m.name));}
/* --- canavar görünümleri --- */
const LOOK={
  wolf:{t:'fox',s:1.05,desat:.85,col:'#9a9ea6'},boar:{t:'fox',s:1.2},bambu:{t:'xbot',s:.95,ghost:'#8fe08a',float:.25},bear:{t:'fox',s:1.65,desat:1,col:'#5a4a40'},
  bandit:{t:'soldier',col:'#a07a58',visor:'#c03a20',weapon:'blade'},golem:{t:'xbot',s:1.35,stone:1},tiger:{t:'fox',s:1.35,col:'#ffb070'},
  archerb:{t:'soldier',col:'#7a7a52',visor:'#e0c060',weapon:'bow'},ghost:{t:'xbot',ghost:'#9fc0d8',float:.3},frog:{t:'xbot',s:.95,col:'#3a5a2a',eyes:'#d0ff40',idle:'sneak_pose'},
  demon:{t:'xbot',s:1.1,col:'#3a1e52',emis:'#7a20c0',eyes:'#e070ff'},skeleton:{t:'xbot',col:'#e8e0c8',weapon:'blade',eyes:'#7af0ff'},
  ashgolem:{t:'xbot',s:1.45,stone:1,lava:1},flame:{t:'xbot',ghost:'#ff7a2a',flame:1,float:.3},lavatiger:{t:'fox',s:1.45,desat:1,col:'#3a3230',lava:1},
  knight:{t:'soldier',s:1.05,col:'#4a4a58',visor:'#ff3a2a',weapon:'bigsword',metal:1,cape:'#3a0a0a'},
  wolfking:{t:'fox',s:2.4,desat:1,col:'#f4f6fa'},banditking:{t:'soldier',s:1.45,col:'#b8483a',visor:'#ffd34d',weapon:'bigsword',cape:'#5a1010'},
  witch:{t:'xbot',s:1.9,ghost:'#7a5aba',float:.4,eyes:'#d0a0ff'},dragon:{t:'xbot',s:3.4,stone:1,lava:1},
};
function makeStone(){
  const g=new THREE.Group();const cm=new THREE.MeshStandardMaterial({color:'#1e1028',emissive:'#5a10a0',emissiveIntensity:1.1,roughness:.2,metalness:.3});
  const cr=new THREE.Mesh(displace(new THREE.OctahedronGeometry(1,1),.12,2),cm);cr.position.set(0,2.0,0);cr.scale.set(.95,2.1,.95);cr.castShadow=true;g.add(cr);
  const ed=new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.OctahedronGeometry(1,0)),new THREE.LineBasicMaterial({color:'#d8a0ff'}));ed.position.copy(cr.position);ed.scale.copy(cr.scale).multiplyScalar(1.03);g.add(ed);
  const rg=firstMesh(AS.rock1).geometry,rm=firstMesh(AS.rock1).material;for(let i=0;i<7;i++){const a=i/7*6.283;const m=A(g,rg,rm,[Math.cos(a)*1.25,.15,Math.sin(a)*1.25],[.3+i%3*.1,.25,.3],[i,i*2,0]);}
  const rune=A(g,GT,MB('#c080ff',{transparent:true,opacity:.8,blending:THREE.AdditiveBlending}),[0,1.0,0],[1.8,1.8,1.8],[Math.PI/2,0,0],1);
  glowSprite(g,'#a050ff',6,[0,2.2,0],.45);
  return{g,rune,crystal:cr,edge:ed,h:4.4,sc:1,type:'stone'};}
function makeMon(m){if(m.stone)return makeStone();const L=LOOK[MT[m.key].look]||LOOK.wolf;const e=makeChar(L.t,L);return e;}

/* --- çimen --- */
let grassMat=null;
function buildGrass(){
  if(!Q.grassR)return;const cell=Q.grassCell,R=Q.grassR,N=Math.ceil(Math.PI*(R/cell)**2*1.05);
  const src=firstMesh(AS.grass);const g=src.geometry.clone();const n=g.attributes.normal;for(let i=0;i<n.count;i++)n.setXYZ(i,0,1,0);
  grassMat=windMat(new THREE.MeshStandardMaterial({map:src.material.map,alphaTest:.45,side:THREE.DoubleSide,roughness:.9,color:'#ffffff'}),.25,2);
  grass=new THREE.InstancedMesh(g,grassMat,N);grass.receiveShadow=true;grass.castShadow=false;grass.frustumCulled=false;grass.count=0;scene.add(grass);grass.userData={cx:-999,cz:-999};
}
function updateGrass(px,pz){
  if(!grass)return;const u=grass.userData;if(Math.hypot(px-u.cx,pz-u.cz)<2.5)return;u.cx=px;u.cz=pz;
  const cell=Q.grassCell,R=Q.grassR,o=new THREE.Object3D(),c=new THREE.Color();let n=0;const max=grass.instanceMatrix.count;
  const x0=Math.floor((px-R)/cell),x1=Math.floor((px+R)/cell),z0=Math.floor((pz-R)/cell),z1=Math.floor((pz+R)/cell);
  for(let gz=z0;gz<=z1;gz++)for(let gx=x0;gx<=x1;gx++){if(n>=max)break;
    const r1=hash(gx,gz),r2=hash(gz*3+1,gx*7+2);const X=(gx+r1)*cell,Z=(gz+r2)*cell;const dx=X-px,dz=Z-pz,dd=dx*dx+dz*dz;if(dd>R*R)continue;
    const x=X/K,y=Z/K;if(x<TILE||y<TILE||x>WW-TILE||y>WH-TILE)continue;const d=Math.hypot(x-CX,y-CY)/TILE;
    let dens,hgt,col;
    if(d<7.75){if(d<7.3)continue;dens=.5;hgt=.14;col='#6a8a38';}
    else if(d<20){dens=.92;hgt=.17+r1*.16;col=r2<.5?'#6e9a3c':'#82a848';}
    else if(d<32){dens=.55;hgt=.15+r1*.12;col=r2<.5?'#c8a850':'#b89a48';}
    else if(d<44){dens=.6;hgt=.2+r1*.22;col=r2<.5?'#5a7038':'#6a7a40';}
    else{dens=.05;hgt=.2;col='#5a4a40';}
    const fade=1-sstep(R*.7,R,Math.sqrt(dd));if(r2>dens*(.35+.65*fade))continue;const ax=Math.abs(x-CX)/TILE,ay=Math.abs(y-CY)/TILE;if(d<28&&(ax<.95||ay<.95))continue;
    const H=hAt(x,y);if(d>31&&H<-.33)continue;
    o.position.set(X,H-.03,Z);o.rotation.set((r1-.5)*.25,r2*6.28,(r2-.5)*.25);const w=.35+r1*.2;o.scale.set(w,hgt,w);o.updateMatrix();grass.setMatrixAt(n,o.matrix);grass.setColorAt(n,c.set(col).offsetHSL(0,0,(r1-.5)*.1));n++;}
  grass.count=n;grass.instanceMatrix.needsUpdate=true;if(grass.instanceColor)grass.instanceColor.needsUpdate=true;
}
/* --- kuşlar --- */
function buildBirds(){const src=AS.parrot;const n=GFX==='low'?3:7;for(let i=0;i<n;i++){const m=src.scene.clone();m.scale.setScalar(.012);m.traverse(o=>{if(o.isMesh){o.castShadow=true;}});
  const mx=new THREE.AnimationMixer(m);const a=mx.clipAction(src.animations[0]);a.play();a.time=Math.random();scene.add(m);
  const ang=Math.random()*6.28,r=(12+Math.random()*20)*TILE*K;birds.push({m,mx,c:[CX*K+Math.cos(ang)*r,CY*K+Math.sin(ang)*r],r:6+Math.random()*10,h:14+Math.random()*10,sp:(.15+Math.random()*.15)*(i%2?1:-1),ph:Math.random()*6.28});}}

/* --- efektler --- */
const PMAX=1800;let pCol,pPos;
function makePool(make){const arr=[];return{arr,get(i){while(arr.length<=i){const m=make();m.visible=false;scene.add(m);arr.push(m);}const m=arr[i];m.visible=true;return m;},hideFrom(i){for(let k=i;k<arr.length;k++)arr[k].visible=false;}};}
let ringPool,telePool,teleEdge,boltPool,slashPool,pillarPool;
function initFx(){
  ptsGeo=new THREE.BufferGeometry();pPos=new Float32Array(PMAX*3);pCol=new Float32Array(PMAX*3);
  ptsGeo.setAttribute('position',new THREE.BufferAttribute(pPos,3));ptsGeo.setAttribute('color',new THREE.BufferAttribute(pCol,3));
  pts=new THREE.Points(ptsGeo,new THREE.PointsMaterial({size:.3,map:TEX.glow,vertexColors:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));pts.frustumCulled=false;scene.add(pts);
  const ag=new THREE.BufferGeometry();ag.setAttribute('position',new THREE.BufferAttribute(new Float32Array(200*3),3));
  ambPts=new THREE.Points(ag,new THREE.PointsMaterial({size:.2,map:TEX.glow,color:'#ffe080',transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:0}));ambPts.frustumCulled=false;scene.add(ambPts);ambPts.userData.p=[];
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
  else if(l.kind==='mat'){const c=MATS[l.mat].col;A(g,GS,M(c,{emissive:c,emissiveIntensity:.5,roughness:.15}),[0,.32,0],[.18,.2,.18]);A(g,GC,M('#ddd'),[0,.55,0],[.06,.13,.06]);glowSprite(g,c,1,[0,.35,0],.5);}
  else{const c=RCOL[l.item.rarity];A(g,GO,M(c,{emissive:c,emissiveIntensity:.8,metalness:.5,roughness:.3}),[0,.55,0],[.24,.36,.24]);glowSprite(g,c,1.4,[0,.55,0],.6);
    if(l.item.rarity>=2)A(g,GC,MB(c,{transparent:true,opacity:.25,depthWrite:false,blending:THREE.AdditiveBlending}),[0,4,0],[.15,8,.15],null,1);}
  return{g};}
function makeProjM(p){const g=new THREE.Group();
  if(p.kind==='arrow'||p.kind==='bigarrow'){const s=p.kind==='bigarrow'?2.2:1;A(g,GC,M('#c8b080'),[0,0,0],[.02*s,.8*s,.02*s],[Math.PI/2,0,0],1);A(g,GCo,MET('#ddd'),[0,0,.45*s],[.04*s,.14*s,.04*s],[Math.PI/2,0,0],1);glowSprite(g,p.color,.5*s,[0,0,.3],.5);}
  else{const s=(p.size||5)*K*1.6;A(g,GSs,MB(p.color),[0,0,0],[s,s,s],null,1);glowSprite(g,p.color,s*8,[0,0,0],.9);}
  return{g};}
function sweep(){for(const[o,e]of REG){if(e.f===frameNo)continue;if(o.key&&mons.includes(o)){e.g.visible=false;continue;}scene.remove(e.g);REG.delete(o);}}

/* --- kurulum --- */
async function init3D(onP){
  renderer=new THREE.WebGLRenderer({canvas:document.getElementById('gl'),antialias:!Q.bloom&&GFX!=='low',powerPreference:'high-performance'});
  renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.9;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  scene=new THREE.Scene();scene.fog=new THREE.FogExp2('#b8c8d0',.012);
  camera=new THREE.PerspectiveCamera(50,1,.1,900);
  buildTextures();initGeo();
  await loadAssets(p=>onP&&onP(p*.7));
  const rm=firstMesh(AS.rock1).material;TPL.rockMap=rm.map;TPL.rockN=rm.normalMap;
  prepTemplates();
  const pm=new THREE.PMREMGenerator(renderer);scene.environment=pm.fromEquirectangular(AS.hdr).texture;scene.environmentIntensity=.6;pm.dispose();
  hemi=new THREE.HemisphereLight('#cfe0ff','#4a3a2a',.35);hemi.layers.enable(1);scene.add(hemi);
  sun=new THREE.DirectionalLight('#fff0d8',3);sun.castShadow=true;sun.shadow.mapSize.set(Q.shadow,Q.shadow);const sc=sun.shadow.camera;sc.left=-34;sc.right=34;sc.top=34;sc.bottom=-34;sc.near=1;sc.far=160;sun.shadow.bias=-.0004;sun.shadow.normalBias=.04;
  sun.layers.enable(1);scene.add(sun);scene.add(sun.target);
  sky=new THREE.Sky();sky.scale.setScalar(4500);const u=sky.material.uniforms;u.turbidity.value=4;u.rayleigh.value=1.2;u.mieCoefficient.value=.004;u.mieDirectionalG.value=.85;sky.layers.enable(1);scene.add(sky);
  const sg=new THREE.BufferGeometry(),sp=[];for(let i=0;i<1800;i++){const a=Math.random()*6.283,b=Math.acos(Math.random()*.95);sp.push(Math.sin(b)*Math.cos(a)*600,Math.cos(b)*600,Math.sin(b)*Math.sin(a)*600);}
  sg.setAttribute('position',new THREE.Float32BufferAttribute(sp,3));stars=new THREE.Points(sg,new THREE.PointsMaterial({size:1.6,color:'#ffffff',transparent:true,opacity:0,sizeAttenuation:false,depthWrite:false,fog:false}));scene.add(stars);
  moon=glowSprite(scene,'#dfe8ff',40,[0,0,0],0);moon.material.fog=false;
  await new Promise(r=>setTimeout(r,0));buildTreeVariants();onP&&onP(.85);await new Promise(r=>setTimeout(r,0));
  buildTerrain();buildVillage();buildDecor();buildNpcs();buildGrass();buildBirds();initFx();onP&&onP(.97);
  if(Q.bloom){const rt=new THREE.WebGLRenderTarget(4,4,{type:THREE.HalfFloatType,samples:Q.msaa||0});composer=new THREE.EffectComposer(renderer,rt);composer.addPass(new THREE.RenderPass(scene,camera));
    bloomPass=new THREE.UnrealBloomPass(new THREE.Vector2(256,256),.32,.55,.92);composer.addPass(bloomPass);composer.addPass(new THREE.OutputPass());}
  resize3D();
  renderer.compile(scene,camera);onP&&onP(1);
}
let VW=innerWidth,VH=innerHeight,ODPR=1;
/* akıcılık: kare süresine göre çözünürlüğü kendiliğinden ayarla (60 FPS hedefi) */
let DYN=1,dynT=0,dynN=0,dynS=0,dynLast=0;
function dynRes(){const t=performance.now();if(dynLast){const d=t-dynLast;if(d<250){dynS+=d;dynN++;}}dynLast=t;
  if(t-dynT<1200||dynN<20)return;const avg=dynS/dynN;dynT=t;dynS=dynN=0;let nd=DYN;
  if(avg>20.5)nd=Math.max(.5,DYN-(avg>30?.15:.08));else if(avg<14.5&&DYN<1)nd=Math.min(1,DYN+.05);
  if(nd!==DYN){DYN=nd;resize3D();}window.EV_FPS=Math.round(1000/avg);}
function resize3D(){VW=innerWidth;VH=innerHeight;ODPR=Math.min(2,devicePixelRatio||1);const cv=document.getElementById('cv');cv.width=VW*ODPR;cv.height=VH*ODPR;
  if(renderer){const dpr=Math.max(.5,Math.min(devicePixelRatio||1,Q.dpr)*DYN);renderer.setPixelRatio(dpr);renderer.setSize(VW,VH,false);camera.aspect=VW/VH;camera.updateProjectionMatrix();if(composer){composer.setPixelRatio(dpr);composer.setSize(VW,VH);}}}
addEventListener('resize',resize3D);

/* --- kare çizimi --- */
const _v=new THREE.Vector3();
function scr(x,h,z){_v.set(x,h,z).project(camera);if(_v.z>1)return null;return[(_v.x+1)/2*VW,(1-_v.y)/2*VH];}
const FOGD=[.009,.011,.0085,.02,.016],FOGC=['#c4d0d8','#b8ccc8','#e0ccb0','#8a9a94','#6a4a3a'];
let lastNow=0,dayLight=1;const _sunDir=new THREE.Vector3(),_fc=new THREE.Color(),_fc2=new THREE.Color();
function render3D(){dynRes();
  if(!renderer)return;frameNo++;const fdt=Math.max(1e-3,Math.min(.1,now-lastNow));lastNow=now;WIND.value=now;
  if(pModelCls!==P.cls)buildPlayer();
  const px=R.x*K,pz=R.y*K,py=hAt(R.x,R.y);const mounted=R.mounted&&P.perm&&P.perm.mount;
  // kamera: alçak, omuz arkası
  const cp=Math.cos(CAM.pitch),sp=Math.sin(CAM.pitch);let sx=0,sy=0;if(R.shakeT>0&&SET.shake){sx=rand(-1,1)*R.shakeA*.02;sy=rand(-1,1)*R.shakeA*.02;}
  const lookH=py+(mounted?2.4:1.55);const cpos=new THREE.Vector3(px+Math.sin(CAM.yaw)*CAM.dist*cp+sx,lookH+CAM.dist*sp+sy,pz+Math.cos(CAM.yaw)*CAM.dist*cp);
  const ch=hAt(cpos.x/K,cpos.z/K)+.6;if(cpos.y<ch)cpos.y=ch;
  if(!camera.userData.init){camera.position.copy(cpos);camera.userData.init=1;}else camera.position.lerp(cpos,Math.min(1,fdt*14));
  camera.lookAt(px,lookH,pz);
  // gün döngüsü
  const ph0=(now/900+.12)%1,ph=R.timeOfDay??(ph0<.72?ph0/.72*.5:.5+(ph0-.72)/.28*.5);const el=Math.sin(ph*6.283);const az=ph*6.283;dayLight=clamp(el*2+.2,0,1);
  _sunDir.set(Math.cos(az)*Math.cos(Math.asin(el)),el,.45).normalize();
  sky.material.uniforms.sunPosition.value.copy(_sunDir);sky.position.set(px,0,pz);
  const moonDir=_sunDir.clone().multiplyScalar(-1);const lightDir=el>-.05?_sunDir:moonDir;
  // gölge kamerasını doku pikseline kilitle (titremesin)
  const tex=68/Q.shadow;const spx=Math.round(px/tex)*tex,spz=Math.round(pz/tex)*tex;
  sun.position.set(spx+lightDir.x*80,py+Math.max(.18,lightDir.y)*80,spz+lightDir.z*80);sun.target.position.set(spx,py,spz);
  sun.intensity=el>-.05?.4+3.2*clamp(el*2.5,0,1):.5;sun.color.set(el>.25?'#fff1dc':el>-.05?'#ffae70':'#9ab0ff');
  hemi.intensity=.1+.35*dayLight;hemi.color.set(dayLight>.4?'#cfe0ff':'#5a6a9a');scene.environmentIntensity=.12+.55*dayLight;
  stars.material.opacity=clamp(-el*3,0,1);stars.position.set(px,0,pz);moon.position.set(px+moonDir.x*500,moonDir.y*500,pz+moonDir.z*500);moon.material.opacity=clamp(-el*3,0,.9);
  const z=R.zone;_fc.set(FOGC[z]).lerp(_fc2.set(el>-.05&&el<.25?'#e0a070':'#0a0e18'),el<.25?clamp((.25-el)*2.5,0,1)*(el>-.05?.5:1):0);scene.fog.color.lerp(_fc,.05);
  scene.fog.density+=(FOGD[z]*(1.25-.25*dayLight)-scene.fog.density)*.04;
  renderer.toneMappingExposure=.55+.4*dayLight;
  const night=1-dayLight;for(const lm of lanternMats){if(lm.isSpriteMaterial)lm.opacity=.15+night*.85;else lm.emissiveIntensity=.25+night*2.5;}
  villageLights.forEach(l=>l.intensity=night*22*(R.zone===0?1:.3));
  if(water&&water.material.uniforms&&water.material.uniforms.time){water.visible=R.zone>=2;const u=water.material.uniforms;u.time.value=now*.6;u.sunDirection.value.copy(lightDir);u.sunColor.value.set(el>-.05?'#fff0d0':'#6a7aa0');}
  if(TEX.waterNi){TEX.waterNi.offset.x=now*.01;TEX.waterNi.offset.y=now*.006;}if(TEX.lavai){TEX.lavai.offset.x=now*.004;}
  updateGrass(px,pz);cullChunks(px,pz);
  OCC.p.value.set(px,py+1.2,pz);OCC.c.value.copy(camera.position);
  // oyuncu
  const pm=pModel;pm.g.visible=!R.dead;let ry=Math.PI/2-R.face;
  if(mounted){
    if(!horse){horse={g:AS.horse.scene.clone(),mx:null};horse.g.scale.setScalar(.0105);horse.g.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;
        if(THREE.mergeVertices&&!o.geometry.userData.sm){const g0=o.geometry.clone();g0.deleteAttribute('color');g0.deleteAttribute('uv');const sm=THREE.mergeVertices(g0,1e-2);sm.computeVertexNormals();sm.userData.sm=1;o.geometry=sm;}
        o.material=new THREE.MeshStandardMaterial({color:'#6a3e24',roughness:.5,metalness:0,flatShading:false});o.updateMorphTargets&&o.updateMorphTargets();}});
      horse.mx=new THREE.AnimationMixer(horse.g);horse.a=horse.mx.clipAction(AS.horse.animations[0]);horse.a.play();scene.add(horse.g);horse.yaw=ry;}
    horse.g.visible=!R.dead;const v=pm.spd||0;horse.yaw=lerpAng(horse.yaw,ry,Math.min(1,fdt*8));horse.g.position.set(px,py,pz);horse.g.rotation.y=horse.yaw;
    horse.a.timeScale+=((v>.3?clamp(v/9,.5,1.4):0)-horse.a.timeScale)*Math.min(1,fdt*6);horse.mx.update(fdt);
    const bob=Math.sin(horse.a.time/horse.a.getClip().duration*Math.PI*4)*.06*clamp(horse.a.timeScale,0,1);
    const saddle=TPL.horseSaddle*.0105;
    if(pm.cape)pm.cape.visible=false;driveChar(pm,px,pz,py+saddle-.88+bob,ry,fdt,{forceIdle:1,turn:8});pm.g.rotation.y=horse.yaw;pm.g.updateMatrixWorld(true);sitPose(pm,bob);}
  else{if(horse)horse.g.visible=false;if(pm.cape)pm.cape.visible=true;driveChar(pm,px,pz,py,ry,fdt);}
  if(R.spin>now){pm.g.rotation.y+=(R.spin-now)*30;pm.g.updateMatrixWorld(true);}
  const moving=pm.spd>.5;if(moving&&!mounted&&pm.cur===pm.A.run&&Math.sin(pm.cur.time*Math.PI*4)>.97)sfx('step');
  if(R.swing>now)attackPose(pm,1-(R.swing-now)/(R.swingLen||.22),P.cls==='war'?'sword':P.cls==='arc'?'bow':'cast');
  if(pm.capeSw)pm.capeSw.value+=((clamp(pm.spd/8,0,1))-pm.capeSw.value)*Math.min(1,fdt*4);
  const wp=P.equip.weapon?P.equip.weapon.plus:0;const w=pm.weapon;
  if(w&&w.glowMat){if(P.cls==='mag'){w.glowMat.emissiveIntensity=1.5+wp*.35;if(w.orb)w.orb.scale.setScalar(.8*(1+wp*.12));}else{w.glowMat.emissive.set(wp>=7?'#ffa020':wp>=4?'#4a8aff':'#000');w.glowMat.emissiveIntensity=wp>=4?(wp-3)/2:0;}}
  if(pm.body){const at=P.equip.armor?P.equip.armor.t:0;pm.body.color.set(PLOOK[P.cls].col).lerp(_fc2.set(ARMOR_TINT[at]),.45);const ap=P.equip.armor?P.equip.armor.plus:0;pm.body.emissive.set(ap>=7?'#ff9a20':'#000');pm.body.emissiveIntensity=ap>=7?(ap-6)*.12:0;}
  if(wp>=7&&!paused&&Math.random()<.35)fx.push({x:R.x+rand(-14,14),y:R.y+rand(-14,14),z:py+rand(.6,2),vx:0,vy:0,vz:rand(.5,1.5),g:0,life:.7,max:.7,c:wp>=9?'#ff8a2a':'#ffd34d',sz:2});
  // evcil
  if(P.perm&&P.perm.pet&&!R.dead){if(!fox){fox=makeChar('fox',{s:.7});scene.add(fox.g);fox.x=R.x-40;fox.y=R.y;}const fdx=R.x-fox.x,fdy=R.y-fox.y,fd=Math.hypot(fdx,fdy);
    let tx=R.x-Math.cos(R.face)*45,ty=R.y-Math.sin(R.face)*45;if(R.petTarget){tx=R.petTarget.x;ty=R.petTarget.y;}
    const ddx=tx-fox.x,ddy=ty-fox.y,dd=Math.hypot(ddx,ddy);if(dd>10){const spd=Math.min(dd,(dd>200?S.speed*1.8:S.speed*1.05)*fdt);fox.x+=ddx/dd*spd;fox.y+=ddy/dd*spd;fox.face=Math.atan2(ddy,ddx);}
    if(fd>1400){fox.x=R.x-30;fox.y=R.y;fox.px=undefined;}fox.g.visible=true;driveChar(fox,fox.x*K,fox.y*K,hAt(fox.x,fox.y),Math.PI/2-(fox.face||0),fdt);}
  else if(fox)fox.g.visible=false;
  // npc
  npcModels.forEach((e,i)=>{const n=NPCS[i];const near=Math.hypot(n.x-R.x,n.y-R.y)<220;driveChar(e,n.x*K,n.y*K,hAt(n.x,n.y),near?Math.atan2(R.x-n.x,R.y-n.y):e.yaw||0,fdt,{turn:4});});
  // kuşlar
  for(const b of birds){b.ph+=fdt*b.sp;const x=b.c[0]+Math.cos(b.ph)*b.r,zz=b.c[1]+Math.sin(b.ph)*b.r;b.m.position.set(x,b.h+Math.sin(b.ph*3)*.6,zz);b.m.rotation.y=-b.ph+(b.sp>0?0:Math.PI);b.mx.update(fdt);}
  // canavarlar
  const stones=[],lim=Q.dist/K;
  for(const m of mons){if(m.dead)continue;if(Math.abs(m.x-R.x)>lim||Math.abs(m.y-R.y)>lim)continue;
    const e=sync(m,makeMon);const H=hAt(m.x,m.y);
    if(e.type==='stone'){e.g.position.set(m.x*K,H,m.y*K);e.rune.rotation.z+=fdt*1.5;e.rune.position.y=1+Math.sin(now*2)*.3;e.crystal.position.y=e.edge.position.y=2+Math.sin(now*1.5)*.08;e.crystal.rotation.y+=fdt*.3;e.edge.rotation.y=e.crystal.rotation.y;stones.push(m);continue;}
    const fl=e.float?e.float+Math.sin(now*2.5+m.hx)*.12:0;
    if(e.lastSeen!==frameNo-1)e.px=undefined;e.lastSeen=frameNo;
    driveChar(e,m.x*K,m.y*K,H+fl,m.face!==undefined?Math.PI/2-m.face:e.yaw,fdt);
    const lunge=m.lunge>now;if(lunge)attackPose(e,1-(m.lunge-now)/.15,e.o.weapon==='bow'?'bow':'sword');else if(e.holder.position.z)e.holder.position.z=0;
    const hit=now-m.hitT<.12;if(hit!==e.hitOn){e.hitOn=hit;for(const mt of e.mats){if(!mt.userData.e0){mt.userData.e0=mt.emissive.clone();mt.userData.ei=mt.emissiveIntensity;}
      if(hit){mt.emissive.set('#ff4030');mt.emissiveIntensity=.8;}else{mt.emissive.copy(mt.userData.e0);mt.emissiveIntensity=mt.userData.ei;}}}
    if(e.o.flame&&Math.random()<.3)fx.push({x:m.x+rand(-8,8),y:m.y+rand(-8,8),z:H+rand(.5,1.9)*(e.o.s||1),vx:0,vy:0,vz:rand(1,2.5),g:0,life:.5,max:.5,c:'#ff8a2a',sz:2});
  }
  stones.sort((a,b)=>dist(a,R)-dist(b,R));
  stoneLights.forEach((l,i)=>{const s=stones[i];if(s){l.position.set(s.x*K,hAt(s.x,s.y)+2.5,s.y*K);l.intensity=12+Math.sin(now*3+i)*3;}else l.intensity=0;});
  const t=R.target;if(t&&!t.dead){targetRing.visible=true;targetRing.position.set(t.x*K,hAt(t.x,t.y)+.08,t.y*K);targetRing.scale.setScalar(t.size*K*1.6+.3);targetRing.rotation.y=now;}else targetRing.visible=false;
  if(R.moveTo){moveRing.visible=true;moveRing.position.set(R.moveTo.x*K,hAt(R.moveTo.x,R.moveTo.y)+.08,R.moveTo.y*K);moveRing.scale.setScalar(.4+Math.sin(now*6)*.08);}else moveRing.visible=false;
  for(const l of loot){const e=sync(l,makeLoot);e.g.position.set(l.x*K,hAt(l.x,l.y)+Math.sin(now*3+l.x)*.08,l.y*K);e.g.rotation.y=now*1.5;}
  for(const p of projs){const e=sync(p,makeProjM);const h=hAt(p.x,p.y)+(p.from==='e'&&p.src&&p.src.boss?2.4:1.3);e.g.position.set(p.x*K,h,p.y*K);
    const vx=p.vx||0,vy=p.vy||0;if(vx||vy)e.g.lookAt(p.x*K+vx,h,p.y*K+vy);}
  sweep();
  let n=0;for(const f of fx){if(f.ring||f.slash||f.pillar||n>=PMAX)continue;if(f.z===undefined)f.z=hAt(f.x,f.y)+1;const a=clamp(f.life/f.max,0,1);
    if(!f.rgb)f.rgb=new THREE.Color(f.c);pPos[n*3]=f.x*K;pPos[n*3+1]=f.z;pPos[n*3+2]=f.y*K;pCol[n*3]=f.rgb.r*a;pCol[n*3+1]=f.rgb.g*a;pCol[n*3+2]=f.rgb.b*a;n++;}
  ptsGeo.setDrawRange(0,n);ptsGeo.attributes.position.needsUpdate=true;ptsGeo.attributes.color.needsUpdate=true;
  {const ap=ambPts.userData.p,arr=ambPts.geometry.attributes.position.array;const mode=R.zone===4?'ember':(night>.5&&(R.zone===1||R.zone===3))?'fly':R.zone===0?'petal':null;
    ambPts.material.opacity+=((mode?1:0)-ambPts.material.opacity)*.03;if(mode){ambPts.material.color.set(mode==='ember'?'#ff7a2a':mode==='fly'?'#d8ff80':mode==='pollen'?'#fff4c0':'#ffc0d8');ambPts.material.size=mode==='petal'?.12:mode==='pollen'?.06:.18;}
    for(let i=0;i<200;i++){let q=ap[i];if(!q||Math.hypot(q.x-px,q.z-pz)>30){q=ap[i]={x:px+rand(-28,28),z:pz+rand(-28,28),y:0,ph:rand(0,6)};q.y=hAt(q.x/K,q.z/K)+rand(.3,4);}
      if(mode==='ember'){q.y+=fdt*rand(.5,1.5);if(q.y>hAt(q.x/K,q.z/K)+8)q.y=hAt(q.x/K,q.z/K);}else if(mode==='petal'){q.y-=fdt*.5;q.x+=fdt*.6;if(q.y<hAt(q.x/K,q.z/K))q.y+=5;}
      arr[i*3]=q.x+Math.sin(now+q.ph)*.4;arr[i*3+1]=q.y+Math.sin(now*1.7+q.ph)*.2;arr[i*3+2]=q.z+Math.cos(now*.8+q.ph)*.4;}ambPts.geometry.attributes.position.needsUpdate=true;}
  let ri=0,si=0,pi=0;
  for(const f of fx){
    if(f.ring){const p=f.t/f.max,m=ringPool.get(ri++);m.material.color.set(f.c);m.material.opacity=(1-p)*.8;m.position.set(f.x*K,hAt(f.x,f.y)+.12,f.y*K);m.scale.setScalar((f.r0+(f.r1-f.r0)*p)*K);}
    else if(f.slash){const p=f.t/f.max,m=slashPool.get(si++);m.material.color.set(f.c);m.material.opacity=(1-p)*.45;m.position.set(f.x*K,hAt(f.x,f.y)+1.15,f.y*K);m.rotation.set(f.tilt||0,Math.PI/2-f.a+p*1.2*(f.dir||1),0);m.scale.setScalar(f.r*K*.6*(1+p*.25));}
    else if(f.pillar){const p=f.t/f.max,m=pillarPool.get(pi++);m.material.color.set(f.c);m.material.opacity=(1-p)*(1-p)*.25;m.position.set(f.x*K,hAt(f.x,f.y)+2.5,f.y*K);m.scale.set(f.r*K*.7*(1-p*.6),5+p*4,f.r*K*.7*(1-p*.6));}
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
