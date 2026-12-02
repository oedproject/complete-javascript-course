'use strict';
/* ============ Ejder Vadisi · ses motoru (Web Audio, tamamen üretilmiş) ============ */
const AU={ctx:null,ok:false,musicVol:.55,sfxVol:.75,state:'',next:0,step:0,bar:0,phrase:[],last:{},timer:0};
(()=>{try{const s=JSON.parse(localStorage.getItem('ev-audio')||'{}');if(s.m!=null)AU.musicVol=s.m;if(s.s!=null)AU.sfxVol=s.s;}catch(e){}})();
function auSaveVol(){try{localStorage.setItem('ev-audio',JSON.stringify({m:AU.musicVol,s:AU.sfxVol}));}catch(e){}}
const NOTE=n=>440*Math.pow(2,(n-69)/12);
// Müzik durumları: kök nota, dizi (yarım ses aralıkları), tempo, yoğunluk
const MSTATE={
  village:{root:62,scale:[0,2,4,7,9],bpm:72,drum:0,pad:.7,flute:.8,pluck:.8,mood:'warm'},
  forest:{root:64,scale:[0,2,4,7,9],bpm:84,drum:.25,pad:.5,flute:.6,pluck:1,mood:'warm'},
  hills:{root:57,scale:[0,3,5,7,10],bpm:92,drum:.45,pad:.5,flute:.5,pluck:1,mood:'dry'},
  swamp:{root:60,scale:[0,2,3,7,8],bpm:64,drum:.15,pad:1,flute:.4,pluck:.5,mood:'dark'},
  ash:{root:52,scale:[0,1,5,7,8],bpm:100,drum:.7,pad:.8,flute:.3,pluck:.9,mood:'dark'},
  boss:{root:52,scale:[0,1,5,7,8],bpm:132,drum:1,pad:.9,flute:0,pluck:1,mood:'battle'},
};
function auInit(){
  if(AU.ctx){if(AU.ctx.state==='suspended')AU.ctx.resume();return;}
  try{
    const C=new (window.AudioContext||window.webkitAudioContext)();AU.ctx=C;
    AU.master=C.createGain();AU.master.gain.value=.9;
    const comp=C.createDynamicsCompressor();comp.threshold.value=-14;comp.ratio.value=4;AU.master.connect(comp);comp.connect(C.destination);
    AU.music=C.createGain();AU.music.gain.value=AU.musicVol*.5;AU.music.connect(AU.master);
    AU.sfx=C.createGain();AU.sfx.gain.value=AU.sfxVol;AU.sfx.connect(AU.master);
    // yankı
    const len=C.sampleRate*2.8,ir=C.createBuffer(2,len,C.sampleRate);
    for(let ch=0;ch<2;ch++){const d=ir.getChannelData(ch);for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/len,2.6);}
    AU.rev=C.createConvolver();AU.rev.buffer=ir;AU.revIn=C.createGain();AU.revIn.gain.value=.35;AU.revIn.connect(AU.rev);AU.rev.connect(AU.master);
    AU.music.connect(AU.revIn);
    AU.sfxRev=C.createGain();AU.sfxRev.gain.value=.12;AU.sfx.connect(AU.sfxRev);AU.sfxRev.connect(AU.revIn);
    const nl=C.sampleRate;AU.noise=C.createBuffer(1,nl,C.sampleRate);const nd=AU.noise.getChannelData(0);for(let i=0;i<nl;i++)nd[i]=Math.random()*2-1;
    AU.ok=true;AU.next=C.currentTime+.2;
    AU.timer=setInterval(auTick,90);
  }catch(e){AU.ok=false;}
}
function auVol(){if(!AU.ok)return;AU.music.gain.setTargetAtTime(AU.musicVol*.5,AU.ctx.currentTime,.2);AU.sfx.gain.setTargetAtTime(AU.sfxVol,AU.ctx.currentTime,.05);auSaveVol();}
function auSetState(s){if(s===AU.state)return;AU.state=s;AU.step=0;AU.bar=0;AU.phrase=[];}

