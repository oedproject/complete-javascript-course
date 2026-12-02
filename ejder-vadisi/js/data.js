'use strict';
/* ============ Ejder Vadisi · oyun verisi ============ */
const TILE=48, MW=110, MH=110, WW=MW*TILE, WH=MH*TILE, CX=WW/2, CY=WH/2, MAXL=99, BAG_BASE=45;
const rand=(a,b)=>a+Math.random()*(b-a);
const randi=(a,b)=>Math.floor(rand(a,b+1));
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const pick=a=>a[Math.floor(Math.random()*a.length)];
const fmt=n=>Math.round(n).toLocaleString('tr-TR');
function hash(x,y){let h=(x*374761393+y*668265263)|0;h=Math.imul(h^(h>>>13),1274126177);return((h^(h>>>16))>>>0)/4294967295;}

const ZONES=[
  {name:'Huzur Köyü',max:8,rec:'Güvenli bölge',music:'village'},
  {name:'Bambu Ormanı',max:20,rec:'Sv. 1–15',music:'forest'},
  {name:'Kızıl Tepeler',max:32,rec:'Sv. 15–30',music:'hills'},
  {name:'Gölge Bataklığı',max:44,rec:'Sv. 30–45',music:'swamp'},
  {name:'Kül Diyarı',max:999,rec:'Sv. 45–70',music:'ash'},
];
const zoneAt=(x,y)=>{const d=Math.hypot(x-CX,y-CY)/TILE;for(let i=0;i<4;i++)if(d<ZONES[i].max)return i;return 4;};
const need=l=>Math.floor(90*Math.pow(l,1.8));

/* ---------- Sınıflar ---------- */
const CLASSES={
  war:{name:'Savaşçı',color:'#c8473a',prim:'str',baseAtk:4,aInt:.72,speed:178,range:66,ranged:false,
    stats:{str:8,dex:4,int:2,vit:8},desc:'Ağır kılıçla yakın dövüş. Yüksek can, alan hasarı ve sersemletme.'},
  arc:{name:'Okçu',color:'#4fae6f',prim:'dex',baseAtk:3,aInt:.8,speed:192,range:340,ranged:true,proj:'#efe2a0',
    stats:{str:3,dex:9,int:3,vit:6},desc:'Uzaktan hızlı oklar. Zehir, yelpaze atış, ok yağmuru ve delici ejder oku.'},
  mag:{name:'Büyücü',color:'#5a7fe0',prim:'int',baseAtk:5,aInt:.95,speed:180,range:310,ranged:true,proj:'#9fc0ff',
    stats:{str:2,dex:4,int:10,vit:5},desc:'Ateş, buz, yıldırım ve meteor. Kendini iyileştirir, mana kalkanıyla korunur.'},
};
const SKILL_UNLOCK=[1,3,6,10,15,25];

