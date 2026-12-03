'use strict';
/* ============ Ejder Vadisi · oyun mantığı, arayüz, GM, market, oto av ============ */
const $=s=>document.querySelector(s);
const HOUSES=[[-250,-200],[220,-210],[-300,110],[290,130],[-200,250]].map(([dx,dy])=>({x:CX+dx-60,y:CY+dy-35,w:120,h:70}));
const NPCS=[
  {id:'elder',name:'Bilge Han',title:'Köy Bilgesi',x:CX,y:CY-215},
  {id:'shop',name:'Tüccar Mei',title:'Tüccar',x:CX-190,y:CY+70},
  {id:'smith',name:'Usta Bora',title:'Demirci',x:CX+190,y:CY+70},
];
const SKMAX=20;
const sm=(base,L)=>base*(1+.09*(L-1));
const pct=(b,L)=>Math.round(sm(b,L)*100);

/* ---------- Beceriler (sınıf başına 6) ---------- */
const SKILLS={
  war:[
    {n:'Hamle',mp:12,cd:4,ai:'target',d:L=>`İleri atılır, yoldaki herkese %${pct(1.6,L)} hasar.`,
      fn(L){const a=aimAngle();const t=R.target&&!R.target.dead?R.target:null;const len=t?clamp(dist(t,R)-t.size-30,0,170):170;
        R.face=a;sfx('swing');R.dash={a,left:len,sx:R.x,sy:R.y,mult:sm(1.6,L),hit:new Set()};}},
    {n:'Kasırga',mp:20,cd:6,ai:'aoe',d:L=>`Kılıcıyla döner, 115 birim içindeki herkese %${pct(2,L)} hasar.`,
      fn(L){ring(R.x,R.y,20,125,'#ffcf8a',.35);R.spin=now+.4;sfx('swing');for(let i=0;i<3;i++)slash(R.x,R.y,100,i*2.1,'#ffe8b0',.35,1);
        for(const m of act)if(dist(m,R)<115+m.size)hitMon(m,sm(2,L),1);}},
    {n:'Savaş Narası',mp:25,cd:25,safe:1,ai:'buff',buff:'war',d:L=>`20 sn boyunca saldırı +%${25+L*2}, savunma +%20.`,
      fn(L){R.buffs.war={until:now+20,v:.25+L*.02};ring(R.x,R.y,10,100,'#ff6a4a',.5);pillar(R.x,R.y,30,'#ff6a4a');sfx('buff');}},
    {n:'Yer Yaran',mp:40,cd:12,ai:'aoe',d:L=>`Yeri yarar: 170 birimde %${pct(3.2,L)} hasar ve 1,5 sn sersemletme.`,
      fn(L){shake(10);sfx('slam');ring(R.x,R.y,20,180,'#d8b45a',.5);for(let i=0;i<28;i++)burst(R.x,R.y,'#8a6a40',1,260);
        for(const m of act)if(dist(m,R)<170+m.size){hitMon(m,sm(3.2,L),1);if(!m.boss)m.stun=now+1.5;}}},
    {n:'Kılıç Dansı',mp:45,cd:10,ai:'aoe',d:L=>`1 sn boyunca 5 hızlı kesik; her biri çevrene %${pct(1.15,L)} hasar.`,
      fn(L){areas.push({kind:'dance',x:R.x,y:R.y,r:105,next:now,left:5,every:.2,mult:sm(1.15,L),until:now+1.2,noRing:1});}},
    {n:'Ejder Öfkesi',mp:70,cd:30,ai:'aoe',d:L=>`Üç şok dalgası (%${pct(2.4,L)} hasar) ve 10 sn boyunca saldırı +%20.`,
      fn(L){R.buffs.rage={until:now+10,v:.2};sfx('roar');pillar(R.x,R.y,40,'#ff4a2a');
        areas.push({kind:'wave',x:R.x,y:R.y,r:120,next:now+.05,left:3,every:.35,mult:sm(2.4,L),until:now+1.3,noRing:1,step:0});}},
  ],
  arc:[
    {n:'Çoklu Ok',mp:12,cd:4,ai:'target',d:L=>`Yelpaze şeklinde 5 ok, her biri %${pct(1.2,L)} hasar.`,
      fn(L){const a=aimAngle();R.face=a;sfx('bow');for(let i=-2;i<=2;i++){const b=a+i*.16;proj({x:R.x,y:R.y,vx:Math.cos(b)*700,vy:Math.sin(b)*700,life:.6,mult:sm(1.2,L),color:'#efe2a0',kind:'arrow',skill:1});}}},
    {n:'Zehirli Ok',mp:15,cd:6,ai:'target',d:L=>`%${pct(1.5,L)} hasar ve 6 sn zehir.`,
      fn(L){const t=aimTarget();if(!t)return noTarget();R.face=Math.atan2(t.y-R.y,t.x-R.x);sfx('bow');
        proj({x:R.x,y:R.y,target:t,spd:720,mult:sm(1.5,L),color:'#8fe07a',kind:'arrow',skill:1,onHit:m=>{m.poison={until:now+6,dps:S.atk*(.3+L*.03),tick:now+1};}});}},
    {n:'Rüzgâr Adımı',mp:20,cd:20,safe:1,ai:'buff',buff:'wind',d:L=>`15 sn boyunca hareket hızı +%40, saldırı hızı +%${20+L*2}.`,
      fn(L){R.buffs.wind={until:now+15,v:.2+L*.02};ring(R.x,R.y,10,80,'#a0f0c8',.5);pillar(R.x,R.y,25,'#a0f0c8');sfx('buff');}},
    {n:'Ok Yağmuru',mp:40,cd:12,ai:'target',d:L=>`Hedef bölgeye 2 sn boyunca 5 dalga ok, her dalga %${pct(.9,L)}.`,
      fn(L){const t=aimTarget(520);const x=t?t.x:R.x+Math.cos(R.face)*200,y=t?t.y:R.y+Math.sin(R.face)*200;sfx('bow');
        areas.push({kind:'rain',x,y,r:130,next:now+.1,left:5,every:.4,mult:sm(.9,L),color:'#efe2a0',until:now+2.2});}},
    {n:'Kartal Atışı',mp:35,cd:8,ai:'target',d:L=>`Hedefe peş peşe 3 güçlü ok, her biri %${pct(1.9,L)} hasar.`,
      fn(L){const t=aimTarget();if(!t)return noTarget();areas.push({kind:'volley',x:R.x,y:R.y,r:0,target:t,next:now,left:3,every:.16,mult:sm(1.9,L),until:now+.7,noRing:1});}},
    {n:'Ejder Oku',mp:65,cd:25,ai:'target',d:L=>`Önündeki her şeyi delip geçen dev ok: %${pct(4,L)} hasar.`,
      fn(L){const a=aimAngle();R.face=a;sfx('bow');sfx('roar');shake(4);proj({x:R.x,y:R.y,vx:Math.cos(a)*900,vy:Math.sin(a)*900,life:.7,mult:sm(4,L),color:'#ff9a3a',kind:'bigarrow',pierce:new Set(),skill:1,size:10});}},
  ],
  mag:[
    {n:'Ateş Topu',mp:14,cd:3.5,ai:'target',d:L=>`Patlayan ateş topu: %${pct(1.8,L)} hasar, 75 birim alan.`,
      fn(L){const t=aimTarget();if(!t)return noTarget();R.face=Math.atan2(t.y-R.y,t.x-R.x);sfx('fire');
        proj({x:R.x,y:R.y,target:t,spd:540,mult:sm(1.8,L),color:'#ff8a3a',kind:'fire',size:9,aoe:75,skill:1});}},
    {n:'Buz Halkası',mp:22,cd:7,ai:'aoe',d:L=>`Çevrene %${pct(1.4,L)} hasar ve 3 sn %50 yavaşlatma.`,
      fn(L){ring(R.x,R.y,20,155,'#a8e0ff',.5);sfx('ice');for(let i=0;i<24;i++)burst(R.x,R.y,'#d8f4ff',1,280);
        for(const m of act)if(dist(m,R)<145+m.size){hitMon(m,sm(1.4,L),1);m.slow=now+3;}}},
    {n:'Şifa Işığı',mp:30,cd:15,safe:1,ai:'heal',d:L=>`Canının %${20+L*2}'si kadar iyileşirsin.`,
      fn(L){const h=Math.round(S.maxHp*(.2+L*.02));P.hp=Math.min(S.maxHp,P.hp+h);ftext(R.x,R.y,'+'+fmt(h),'#8fe0b4',true);ring(R.x,R.y,5,60,'#8fe0b4',.6);pillar(R.x,R.y,25,'#8fe0b4');sfx('heal');}},
    {n:'Yıldırım Zinciri',mp:40,cd:10,ai:'target',d:L=>`Hedefe %${pct(2.6,L)} hasar, ardından 4 düşmana sıçrar.`,
      fn(L){let t=aimTarget();if(!t)return noTarget();let from={x:R.x,y:R.y},m=sm(2.6,L);const hit=new Set();sfx('zap');
        for(let i=0;i<5&&t;i++){bolts.push({x1:from.x,y1:from.y,x2:t.x,y2:t.y,t:now+.25});hit.add(t);hitMon(t,m,1);m*=.75;from=t;
          let best=null,bd=230;for(const o of act){if(hit.has(o)||o.dead)continue;const d=dist(o,from);if(d<bd){bd=d;best=o;}}t=best;}}},
    {n:'Mana Kalkanı',mp:40,cd:30,safe:1,ai:'buff',buff:'mshield',d:L=>`20 sn boyunca aldığın hasarı %${30+L} azaltır.`,
      fn(L){R.buffs.mshield={until:now+20,v:.3+L*.01};ring(R.x,R.y,10,70,'#7ab0ff',.6);pillar(R.x,R.y,30,'#7ab0ff');sfx('buff');}},
    {n:'Meteor',mp:75,cd:22,ai:'target',d:L=>`Gökten meteor indirir: 180 birimde %${pct(5,L)} hasar.`,
      fn(L){const t=aimTarget(560);if(!t)return noTarget();const x=t.x,y=t.y;teles.push({x,y,r:180,t0:now,at:now+.9,friendly:1});
        for(let i=0;i<30;i++)fx.push({x:x+rand(-30,30),y:y+rand(-30,30),z:hAt(x,y)+14+i*.25,vx:0,vy:0,vz:-16,g:0,life:.9,max:.9,c:'#ff8a3a',sz:4});
        areas.push({kind:'meteor',x,y,r:180,next:now+.9,left:1,every:1,mult:sm(5,L),until:now+1,noRing:1});sfx('fire');}},
  ],
};

/* ---------- Durum ---------- */
let P=null;
const R={x:CX,y:CY+80,face:0,cds:[0,0,0,0,0,0],buffs:{},atkT:0,target:null,moveTo:null,talkTo:null,dead:false,deadAt:0,combatT:-99,joy:{x:0,y:0},keys:{},attackHeld:false,
  swing:0,spin:0,castEnd:0,shakeT:0,shakeA:0,zone:0,warnFull:0,potCd:0,apT:0,auto:false,anchor:null,autoSkT:0,autoWT:0,mounted:false,timeOfDay:null,petTarget:null};
let S={};
const GM={god:0,onehit:0,fast:0,nocd:0,infmp:0,ghost:0};
const SET={shake:true};try{Object.assign(SET,JSON.parse(localStorage.getItem('ev-set4')||'{}'));}catch(e){}
const saveSet=()=>{try{localStorage.setItem('ev-set4',JSON.stringify(SET));}catch(e){}};
let mons=[],projs=[],fx=[],texts=[],loot=[],areas=[],teles=[],bolts=[],act=[];
let now=0,started=false,paused=false,stoneT=8,saveT=0;
const EMPTY_EQ=()=>Object.fromEntries(Object.keys(SLOTS).map(k=>[k,null]));

function newPlayer(cls,name){
  const c=CLASSES[cls];
  P={v:4,name,cls,lvl:1,xp:0,...c.stats,sp:0,kp:0,sk:[1,0,0,0,0,0],hp:1,mp:1,gold:500,inv:[],bagMax:BAG_BASE,equip:EMPTY_EQ(),
    mats:{hp1:15,mp1:15,scroll:3},buffs:{},auto:{hp:0,mp:0},perm:{mount:0,pet:0},autoPts:true,q:{i:0,prog:0,acc:false},daily:0,kills:0,stones:0};
  P.equip.weapon=makeItem('weapon',0,0,cls);P.equip.armor=makeItem('armor',0,0,cls);P.equip.boots=makeItem('boots',0,0,cls);
  calc();P.hp=S.maxHp;P.mp=S.maxMp;
}
const bOn=k=>R.buffs[k]&&R.buffs[k].until>now?R.buffs[k].v:0;
const eOn=k=>P.buffs[k]>0;
function gear(k){let s=0;for(const sl in P.equip){const it=P.equip[sl];if(it)s+=itemStat(it,k);}return s;}
function calc(){
  const c=CLASSES[P.cls];const war=bOn('war'),wind=bOn('wind'),rage=bOn('rage');
  S.maxHp=Math.round(80+P.vit*12+P.lvl*14+gear('hp'));
  S.maxMp=Math.round(40+P.int*8+P.lvl*5+gear('mp'));
  S.atk=Math.round((c.baseAtk+gear('atk')+P[c.prim]*2.2+P.lvl*3)*(1+gear('atkPct')/100)*(1+war+rage+(eOn('elxA')?.15:0)));
  S.def=Math.round((gear('def')+P.vit*.8+P.lvl*.6)*(war?1.2:1)*(eOn('elxD')?1.2:1));
  S.crit=Math.min(70,3+P.dex*.3+gear('crit'));S.critDmg=gear('critDmg');
  const sp=eOn('elxS')?.1:0;
  S.aInt=c.aInt/(1+P.dex*.005+gear('aspd')/100+wind+sp);
  S.speed=(c.speed+gear('spd'))*(1+gear('mspd')/100+(wind?.4:0)+sp+(R.mounted&&P.perm.mount?.6:0))*(GM.fast?2:1);
  S.regen=1+P.vit*.15+gear('regen');S.mpRegen=1+P.int*.12+gear('mpRegen');
  S.xpB=gear('xp')+(eOn('xpRing')?50:0);S.goldB=gear('gold');S.dropB=gear('drop');
  S.monDmg=gear('monDmg');S.bossDmg=gear('bossDmg');S.stoneDmg=gear('stoneDmg');S.skillDmg=gear('skillDmg');
  S.dodge=Math.min(40,gear('dodge'));S.block=Math.min(40,gear('block'));
}