/* ---- enstrümanlar ---- */
function env(g,t,a,peak,dec){g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(peak,t+a);g.gain.exponentialRampToValueAtTime(0.0001,t+a+dec);}
function iPluck(t,f,v=.25,dec=1.6,out=AU.music){ // koto benzeri telli
  const C=AU.ctx,o1=C.createOscillator(),o2=C.createOscillator(),fl=C.createBiquadFilter(),g=C.createGain();
  o1.type='triangle';o2.type='sawtooth';o1.frequency.value=f;o2.frequency.value=f*1.003;
  const g2=C.createGain();g2.gain.value=.25;o2.connect(g2);g2.connect(fl);o1.connect(fl);
  fl.type='lowpass';fl.Q.value=2;fl.frequency.setValueAtTime(f*7,t);fl.frequency.exponentialRampToValueAtTime(f*1.4,t+dec*.6);
  fl.connect(g);g.connect(out);env(g,t,.004,v,dec);o1.start(t);o2.start(t);o1.stop(t+dec+.1);o2.stop(t+dec+.1);
}
function iFlute(t,f,dur,v=.12){ // bambu flüt
  const C=AU.ctx,o=C.createOscillator(),g=C.createGain(),lfo=C.createOscillator(),lg=C.createGain(),fl=C.createBiquadFilter();
  o.type='sine';o.frequency.value=f;lfo.frequency.value=5.2;lg.gain.value=f*.012;lfo.connect(lg);lg.connect(o.frequency);
  fl.type='lowpass';fl.frequency.value=f*4;o.connect(fl);fl.connect(g);g.connect(AU.music);
  const n=C.createBufferSource();n.buffer=AU.noise;const nf=C.createBiquadFilter();nf.type='bandpass';nf.frequency.value=f*2;nf.Q.value=3;const ng=C.createGain();
  n.connect(nf);nf.connect(ng);ng.connect(AU.music);ng.gain.setValueAtTime(0,t);ng.gain.linearRampToValueAtTime(v*.25,t+.06);ng.gain.linearRampToValueAtTime(0,t+.25);
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.09);g.gain.setValueAtTime(v*.85,t+dur*.7);g.gain.linearRampToValueAtTime(0,t+dur);
  o.start(t);lfo.start(t+.15);n.start(t);o.stop(t+dur+.05);lfo.stop(t+dur+.05);n.stop(t+.3);
}
function iPad(t,f,dur,v=.06,dark){
  const C=AU.ctx,fl=C.createBiquadFilter(),g=C.createGain();fl.type='lowpass';fl.frequency.value=dark?380:700;fl.connect(g);g.connect(AU.music);
  for(const m of[1,1.5,2]){for(const d of[-6,6]){const o=C.createOscillator();o.type='sawtooth';o.frequency.value=f*m;o.detune.value=d;const og=C.createGain();og.gain.value=m===1?.5:.25;o.connect(og);og.connect(fl);o.start(t);o.stop(t+dur+.1);}}
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+dur*.35);g.gain.linearRampToValueAtTime(0,t+dur);
}
function iTaiko(t,v=.5,f0=110,out=AU.music){
  const C=AU.ctx,o=C.createOscillator(),g=C.createGain();o.type='sine';o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f0*.42,t+.25);
  o.connect(g);g.connect(out);env(g,t,.003,v,.45);o.start(t);o.stop(t+.5);
  const n=C.createBufferSource(),nf=C.createBiquadFilter(),ng=C.createGain();n.buffer=AU.noise;nf.type='lowpass';nf.frequency.value=900;n.connect(nf);nf.connect(ng);ng.connect(out);env(ng,t,.002,v*.5,.12);n.start(t);n.stop(t+.2);
}
function iClick(t,v=.08,f=1800){const C=AU.ctx,o=C.createOscillator(),g=C.createGain();o.type='square';o.frequency.value=f;o.connect(g);g.connect(AU.music);env(g,t,.001,v,.04);o.start(t);o.stop(t+.06);}

/* ---- besteci ---- */
function auMakePhrase(st){const L=16,ph=[];let d=randi(0,4);
  for(let i=0;i<L;i++){if(i%4===0||Math.random()<.55){d=clamp(d+pick([-2,-1,-1,0,1,1,2]),0,9);ph.push({d,len:Math.random()<.25?2:1});}else ph.push(null);}
  ph[L-1]=null;ph[L-2]={d:0,len:2};return ph;}