/* ---------- Canavarlar ---------- */
const MT={
  kurt:{n:'Gri Kurt',lvl:2,look:'wolf',size:16,speed:95,band:[9,12.5]},
  domuz:{n:'Yaban Domuzu',lvl:5,look:'boar',size:19,speed:88,band:[12,15]},
  bambu:{n:'Bambu Ruhu',lvl:9,look:'bambu',size:17,speed:85,aggro:1,ranged:1,band:[14.5,17.5]},
  ayi:{n:'Orman Ayısı',lvl:13,look:'bear',size:26,speed:82,aggro:1,band:[17,19.6]},
  haydut:{n:'Dağ Haydudu',lvl:16,look:'bandit',size:17,speed:100,aggro:1,band:[20.6,23.5]},
  golem:{n:'Kaya Golemi',lvl:20,look:'golem',size:24,speed:60,band:[23,26.5]},
  kaplan:{n:'Kızıl Kaplan',lvl:24,look:'tiger',size:20,speed:125,aggro:1,band:[26,29.5]},
  okcu:{n:'Haydut Okçusu',lvl:27,look:'archerb',size:17,speed:95,aggro:1,ranged:1,band:[28.5,31.6]},
  hayalet:{n:'Bataklık Hayaleti',lvl:31,look:'ghost',size:18,speed:90,aggro:1,band:[32.6,35.5]},
  kurbaga:{n:'Zehirli Kurbağa',lvl:34,look:'frog',size:18,speed:80,aggro:1,band:[35,38]},
  iblis:{n:'Gölge İblisi',lvl:38,look:'demon',size:19,speed:105,aggro:1,ranged:1,band:[37.5,41]},
  kemik:{n:'Kemik Savaşçı',lvl:42,look:'skeleton',size:18,speed:95,aggro:1,band:[40.5,43.6]},
  kulgolem:{n:'Kül Golemi',lvl:47,look:'ashgolem',size:26,speed:62,aggro:1,band:[44.6,49]},
  alev:{n:'Alev Ruhu',lvl:51,look:'flame',size:18,speed:95,aggro:1,ranged:1,band:[48,54]},
  lavkaplan:{n:'Lav Kaplanı',lvl:55,look:'lavatiger',size:22,speed:130,aggro:1,band:[52,60]},
  sovalye:{n:'Kara Şövalye',lvl:59,look:'knight',size:19,speed:100,aggro:1,band:[56,74]},
  kurtlider:{n:'Kurt Lideri',lvl:14,look:'wolfking',size:30,speed:118,aggro:1,boss:1,pos:[14,-12],adds:'kurt'},
  reis:{n:'Haydut Reisi',lvl:29,look:'banditking',size:28,speed:105,aggro:1,boss:1,pos:[-24,18],adds:'haydut'},
  cadi:{n:'Bataklık Cadısı',lvl:44,look:'witch',size:24,speed:90,aggro:1,boss:1,ranged:1,pos:[29,-29],adds:'hayalet'},
  ejder:{n:'Kara Ejder',lvl:62,look:'dragon',size:54,speed:90,aggro:1,boss:1,ranged:1,pos:[43,43]},
};
const ZONE_MON=[[],['kurt','domuz','bambu','ayi'],['haydut','golem','kaplan','okcu'],['hayalet','kurbaga','iblis','kemik'],['kulgolem','alev','lavkaplan','sovalye']];
const ZONE_COUNT=[0,40,40,38,34];
const STONE_LVL=[0,7,21,36,52];
function monStats(lvl,boss){const s=1+Math.max(0,lvl-30)*.015;return{hp:Math.round((40+lvl*26+lvl*lvl*2.6)*s*(boss?16:1)),atk:Math.round((6+lvl*3.5)*s*(boss?1.5:1)),
  def:Math.round(lvl*1.7),xp:Math.round((10+lvl*7+lvl*lvl*1.35)*(boss?15:1)),gold:Math.round((4+lvl*3)*(boss?25:1))};}

/* ---------- Eşyalar ---------- */
const SLOTS={weapon:'Silah',armor:'Zırh',helmet:'Miğfer',shield:'Kalkan',boots:'Ayakkabı',bracelet:'Bilezik',necklace:'Kolye',earring:'Küpe'};
const SLOT_TAG={weapon:'SİLAH',armor:'ZIRH',helmet:'MİĞFER',shield:'KALKAN',boots:'ÇİZME',bracelet:'BİLEZİK',necklace:'KOLYE',earring:'KÜPE'};
const TIER_REQ=[1,8,15,22,30,38,46,54,62,70];
const WPN={war:['Paslı Kılıç','Demir Kılıç','Hilal Pala','Kaplan Pençesi','Ejderdiş Kılıcı','Gök Kılıcı','Kızıl Ay Palası','Fırtına Kılıcı','Ruh Biçen','Kadim Ejder Kılıcı'],
  arc:['Kısa Yay','Av Yayı','Kompozit Yay','Kartal Yayı','Bambu Yayı','Fırtına Yayı','Ay Işığı Yayı','Anka Yayı','Gölge Yayı','Kadim Ejder Yayı'],
  mag:['Çam Asa','Meşe Asa','Kristal Asa','Alev Asa','Yıldız Asası','Buz Asası','Şimşek Asası','Ruh Asası','Kozmik Asa','Kadim Ejder Asası']};