/* ---------- Canavarlar ---------- */
function randInZone(z,key){
  const bd=key&&MT[key]&&MT[key].band;const lo=z>0?ZONES[z-1].max:0,hi=z<4?ZONES[z].max:62;
  for(let i=0;i<60;i++){const a=Math.random()*6.283,d=(bd?rand(bd[0],bd[1]):rand(lo+1.2,hi-.8))*TILE;const x=CX+Math.cos(a)*d,y=CY+Math.sin(a)*d;
    if(x>3*TILE&&x<WW-3*TILE&&y>3*TILE&&y<WH-3*TILE&&zoneAt(x,y)===z)return[x,y];}
  return[CX+(lo+1.5)*TILE,CY];
}
const bossPos=k=>[CX+MT[k].pos[0]*TILE,CY+MT[k].pos[1]*TILE];
function spawnMon(key,x,y,o={}){
  const t=MT[key];const lvl=o.lvl||Math.max(1,t.lvl+(t.boss?0:randi(-1,1)));const st=monStats(lvl,t.boss);
  const m={key,name:t.n,size:t.size,speed:t.speed,aggro:!!t.aggro,ranged:!!t.ranged,boss:!!t.boss,lvl,hp:st.hp,maxHp:st.hp,atk:st.atk,def:st.def,xp:st.xp,gold:st.gold,
    x,y,hx:x,hy:y,dead:false,angry:!!o.angry,temp:!!o.temp,zone:o.zone??(t.boss?zoneAt(x,y):ZONE_MON.findIndex(a=>a.includes(key))),
    atkT:rand(0,1),wanderT:rand(0,3),tx:x,ty:y,stun:0,slow:0,poison:null,spT:now+5,face:Math.random()*6.28,hitT:0};
  mons.push(m);return m;
}
function spawnStone(z,at){
  if(z==null){const pz=zoneAt(R.x,R.y);z=(pz>0&&Math.random()<.65)?pz:clamp(Math.ceil((P.lvl+1)/15),1,4);if(Math.random()<.2)z=randi(1,4);}
  let pos=at;if(!pos)for(let i=0;i<20;i++){pos=randInZone(z);if(Math.hypot(pos[0]-R.x,pos[1]-R.y)>400)break;}
  const lvl=STONE_LVL[z]+randi(0,3);const st=monStats(lvl,false);
  const m={key:'stone',name:'Lanet Taşı',size:28,speed:0,stone:true,lvl,hp:st.hp*12,maxHp:st.hp*12,atk:0,def:st.def*2,xp:st.xp*9,gold:st.gold*12,
    x:pos[0],y:pos[1],hx:pos[0],hy:pos[1],dead:false,zone:z,th:[.8,.6,.4,.2],hitT:0,stun:0,slow:0,poison:null};
  mons.push(m);
  if(Math.hypot(m.x-R.x,m.y-R.y)<1800)log(`<span style="color:#c9a0ff">Yakınlarda bir Lanet Taşı düştü! (${ZONES[z].name}, Sv. ${lvl})</span>`);
  return m;
}
function initWorld(){
  mons=[];projs=[];fx=[];texts=[];loot=[];areas=[];teles=[];bolts=[];
  for(let z=1;z<=4;z++)for(let i=0;i<ZONE_COUNT[z];i++){const k=ZONE_MON[z][i%4];const[x,y]=randInZone(z,k);spawnMon(k,x,y);}
  for(const k in MT)if(MT[k].boss){const[x,y]=bossPos(k);spawnMon(k,x,y);}
  for(let i=0;i<5;i++)spawnStone(i%4+1);
}

/* ---------- Savaş ---------- */
function hitMon(m,mult,skill){
  if(m.dead)return;
  const crit=Math.random()*100<S.crit;
  let d=S.atk*mult*rand(.92,1.08);if(skill)d*=1+S.skillDmg/100;
  d*=1+(m.stone?S.stoneDmg:m.boss?S.bossDmg:S.monDmg)/100;
  d=Math.max(1,d-m.def*.6);if(crit)d*=1.6+S.critDmg/100;if(GM.onehit)d=Math.max(d,m.hp+1);d=Math.round(d);
  m.hp-=d;m.hitT=now;if(!m.stone){m.angry=true;m.returning=false;}
  ftext(m.x+rand(-10,10),m.y,fmt(d),crit?'#ffd34d':'#ffffff',crit);sfx('hit',crit);
  burst(m.x,m.y,m.stone?'#c9a0ff':crit?'#ffd34d':'#ffe0c0',crit?8:4,160);if(crit)shake(2);
  if(!R.target||R.target.dead)R.target=m;
  if(m.stone)stoneHit(m);
  if(m.hp<=0)killMon(m);
}
function stoneHit(m){
  while(m.th.length&&m.hp/m.maxHp<=m.th[0]){m.th.shift();const n=2+Math.min(3,m.zone);
    ring(m.x,m.y,10,150,'#b070ff',.6);sfx('roar');log('<span style="color:#c9a0ff">Taş titriyor, canavarlar beliriyor!</span>');
    for(let i=0;i<n;i++){const a=Math.random()*6.28;spawnMon(pick(ZONE_MON[m.zone]),m.x+Math.cos(a)*100,m.y+Math.sin(a)*100,{lvl:m.lvl+randi(-1,1),angry:true,temp:true,zone:m.zone});}}
}
const dropMul=()=>(1+S.dropB/100)*(eOn('dropCharm')?2:1);
function dropMat(x,y,mat,amt=1){loot.push({x:x+rand(-18,18),y:y+rand(-18,18),kind:'mat',mat,amt,t:now});}
function killMon(m){
  m.dead=true;m.hp=0;if(R.target===m)R.target=null;
  let xp=m.xp;const diff=P.lvl-m.lvl;if(diff>5)xp*=Math.max(.1,1-(diff-5)*.15);else if(diff<-3)xp*=1.2;
  xp=Math.round(xp*(1+S.xpB/100));gainXp(xp);ftext(R.x,R.y,'+'+fmt(xp)+' TP','#d8b45a',false);
  dropGold(m.x,m.y,Math.round(m.gold*rand(.7,1.3)*(1+S.goldB/100)));
  const dm=dropMul(),t=tierFor(m.lvl);
  if(m.stone){
    P.stones++;burst(m.x,m.y,'#c9a0ff',50,340);ring(m.x,m.y,10,220,'#c9a0ff',.8);pillar(m.x,m.y,60,'#b070ff');shake(9);sfx('shatter');
    for(let i=0;i<2;i++)dropItem(m.x+rand(-30,30),m.y+rand(-30,30),makeItem(null,t,rollRarity(.6)));
    dropMat(m.x,m.y,'soul',randi(1,3));if(Math.random()<.35)dropMat(m.x,m.y,'boxS');if(Math.random()<.5)dropMat(m.x,m.y,P.lvl>=30?'hp2':'hp1',3);
    log('<b style="color:#c9a0ff">Lanet Taşı parçalandı!</b>');questEvent('stone');mons.splice(mons.indexOf(m),1);return;
  }
  P.kills++;sfx('die');burst(m.x,m.y,'#ffe0c0',m.boss?50:10,m.boss?320:170);
  if(m.boss){shake(12);sfx('shatter');banner(m.name+' yenildi!','Ganimet yere saçıldı',2.5);pillar(m.x,m.y,70,'#ffd34d');
    for(let i=0;i<3;i++)dropItem(m.x+rand(-40,40),m.y+rand(-40,40),makeItem(null,t,Math.max(1,rollRarity(1))));
    dropItem(m.x,m.y,makeItem('weapon',t,Math.max(2,rollRarity(1))));
    dropMat(m.x,m.y,'scale',randi(1,3));dropMat(m.x,m.y,'soul',randi(3,6));if(Math.random()<.3)dropMat(m.x,m.y,'boxD');}
  else{
    if(Math.random()<.1*dm)dropItem(m.x+rand(-15,15),m.y+rand(-15,15),makeItem(null,t,rollRarity()));
    if(Math.random()<.1)dropMat(m.x,m.y,Math.random()<.6?(P.lvl>=30?'hp2':'hp1'):(P.lvl>=30?'mp2':'mp1'),randi(1,2));
    if(Math.random()<.015*dm)dropMat(m.x,m.y,'soul');
    if(Math.random()<.01*dm)dropMat(m.x,m.y,pick(['elxA','elxD','elxS']));
    if(Math.random()<.008*dm)dropMat(m.x,m.y,'boxS');
  }
  questEvent('kill',m.key,m.zone);
  if(m.temp)mons.splice(mons.indexOf(m),1);else m.respawnAt=now+(m.boss?120:12);
}
function respawnMon(m){
  let x,y;if(m.boss)[x,y]=bossPos(m.key);else{[x,y]=randInZone(m.zone,m.key);if(Math.hypot(x-R.x,y-R.y)<450)[x,y]=randInZone(m.zone,m.key);}
  const st=monStats(m.lvl,m.boss);Object.assign(m,{x,y,hx:x,hy:y,hp:st.hp,maxHp:st.hp,dead:false,angry:false,returning:false,respawnAt:0,poison:null,stun:0,slow:0,roared:false});
  if(m.boss)log(`<b style="color:#ff8a7a">${m.name} yeniden ortaya çıktı!</b>`);
}
function hurtPlayer(raw,src){
  if(R.dead)return;if(GM.god){if(Math.random()<.15)ftext(R.x,R.y,'Ölümsüz','#9fd8ff',false);return;}
  if(Math.random()*100<S.dodge){ftext(R.x,R.y,'Kaçtın','#9fd8ff',false);return;}
  let d=raw*rand(.85,1.15)-S.def*.5;if(Math.random()*100<S.block){d*=.3;ftext(R.x,R.y-10,'Blok','#d8b45a',false);}
  d*=1-bOn('mshield');d=Math.max(1,Math.round(d));
  P.hp-=d;R.combatT=now;ftext(R.x+rand(-6,6),R.y,'-'+fmt(d),'#ff6a5a',false);sfx('hurt');
  if(src&&src.boss)shake(5);
  if(P.hp<=0){P.hp=0;die();}
}
function die(){
  R.dead=true;R.deadAt=now;R.target=null;R.moveTo=null;R.attackHeld=false;
  const loss=Math.floor(need(P.lvl)*.02);P.xp=Math.max(0,P.xp-loss);sfx('die');
  $('#deadTxt').textContent=`Tecrübe kaybı: ${fmt(loss)} TP.`;$('#dead').hidden=false;save();
}
function respawn(here,full){
  calc();P.hp=Math.round(S.maxHp*(full?1:here?.5:1));P.mp=Math.round(S.maxMp*(full?1:here?.5:1));
  if(!here){R.x=CX;R.y=CY+80;for(const m of mons)m.angry=false;}
  R.dead=false;$('#dead').hidden=true;pillar(R.x,R.y,30,'#ffd34d');sfx('tp');
}
function gainXp(x){
  if(P.lvl>=MAXL){P.xp=0;return;}
  P.xp+=x;let up=0;
  while(P.lvl<MAXL&&P.xp>=need(P.lvl)){P.xp-=need(P.lvl);levelUp(true);up++;}
  if(up)lvlFx();
  if(P.lvl>=MAXL)P.xp=0;
}
function levelUp(quiet){
  P.lvl++;P.sp+=3;P.kp+=1;
  SKILLS[P.cls].forEach((s,i)=>{if(P.lvl>=SKILL_UNLOCK[i]&&!P.sk[i]){P.sk[i]=1;log(`<b style="color:#8fe0b4">Yeni beceri: ${s.n}</b>`);}});
  if(P.autoPts)autoPoints();
  questEvent('level');
  if(!quiet)lvlFx();
}
function lvlFx(){calc();P.hp=S.maxHp;P.mp=S.maxMp;ring(R.x,R.y,10,120,'#d8b45a',.9);pillar(R.x,R.y,40,'#ffd34d');for(let i=0;i<30;i++)burst(R.x,R.y,'#ffe58a',1,220);
  sfx('level');banner('Seviye '+P.lvl,P.autoPts?'Nitelik ve beceri puanları dağıtıldı':'+3 nitelik puanı, +1 beceri puanı',2.2);}
function autoPoints(){const c=CLASSES[P.cls];while(P.sp>0){if(P.sp%3===0)P.vit++;else P[c.prim]++;P.sp--;}
  while(P.kp>0){let best=-1;P.sk.forEach((l,i)=>{if(l&&l<SKMAX&&(best<0||l<P.sk[best]))best=i;});if(best<0)break;P.sk[best]++;P.kp--;}}
function questEvent(type,key,val){
  if(!P.q.acc)return;const q=getQuest(P.q.i);if(P.q.prog>=q.n)return;
  if(type==='kill'&&((q.type==='kill'&&q.key===key)||(q.type==='killzone'&&val===q.zone)))P.q.prog++;
  else if(type==='stone'&&q.type==='stone')P.q.prog++;
  else if(type==='level'&&q.type==='level')P.q.prog=Math.min(q.n,P.lvl);
  else if(type==='upgrade'&&q.type==='upgrade')P.q.prog=Math.max(P.q.prog,Math.min(q.n,val));
  else return;
  if(P.q.prog>=q.n){log(`<b style="color:#8fe0b4">Görev tamamlandı: ${q.t}. Bilge Han'a dön.</b>`);banner('Görev tamam','Ödülünü almak için Bilge Han\'a dön',2.2);sfx('quest');}
}
function syncQuest(){const q=getQuest(P.q.i);if(!P.q.acc)return;if(q.type==='level')questEvent('level');if(q.type==='upgrade'){const mx=Math.max(0,...allItems().map(it=>it.plus));questEvent('upgrade',null,mx);}}
const allItems=()=>[...Object.values(P.equip).filter(Boolean),...P.inv];

/* ---------- Ganimet ---------- */
function dropGold(x,y,a){loot.push({x:x+rand(-12,12),y:y+rand(-12,12),kind:'gold',amt:a,t:now});}
function dropItem(x,y,it){loot.push({x,y,kind:'item',item:it,t:now});if(it.rarity>=2&&Math.hypot(x-R.x,y-R.y)<900)log(`<span class="c${it.rarity}">Yere ${RAR[it.rarity].n.toLowerCase()} bir eşya düştü!</span>`);}
function addMat(k,n=1){P.mats[k]=(P.mats[k]||0)+n;}
function pickup(){
  const mag=P.perm.pet?320:140;let near=null,nd=1e9;
  for(let i=loot.length-1;i>=0;i--){const l=loot[i];
    if(now-l.t>120){loot.splice(i,1);continue;}
    const d=Math.hypot(l.x-R.x,l.y-R.y);if(d<nd&&d<mag){nd=d;near=l;}
    if(d<mag&&(l.kind!=='item'||P.perm.pet)){const k=P.perm.pet?.16:.12;l.x+=(R.x-l.x)*k;l.y+=(R.y-l.y)*k;}
    if(d>44)continue;
    if(l.kind==='gold'){P.gold+=l.amt;ftext(R.x,R.y,'+'+fmt(l.amt)+' altın','#ffd34d',false);sfx('coin');}
    else if(l.kind==='mat'){addMat(l.mat,l.amt);log(`<span style="color:${MATS[l.mat].col}">${l.amt}× ${MATS[l.mat].n}</span> aldın.`);sfx('coin');}
    else if(l.kind==='item'){if(P.inv.length>=P.bagMax){if(now-R.warnFull>4){log('<span style="color:#ff8a7a">Çantan dolu! Tüccara eşya sat ya da çantanı genişlet.</span>');R.warnFull=now;}continue;}
      P.inv.push(l.item);log(`<span class="c${l.item.rarity}">${l.item.name}</span> aldın.`);sfx('item',l.item.rarity);}
    loot.splice(i,1);
  }
  R.petTarget=P.perm.pet&&near?near:null;
}