const deg=(st,d)=>st.root+st.scale[d%5]+12*Math.floor(d/5);
function auTick(){
  if(!AU.ok||!AU.state||AU.ctx.state!=='running')return;const C=AU.ctx;const st=MSTATE[AU.state];if(!st)return;
  const spb=60/st.bpm/2; // sekizlik
  if(AU.next<C.currentTime)AU.next=C.currentTime+.05;
  while(AU.next<C.currentTime+.4){
    const t=AU.next,s=AU.step%16;
    if(s===0){AU.bar++;if(!AU.phrase.length||AU.bar%4===1)AU.phrase=auMakePhrase(st);
      const roots=[0,3,4,2];const r=roots[AU.bar%4];
      if(st.pad)iPad(t,NOTE(deg(st,r)-12),spb*16,.05*st.pad,st.mood==='dark'||st.mood==='battle');}
    // arpej telli
    if(st.pluck&&(s%2===0||st.mood==='battle')){const r=[0,3,4,2][AU.bar%4];const pat=[0,2,4,2,5,4,2,4];const n=deg(st,r+pat[(s>>1)%8]);
      if(Math.random()<.8*st.pluck)iPluck(t,NOTE(n),.08+.04*st.pluck,st.mood==='battle'?.5:1.4);}
    // melodi
    const ph=AU.phrase[s];if(ph&&AU.bar%8<6){if(st.flute&&AU.bar%2===0)iFlute(t,NOTE(deg(st,ph.d)+12),spb*ph.len*1.9,.1*st.flute);else iPluck(t,NOTE(deg(st,ph.d)+12),.14,1.8);}
    // davul
    if(st.drum){if(s===0||s===8)iTaiko(t,.45*st.drum);if(st.drum>.4&&(s===6||s===14))iTaiko(t,.25*st.drum,160);if(st.mood==='battle'&&s%2===1)iClick(t,.03,2400);
      if(st.drum>.6&&s===12)iTaiko(t,.3,90);}
    AU.next+=spb;AU.step++;
  }
}

/* ---- ses efektleri ---- */
function sfxOk(k,gap=.04){if(!AU.ok||AU.ctx.state!=='running')return false;const t=AU.ctx.currentTime;if(AU.last[k]&&t-AU.last[k]<gap)return false;AU.last[k]=t;return true;}
function nz(t,dur,type,f0,f1,v,q=1){const C=AU.ctx,n=C.createBufferSource(),fl=C.createBiquadFilter(),g=C.createGain();n.buffer=AU.noise;n.playbackRate.value=rand(.8,1.2);
  fl.type=type;fl.Q.value=q;fl.frequency.setValueAtTime(f0,t);fl.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t+dur);n.connect(fl);fl.connect(g);g.connect(AU.sfx);
  g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0001,t+dur);n.start(t,rand(0,.5));n.stop(t+dur+.02);}
function tone(t,type,f0,f1,dur,v,out=AU.sfx){const C=AU.ctx,o=C.createOscillator(),g=C.createGain();o.type=type;o.frequency.setValueAtTime(f0,t);if(f1)o.frequency.exponentialRampToValueAtTime(f1,t+dur);
  o.connect(g);g.connect(out);g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0001,t+dur);o.start(t);o.stop(t+dur+.02);}