const NAMES={
  armor:['Keten Zırh','Deri Zırh','Pul Zırh','Zincir Zırh','Çelik Zırh','Kaplan Zırhı','Ejder Pulu Zırh','Gölge Zırhı','Anka Zırhı','Kadim Ejder Zırhı'],
  helmet:['Bez Bandana','Deri Başlık','Demir Miğfer','Boynuzlu Miğfer','Kaplan Miğferi','Kartal Miğferi','Ejder Miğferi','Gölge Tacı','Anka Tacı','Kadim Taç'],
  shield:['Ahşap Kalkan','Deri Kalkan','Demir Kalkan','Bambu Kalkan','Kaplan Kalkanı','Çelik Kalkan','Ejder Kalkanı','Gölge Kalkanı','Anka Kalkanı','Kadim Kalkan'],
  boots:['Hasır Sandalet','Deri Çizme','Zincir Çizme','Avcı Çizmesi','Rüzgâr Çizmesi','Kaplan Çizmesi','Ejder Çizmesi','Gölge Adımları','Anka Çizmesi','Kadim Çizme'],
  bracelet:['Bakır Bilezik','Gümüş Bilezik','Yeşim Bilezik','Altın Bilezik','Kaplan Bileziği','Ay Bileziği','Ejder Bileziği','Gölge Bileziği','Anka Bileziği','Kadim Bilezik'],
  necklace:['Ahşap Kolye','Bakır Kolye','Gümüş Kolye','Yeşim Kolye','İnci Kolye','Kaplan Dişi Kolye','Ejder Gözü','Ruh Kolyesi','Anka Tüyü Kolye','Kadim Kolye'],
  earring:['Bakır Küpe','Gümüş Küpe','Yeşim Küpe','İnci Küpe','Altın Küpe','Yakut Küpe','Ejder Küpesi','Gölge Küpesi','Anka Küpesi','Kadim Küpe']};
const RAR=[{n:'Sıradan',p:''},{n:'Büyülü',p:'Büyülü '},{n:'Nadir',p:'Nadir '},{n:'Efsanevi',p:'Efsanevi '}];
const RCOL=['#e8e2d4','#6aa8ff','#ffd84a','#ff8a2a'];
const STAT_N={atk:'Saldırı',def:'Savunma',hp:'Maks. HP',mp:'Maks. MP',spd:'Hareket',atkPct:'Saldırı Değeri %',crit:'Kritik Şansı %',critDmg:'Kritik Hasarı %',
  aspd:'Saldırı Hızı %',mspd:'Hareket Hızı %',regen:'HP Yenilenme/sn',mpRegen:'MP Yenilenme/sn',xp:'Tecrübe %',gold:'Altın Düşürme %',drop:'Eşya Düşürme %',
  monDmg:'Canavarlara Karşı %',bossDmg:'Boss\'lara Karşı %',stoneDmg:'Taşlara Karşı %',dodge:'Kaçınma %',block:'Bloklama %',skillDmg:'Beceri Hasarı %'};
const BONUS={hp:t=>randi(20,50)*(t+1),mp:t=>randi(12,30)*(t+1),def:t=>randi(2,6)*(t+1),atkPct:t=>randi(3,8)+t,crit:()=>randi(2,8),critDmg:()=>randi(5,20),
  aspd:()=>randi(3,10),mspd:()=>randi(3,10),regen:t=>randi(1,3)*(t+1),mpRegen:t=>randi(1,2)*(t+1),xp:()=>randi(5,15),gold:()=>randi(5,25),drop:()=>randi(3,12),
  monDmg:()=>randi(4,15),bossDmg:()=>randi(4,15),stoneDmg:()=>randi(5,20),dodge:()=>randi(2,8),block:()=>randi(3,10),skillDmg:()=>randi(4,15)};
const POOL={weapon:['atkPct','crit','critDmg','aspd','monDmg','bossDmg','stoneDmg','skillDmg','hp'],armor:['hp','def','regen','mp','dodge','block'],
  helmet:['hp','mp','crit','xp','mpRegen','def'],shield:['def','block','hp','dodge','regen'],boots:['mspd','aspd','def','gold','dodge','hp'],
  bracelet:['atkPct','crit','monDmg','hp','mp','drop'],necklace:['hp','mp','crit','xp','gold','regen','skillDmg'],earring:['crit','critDmg','dodge','drop','bossDmg','mpRegen']};