/* ---------- Yardımcılar ---------- */
function blocked(x,y){if(Math.hypot(x-CX,y-CY)<50)return true;for(const h of HOUSES)if(x>h.x-10&&x<h.x+h.w+10&&y>h.y-6&&y<h.y+h.h+10)return true;return false;}
function segDist(px,py,x1,y1,x2,y2){const dx=x2-x1,dy=y2-y1,l=dx*dx+dy*dy;let t=l?((px-x1)*dx+(py-y1)*dy)/l:0;t=clamp(t,0,1);return Math.hypot(px-(x1+t*dx),py-(y1+t*dy));}
function nearestMon(maxD,filter){let b=null,bd=maxD;for(const m of act){if(m.dead||(filter&&!filter(m)))continue;const d=dist(m,R)-m.size;if(d<bd){bd=d;b=m;}}return b;}
function aimTarget(maxD=480){if(R.target&&!R.target.dead&&dist(R.target,R)<maxD+120)return R.target;const n=nearestMon(maxD);if(n)R.target=n;return n;}
function aimAngle(){const t=aimTarget();return t?Math.atan2(t.y-R.y,t.x-R.x):R.face;}
function noTarget(){log('Yakında hedef yok.');return false;}
function proj(o){projs.push(Object.assign({from:'p',size:5,life:3},o));}
function burst(x,y,c,n,sp){const bz=hAt(x,y)+1;for(let i=0;i<n;i++){const a=Math.random()*6.28,s=rand(.3,1)*sp;fx.push({x,y,z:bz,vx:Math.cos(a)*s,vy:Math.sin(a)*s,vz:rand(1,5),life:rand(.3,.7),max:.7,c,sz:rand(1.5,3.5)});}}
function ring(x,y,r0,r1,c,dur){fx.push({ring:1,x,y,r0,r1,c,t:0,max:dur});}
function slash(x,y,r,a,c,dur=.22,dir){fx.push({slash:1,x,y,r,a,c,t:0,max:dur,dir:dir||(Math.random()<.5?1:-1),tilt:rand(-.25,.25)});}
function pillar(x,y,r,c){fx.push({pillar:1,x,y,r,c,t:0,max:1.1});}
function ftext(x,y,txt,c,big){texts.push({x,y,txt:String(txt),c,big,t:0});}
function shake(a){R.shakeA=Math.max(R.shakeA,a);R.shakeT=.3;}

/* ---------- Eylemler ---------- */
function useSkill(i,fromAuto){
  if(!started||paused||R.dead)return false;
  const s=SKILLS[P.cls][i];
  if(!P.sk[i]){if(!fromAuto)log(`${s.n} ${SKILL_UNLOCK[i]}. seviyede açılır.`);return false;}
  if(R.cds[i]>now)return false;
  if(P.mp<s.mp&&!GM.infmp){if(!fromAuto)log('<span style="color:#8fb4ff">Yeterli MP yok.</span>');return false;}
  if(zoneAt(R.x,R.y)===0&&!s.safe){if(!fromAuto)log('Köyde savaş becerisi kullanılamaz.');return false;}
  if(s.fn(P.sk[i])===false)return false;
  if(!GM.infmp)P.mp-=s.mp;R.cds[i]=GM.nocd?now+.3:now+s.cd;R.combatT=now;R.swing=now+.3;R.swingLen=.3;return true;
}
function usePot(k,quiet){
  if(!started||R.dead||R.potCd>now)return false;
  const max=k==='hp'?S.maxHp:S.maxMp,cur=k==='hp'?P.hp:P.mp;if(cur>=max)return false;
  const big=k+'2',small=k+'1';let use=(max-cur)>max*.4?(P.mats[big]?big:small):(P.mats[small]?small:big);
  if(!P.mats[use]){if(!quiet)log(`${k==='hp'?'Kırmızı':'Mavi'} iksirin kalmadı. Tüccar Mei satıyor.`);return false;}
  P.mats[use]--;R.potCd=now+.5;const h=Math.round(max*MATS[use].v+20);
  if(k==='hp'){P.hp=Math.min(S.maxHp,P.hp+h);ftext(R.x,R.y,'+'+fmt(h),'#8fe0b4',false);}else{P.mp=Math.min(S.maxMp,P.mp+h);ftext(R.x,R.y,'+'+fmt(h),'#8fb4ff',false);}
  sfx('potion');return true;
}
function useScroll(){
  if(R.dead||!started)return;
  if(!P.mats.scroll){log('Dönüş parşömenin yok. Tüccardan alabilirsin.');return;}
  if(zoneAt(R.x,R.y)===0){log('Zaten köydesin.');return;}
  if(R.castEnd>now)return;
  R.castEnd=now+1.5;R.moveTo=null;R.target=null;log('Dönüş parşömeni okunuyor…');
}
function attackPress(){
  if(!started||R.dead)return;
  if(!R.target||R.target.dead||dist(R.target,R)>600){const n=nearestMon(520);if(n)R.target=n;else{const np=nearNpc(140);if(np)openNpc(np.id);}}
  R.moveTo=null;
}
function nearNpc(r){for(const n of NPCS)if(dist(n,R)<r)return n;return null;}
function toggleAuto(){
  if(!started||R.dead)return;R.auto=!R.auto;
  if(R.auto){let z=zoneAt(R.x,R.y);
    if(z===0){z=clamp(Math.ceil((P.lvl+1)/15),1,4);const k=ZONE_MON[z].filter(k=>MT[k].lvl<=P.lvl+3).pop()||ZONE_MON[z][0];R.anchor=randInZone(z,k);R.anchor={x:R.anchor[0],y:R.anchor[1]};}
    else R.anchor={x:R.x,y:R.y};
    log('<b style="color:#8fe0b4">Oto Av açıldı.</b> Karakter yakındaki canavarları avlar, beceri ve iksir kullanır, ganimet toplar.');}
  else{R.anchor=null;R.moveTo=null;log('Oto Av kapatıldı.');}
  sfx('click');hud(true);
}
function toggleMount(){
  if(!started||R.dead)return;if(!P.perm.mount){log('Binek yok. Nesne Market\'ten Savaş Atı Mührü alabilirsin (M).');return;}
  R.mounted=!R.mounted;calc();sfx('tp');burst(R.x,R.y,'#d8c0a0',14,120);log(R.mounted?'Ata bindin.':'Attan indin.');hud(true);
}

/* ---------- Oto av ---------- */
function autoHunt(){
  if(!R.auto||R.dead||R.castEnd)return;
  if(P.hp<S.maxHp*.45)usePot('hp',true);if(P.mp<S.maxMp*.25)usePot('mp',true);
  const an=R.anchor||(R.anchor={x:R.x,y:R.y});
  const ok=m=>!m.dead&&dist(m,an)<950&&zoneAt(m.x,m.y)!==0&&(GM.onehit||GM.god||(m.boss?m.lvl<=P.lvl+2:m.lvl<=P.lvl+10));
  if(R.target&&(!ok(R.target)))R.target=null;
  if(!R.target){const angry=nearestMon(500,m=>m.angry&&ok(m));R.target=angry||nearestMon(800,ok);}
  if(R.target){R.moveTo=null;
    if(now>R.autoSkT){const sk=SKILLS[P.cls];const near=act.filter(m=>!m.dead&&dist(m,R)<160+m.size).length;const td=dist(R.target,R);
      for(let i=5;i>=0;i--){const s=sk[i];if(!P.sk[i]||R.cds[i]>now||(P.mp<s.mp&&!GM.infmp))continue;
        if(s.ai==='buff'&&bOn(s.buff))continue;if(s.ai==='heal'&&P.hp>S.maxHp*.6)continue;if(s.ai==='aoe'&&!near)continue;if(s.ai==='target'&&td>(CLASSES[P.cls].ranged?460:220))continue;
        if(useSkill(i,true)){R.autoSkT=now+.7;break;}}}
    return;}
  const l=loot.filter(l=>l.kind==='item'&&P.inv.length<P.bagMax&&dist(l,an)<900).sort((a,b)=>dist(a,R)-dist(b,R))[0];
  if(l){R.moveTo={x:l.x,y:l.y};return;}
  if(!R.moveTo&&now>R.autoWT){R.autoWT=now+rand(2,4);const a=Math.random()*6.283,r=rand(100,520);let x=an.x+Math.cos(a)*r,y=an.y+Math.sin(a)*r;
    if(zoneAt(x,y)===0||blocked(x,y)){x=an.x;y=an.y;}R.moveTo={x:clamp(x,TILE*2,WW-TILE*2),y:clamp(y,TILE*2,WH-TILE*2)};}
}

/* ---------- Güncelleme ---------- */
const MPROJ={bambu:'#bff0a0',okcu:'#efe2a0',iblis:'#b070ff',alev:'#ff8a2a',cadi:'#8aff6a',ejder:'#ff5a2a'};
function update(dt){
  now+=dt;calc();
  act=[];for(const m of mons)if(!m.dead&&Math.abs(m.x-R.x)<1500&&Math.abs(m.y-R.y)<1500)act.push(m);
  const z=zoneAt(R.x,R.y);
  if(z!==R.zone){R.zone=z;banner(ZONES[z].name,ZONES[z].rec,1.6);}
  for(const k in P.buffs){P.buffs[k]-=dt;if(P.buffs[k]<=0){delete P.buffs[k];log(`${MATS[k].n} etkisi bitti.`);}}
  let bossNear=false;
  if(!R.dead){
    if(R.castEnd&&now>=R.castEnd){R.castEnd=0;P.mats.scroll--;R.x=CX;R.y=CY+80;R.target=null;R.auto=false;ring(R.x,R.y,10,90,'#9fc0ff',.6);pillar(R.x,R.y,30,'#9fc0ff');sfx('tp');log('Köye döndün.');}
    let mx=0,my=0;const k=R.keys;
    if(k.w||k.arrowup)my-=1;if(k.s||k.arrowdown)my+=1;if(k.a||k.arrowleft)mx-=1;if(k.d||k.arrowright)mx+=1;
    if(R.joy.x||R.joy.y){mx=R.joy.x;my=R.joy.y;}
    if(mx||my){const fx_=-Math.sin(CAM.yaw),fz_=-Math.cos(CAM.yaw),rx_=Math.cos(CAM.yaw),rz_=-Math.sin(CAM.yaw),f_=-my,r_=mx;mx=fx_*f_+rx_*r_;my=fz_*f_+rz_*r_;}
    if(R.dash){const d=R.dash,st=Math.min(d.left,560*dt);const nx=clamp(R.x+Math.cos(d.a)*st,TILE,WW-TILE),ny=clamp(R.y+Math.sin(d.a)*st,TILE,WH-TILE);
      if(st<=0||blocked(nx,ny)||zoneAt(nx,ny)===0){R.dash=null;slash(R.x,R.y,90,d.a,'#ffe0a0',.3);}
      else{burst(R.x,R.y,'#ffd0a0',1,50);R.x=nx;R.y=ny;d.left-=st;R.face=d.a;
        for(const m of act)if(!d.hit.has(m)&&dist(m,R)<m.size+40){d.hit.add(m);hitMon(m,d.mult,1);}
        if(d.left<=0){R.dash=null;slash(R.x,R.y,90,d.a,'#ffe0a0',.3);}}
      mx=my=0;}
    const manual=!R.dash&&(mx||my);
    if(manual){R.moveTo=null;R.talkTo=null;if(R.castEnd){R.castEnd=0;log('Parşömen bozuldu.');}const l=Math.hypot(mx,my);if(l>1){mx/=l;my/=l;}if(R.auto)R.anchor={x:R.x,y:R.y};}
    else if(!R.dash)autoHunt();
    if(R.target&&(R.target.dead||dist(R.target,R)>900))R.target=null;
    if(!R.target&&R.attackHeld){const n=nearestMon(420);if(n)R.target=n;}
    const c=CLASSES[P.cls];
    if(!manual&&!R.dash&&R.target&&!R.castEnd){
      const t=R.target,d=dist(t,R),rng=c.range+t.size;
      if(d>rng){const a=Math.atan2(t.y-R.y,t.x-R.x);mx=Math.cos(a);my=Math.sin(a);}
      else if(zoneAt(R.x,R.y)!==0){R.face=Math.atan2(t.y-R.y,t.x-R.x);
        if(R.atkT<=0){R.atkT=S.aInt;R.combatT=now;R.swing=now+.22;R.swingLen=.22;
          if(c.ranged){proj({x:R.x,y:R.y,target:t,spd:660,mult:1,color:c.proj,kind:P.cls==='arc'?'arrow':'orb',size:P.cls==='mag'?6:4});sfx(P.cls==='arc'?'bow':'swing');}
          else{sfx('swing');slash(t.x,t.y,t.size+40,R.face,'#fff0c8');hitMon(t,1);}}}
    }else if(!manual&&!R.dash&&R.moveTo){const d=Math.hypot(R.moveTo.x-R.x,R.moveTo.y-R.y);
      if(d>6){mx=(R.moveTo.x-R.x)/d;my=(R.moveTo.y-R.y)/d;}else R.moveTo=null;}
    if(R.talkTo){const n=NPCS.find(n=>n.id===R.talkTo);if(dist(n,R)<80){R.talkTo=null;R.moveTo=null;openNpc(n.id);}}
    if(mx||my){const sp=S.speed*dt;const nx=clamp(R.x+mx*sp,TILE,WW-TILE),ny=clamp(R.y+my*sp,TILE,WH-TILE);
      if(!blocked(nx,R.y))R.x=nx;if(!blocked(R.x,ny))R.y=ny;R.face=Math.atan2(my,mx);}
    R.atkT-=dt;
    const ooc=now-R.combatT>5,village=z===0;
    P.hp=Math.min(S.maxHp,P.hp+(S.regen+(ooc?S.maxHp*.02:0)+(village?S.maxHp*.06:0))*dt);
    P.mp=Math.min(S.maxMp,P.mp+(S.mpRegen+(ooc?S.maxMp*.02:0)+(village?S.maxMp*.06:0))*dt);
    if(GM.infmp)P.mp=S.maxMp;
    if(now>R.apT){if(P.auto.hp>0&&P.hp<S.maxHp*.5){const h=Math.min(P.auto.hp,S.maxHp*.3,S.maxHp-P.hp);P.hp+=h;P.auto.hp=Math.max(0,P.auto.hp-h);R.apT=now+1;ftext(R.x,R.y,'+'+fmt(h),'#ff8aa0',false);sfx('potion');}
      if(P.auto.mp>0&&P.mp<S.maxMp*.4){const h=Math.min(P.auto.mp,S.maxMp*.35,S.maxMp-P.mp);P.mp+=h;P.auto.mp=Math.max(0,P.auto.mp-h);R.apT=now+1;}}
    pickup();
  }
  // canavarlar
  for(const m of mons){
    if(m.dead){if(m.respawnAt&&now>=m.respawnAt)respawnMon(m);continue;}
    if(Math.abs(m.x-R.x)>1500||Math.abs(m.y-R.y)>1500)continue;
    if(m.poison&&m.poison.until>now&&now>=m.poison.tick){m.poison.tick=now+1;const d=Math.round(m.poison.dps);m.hp-=d;ftext(m.x,m.y,d,'#8fe07a',false);if(m.hp<=0){killMon(m);continue;}}
    if(m.stone||m.stun>now)continue;
    const dp=dist(m,R);const pz=zoneAt(R.x,R.y);
    if(!R.dead&&!GM.ghost&&pz!==0&&m.aggro&&dp<(m.boss?340:230))m.angry=true;
    if(m.angry&&(R.dead||GM.ghost||pz===0||Math.hypot(m.x-m.hx,m.y-m.hy)>(m.temp?1200:800))){m.angry=false;m.returning=!m.temp;}
    if(m.boss&&m.angry){bossNear=true;if(!m.roared){m.roared=true;sfx('roar');banner(m.name,'Sv. '+m.lvl+' · Boss',1.6);}}
    const spd=m.speed*(m.slow>now?.5:1)*dt;
    const step=(tx,ty)=>{const a=Math.atan2(ty-m.y,tx-m.x);const nx=m.x+Math.cos(a)*spd,ny=m.y+Math.sin(a)*spd;if(zoneAt(nx,ny)!==0){m.x=nx;m.y=ny;}m.face=a;};
    if(m.returning){step(m.hx,m.hy);if(Math.hypot(m.x-m.hx,m.y-m.hy)<20){m.returning=false;m.hp=m.maxHp;}continue;}
    if(m.angry){
      const rng=m.ranged?(m.boss?270:240):m.size+22;
      if(dp>rng*.85)step(R.x,R.y);else m.face=Math.atan2(R.y-m.y,R.x-m.x);
      m.atkT-=dt;
      if(dp<=rng&&m.atkT<=0){m.atkT=m.boss?1.3:rand(1.1,1.5);
        if(m.ranged){const a=Math.atan2(R.y-m.y,R.x-m.x);projs.push({from:'e',x:m.x,y:m.y,vx:Math.cos(a)*360,vy:Math.sin(a)*360,life:1.2,dmg:m.atk,color:MPROJ[m.key]||'#ff8a5a',kind:m.key==='okcu'?'arrow':'orb',size:m.boss?10:6,src:m});}
        else{m.lunge=now+.15;hurtPlayer(m.atk,m);}}
      if(m.boss&&now>=m.spT){m.spT=now+(m.key==='ejder'?5:7);
        const n={kurtlider:1,reis:2,cadi:3,ejder:4}[m.key]||1;
        for(let i=0;i<n;i++){const ox=i?rand(-140,140):0,oy=i?rand(-140,140):0;teles.push({x:R.x+ox,y:R.y+oy,r:m.key==='ejder'?115:95,t0:now,at:now+1.3,dmg:m.atk*1.8,src:m});}
        const ad=MT[m.key].adds;if(ad){for(let i=0;i<2;i++){const a=Math.random()*6.28;spawnMon(ad,m.x+Math.cos(a)*80,m.y+Math.sin(a)*80,{angry:true,temp:true,lvl:m.lvl-2,zone:m.zone});}}
        if(m.key==='ejder')sfx('roar');
      }
    }else{
      m.wanderT-=dt;
      if(m.wanderT<=0){m.wanderT=rand(2,5);const a=Math.random()*6.28,r=rand(0,120);m.tx=m.hx+Math.cos(a)*r;m.ty=m.hy+Math.sin(a)*r;}
      if(Math.hypot(m.tx-m.x,m.ty-m.y)>8){const s=m.speed;m.speed*=.4;step(m.tx,m.ty);m.speed=s;}
    }
  }
  auSetState(bossNear?'boss':ZONES[z].music);
  stoneT-=dt;if(stoneT<=0){stoneT=20;if(mons.filter(m=>m.stone).length<7)spawnStone();}
  // mermiler
  for(let i=projs.length-1;i>=0;i--){const p=projs[i];p.life-=dt;
    if(p.target){if(p.target.dead){p.vx=p.vx||Math.cos(R.face)*p.spd;p.vy=p.vy||Math.sin(R.face)*p.spd;p.target=null;p.life=Math.min(p.life,.3);}
      else{const a=Math.atan2(p.target.y-p.y,p.target.x-p.x);p.vx=Math.cos(a)*p.spd;p.vy=Math.sin(a)*p.spd;}}
    p.x+=(p.vx||0)*dt;p.y+=(p.vy||0)*dt;
    if((p.kind==='fire'||p.kind==='bigarrow')&&Math.random()<.7)fx.push({x:p.x,y:p.y,z:hAt(p.x,p.y)+1.3,vx:rand(-20,20),vy:rand(-20,20),vz:rand(0,1),g:0,life:.35,max:.35,c:p.color,sz:3});
    if(p.from==='p'){
      if(p.pierce){for(const m of act)if(!m.dead&&!p.pierce.has(m)&&dist(m,p)<m.size+p.size+8){p.pierce.add(m);hitMon(m,p.mult,p.skill);burst(p.x,p.y,p.color,6,160);}}
      else{let hit=null;if(p.target){if(dist(p.target,p)<p.target.size+6)hit=p.target;}else for(const m of act)if(!m.dead&&dist(m,p)<m.size+4){hit=m;break;}
        if(hit){if(p.aoe){ring(p.x,p.y,10,p.aoe,'#ff8a3a',.35);burst(p.x,p.y,'#ffb050',16,220);sfx('explode');for(const m of act)if(!m.dead&&dist(m,p)<p.aoe+m.size)hitMon(m,p.mult,p.skill);}
          else{hitMon(hit,p.mult,p.skill);if(p.onHit&&!hit.dead)p.onHit(hit);}projs.splice(i,1);continue;}}}
    else if(!R.dead&&Math.hypot(R.x-p.x,R.y-p.y)<16+p.size){hurtPlayer(p.dmg,p.src);burst(p.x,p.y,p.color,6,120);projs.splice(i,1);continue;}
    if(p.life<=0)projs.splice(i,1);
  }
  // beceri alanları
  for(let i=areas.length-1;i>=0;i--){const a=areas[i];
    if(a.left>0&&now>=a.next){a.left--;a.next=now+a.every;
      if(a.kind==='rain'){for(let k=0;k<10;k++){const rx=a.x+rand(-a.r,a.r)*.8,ry=a.y+rand(-a.r,a.r)*.8;fx.push({x:rx,y:ry,z:hAt(rx,ry)+7,vx:0,vy:0,vz:-28,g:0,life:.25,max:.25,c:a.color,sz:2});}sfx('bow');
        for(const m of act)if(!m.dead&&dist(m,a)<a.r+m.size)hitMon(m,a.mult,1);}
      else if(a.kind==='dance'){sfx('swing');slash(R.x,R.y,a.r,rand(0,6.28),'#ffe8b0',.25);R.spin=now+.2;for(const m of act)if(!m.dead&&dist(m,R)<a.r+m.size)hitMon(m,a.mult,1);}
      else if(a.kind==='wave'){a.step++;const r=a.r+a.step*55;ring(a.x,a.y,20,r,'#ff6a3a',.45);shake(6);sfx('slam');for(let k=0;k<16;k++)burst(a.x,a.y,'#ff8a4a',1,r*1.6);
        for(const m of act)if(!m.dead&&dist(m,a)<r+m.size)hitMon(m,a.mult,1);}
      else if(a.kind==='volley'){const t=a.target;if(t&&!t.dead){R.face=Math.atan2(t.y-R.y,t.x-R.x);sfx('bow');proj({x:R.x,y:R.y,target:t,spd:950,mult:a.mult,color:'#ffd34d',kind:'bigarrow',skill:1,size:6});}}
      else if(a.kind==='meteor'){ring(a.x,a.y,10,a.r,'#ff7a2a',.5);burst(a.x,a.y,'#ffb050',40,360);shake(10);sfx('explode');pillar(a.x,a.y,50,'#ff6a1a');
        for(const m of act)if(!m.dead&&dist(m,a)<a.r+m.size){hitMon(m,a.mult,1);if(!m.dead)m.poison={until:now+4,dps:S.atk*.4,tick:now+1};}}}
    if(now>a.until)areas.splice(i,1);}
  for(let i=teles.length-1;i>=0;i--){const t=teles[i];if(now>=t.at){if(!t.friendly){ring(t.x,t.y,10,t.r,'#ff5a2a',.4);burst(t.x,t.y,'#ff7a3a',16,220);sfx('explode');
    if(!R.dead&&Math.hypot(R.x-t.x,R.y-t.y)<t.r)hurtPlayer(t.dmg,t.src);}teles.splice(i,1);}}
  for(let i=bolts.length-1;i>=0;i--)if(now>bolts[i].t)bolts.splice(i,1);
  for(let i=fx.length-1;i>=0;i--){const f=fx[i];if(f.ring||f.slash||f.pillar){f.t+=dt;if(f.t>f.max)fx.splice(i,1);continue;}
    f.life-=dt;f.x+=f.vx*dt;f.y+=f.vy*dt;f.vx*=.92;f.vy*=.92;if(f.vz!==undefined){f.z+=f.vz*dt;f.vz-=(f.g??9)*dt;}if(f.life<=0)fx.splice(i,1);}
  if(fx.length>2400)fx.splice(0,fx.length-2400);
  for(let i=texts.length-1;i>=0;i--){texts[i].t+=dt;if(texts[i].t>1)texts.splice(i,1);}
  if(texts.length>60)texts.splice(0,texts.length-60);
  if(R.shakeT>0)R.shakeT-=dt;else R.shakeA=0;
  saveT+=dt;if(saveT>12){saveT=0;save();}
}