const SFX={
  swing(){if(!sfxOk('swing',.08))return;const t=AU.ctx.currentTime;nz(t,.18,'bandpass',600,2600,.35,1.4);},
  hit(crit){if(!sfxOk('hit',.035))return;const t=AU.ctx.currentTime;nz(t,.09,'lowpass',2400,300,.55);tone(t,'sine',140,55,.14,.5);
    if(crit){tone(t,'triangle',1320,1250,.35,.12);tone(t,'triangle',1980,1900,.3,.08);nz(t,.05,'highpass',4000,6000,.25);}},
  bow(){if(!sfxOk('bow',.06))return;const t=AU.ctx.currentTime;tone(t,'sawtooth',220,140,.12,.12);nz(t,.12,'highpass',3000,1200,.18);},
  fire(){if(!sfxOk('fire',.08))return;const t=AU.ctx.currentTime;nz(t,.45,'lowpass',300,2400,.4);nz(t+.1,.4,'bandpass',800,200,.3,.6);},
  explode(){if(!sfxOk('expl',.06))return;const t=AU.ctx.currentTime;nz(t,.6,'lowpass',1800,80,.7);tone(t,'sine',90,35,.5,.6);},
  ice(){if(!sfxOk('ice',.1))return;const t=AU.ctx.currentTime;for(let i=0;i<6;i++)tone(t+i*.03,'sine',2000+i*370,2600+i*300,.4,.07);nz(t,.5,'highpass',5000,8000,.15);},
  zap(){if(!sfxOk('zap',.08))return;const t=AU.ctx.currentTime;for(let i=0;i<5;i++)nz(t+i*.04,.06,'bandpass',rand(1500,5000),rand(800,3000),.4,3);tone(t,'square',60,40,.3,.15);},
  heal(){const t=AU.ctx.currentTime;[0,4,7,12].forEach((n,i)=>tone(t+i*.08,'sine',NOTE(72+n),0,.6,.12));},
  buff(){const t=AU.ctx.currentTime;tone(t,'sawtooth',180,360,.35,.12);nz(t,.4,'bandpass',400,1600,.2);},
  roar(){if(!sfxOk('roar',1))return;const t=AU.ctx.currentTime;tone(t,'sawtooth',110,55,1.2,.25);nz(t,1.2,'lowpass',700,150,.5,2);},
  slam(){const t=AU.ctx.currentTime;tone(t,'sine',70,30,.6,.8);nz(t,.5,'lowpass',900,60,.6);},
  hurt(){if(!sfxOk('hurt',.15))return;const t=AU.ctx.currentTime;tone(t,'triangle',220,110,.16,.22);nz(t,.08,'lowpass',1500,400,.3);},
  die(){if(!sfxOk('die',.08))return;const t=AU.ctx.currentTime;tone(t,'sawtooth',200,60,.35,.1);nz(t,.3,'lowpass',800,100,.25);},
  coin(){if(!sfxOk('coin',.05))return;const t=AU.ctx.currentTime;tone(t,'square',1568,0,.08,.05);tone(t+.07,'square',2093,0,.18,.05);},
  item(r){const t=AU.ctx.currentTime;const base=r>=2?76:72;[0,7,12,16].slice(0,2+r).forEach((n,i)=>tone(t+i*.07,'triangle',NOTE(base+n),0,.5,.1));},
  potion(){if(!sfxOk('pot',.2))return;const t=AU.ctx.currentTime;for(let i=0;i<3;i++)tone(t+i*.07,'sine',300+i*80,500+i*80,.08,.15);},
  level(){const t=AU.ctx.currentTime;[0,4,7,12,16,19,24].forEach((n,i)=>{tone(t+i*.09,'triangle',NOTE(67+n),0,.7,.13);iPluck(t+i*.09,NOTE(55+n),.12,1.2,AU.sfx);});iTaiko(t,.5,120,AU.sfx);iTaiko(t+.63,.6,100,AU.sfx);},
  quest(){const t=AU.ctx.currentTime;[0,5,7,12].forEach((n,i)=>iPluck(t+i*.12,NOTE(64+n),.25,1.5,AU.sfx));},
  upOk(){const t=AU.ctx.currentTime;tone(t,'sine',600,0,.1,.2);[0,4,7,11,14].forEach((n,i)=>tone(t+.15+i*.06,'triangle',NOTE(79+n),0,.6,.1));nz(t+.1,.4,'highpass',6000,9000,.12);},
  upFail(){const t=AU.ctx.currentTime;tone(t,'sine',600,0,.1,.2);nz(t+.15,.4,'lowpass',2000,200,.6);tone(t+.15,'sawtooth',160,50,.6,.2);},
  shatter(){const t=AU.ctx.currentTime;nz(t,.8,'highpass',2000,6000,.5);for(let i=0;i<8;i++)tone(t+i*.025,'triangle',rand(1800,4200),0,.3,.06);tone(t,'sine',80,30,.8,.6);},
  click(){if(!sfxOk('click',.05))return;const t=AU.ctx.currentTime;tone(t,'sine',900,600,.05,.08);},
  step(){if(!sfxOk('step',.28))return;const t=AU.ctx.currentTime;nz(t,.05,'lowpass',700,200,.06);},
  tp(){const t=AU.ctx.currentTime;tone(t,'sine',300,1200,.6,.15);nz(t,.6,'bandpass',500,3000,.2,2);},
};
function sfx(k,a){try{if(AU.ok&&SFX[k])SFX[k](a);}catch(e){}}