let uid=1;
const tierFor=lvl=>{let t=0;for(let i=0;i<10;i++)if(TIER_REQ[i]<=lvl+2)t=i;return t;};
function rollRarity(luck=0){const r=Math.random();if(r<.02+luck*.06)return 3;if(r<.1+luck*.14)return 2;if(r<.34+luck*.18)return 1;return 0;}
function itemBase(slot,t){const b={};
  if(slot==='weapon')b.atk=10+t*18;
  if(slot==='armor'){b.def=4+t*9;if(t)b.hp=t*28;}
  if(slot==='helmet'){b.def=2+t*5;if(t)b.mp=t*15;}
  if(slot==='shield'){b.def=3+t*7;b.block=2+t;}
  if(slot==='boots'){b.def=1+t*3;b.spd=4+t*3;}
  if(slot==='bracelet'){b.hp=15+t*22;b.atk=2+t*4;}
  if(slot==='necklace'){b.hp=20+t*28;b.mp=15+t*18;}
  if(slot==='earring'){b.def=1+t*3;b.crit=1+Math.floor(t/2);}
  return b;}
function rollBonus(it,n){const pool=POOL[it.slot].filter(k=>!it.bonus.some(b=>b.k===k));for(let i=0;i<n&&pool.length;i++){const k=pool.splice(Math.floor(Math.random()*pool.length),1)[0];it.bonus.push({k,v:BONUS[k](it.t)});}}
function makeItem(slot,t,rarity,cls){
  slot=slot||pick(Object.keys(SLOTS));t=clamp(t,0,9);cls=cls||(typeof P!=='undefined'&&P?P.cls:'war');
  const bn=slot==='weapon'?WPN[cls][t]:NAMES[slot][t];
  const it={id:uid++,slot,t,rarity,plus:0,req:TIER_REQ[t],name:RAR[rarity].p+bn,base:itemBase(slot,t),bonus:[],cls:slot==='weapon'?cls:null};
  rollBonus(it,rarity+(rarity===3&&Math.random()<.5?1:0));return it;
}
const itemStat=(it,k)=>{let v=0;if(it.base[k])v+=it.base[k]*(1+.12*it.plus);for(const b of it.bonus)if(b.k===k)v+=b.v;return v;};
const itemValue=it=>Math.round((30+it.t*90)*(1+it.rarity*.8)*(1+it.plus*.35));