/* ---------- Ekran üstü katman ---------- */
const cv=$('#cv'),ctx=cv.getContext('2d');
function label(t,x,y,c,sz,w){ctx.font=`${w} ${sz}px "Alegreya Sans",sans-serif`;ctx.lineWidth=3;ctx.strokeStyle='rgba(0,0,0,.75)';ctx.strokeText(t,x,y);ctx.fillStyle=c;ctx.fillText(t,x,y);}
function overlay(){
  ctx.setTransform(ODPR,0,0,ODPR,0,0);ctx.clearRect(0,0,VW,VH);ctx.textAlign='center';ctx.lineJoin='round';
  for(const n of NPCS){if(Math.hypot(n.x-R.x,n.y-R.y)>900)continue;const s=scr(n.x*K,hAt(n.x,n.y)+2.75,n.y*K);if(!s)continue;
    label(n.name,s[0],s[1],'#ffe58a',13,700);label(n.title,s[0],s[1]+14,'#d9ceb6',11,500);
    if(n.id==='elder'){const q=getQuest(P.q.i);const mk=!P.q.acc?'!':(P.q.prog>=q.n?'?':'');if(mk)label(mk,s[0],s[1]-20+Math.sin(now*4)*3,'#ffd34d',26,900);}}
  if(!R.dead){const s=scr(R.x*K,hAt(R.x,R.y)+(R.mounted&&P.perm.mount?3.7:2.65),R.y*K);if(s){label(P.name,s[0],s[1],'#8fe0b4',12,700);if(R.auto)label('OTO AV',s[0],s[1]-14,'#ffd34d',10,800);}}
  for(const m of act){if(m.dead)continue;const e=REG.get(m);if(!e)continue;const top=(e.h+(e.float||0))*e.sc+.35;
    const s=scr(m.x*K,hAt(m.x,m.y)+top,m.y*K);if(!s)continue;
    const show=m.hp<m.maxHp||m===R.target||m.boss||m.stone;if(!show)continue;
    const w=m.boss||m.stone?84:42;ctx.fillStyle='rgba(0,0,0,.7)';ctx.fillRect(s[0]-w/2-1,s[1]-1,w+2,6);ctx.fillStyle=m.stone?'#b070ff':'#d8382e';ctx.fillRect(s[0]-w/2,s[1],w*clamp(m.hp/m.maxHp,0,1),4);
    if(m===R.target||m.boss||m.stone){const d=m.lvl-P.lvl;label(`Sv.${m.lvl} ${m.name}`,s[0],s[1]-5,m.stone?'#d9b8ff':m.boss?'#ff8a5a':d>=5?'#ff5a4a':d>=2?'#ffae5a':d<=-6?'#9a9a9a':'#eeeeee',12,700);}
    if(m.stun>now){ctx.fillStyle='#ffe58a';for(let i=0;i<3;i++){const a=now*5+i*2.1;ctx.beginPath();ctx.arc(s[0]+Math.cos(a)*12,s[1]-18+Math.sin(a)*4,2.5,0,6.283);ctx.fill();}}
    if(m.slow>now)label('❄',s[0]+w/2+8,s[1]+6,'#a8e0ff',12,700);
    if(m.poison&&m.poison.until>now)label('☠',s[0]-w/2-8,s[1]+6,'#8fe07a',11,700);}
  for(const t of texts){const s=scr(t.x*K,hAt(t.x,t.y)+2.4+t.t*1.6,t.y*K);if(!s)continue;ctx.globalAlpha=1-Math.max(0,t.t-.6)/.4;const sc=t.big?1+Math.max(0,.15-t.t)*3:1;label(t.txt,s[0],s[1],t.c,(t.big?24:15)*sc,800);}
  ctx.globalAlpha=1;
  if(!R.dead&&P.hp/S.maxHp<.25){const g=ctx.createRadialGradient(VW/2,VH/2,Math.min(VW,VH)*.3,VW/2,VH/2,Math.max(VW,VH)*.7);g.addColorStop(0,'rgba(180,20,20,0)');g.addColorStop(1,`rgba(180,20,20,${.35+.15*Math.sin(now*6)})`);ctx.fillStyle=g;ctx.fillRect(0,0,VW,VH);}
  if(R.castEnd>now){const p=1-(R.castEnd-now)/1.5;ctx.fillStyle='rgba(0,0,0,.6)';ctx.fillRect(VW/2-80,VH/2+60,160,10);ctx.fillStyle='#9fc0ff';ctx.fillRect(VW/2-80,VH/2+60,160*p,10);label('Dönüş Parşömeni',VW/2,VH/2+55,'#cfe0ff',12,700);}
}

/* ---------- Mini harita ---------- */
const mm=$('#mm'),mx=mm.getContext('2d');const mmBg=document.createElement('canvas');mmBg.width=mmBg.height=240;
const ZCOL=[[110,100,86],[58,104,56],[140,84,56],[44,64,60],[70,40,34]];
(()=>{const g=mmBg.getContext('2d');const sc=240/WW;for(let y=0;y<240;y+=2)for(let x=0;x<240;x+=2){const z=zoneAt(x/sc,y/sc);const c=ZCOL[z];const n=hash(x,y)*14-7;g.fillStyle=`rgb(${c[0]+n},${c[1]+n},${c[2]+n})`;g.fillRect(x,y,2,2);}})();
function drawMini(){
  const sc=240/WW*2.2;mx.save();mx.clearRect(0,0,240,240);mx.beginPath();mx.arc(120,120,120,0,6.283);mx.clip();
  mx.fillStyle='#0b0a0d';mx.fillRect(0,0,240,240);
  mx.translate(120-R.x*sc,120-R.y*sc);mx.drawImage(mmBg,0,0,WW*sc,WH*sc);
  if(R.anchor){mx.strokeStyle='#ffd34d88';mx.lineWidth=2;mx.beginPath();mx.arc(R.anchor.x*sc,R.anchor.y*sc,950*sc,0,6.283);mx.stroke();}
  for(const m of mons){if(m.dead)continue;if(m.stone){mx.fillStyle='#c070ff';mx.fillRect(m.x*sc-4,m.y*sc-4,8,8);}else if(m.boss){mx.fillStyle='#ff3a2a';mx.beginPath();mx.arc(m.x*sc,m.y*sc,5,0,6.283);mx.fill();}
    else if(Math.abs(m.x-R.x)<1000&&Math.abs(m.y-R.y)<1000){mx.fillStyle=m.angry?'#ff7a5a':'#e8c080';mx.fillRect(m.x*sc-1.5,m.y*sc-1.5,3,3);}}
  for(const n of NPCS){mx.fillStyle='#ffe58a';mx.fillRect(n.x*sc-2,n.y*sc-2,4,4);}
  mx.restore();
  {const ca=Math.atan2(-Math.cos(CAM.yaw),-Math.sin(CAM.yaw));mx.fillStyle='rgba(255,255,255,.14)';mx.beginPath();mx.moveTo(120,120);mx.arc(120,120,90,ca-.55,ca+.55);mx.closePath();mx.fill();}
  mx.fillStyle='#fff';mx.save();mx.translate(120,120);mx.rotate(R.face);mx.beginPath();mx.moveTo(8,0);mx.lineTo(-5,-5);mx.lineTo(-5,5);mx.closePath();mx.fill();mx.restore();
}

/* ---------- HUD ---------- */
function setBar(id,v,max,txt){const b=$(id);b.firstElementChild.style.width=(clamp(v/max,0,1)*100)+'%';b.lastElementChild.textContent=txt;}
const qProg=q=>q.type==='stone'?'Lanet Taşı':q.type==='level'?'Seviye':q.type==='upgrade'?'En yüksek artı':q.type==='killzone'?ZONES[q.zone].name+' canavarı':MT[q.key].n;
let mmT=0,hudT=0;
const fmtK=n=>n>=1e6?(n/1e6).toFixed(1)+'M':n>=1e4?Math.round(n/1e3)+'k':fmt(n);
function hud(force){
  hudT-=.016;if(hudT>0&&!force)return;hudT=.1;
  $('#pname').textContent=P.name;$('#plvl').textContent=`Sv. ${P.lvl} ${CLASSES[P.cls].name}`;
  setBar('#hpb',P.hp,S.maxHp,`${fmt(P.hp)} / ${fmt(S.maxHp)}`);setBar('#mpb',P.mp,S.maxMp,`${fmt(P.mp)} / ${fmt(S.maxMp)}`);
  const nx=need(P.lvl);setBar('#xpb',P.lvl>=MAXL?1:P.xp,P.lvl>=MAXL?1:nx,P.lvl>=MAXL?'EN YÜKSEK SEVİYE':`Sv. ${P.lvl} · ${(P.xp/nx*100).toFixed(2)}%`);
  let bf='';const BN={war:'Nara',wind:'Rüzgâr',rage:'Öfke',mshield:'Kalkan'};
  for(const k in BN)if(bOn(k))bf+=`<span>${BN[k]} ${Math.ceil(R.buffs[k].until-now)}s</span>`;
  for(const k in P.buffs)bf+=`<span style="border-color:${MATS[k].col}">${MATS[k].n.split(' ')[0]} ${Math.ceil(P.buffs[k]/60)}dk</span>`;
  if(P.auto.hp>0)bf+=`<span class="ap">Oto HP ${fmtK(P.auto.hp)}</span>`;if(P.auto.mp>0)bf+=`<span class="ap mp">Oto MP ${fmtK(P.auto.mp)}</span>`;
  if(Object.values(GM).some(Boolean))bf+='<span class="gmtag">GM</span>';
  $('#buffs').innerHTML=bf;
  const q=getQuest(P.q.i);
  $('#qt').innerHTML=!P.q.acc?`<h4>Görev</h4><span class="muted">Bilge Han seni bekliyor (köy, kuzey).</span>`:
    `<h4>${q.t}</h4>${P.q.prog>=q.n?`<span class="done">Tamamlandı · Bilge Han'a dön</span>`:`${qProg(q)}: ${P.q.prog} / ${q.n}`}`;
  const t=R.target;const tc=$('#tc');
  if(t&&!t.dead){tc.hidden=false;$('#tname').innerHTML=`Sv.${t.lvl} ${t.name}`;setBar('#tb',t.hp,t.maxHp,`${fmt(t.hp)} / ${fmt(t.maxHp)}`);}else tc.hidden=true;
  $('#zone').innerHTML=`${ZONES[R.zone].name}<small>${ZONES[R.zone].rec} · ${fmt(P.gold)} altın</small>`;
  SKILLS[P.cls].forEach((s,i)=>{const b=skBtns[i];if(!b)return;b.querySelector('.lock').hidden=!!P.sk[i];
    const left=R.cds[i]-now,cd=GM.nocd?.3:s.cd;b.querySelector('.cd').style.height=left>0?(left/cd*100)+'%':'0';b.querySelector('.cdt').textContent=left>0.5?Math.ceil(left):'';
    b.style.opacity=P.sk[i]&&P.mp<s.mp&&!GM.infmp?.55:1;});
  const ph=$('#ph'),pm=$('#pm');if(ph){ph.innerHTML=`HP<b>${(P.mats.hp1||0)+(P.mats.hp2||0)}</b>`;pm.innerHTML=`MP<b>${(P.mats.mp1||0)+(P.mats.mp2||0)}</b>`;}
  $('#qAuto').classList.toggle('on',R.auto);$('#qMount').classList.toggle('on',R.mounted);$('#qAuto').textContent=R.auto?'Oto Av: AÇIK':'Oto Av';
  const np=!R.dead&&nearNpc(90);const tk=$('#talk');if(np&&$('#ov').hidden){tk.hidden=false;$('#talkBtn').textContent=`${np.name} ile konuş${document.body.classList.contains('touch')?'':' (F)'}`;$('#talkBtn').dataset.id=np.id;}else tk.hidden=true;
  mmT-=.1;if(mmT<=0){mmT=.2;drawMini();}
  const dot=$('#bChar .dot');if((P.sp||P.kp)&&!dot)$('#bChar').insertAdjacentHTML('beforeend','<i class="dot"></i>');if(!(P.sp||P.kp)&&dot)dot.remove();
  if(R.dead){const w=Math.max(0,8-(now-R.deadAt));const hb=$('#hereBtn');hb.disabled=w>0;hb.textContent=w>0?`Burada doğ (${Math.ceil(w)})`:'Burada doğ (%50 can)';
    const rv=$('#reviveBtn');rv.hidden=!P.mats.revive;rv.textContent=`Anka Tüyü ile tam canla diril (${P.mats.revive||0})`;}
}
const logEl=$('#log');
function log(h){const d=document.createElement('div');d.innerHTML=h;logEl.appendChild(d);while(logEl.children.length>6)logEl.firstChild.remove();}
let banT=0;
function banner(t,sub,dur){const b=$('#banner');b.innerHTML=t+(sub?`<small>${sub}</small>`:'');b.classList.add('show');clearTimeout(banT);banT=setTimeout(()=>b.classList.remove('show'),dur*1000);}

/* ---------- Eylem tuşları ---------- */
const actEl=$('#act');const skBtns=[];
function buildAct(){
  actEl.innerHTML='';skBtns.length=0;const touch=document.body.classList.contains('touch');const sc=innerWidth>520?1:.88;
  const AB=84*sc,cr=AB/2;actEl.style.setProperty('--sc',sc);
  const a=document.createElement('button');a.className='ab';a.id='atk';a.innerHTML=`<span>Saldır</span>${touch?'':'<span class="k" style="top:auto;bottom:6px">Boşluk</span>'}`;actEl.appendChild(a);
  a.addEventListener('pointerdown',e=>{e.preventDefault();auInit();R.attackHeld=true;attackPress();a.classList.add('on');});
  const up=()=>{R.attackHeld=false;a.classList.remove('on');};a.addEventListener('pointerup',up);a.addEventListener('pointerleave',up);a.addEventListener('pointercancel',up);
  const place=(el,r,deg,size)=>{const t=deg*Math.PI/180;el.style.right=(cr-r*sc*Math.cos(t)-size/2)+'px';el.style.bottom=(cr+r*sc*Math.sin(t)-size/2)+'px';};
  const POS=[[92,178],[92,134],[92,90],[150,170],[150,130],[150,92]];const bs=52*sc;
  SKILLS[P.cls].forEach((s,i)=>{const b=document.createElement('button');b.className='ab sk';place(b,POS[i][0],POS[i][1],bs);
    b.innerHTML=`<span class="k">${touch?'':i+1}</span><span class="nm">${s.n}</span><span class="cd"></span><span class="cdt"></span><span class="lock" hidden>Sv.${SKILL_UNLOCK[i]}</span>`;
    b.addEventListener('pointerdown',e=>{e.preventDefault();auInit();useSkill(i);});actEl.appendChild(b);skBtns.push(b);});
  const ps=44*sc;
  const ph=document.createElement('button');ph.className='ab pot';ph.id='ph';ph.style.borderColor='#c8322b';place(ph,210,125,ps);ph.addEventListener('pointerdown',e=>{e.preventDefault();usePot('hp');});
  const pm=document.createElement('button');pm.className='ab pot';pm.id='pm';pm.style.borderColor='#3a6fd8';place(pm,210,145,ps);pm.addEventListener('pointerdown',e=>{e.preventDefault();usePot('mp');});
  actEl.append(ph,pm);hud(true);
}

/* ---------- Girdi ---------- */
addEventListener('keydown',e=>{
  if(e.target.tagName==='INPUT'||e.target.tagName==='SELECT')return;
  const k=e.key.toLowerCase();
  if(!started)return;auInit();
  if(k==='escape'){if($('#ov').hidden)openPanel('menu');else closePanel();return;}
  const PK={c:'char',i:'bag',j:'quest',m:'market',g:'gm'};
  if(!$('#ov').hidden){if(PK[k]){if(curPanel===PK[k])closePanel();else openPanel(PK[k]);}return;}
  R.keys[k]=true;
  if(k===' '){e.preventDefault();R.attackHeld=true;attackPress();}
  if(k>='1'&&k<='6')useSkill(+k-1);
  if(k==='q')usePot('hp');if(k==='e')usePot('mp');if(k==='r')useScroll();
  if(k==='h')toggleAuto();if(k==='b')toggleMount();
  if(k==='f'){const n=nearNpc(90);if(n)openNpc(n.id);}
  if(PK[k])openPanel(PK[k]);
  if(k.startsWith('arrow'))e.preventDefault();
});
addEventListener('keyup',e=>{const k=e.key.toLowerCase();R.keys[k]=false;if(k===' ')R.attackHeld=false;});
addEventListener('blur',()=>{R.keys={};R.attackHeld=false;});
addEventListener('pointerdown',()=>auInit(),{once:true});
const ptrs=new Map();let pinch0=0,pinchD=0;
cv.addEventListener('pointerdown',e=>{if(!started||paused)return;try{cv.setPointerCapture(e.pointerId);}catch(_){}
  ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY,moved:false,btn:e.button});
  if(ptrs.size===2){const a=[...ptrs.values()];pinch0=Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y);pinchD=CAM.dist;}});
cv.addEventListener('pointermove',e=>{const p=ptrs.get(e.pointerId);if(!p)return;const dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;
  if(ptrs.size>=2){const a=[...ptrs.values()];const d=Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y);if(pinch0&&d)CAM.dist=clamp(pinchD*pinch0/d,3,24);for(const q of ptrs.values())q.moved=true;return;}
  if(!p.moved&&Math.hypot(e.clientX-p.sx,e.clientY-p.sy)>8)p.moved=true;
  if(p.moved){CAM.yaw-=dx*.008;CAM.pitch=clamp(CAM.pitch+dy*.005,.04,1.3);}});
const pend=e=>{const p=ptrs.get(e.pointerId);if(!p)return;ptrs.delete(e.pointerId);if(e.type==='pointerup'&&!p.moved&&!ptrs.size&&p.btn===0)tap(e.clientX,e.clientY);};
cv.addEventListener('pointerup',pend);cv.addEventListener('pointercancel',pend);
cv.addEventListener('wheel',e=>{e.preventDefault();CAM.dist=clamp(CAM.dist*(e.deltaY>0?1.1:.91),3,24);},{passive:false});
let rcast=null,ndc=null;
function tap(cx,cy){
  if(!started||R.dead||paused)return;
  let best=null,bd=1e9;for(const m of act){if(m.dead)continue;const e=REG.get(m);if(!e)continue;const s=scr(m.x*K,hAt(m.x,m.y)+(e.h*.5+(e.float||0))*e.sc,m.y*K);if(!s)continue;
    const d=Math.hypot(s[0]-cx,s[1]-cy),lim=30+e.h*e.sc*12;if(d<lim&&d<bd){bd=d;best=m;}}
  if(best){R.target=best;R.moveTo=null;R.talkTo=null;return;}
  for(const n of NPCS){const s=scr(n.x*K,hAt(n.x,n.y)+1.2,n.y*K);if(s&&Math.hypot(s[0]-cx,s[1]-cy)<45){R.talkTo=n.id;R.moveTo={x:n.x,y:n.y+40};R.target=null;return;}}
  if(!rcast){rcast=new THREE.Raycaster();ndc=new THREE.Vector2();}
  ndc.set(cx/VW*2-1,-(cy/VH)*2+1);rcast.setFromCamera(ndc,camera);const hit=rcast.intersectObject(terrain,false)[0];
  if(hit){R.moveTo={x:clamp(hit.point.x/K,TILE,WW-TILE),y:clamp(hit.point.z/K,TILE,WH-TILE)};R.target=null;R.talkTo=null;if(R.auto)R.anchor={...R.moveTo};}
}
cv.addEventListener('contextmenu',e=>e.preventDefault());
const joy=$('#joy'),knob=joy.firstElementChild;let joyId=null;
function joyMove(e){const r=joy.getBoundingClientRect();let dx=e.clientX-(r.left+r.width/2),dy=e.clientY-(r.top+r.height/2);const l=Math.hypot(dx,dy),mxl=50;
  if(l>mxl){dx*=mxl/l;dy*=mxl/l;}knob.style.transform=`translate(${dx}px,${dy}px)`;R.joy.x=l>8?dx/mxl:0;R.joy.y=l>8?dy/mxl:0;}
joy.addEventListener('pointerdown',e=>{e.preventDefault();auInit();joyId=e.pointerId;joy.setPointerCapture(e.pointerId);joyMove(e);});
joy.addEventListener('pointermove',e=>{if(e.pointerId===joyId)joyMove(e);});
const joyEnd=e=>{if(e.pointerId!==joyId)return;joyId=null;R.joy.x=R.joy.y=0;knob.style.transform='';};
joy.addEventListener('pointerup',joyEnd);joy.addEventListener('pointercancel',joyEnd);
addEventListener('touchstart',()=>{if(!document.body.classList.contains('touch')){document.body.classList.add('touch');if(started)buildAct();}},{passive:true,once:true});
if(matchMedia('(pointer:coarse)').matches)document.body.classList.add('touch');
document.querySelectorAll('.mbtn[data-p]').forEach(b=>b.addEventListener('click',()=>{auInit();sfx('click');openPanel(b.dataset.p);}));
$('#qAuto').addEventListener('click',toggleAuto);$('#qMount').addEventListener('click',toggleMount);
$('#talkBtn').addEventListener('click',e=>openNpc(e.currentTarget.dataset.id));
$('#respawn').addEventListener('click',()=>respawn(false));
$('#hereBtn').addEventListener('click',()=>respawn(true));
$('#reviveBtn').addEventListener('click',()=>{if(!P.mats.revive)return;P.mats.revive--;respawn(true,true);log('Anka Tüyü seni diriltti.');});
addEventListener('resize',()=>{if(started)buildAct();});