/* ---------- Malzemeler / tüketilebilirler ---------- */
const MATS={
  hp1:{n:'Kırmızı İksir (K)',d:'Canının %30\'unu yeniler.',col:'#e0403a',use:'hp',v:.3},
  hp2:{n:'Kırmızı İksir (B)',d:'Canının %65\'ini yeniler.',col:'#ff2a2a',use:'hp',v:.65},
  mp1:{n:'Mavi İksir (K)',d:'MP\'nin %35\'ini yeniler.',col:'#4a7ae0',use:'mp',v:.35},
  mp2:{n:'Mavi İksir (B)',d:'MP\'nin %70\'ini yeniler.',col:'#2a5aff',use:'mp',v:.7},
  elxA:{n:'Güç İksiri',d:'10 dk boyunca saldırı +%15.',col:'#ff7a3a',buff:'elxA',dur:600},
  elxD:{n:'Demir İksiri',d:'10 dk boyunca savunma +%20.',col:'#9aa0aa',buff:'elxD',dur:600},
  elxS:{n:'Rüzgâr İksiri',d:'10 dk boyunca hareket ve saldırı hızı +%10.',col:'#8fe0b4',buff:'elxS',dur:600},
  scroll:{n:'Dönüş Parşömeni',d:'1,5 sn sonra köye ışınlar.',col:'#d8c890'},
  soul:{n:'Ruh Parçası',d:'+4, +5 ve +6 yükseltmelerinde gerekir. Lanet Taşlarından düşer.',col:'#c9a0ff'},
  scale:{n:'Ejder Pulu',d:'+7, +8 ve +9 yükseltmelerinde gerekir. Boss\'lardan düşer.',col:'#ff6a4a'},
  bless:{n:'Kutsama Kağıdı',d:'Yükseltme başarısız olsa bile eşya kademe kaybetmez.',col:'#fff0b0',mall:1},
  manual:{n:'Demirci El Kitabı',d:'Bir sonraki yükseltmenin şansını +%10 artırır.',col:'#d8b45a',mall:1},
  efsun:{n:'Efsun Nesnesi',d:'Bir eşyanın tüm bonuslarını yeniden belirler.',col:'#b070ff',mall:1},
  efsunAdd:{n:'Efsun Ekle',d:'Bir eşyaya yeni bir bonus ekler (en fazla 5).',col:'#ff70d0',mall:1},
  boxS:{n:'Gümüş Sandık',d:'Seviyene uygun rastgele bir eşya.',col:'#c0c8d0'},
  boxD:{n:'Ejder Sandığı',d:'Nadir ya da efsanevi rastgele bir eşya.',col:'#ff8a2a',mall:1},
  lvl1:{n:'Seviye İksiri',d:'Anında 1 seviye atlatır.',col:'#ffd34d',mall:1},
  lvl10:{n:'Büyük Seviye İksiri',d:'Anında 10 seviye atlatır.',col:'#ffb000',mall:1},
  xpRing:{n:'Tecrübe Yüzüğü',d:'30 dk boyunca tecrübe +%50.',col:'#8fe0ff',buff:'xpRing',dur:1800,mall:1},
  dropCharm:{n:'Ganimet Tılsımı',d:'30 dk boyunca eşya düşürme 2 katı.',col:'#ffd84a',buff:'dropCharm',dur:1800,mall:1},
  autoHp:{n:'Oto Pot (Kırmızı)',d:'Canın %50\'nin altına inince otomatik iyileştirir. 20.000 HP kapasite.',col:'#ff4a6a',mall:1},
  autoMp:{n:'Oto Pot (Mavi)',d:'MP %40\'ın altına inince otomatik doldurur. 10.000 MP kapasite.',col:'#4a8aff',mall:1},
  mount:{n:'Savaş Atı Mührü',d:'Kalıcı binek. Binince hareket hızı +%60 (B tuşu).',col:'#c08a5a',mall:1,perm:1},
  pet:{n:'Evcil Tilki',d:'Kalıcı evcil hayvan. Yakındaki ganimeti senin için toplar.',col:'#ff9a4a',mall:1,perm:1},
  bag:{n:'Çanta Genişletme',d:'Çantaya 15 yuva ekler (en fazla 90).',col:'#a08060',mall:1},
  revive:{n:'Anka Tüyü',d:'Öldüğün yerde, tam canla dirilmeni sağlar.',col:'#ff8a5a',mall:1},
};
const SHOP=[['hp1',60],['hp2',240],['mp1',60],['mp2',240],['scroll',120],['elxA',800],['elxD',800],['elxS',800],['boxS',0]];
const boxPrice=()=>300+P.lvl*80;
const MALL=[['lvl1',1],['lvl10',1],['xpRing',1],['dropCharm',1],['autoHp',1],['autoMp',1],['mount',1],['pet',1],['bless',10],['manual',10],['efsun',10],['efsunAdd',10],['boxD',5],['bag',1],['revive',5],['soul',20],['scale',10]];