/* ---------- Paneller ---------- */
let curPanel=null,selItem=null,shopTab='use',smithTab='up',bagTab='items',smithMsg='',useBless=false,useManual=false,delArm=false,shopStock=null;
function openPanel(kind){curPanel=kind;$('#ov').hidden=false;paused=true;R.keys={};R.attackHeld=false;R.joy.x=R.joy.y=0;knob.style.transform='';renderPanel();}
function closePanel(){$('#ov').hidden=true;paused=false;curPanel=null;selItem=null;smithMsg='';delArm=false;save();}
$('#pclose').addEventListener('click',closePanel);
$('#ov').addEventListener('pointerdown',e=>{if(e.target.id==='ov')closePanel();});
function openNpc(id){R.talkTo=null;R.moveTo=null;openPanel(id);}
const TITLES={char:'Karakter',bag:'Çanta',quest:'Görev Günlüğü',menu:'Ayarlar',market:'Nesne Market',gm:'GM Paneli',elder:'Bilge Han',shop:'Tüccar Mei',smith:'Usta Bora · Demirci'};
function renderPanel(){
  calc();$('#ptitle').textContent=TITLES[curPanel];const b=$('#pbody');const st=b.scrollTop;
  b.innerHTML=({char:pChar,bag:pBag,quest:pQuest,menu:pMenu,market:pMarket,gm:pGm,elder:pElder,shop:pShop,smith:pSmith})[curPanel]();
  b.querySelectorAll('[data-a]').forEach(el=>el.addEventListener('click',()=>{sfx('click');ACT[el.dataset.a](el.dataset.v);if(curPanel)renderPanel();}));
  b.querySelectorAll('[data-range]').forEach(el=>el.addEventListener('input',()=>{AU[el.dataset.range]=el.value/100;auVol();auSaveVol();}));
  b.scrollTop=st;
}
const kv=(k,v)=>`<div class="kv"><span>${k}</span><b>${v}</b></div>`;
const plusTxt=it=>it.plus?' +'+it.plus:'';
function pChar(){
  const c=CLASSES[P.cls];const st=[['str','Güç','Savaşçının saldırısı'],['dex','Çeviklik','Okçunun saldırısı, kritik, saldırı hızı'],['int','Zekâ','Büyücünün saldırısı, MP'],['vit','Dayanıklılık','HP, savunma, yenilenme']];
  return `<div class="row"><div><b style="font-family:var(--display);font-size:18px;color:var(--gold)">${P.name}</b><div class="muted">Sv. ${P.lvl} ${c.name} · ${fmt(P.kills)} canavar · ${fmt(P.stones)} taş</div></div><div class="muted">${fmt(P.gold)} altın</div></div>
  <label class="chk"><input type="checkbox" data-a="autopts" ${P.autoPts?'checked':''}> Seviye atlayınca puanları otomatik dağıt</label>
  <h3>Nitelikler · ${P.sp} puan</h3><div class="list">${st.map(([k,n,d])=>`<div class="li"><div><b>${n} ${P[k]}</b>${c.prim===k?' <span style="color:var(--gold);font-size:11px">ANA</span>':''}<div class="muted">${d}</div></div><div class="btns" style="margin:0"><button class="btn plus" data-a="stat" data-v="${k}" ${P.sp?'':'disabled'} aria-label="${n} artır">+</button><button class="btn plus" data-a="stat5" data-v="${k}" ${P.sp>=5?'':'disabled'} aria-label="${n} 5 artır">+5</button></div></div>`).join('')}</div>
  <h3>Savaş değerleri</h3><div class="grid2">${kv('Saldırı',fmt(S.atk))}${kv('Savunma',fmt(S.def))}${kv('Maks. HP',fmt(S.maxHp))}${kv('Maks. MP',fmt(S.maxMp))}${kv('Kritik şansı',S.crit.toFixed(1)+'%')}${kv('Kritik hasarı','%'+Math.round(160+S.critDmg))}${kv('Saldırı/sn',(1/S.aInt).toFixed(2))}${kv('Hareket',Math.round(S.speed))}${kv('Kaçınma','%'+S.dodge)}${kv('Bloklama','%'+S.block)}${kv('Canavarlara','+%'+S.monDmg)}${kv('Boss\'lara','+%'+S.bossDmg)}${kv('Taşlara','+%'+S.stoneDmg)}${kv('Beceri hasarı','+%'+S.skillDmg)}${kv('Tecrübe','+%'+S.xpB)}${kv('Eşya düşürme','×'+dropMul().toFixed(2))}</div>
  <h3>Beceriler · ${P.kp} puan</h3>${SKILLS[P.cls].map((s,i)=>`<div class="skrow"><div><b>${i+1}. ${s.n}</b> <span class="muted">${P.sk[i]?(P.sk[i]>=SKMAX?'Usta (M)':'Seviye '+P.sk[i]+'/'+SKMAX):SKILL_UNLOCK[i]+'. seviyede açılır'} · ${s.mp} MP · ${s.cd} sn</span></div>
    <button class="btn plus" data-a="skill" data-v="${i}" ${P.kp&&P.sk[i]&&P.sk[i]<SKMAX?'':'disabled'} aria-label="${s.n} geliştir">+</button><p>${s.d(Math.max(1,P.sk[i]))}</p></div>`).join('')}`;
}
function cmpLine(it){const cur=P.equip[it.slot];if(!cur||cur===it)return'';const keys=new Set([...Object.keys(it.base),...Object.keys(cur.base),...it.bonus.map(b=>b.k),...cur.bonus.map(b=>b.k)]);
  const out=[];for(const k of keys){const d=Math.round(itemStat(it,k)-itemStat(cur,k));if(d)out.push(`<span class="${d>0?'up':'down'}">${d>0?'▲':'▼'} ${Math.abs(d)} ${STAT_N[k]}</span>`);}
  return out.length?`<div class="cmp">Takılıya göre: ${out.join(' ')}</div>`:'';}
function itemDetail(it,equipped){
  const lines=Object.keys(it.base).map(k=>`<div class="ln">${STAT_N[k]}: <b>${fmt(itemStat({base:it.base,bonus:[],plus:it.plus},k))}</b></div>`).join('');
  const bn=it.bonus.map(b=>`<div class="bn">+${b.v} ${STAT_N[b.k]}</div>`).join('');
  const wrongCls=it.cls&&it.cls!==P.cls;const can=P.lvl>=it.req&&!wrongCls;
  return `<div class="detail"><div class="nm c${it.rarity}">${it.name}${plusTxt(it)}</div><div class="muted">${RAR[it.rarity].n} ${SLOTS[it.slot]} · Kademe ${it.t+1} · Gereken seviye ${it.req}${it.cls?' · '+CLASSES[it.cls].name:''}</div>${lines}${bn}${equipped?'':cmpLine(it)}
  <div class="muted">Satış değeri: ${fmt(itemValue(it))} altın</div>
  <div class="btns">${equipped?`<button class="btn" data-a="unequip" data-v="${it.slot}">Çıkar</button>`:`<button class="btn jade" data-a="equip" data-v="${it.id}" ${can?'':'disabled'}>${wrongCls?CLASSES[it.cls].name+' silahı':P.lvl>=it.req?'Kuşan':'Seviye '+it.req+' gerekli'}</button><button class="btn" data-a="sell" data-v="${it.id}">Sat (${fmt(itemValue(it))})</button>`}</div></div>`;
}
const slotHtml=(it,sel,a,v)=>it?`<button class="slot r${it.rarity}${sel?' sel':''}" data-a="${a}" data-v="${v}" aria-label="${it.name}">${it.plus?`<span class="pl">+${it.plus}</span>`:''}${SLOT_TAG[it.slot]}<span class="tg">K${it.t+1}</span></button>`:`<div class="slot"></div>`;
const USABLE=k=>{const m=MATS[k];return m.use||m.buff||['scroll','boxS','boxD','lvl1','lvl10','autoHp','autoMp','mount','pet','bag'].includes(k);};
function matRows(filter){const ks=Object.keys(MATS).filter(k=>(P.mats[k]||0)>0&&(!filter||filter(k)));
  if(!ks.length)return'<p class="muted" style="margin:0">Hiç nesnen yok. Nesne Market\'e göz at (M).</p>';
  return `<div class="list">${ks.map(k=>{const m=MATS[k];return `<div class="li"><div><b style="color:${m.col}">${m.n}</b> <span class="muted">×${fmt(P.mats[k])}</span><div class="muted">${m.d}</div></div>${USABLE(k)?`<button class="btn" data-a="usemat" data-v="${k}">Kullan</button>`:'<span class="muted" style="font-size:11px">Demircide</span>'}</div>`;}).join('')}</div>`;}
function pBag(){
  const tabs=`<div class="tabs"><button class="btn${bagTab==='items'?' on':''}" data-a="bagtab" data-v="items">Eşyalar</button><button class="btn${bagTab==='mats'?' on':''}" data-a="bagtab" data-v="mats">Nesneler</button><span class="muted" style="margin-left:auto;align-self:center">${fmt(P.gold)} altın</span></div>`;
  const perm=`<div class="btns" style="margin:0">${P.perm.mount?`<button class="btn${R.mounted?' on':''}" data-a="mount">${R.mounted?'Attan in':'Ata bin'} (B)</button>`:''}${P.perm.pet?'<span class="muted">Evcil Tilki seninle, ganimeti topluyor.</span>':''}</div>`;
  if(bagTab==='mats')return tabs+perm+`<div class="grid2">${kv('Oto HP kapasitesi',fmt(P.auto.hp))}${kv('Oto MP kapasitesi',fmt(P.auto.mp))}</div>`+matRows();
  let sel=null,eq=false;if(selItem){if(selItem.startsWith('eq:')){sel=P.equip[selItem.slice(3)];eq=true;}else sel=P.inv.find(i=>i.id==selItem);}
  const eqHtml=Object.keys(SLOTS).map(sl=>P.equip[sl]?slotHtml(P.equip[sl],selItem==='eq:'+sl,'sel','eq:'+sl):`<div class="slot muted" style="font-size:9px">${SLOTS[sl]}</div>`).join('');
  const inv=[];for(let i=0;i<P.bagMax;i++){const it=P.inv[i];inv.push(it?slotHtml(it,selItem==it.id,'sel',it.id):'<div class="slot"></div>');}
  return tabs+`<h3>Kuşanılanlar</h3><div class="slots">${eqHtml}</div>${sel?itemDetail(sel,eq):'<p class="muted" style="margin:0">Ayrıntı için bir eşyaya dokun.</p>'}
  <div class="row"><h3>Çanta · ${P.inv.length}/${P.bagMax}</h3><div class="btns" style="margin:0"><button class="btn" data-a="sortbag">Sırala</button><button class="btn" data-a="equipbest">En iyileri kuşan</button></div></div><div class="slots">${inv.join('')}</div>`;
}
function rewardText(q){const parts=[fmt(q.xp)+' TP',fmt(q.gold)+' altın'];if(q.item)parts.push(RAR[q.item].n.toLowerCase()+' eşya');if(q.mats)for(const k in q.mats)parts.push(q.mats[k]+'× '+MATS[k].n);return parts.join(', ');}
function pQuest(){
  const q=getQuest(P.q.i);
  return `<div class="detail"><div class="nm" style="color:var(--gold)">${q.t}${q.rep?' (günlük, tekrarlanabilir)':` (${P.q.i+1}/${QUESTS.length})`}</div><p class="quote">${q.d}</p>
  <div>${P.q.acc?`İlerleme: <b>${qProg(q)} ${P.q.prog} / ${q.n}</b>${P.q.prog>=q.n?' · <span class="res-ok">Bilge Han\'a dön</span>':''}`:'<span class="muted">Bu görevi almak için köydeki Bilge Han ile konuş.</span>'}</div>
  <div class="muted">Ödül: ${rewardText(q)}</div></div>
  <h3>Görev zinciri</h3><div class="list">${QUESTS.map((x,i)=>`<div class="li"><span>${i<P.q.i?'✓ ':''}${x.t}</span><span class="muted">${i<P.q.i?'Bitti':i===P.q.i?'Aktif':'Kilitli'}</span></div>`).join('')}</div>`;
}
function pElder(){
  const q=getQuest(P.q.i);let body;
  if(!P.q.acc)body=`<p class="quote">“${q.d}”</p><div class="muted">Ödül: ${rewardText(q)}</div><div class="btns"><button class="btn jade" data-a="qaccept">Görevi kabul et: ${q.t}</button></div>`;
  else if(P.q.prog>=q.n)body=`<p class="quote">“Başardın, ${P.name}. Vadi sana minnettar.”</p><div class="btns"><button class="btn jade" data-a="qdone">Ödülü al</button></div>`;
  else body=`<p class="quote">“${q.t} görevi hâlâ bitmedi. ${qProg(q)}: ${P.q.prog}/${q.n}.”</p><p class="muted" style="margin:0">İpucu: haritada mor kareler Lanet Taşları, kırmızı noktalar boss'lardır.</p>`;
  return `<p class="muted" style="margin:0">Köyün en yaşlısı. Taşların gökten düştüğü geceyi hatırlıyor.</p>${body}`;
}
function stock(){const t=tierFor(P.lvl);if(!shopStock||shopStock.t!==t||shopStock.cls!==P.cls)shopStock={t,cls:P.cls,items:Object.keys(SLOTS).map(sl=>makeItem(sl,t,0,P.cls))};return shopStock;}
const shopPrice=it=>itemValue(it)*4;
function pShop(){
  const tabs=`<div class="tabs"><button class="btn${shopTab==='use'?' on':''}" data-a="tab" data-v="use">Tüketim</button><button class="btn${shopTab==='eq'?' on':''}" data-a="tab" data-v="eq">Ekipman</button><button class="btn${shopTab==='sell'?' on':''}" data-a="tab" data-v="sell">Sat</button><span class="muted" style="margin-left:auto;align-self:center">${fmt(P.gold)} altın</span></div>`;
  if(shopTab==='use')return tabs+`<div class="list">${SHOP.map(([k,p])=>{const pr=k==='boxS'?boxPrice():p,m=MATS[k];return `<div class="li"><div><b style="color:${m.col}">${m.n}</b> <span class="muted">(sende ${P.mats[k]||0})</span><div class="muted">${m.d} · ${fmt(pr)} altın</div></div><div class="btns" style="margin:0"><button class="btn" data-a="buy" data-v="${k}:1" ${P.gold>=pr?'':'disabled'}>×1</button><button class="btn" data-a="buy" data-v="${k}:10" ${P.gold>=pr*10?'':'disabled'}>×10</button></div></div>`;}).join('')}</div>`;
  if(shopTab==='eq'){const s=stock();return tabs+`<p class="muted" style="margin:0">Kademe ${s.t+1} ekipmanlar (seviyene göre yenilenir).</p><div class="list">${s.items.map((it,i)=>`<div class="li"><div><b>${it.name}</b><div class="muted">${SLOTS[it.slot]} · Sv. ${it.req} · ${Object.keys(it.base).map(k=>STAT_N[k]+' '+it.base[k]).join(', ')}</div></div><button class="btn" data-a="buyeq" data-v="${i}" ${P.gold>=shopPrice(it)?'':'disabled'}>${fmt(shopPrice(it))}</button></div>`).join('')}</div>`;}
  return tabs+(P.inv.length?`<div class="btns" style="margin:0"><button class="btn red" data-a="sellcommon">Sıradan ve büyülüleri sat</button></div><div class="list">${P.inv.map(it=>`<div class="li"><div><b class="c${it.rarity}">${it.name}${plusTxt(it)}</b><div class="muted">${SLOTS[it.slot]} · Sv. ${it.req}</div></div><button class="btn" data-a="sell" data-v="${it.id}">${fmt(itemValue(it))}</button></div>`).join('')}</div>`:'<p class="muted">Satacak eşyan yok.</p>');
}
const UP_CH=[100,95,90,80,70,60,45,32,20];
const upCost=it=>Math.round(Math.pow(it.plus+1,2)*150*(it.t+1));
const upMat=it=>it.plus>=6?['scale',it.plus-5]:it.plus>=3?['soul',it.plus-2]:null;
const upChance=it=>Math.min(100,UP_CH[it.plus]+(useManual&&P.mats.manual?10:0));
function pSmith(){
  const tabs=`<div class="tabs"><button class="btn${smithTab==='up'?' on':''}" data-a="stab" data-v="up">Yükseltme</button><button class="btn${smithTab==='ef'?' on':''}" data-a="stab" data-v="ef">Efsun</button><span class="muted" style="margin-left:auto;align-self:center">${fmt(P.gold)} altın · Ruh ${P.mats.soul||0} · Pul ${P.mats.scale||0}</span></div>`;
  const all=allItems().map(it=>({it,eq:Object.values(P.equip).includes(it)}));const sel=all.find(x=>x.it.id==selItem);let top='';
  if(smithTab==='up'){top='<p class="quote">“+4 ile +6 arası Ruh Parçası, +7 ile +9 arası Ejder Pulu ister. Şansın yaver gitmezse +5 ve üstü bir kademe düşer; Kutsama Kağıdı bunu önler.”</p>';
    if(sel){const it=sel.it;if(it.plus>=9)top+=`<div class="detail"><div class="nm c${it.rarity}">${it.name} +9</div><div class="res-ok">Bu eşya en yüksek seviyede.</div></div>`;
      else{const c=upCost(it),mt=upMat(it),ok=P.gold>=c&&(!mt||(P.mats[mt[0]]||0)>=mt[1]);
        top+=`<div class="detail"><div class="nm c${it.rarity}">${it.name} +${it.plus} → +${it.plus+1}</div><div class="row"><div><div class="chance">%${upChance(it)}</div><div class="muted">başarı şansı</div></div>
        <div style="text-align:right"><div>${fmt(c)} altın</div><div class="muted">${mt?mt[1]+'× '+MATS[mt[0]].n+' (sende '+(P.mats[mt[0]]||0)+')':'Malzeme gerekmez'}</div></div></div>
        <label class="chk"><input type="checkbox" data-a="tbless" ${useBless?'checked':''} ${P.mats.bless?'':'disabled'}> Kutsama Kağıdı kullan (${P.mats.bless||0})</label>
        <label class="chk"><input type="checkbox" data-a="tmanual" ${useManual?'checked':''} ${P.mats.manual?'':'disabled'}> Demirci El Kitabı kullan, +%10 (${P.mats.manual||0})</label>
        <div class="muted">Başarıda ana değerler +%12 artar.${it.plus>=4?(useBless&&P.mats.bless?' Kutsama sayesinde başarısızlıkta seviye korunur.':' Başarısızlıkta +'+(it.plus-1)+'\'e düşer.'):' Başarısızlıkta seviye korunur.'}</div>
        <div class="btns"><button class="btn red" data-a="upgrade" data-v="${it.id}" ${ok?'':'disabled'}>Yükselt</button></div>${smithMsg}</div>`;}}}
  else{top='<p class="quote">“Efsun, eşyanın gizli bonuslarını yeniden yazar. Efsun Ekle ise yeni bir bonus işler; en fazla beş.”</p>';
    if(sel){const it=sel.it;top+=`<div class="detail"><div class="nm c${it.rarity}">${it.name}${plusTxt(it)}</div>${it.bonus.length?it.bonus.map(b=>`<div class="bn">+${b.v} ${STAT_N[b.k]}</div>`).join(''):'<div class="muted">Bonus yok.</div>'}
      <div class="btns"><button class="btn red" data-a="efsun" data-v="${it.id}" ${P.mats.efsun?'':'disabled'}>Efsunla (${P.mats.efsun||0})</button><button class="btn jade" data-a="efsunAdd" data-v="${it.id}" ${P.mats.efsunAdd&&it.bonus.length<5?'':'disabled'}>Efsun Ekle (${P.mats.efsunAdd||0})</button></div>${smithMsg}</div>`;}}
  return tabs+top+`<h3>Eşya seç</h3><div class="list">${all.map(({it,eq})=>`<button class="li${selItem==it.id?' sel':''}" data-a="selsmith" data-v="${it.id}" style="text-align:left;width:100%"><div><b class="c${it.rarity}">${it.name}${plusTxt(it)}</b><div class="muted">${SLOTS[it.slot]}${eq?' · kuşanılı':''} · ${it.bonus.length} bonus</div></div><span class="muted">${smithTab==='up'?'%'+(it.plus<9?UP_CH[it.plus]:'—'):''}</span></button>`).join('')}</div>`;
}
const MALL_CAT=[['Seviye ve tecrübe',['lvl1','lvl10','xpRing','dropCharm']],['Otomatik iksir',['autoHp','autoMp']],['Binek ve evcil hayvan',['mount','pet']],
  ['Demirci',['bless','manual','efsun','efsunAdd','soul','scale']],['Diğer',['boxD','bag','revive']],['İksirler',['hp2','mp2','elxA','elxD','elxS']]];
const mallQty=k=>(MALL.find(m=>m[0]===k)||[k,10])[1];
function pMarket(){
  return `<div class="mallhead"><div><b>Ejder Parası</b><div class="muted">Test sürümü: her şey <b style="color:#8fe0b4">0 EP</b>, istediğin kadar al ve dene.</div></div><button class="btn jade" data-a="mallall">Hepsinden al</button></div>
  ${MALL_CAT.map(([cat,ks])=>`<h3>${cat}</h3><div class="list">${ks.map(k=>{const m=MATS[k],q=mallQty(k),owned=m.perm&&P.perm[k];
    return `<div class="li"><div><b style="color:${m.col}">${m.n}</b> <span class="muted">${m.perm?(owned?'(sahipsin)':''):'×'+q+' · sende '+(P.mats[k]||0)}</span><div class="muted">${m.d}</div></div><div class="btns" style="margin:0">${owned?'':`<button class="btn" data-a="mallbuy" data-v="${k}">Al · 0 EP</button>`}${USABLE(k)&&!owned?`<button class="btn jade" data-a="mallnow" data-v="${k}">Al ve kullan</button>`:''}</div></div>`;}).join('')}</div>`).join('')}`;
}
function pMenu(){
  return `<h3>Ses</h3><label class="rng">Müzik <input type="range" min="0" max="100" value="${Math.round(AU.musicVol*100)}" data-range="musicVol"></label><label class="rng">Efektler <input type="range" min="0" max="100" value="${Math.round(AU.sfxVol*100)}" data-range="sfxVol"></label>
  <h3>Grafik</h3><div class="tabs">${['high','mid','low'].map(g=>`<button class="btn${GFX===g?' on':''}" data-a="gfx" data-v="${g}">${({high:'Yüksek',mid:'Orta',low:'Düşük'})[g]}</button>`).join('')}</div>
  <p class="muted" style="margin:0">Yüksek: ışık parlaması, yoğun çimen, keskin gölgeler. Mac ısınırsa ya da takılırsa Orta veya Düşük seç. Değişiklik sayfayı yeniler.</p>
  <label class="chk"><input type="checkbox" data-a="shake" ${SET.shake?'checked':''}> Kamera sarsıntısı</label>
  <div class="btns"><button class="btn jade" data-a="save">Oyunu kaydet</button><button class="btn" data-a="openp" data-v="gm">GM Paneli (G)</button><button class="btn red" data-a="del">${delArm?'Emin misin? Karakter silinecek':'Karakteri sil'}</button></div>
  <h3>Kontroller</h3><p class="keys" style="margin:0;text-align:left"><kbd>WASD</kbd> yürü · zemine tıkla git · canavara tıkla saldır · <kbd>Boşluk</kbd> en yakına saldır · <kbd>1</kbd>–<kbd>6</kbd> beceriler · <kbd>Q</kbd>/<kbd>E</kbd> iksir · <kbd>H</kbd> Oto Av · <kbd>B</kbd> binek · <kbd>R</kbd> dönüş parşömeni · <kbd>F</kbd> konuş · <kbd>C</kbd> karakter · <kbd>I</kbd> çanta · <kbd>J</kbd> görev · <kbd>M</kbd> Nesne Market · <kbd>G</kbd> GM paneli · <kbd>Esc</kbd> menü · sürükle: kamera · tekerlek: yakınlaştır</p>
  <h3>İpuçları</h3><p class="muted" style="margin:0;line-height:1.5">Lanet Taşları hasar aldıkça canavar çağırır ama parçalanınca bol tecrübe, eşya ve Ruh Parçası verir. Boss'ların altında beliren kırmızı halkalardan kaç. Oto Av açıkken karakter bulunduğu bölgede avlanır; haritadaki sarı çember av alanıdır.</p>`;
}
const gmSel=(id,opts,val)=>`<select id="${id}">${opts.map(([v,t])=>`<option value="${v}"${v==val?' selected':''}>${t}</option>`).join('')}</select>`;
function pGm(){
  const tg=(k,n)=>`<button class="btn${GM[k]?' on':''}" data-a="gmtog" data-v="${k}">${n}: ${GM[k]?'AÇIK':'kapalı'}</button>`;
  const bosses=Object.keys(MT).filter(k=>MT[k].boss);
  return `<p class="muted" style="margin:0">Test için her şeye anında erişim. Ayarlar kayda yazılır; istediğin an kapatabilirsin.</p>
  <h3>Karakter</h3><div class="btns" style="margin:0"><input id="gmLvl" type="number" min="1" max="${MAXL}" value="${P.lvl}" class="num" aria-label="Seviye"><button class="btn" data-a="gmlvl">Seviyeyi ayarla</button><button class="btn" data-a="gmlvlup" data-v="1">+1</button><button class="btn" data-a="gmlvlup" data-v="10">+10</button><button class="btn" data-a="gmlvlmax">Sv. ${MAXL}</button></div>
  <div class="btns" style="margin:0"><button class="btn" data-a="gmgold">+1.000.000 altın</button><button class="btn" data-a="gmmats">Ruh ve Pul +100</button><button class="btn" data-a="gmskills">Becerileri ustalaştır</button><button class="btn" data-a="gmheal">Can/MP doldur</button></div>
  <h3>Hileler</h3><div class="btns" style="margin:0">${tg('god','Ölümsüzlük')}${tg('onehit','Tek vuruş')}${tg('fast','Hız ×2')}${tg('nocd','Bekleme yok')}${tg('infmp','Sonsuz MP')}${tg('ghost','Görünmezlik')}</div>
  <h3>Eşya oluştur</h3><div class="btns" style="margin:0">${gmSel('gmSlot',Object.entries(SLOTS),'weapon')}${gmSel('gmTier',TIER_REQ.map((r,i)=>[i,'Kademe '+(i+1)+' (Sv.'+r+')']),tierFor(P.lvl))}${gmSel('gmRar',RAR.map((r,i)=>[i,r.n]),3)}${gmSel('gmPlus',[0,1,2,3,4,5,6,7,8,9].map(i=>[i,'+'+i]),9)}<button class="btn jade" data-a="gmitem">Oluştur</button></div>
  <div class="btns" style="margin:0"><button class="btn jade" data-a="gmset">Seviyeme uygun +9 efsanevi tam set kuşan</button><button class="btn" data-a="gmmall">Tüm market nesneleri ×10</button></div>
  <h3>Işınlan</h3><div class="btns" style="margin:0">${ZONES.map((z,i)=>`<button class="btn" data-a="gmtp" data-v="z${i}">${z.name}</button>`).join('')}${bosses.map(k=>`<button class="btn" data-a="gmtp" data-v="${k}">${MT[k].n}</button>`).join('')}</div>
  <h3>Dünya</h3><div class="btns" style="margin:0">${gmSel('gmBoss',bosses.map(k=>[k,MT[k].n]))}<button class="btn" data-a="gmboss">Yanına çağır</button><button class="btn" data-a="gmstone">Lanet Taşı düşür</button><button class="btn" data-a="gmkill">Yakındakileri öldür</button><button class="btn" data-a="gmrespawn">Canavarları yenile</button></div>
  <div class="btns" style="margin:0"><span class="muted" style="align-self:center">Saat:</span>${[['auto','Otomatik'],['.25','Öğle'],['.47','Gün batımı'],['.75','Gece'],['.03','Şafak']].map(([v,n])=>`<button class="btn${String(R.timeOfDay??'auto')===v?' on':''}" data-a="gmtime" data-v="${v}">${n}</button>`).join('')}</div>
  <h3>Görev</h3><div class="btns" style="margin:0"><button class="btn" data-a="gmqdone">Aktif görevi tamamla</button><button class="btn" data-a="gmqskip">Sonraki göreve atla</button></div>
  <h3>Sıfırdan başla</h3><div class="btns" style="margin:0"><button class="btn red" data-a="gmreset">${delArm?'Emin misin? Aynı sınıfla Sv.1':'Yeni karakter (aynı sınıf, Sv. 1)'}</button><button class="btn red" data-a="gmmenu">Sınıf seçim ekranı</button></div>`;
}
function useMat(k){
  const m=MATS[k];if(!P.mats[k])return;
  if(m.use){if(!usePot(m.use))return;return;}
  const done=()=>{P.mats[k]--;};
  if(m.buff){P.buffs[k]=m.dur;done();sfx('buff');log(`<span style="color:${m.col}">${m.n}</span> etkin.`);calc();return;}
  if(k==='scroll'){closePanel();useScroll();return;}
  if(k==='boxS'||k==='boxD'){if(P.inv.length>=P.bagMax){log('Çanta dolu.');return;}const it=makeItem(null,tierFor(P.lvl),k==='boxD'?(Math.random()<.35?3:2):rollRarity(.3));P.inv.push(it);done();sfx('item',it.rarity);log(`Sandıktan çıktı: <span class="c${it.rarity}">${it.name}</span>`);return;}
  if(k==='lvl1'||k==='lvl10'){if(P.lvl>=MAXL){log('Zaten en yüksek seviyedesin.');return;}done();const n=k==='lvl1'?1:10;for(let i=0;i<n&&P.lvl<MAXL;i++)levelUp(true);P.xp=0;lvlFx();return;}
  if(k==='autoHp'){P.auto.hp+=20000;done();sfx('potion');log('Oto Pot (Kırmızı) etkin: canın %50\'nin altına inince kendiliğinden dolar.');return;}
  if(k==='autoMp'){P.auto.mp+=10000;done();sfx('potion');log('Oto Pot (Mavi) etkin.');return;}
  if(k==='mount'||k==='pet'){P.perm[k]=1;done();sfx('level');log(k==='mount'?'<b>Savaş Atı kazandın!</b> B tuşuyla bin.':'<b>Evcil Tilki seninle!</b> Yakındaki ganimeti senin için toplar.');if(k==='mount'&&!R.mounted)toggleMount();return;}
  if(k==='bag'){if(P.bagMax>=90){log('Çanta zaten en büyük boyutta.');return;}P.bagMax=Math.min(90,P.bagMax+15);done();log(`Çanta ${P.bagMax} yuvaya genişledi.`);return;}
}
function equipItem(it){if(P.lvl<it.req||(it.cls&&it.cls!==P.cls))return false;const i=P.inv.indexOf(it);if(i<0)return false;const old=P.equip[it.slot];P.equip[it.slot]=it;P.inv.splice(i,1);if(old)P.inv.push(old);return true;}
const score=it=>it?Object.keys(STAT_N).reduce((s,k)=>s+itemStat(it,k)*(k==='atk'?3:k==='def'?2:k==='hp'||k==='mp'?.2:1),0):-1;
function gmTeleport(v){
  let x,y;if(v[0]==='z'){const z=+v.slice(1);if(z===0){x=CX;y=CY+80;}else[x,y]=randInZone(z,ZONE_MON[z][randi(0,3)]);}else{[x,y]=bossPos(v);x-=220;}
  R.x=x;R.y=y;R.target=null;R.moveTo=null;if(R.auto)R.anchor={x,y};pillar(x,y,30,'#9fc0ff');sfx('tp');closePanel();
}
const ACT={
  stat(k){if(P.sp>0){P[k]++;P.sp--;}},stat5(k){const n=Math.min(5,P.sp);P[k]+=n;P.sp-=n;},
  autopts(){P.autoPts=!P.autoPts;if(P.autoPts)autoPoints();},
  skill(i){if(P.kp>0&&P.sk[i]&&P.sk[i]<SKMAX){P.sk[i]++;P.kp--;}},
  sel(v){selItem=String(v);},bagtab(v){bagTab=v;selItem=null;},
  equip(id){const it=P.inv.find(x=>x.id==id);if(!it||!equipItem(it))return;selItem='eq:'+it.slot;sfx('item',0);calc();P.hp=Math.min(P.hp,S.maxHp);P.mp=Math.min(P.mp,S.maxMp);},
  unequip(sl){if(P.inv.length>=P.bagMax){log('Çanta dolu.');return;}const it=P.equip[sl];if(!it)return;P.equip[sl]=null;P.inv.push(it);selItem=String(it.id);calc();P.hp=Math.min(P.hp,S.maxHp);P.mp=Math.min(P.mp,S.maxMp);},
  equipbest(){let n=0;for(const sl of Object.keys(SLOTS)){let best=P.equip[sl];for(const it of P.inv)if(it.slot===sl&&P.lvl>=it.req&&(!it.cls||it.cls===P.cls)&&score(it)>score(best))best=it;if(best&&best!==P.equip[sl]&&equipItem(best))n++;}log(n?`${n} eşya kuşanıldı.`:'Daha iyi eşya yok.');calc();},
  sortbag(){P.inv.sort((a,b)=>b.rarity-a.rarity||b.t-a.t||b.plus-a.plus||a.slot.localeCompare(b.slot));},
  sell(id){const i=P.inv.findIndex(x=>x.id==id);if(i<0)return;P.gold+=itemValue(P.inv[i]);P.inv.splice(i,1);selItem=null;sfx('coin');},
  sellcommon(){let g=0;P.inv=P.inv.filter(it=>{if(it.rarity<=1&&!it.plus){g+=itemValue(it);return false;}return true;});P.gold+=g;if(g){log(`Eşyalar satıldı: +${fmt(g)} altın.`);sfx('coin');}},
  usemat(k){useMat(k);},mount(){toggleMount();},
  qaccept(){P.q.acc=true;P.q.prog=0;log(`Görev alındı: ${getQuest(P.q.i).t}`);sfx('quest');syncQuest();},
  qdone(){const q=getQuest(P.q.i);if(P.q.prog<q.n)return;gainXp(q.xp);P.gold+=q.gold;if(q.mats)for(const k in q.mats)addMat(k,q.mats[k]);
    if(q.item){const it=makeItem(Math.random()<.5?'weapon':null,tierFor(P.lvl),q.item);if(P.inv.length<P.bagMax)P.inv.push(it);else dropItem(R.x,R.y,it);log(`Ödül: <span class="c${it.rarity}">${it.name}</span>`);}
    log(`<b style="color:#8fe0b4">Ödül alındı: ${rewardText(q)}.</b>`);sfx('quest');if(q.key==='ejder')banner('Vadi kurtuldu!','Ama taşlar düşmeye devam ediyor…',3);
    if(q.rep)P.daily=(P.daily||0)+1;P.q={i:q.rep?P.q.i:P.q.i+1,prog:0,acc:false};},
  tab(v){shopTab=v;},stab(v){smithTab=v;smithMsg='';},
  buy(v){const[k,n]=v.split(':');const c=+n;const p=k==='boxS'?boxPrice():SHOP.find(s=>s[0]===k)[1];if(P.gold<p*c)return;P.gold-=p*c;addMat(k,c);sfx('coin');log(`${c}× ${MATS[k].n} aldın.`);},
  buyeq(i){const it=stock().items[+i];if(!it||P.gold<shopPrice(it))return;if(P.inv.length>=P.bagMax){log('Çanta dolu.');return;}P.gold-=shopPrice(it);P.inv.push(it);stock().items[+i]=makeItem(it.slot,it.t,0,P.cls);sfx('coin');log(`${it.name} aldın.`);},
  selsmith(v){selItem=String(v);smithMsg='';},tbless(){useBless=!useBless;},tmanual(){useManual=!useManual;},
  upgrade(id){const it=allItems().find(x=>x.id==id);if(!it||it.plus>=9)return;const c=upCost(it),mt=upMat(it);if(P.gold<c||(mt&&(P.mats[mt[0]]||0)<mt[1]))return;
    const ch=upChance(it);P.gold-=c;if(mt)P.mats[mt[0]]-=mt[1];if(useManual&&P.mats.manual)P.mats.manual--;const bl=useBless&&P.mats.bless;if(bl)P.mats.bless--;
    if(Math.random()*100<ch){it.plus++;smithMsg=`<div class="res-ok">Başarılı! ${it.name} artık +${it.plus}.</div>`;sfx('upOk');log(`<b style="color:#ffd34d">${it.name} +${it.plus} oldu!</b>`);if(it.plus>=7)banner(`${it.name} +${it.plus}`,'Demirhanede alkış koptu',2);questEvent('upgrade',null,it.plus);}
    else{sfx('upFail');if(it.plus>=4&&!bl){it.plus--;smithMsg=`<div class="res-bad">Başarısız. Eşya +${it.plus}'e düştü.</div>`;}else smithMsg=`<div class="res-bad">Başarısız. Eşya seviyesini korudu${bl?' (Kutsama)':''}.</div>`;}
    if(!P.mats.manual)useManual=false;if(!P.mats.bless)useBless=false;calc();},
  efsun(id){const it=allItems().find(x=>x.id==id);if(!it||!P.mats.efsun)return;P.mats.efsun--;const n=Math.max(1,it.bonus.length);it.bonus=[];rollBonus(it,n);smithMsg='<div class="res-ok">Bonuslar yeniden yazıldı.</div>';sfx('upOk');calc();},
  efsunAdd(id){const it=allItems().find(x=>x.id==id);if(!it||!P.mats.efsunAdd||it.bonus.length>=5)return;P.mats.efsunAdd--;rollBonus(it,1);smithMsg='<div class="res-ok">Yeni bonus eklendi.</div>';sfx('upOk');calc();},
  mallbuy(k){const m=MATS[k];if(m.perm){useMat((addMat(k,1),k));return;}addMat(k,mallQty(k));sfx('coin');log(`<span style="color:${m.col}">${mallQty(k)}× ${m.n}</span> çantana eklendi.`);},
  mallnow(k){addMat(k,1);useMat(k);},
  mallall(){for(const[,ks]of MALL_CAT)for(const k of ks){if(MATS[k].perm){if(!P.perm[k]){addMat(k,1);useMat(k);}}else addMat(k,mallQty(k));}sfx('item',3);log('<b>Nesne Market\'teki her şey çantanda.</b> Çanta → Nesneler sekmesinden kullan.');},
  save(){save();log('Oyun kaydedildi.');},
  gfx(v){if(v===GFX)return;try{localStorage.setItem('ev-gfx4',v);}catch(e){}save();location.reload();},
  shake(){SET.shake=!SET.shake;saveSet();},openp(v){openPanel(v);},
  del(){if(!delArm){delArm=true;return;}delArm=false;started=false;try{localStorage.removeItem(SKEY);}catch(e){}location.reload();},
  gmtog(k){GM[k]=GM[k]?0:1;calc();log(`GM: ${k} ${GM[k]?'açık':'kapalı'}`);},
  gmlvl(){const v=clamp(parseInt($('#gmLvl').value)||1,1,MAXL);gmSetLvl(v);},
  gmlvlup(n){gmSetLvl(Math.min(MAXL,P.lvl+(+n)));},gmlvlmax(){gmSetLvl(MAXL);},
  gmgold(){P.gold+=1e6;sfx('coin');},gmmats(){addMat('soul',100);addMat('scale',100);},
  gmskills(){P.sk=P.sk.map(()=>SKMAX);log('Bütün beceriler açıldı ve ustalaştı.');},gmheal(){calc();P.hp=S.maxHp;P.mp=S.maxMp;},
  gmitem(){if(P.inv.length>=P.bagMax){log('Çanta dolu.');return;}const it=makeItem($('#gmSlot').value,+$('#gmTier').value,+$('#gmRar').value,P.cls);it.plus=+$('#gmPlus').value;P.inv.push(it);selItem=null;sfx('item',it.rarity);log(`Oluşturuldu: <span class="c${it.rarity}">${it.name}${plusTxt(it)}</span>`);},
  gmset(){const t=tierFor(P.lvl);for(const sl of Object.keys(SLOTS)){const it=makeItem(sl,t,3,P.cls);it.plus=9;rollBonus(it,5-it.bonus.length);const old=P.equip[sl];P.equip[sl]=it;if(old&&P.inv.length<P.bagMax)P.inv.push(old);}
    calc();P.hp=S.maxHp;P.mp=S.maxMp;sfx('level');pillar(R.x,R.y,40,'#ff8a2a');log(`<b class="c3">Kademe ${t+1} +9 efsanevi set kuşanıldı.</b>`);},
  gmmall(){for(const[,ks]of MALL_CAT)for(const k of ks)if(!MATS[k].perm)addMat(k,10);else if(!P.perm[k]){addMat(k,1);useMat(k);}log('Tüm market nesneleri ×10 eklendi.');},
  gmtp(v){gmTeleport(v);},
  gmboss(){const k=$('#gmBoss').value;const a=R.face;spawnMon(k,R.x+Math.cos(a)*260,R.y+Math.sin(a)*260,{temp:true});closePanel();if(zoneAt(R.x,R.y)===0)log('Köyde canavar saldırmaz; boss\'u görmek için köyden çık.');},
  gmstone(){const z=Math.max(1,zoneAt(R.x,R.y));spawnStone(z,[R.x+Math.cos(R.face)*220,R.y+Math.sin(R.face)*220]);closePanel();},
  gmkill(){let n=0;for(const m of [...act])if(!m.dead&&dist(m,R)<700){killMon(m);n++;}log(`${n} canavar yok edildi.`);closePanel();},
  gmrespawn(){for(const m of mons)if(m.dead&&m.respawnAt)respawnMon(m);log('Canavarlar yenilendi.');},
  gmtime(v){R.timeOfDay=v==='auto'?null:+v;},
  gmqdone(){if(!P.q.acc){P.q.acc=true;}P.q.prog=getQuest(P.q.i).n;log('Görev tamamlandı sayıldı. Bilge Han\'dan ödülünü al.');},
  gmqskip(){if(P.q.i<QUESTS.length)P.q={i:P.q.i+1,prog:0,acc:false};log('Sonraki göreve geçildi.');},
  gmreset(){if(!delArm){delArm=true;return;}delArm=false;const c=P.cls,n=P.name;newPlayer(c,n);R.x=CX;R.y=CY+80;R.auto=false;R.mounted=false;R.buffs={};R.cds=[0,0,0,0,0,0];R.target=null;initWorld();buildAct();closePanel();banner('Sıfırdan başladın','Sv. 1 '+CLASSES[c].name,2);},
  gmmenu(){save();try{sessionStorage.setItem('ev-menu','1');}catch(e){}location.reload();},
};
function gmSetLvl(v){if(v>P.lvl){while(P.lvl<v)levelUp(true);P.xp=0;lvlFx();}else if(v<P.lvl){P.lvl=v;P.xp=0;P.sk=P.sk.map((l,i)=>P.lvl>=SKILL_UNLOCK[i]?Math.max(1,l):0);calc();P.hp=S.maxHp;P.mp=S.maxMp;}syncQuest();}