/* ---------- Görevler ---------- */
const QUESTS=[
  {t:'Kurt Avı',d:'Gri kurtlar köyün tarlalarına dadandı. Bambu Ormanı\'nda 8 tanesini avla.',type:'kill',key:'kurt',n:8,xp:300,gold:500,mats:{hp1:10,mp1:10}},
  {t:'Bilgenin Sınavı',d:'Güçlenmeden ormanın derinine gitme. 5. seviyeye ulaş.',type:'level',n:5,xp:400,gold:800,mats:{elxA:1}},
  {t:'Domuz Sürüsü',d:'Yaban domuzları bambu filizlerini kökünden söküyor. 10 tanesini durdur.',type:'kill',key:'domuz',n:10,xp:900,gold:1000,item:1},
  {t:'Demirci ile Tanış',d:'Usta Bora\'ya git ve herhangi bir eşyanı +2\'ye yükselt.',type:'upgrade',n:2,xp:1200,gold:1500,mats:{soul:2}},
  {t:'Lanetli Taşlar',d:'Gökten mor ışıklı taşlar düştü. Yanlarında canavarlar doğuyor. 2 tanesini parçala.',type:'stone',n:2,xp:2000,gold:2000,mats:{soul:3}},
  {t:'Bambu Ruhları',d:'Ormanın ruhları öfkeli. 12 Bambu Ruhu\'nu dinlendir.',type:'kill',key:'bambu',n:12,xp:3500,gold:2500,item:1},
  {t:'Ayı Mağarası',d:'Ormanın kenarındaki ayılar oduncuları kovaladı. 8 Orman Ayısı avla.',type:'kill',key:'ayi',n:8,xp:5000,gold:3000,mats:{hp2:10}},
  {t:'Sürünün Efendisi',d:'Kurtları yöneten beyaz yeleli dev kurt ormanın kuzeydoğusunda dolaşıyor. Onu yen.',type:'kill',key:'kurtlider',n:1,xp:8000,gold:6000,item:2,mats:{scale:1}},
  {t:'Yol Kesiciler',d:'Kızıl Tepeler\'de haydutlar kervanları soyuyor. 15 haydudu temizle.',type:'kill',key:'haydut',n:15,xp:12000,gold:6000},
  {t:'Taş Kalpler',d:'Kaya golemleri yolu kapatıyor. 12 tanesini parçala.',type:'kill',key:'golem',n:12,xp:16000,gold:7000,mats:{soul:4}},
  {t:'Kızıl Pençe',d:'Kızıl kaplanlar avcıları avlıyor. 12 tanesini durdur.',type:'kill',key:'kaplan',n:12,xp:21000,gold:8000,item:2},
  {t:'Taşları Sustur',d:'Taşlar çoğalıyor. 4 lanetli taşı daha parçala.',type:'stone',n:4,xp:26000,gold:9000,mats:{soul:6,bless:1}},
  {t:'Okçu Pususu',d:'Tepelerin sırtında okçular pusu kurdu. 15 Haydut Okçusu\'nu indir.',type:'kill',key:'okcu',n:15,xp:32000,gold:10000},
  {t:'Reisin Sonu',d:'Haydutların reisi tepelerin güneybatısında kamp kurdu. Onu indir.',type:'kill',key:'reis',n:1,xp:45000,gold:20000,item:2,mats:{scale:2}},
  {t:'Huzursuz Ruhlar',d:'Bataklıkta boğulanların ruhları uyandı. 20 hayaleti dinlendir.',type:'kill',key:'hayalet',n:20,xp:60000,gold:15000},
  {t:'Zehirli Su',d:'Zehirli kurbağalar suyu bozuyor. 18 tanesini temizle.',type:'kill',key:'kurbaga',n:18,xp:75000,gold:17000,mats:{hp2:20,mp2:20}},
  {t:'Gölgelerin Efendisi',d:'Gölge iblisleri bataklıktan köye doğru ilerliyor. 18 tanesini yok et.',type:'kill',key:'iblis',n:18,xp:95000,gold:20000,item:2},
  {t:'Cadının Laneti',d:'Taşları çağıran büyüyü Bataklık Cadısı yapıyor. Kuzeydoğudaki kulübesinde onu bul.',type:'kill',key:'cadi',n:1,xp:130000,gold:40000,item:3,mats:{scale:3}},
  {t:'Küllerin İçinden',d:'Kül Diyarı\'nda golemler lavdan doğuyor. 20 Kül Golemi\'ni parçala.',type:'kill',key:'kulgolem',n:20,xp:170000,gold:30000},
  {t:'Alev Dansı',d:'Alev ruhları dağın eteklerini yakıyor. 20 tanesini söndür.',type:'kill',key:'alev',n:20,xp:210000,gold:35000,mats:{soul:10}},
  {t:'Kara Şövalyeler',d:'Ejderin muhafızları kara zırhlar giyiyor. 20 Kara Şövalye\'yi yen.',type:'kill',key:'sovalye',n:20,xp:260000,gold:40000,item:3},
  {t:'Kara Kanatlar',d:'Bütün bunların kaynağı Kara Ejder. Kül Diyarı\'nın güneydoğu köşesinde onu bul ve vadiyi kurtar.',type:'kill',key:'ejder',n:1,xp:500000,gold:150000,item:3,mats:{scale:5,boxD:2}},
];
function dailyQuest(){const z=clamp(Math.ceil((P.lvl+1)/15),1,4);const r=(P.daily||0)%2;
  return r===0?{t:'Taş Bekçisi',d:'Vadi hâlâ taşlarla dolu. 3 Lanet Taşı parçala.',type:'stone',n:3,xp:Math.round(need(P.lvl)*.35),gold:3000+P.lvl*300,mats:{soul:4},rep:1}
    :{t:'Bölge Temizliği',d:`${ZONES[z].name}\'nda 30 canavar avla.`,type:'killzone',zone:z,n:30,xp:Math.round(need(P.lvl)*.4),gold:3000+P.lvl*300,mats:{hp2:10,mp2:10},rep:1};}
const getQuest=i=>i<QUESTS.length?QUESTS[i]:dailyQuest();