/* ---------- Kayıt ---------- */
const SKEY='ejder-vadisi-v4';
function snapshot(){return{P,pos:{x:R.x,y:R.y},uid,gm:GM,mounted:R.mounted};}
function save(){if(!P||!started)return;try{localStorage.setItem(SKEY,JSON.stringify(snapshot()));}catch(e){}}
function loadSave(){try{const s=localStorage.getItem(SKEY);const d=s?JSON.parse(s):null;return d&&d.P&&d.P.v===4?d:null;}catch(e){return null;}}
addEventListener('visibilitychange',()=>{if(document.hidden)save();});
addEventListener('pagehide',save);

/* ---------- Başlangıç ekranı ---------- */
let chosen='war';
function buildStart(){
  const ic={war:'⚔',arc:'🏹',mag:'✦'};
  $('#classes').innerHTML=Object.entries(CLASSES).map(([k,c])=>`<button class="cc${k===chosen?' sel':''}" data-c="${k}"><div class="top"><span class="cico" style="border-color:${c.color};color:${c.color}">${ic[k]}</span><div><h3 style="color:${c.color}">${c.name}</h3><span class="muted">Ana nitelik: ${({str:'Güç',dex:'Çeviklik',int:'Zekâ'})[c.prim]}</span></div></div><p>${c.desc}</p><p class="sks">${SKILLS[k].map(s=>s.n).join(' · ')}</p></button>`).join('');
  document.querySelectorAll('.cc').forEach(b=>b.addEventListener('click',()=>{chosen=b.dataset.c;document.querySelectorAll('.cc').forEach(x=>x.classList.toggle('sel',x===b));}));
  const sv=loadSave();
  if(sv)$('#contBox').innerHTML=`<button class="btn jade big" id="cont">Devam et · ${sv.P.name}, Sv. ${sv.P.lvl} ${CLASSES[sv.P.cls].name}</button><p class="muted" style="margin:8px 0 0">ya da aşağıdan yeni bir karakter oluştur (kayıtlı karakterin yerine geçer)</p>`;
  const cb=$('#cont');if(cb)cb.addEventListener('click',()=>{auInit();begin(sv);});
}
$('#go').addEventListener('click',()=>{auInit();const n=($('#nameIn').value||'Gezgin').trim().slice(0,14)||'Gezgin';newPlayer(chosen,n);begin(null);});
function begin(sv){
  if(sv){P=sv.P;uid=Math.max(sv.uid||1000,...allItems().map(i=>i.id+1));for(const sl of Object.keys(SLOTS))if(!(sl in P.equip))P.equip[sl]=null;Object.assign(GM,sv.gm||{});
    R.x=sv.pos?sv.pos.x:CX;R.y=sv.pos?sv.pos.y:CY+80;R.mounted=!!sv.mounted&&P.perm.mount;}
  else{R.x=CX;R.y=CY+80;}
  R.dead=false;now=0;R.cds=[0,0,0,0,0,0];R.buffs={};R.zone=zoneAt(R.x,R.y);
  initWorld();calc();if(P.hp<=0)P.hp=S.maxHp;
  $('#start').hidden=true;started=true;buildAct();buildPlayer();
  banner(ZONES[R.zone].name,P.q.i===0&&!P.q.acc?'Bilge Han ile konuşarak ilk görevini al':ZONES[R.zone].rec,2.5);
  log(`Hoş geldin, ${P.name}. Köyün kuzeyindeki Bilge Han seni bekliyor.`);
  log('<span style="color:#ffd34d">Nesne Market (M) test için ücretsiz. GM paneli: G. Oto Av: H.</span>');
  auSetState(ZONES[R.zone].music);save();
}

/* ---------- Açılış ---------- */
let last=0,fpsN=0,fpsT=0;
function frame(t){const dt=Math.min(.05,(t-last)/1000);last=t;
  try{if(started&&!paused)update(dt);if(started){render3D();overlay();hud();}}catch(e){console.error(e);}
  requestAnimationFrame(frame);}
function start(data){
  buildStart();
  if(!window.THREE){$('#contBox').innerHTML='<p class="res-bad">3D motoru yüklenemedi. İnternet bağlantını kontrol edip sayfayı yenile.</p>';$('#go').disabled=true;return;}
  const cb=$('#contBox'),keep=cb.innerHTML,go=$('#go');go.disabled=true;
  const bar=p=>{cb.innerHTML=`<div class="load"><div class="lbar"><i style="width:${Math.round(p*100)}%"></i></div><p class="muted">Dünya yükleniyor… %${Math.round(p*100)}</p></div>`;};bar(0);
  init3D(bar).then(()=>{cb.innerHTML=keep;go.disabled=false;window.EV_READY=1;const c=$('#cont');if(c){const sv=loadSave();c.addEventListener('click',()=>{auInit();begin(sv);});}
    let menu=false;try{menu=sessionStorage.getItem('ev-menu');sessionStorage.removeItem('ev-menu');}catch(e){}
    if(data&&data.P&&data.P.v===4&&!menu)begin(data);
    requestAnimationFrame(t=>{last=t;requestAnimationFrame(frame);});
  }).catch(e=>{console.error(e);cb.innerHTML='<p class="res-bad">3D dünya yüklenemedi: '+(e&&e.message||e)+'. Sayfayı yenile.</p>';});
}
window.claude?.hot?.snapshot?.(()=>started?snapshot():{});
window.claude?.hot?.ready?window.claude.hot.ready(start):start(window.claude?.hot?.data??{});
