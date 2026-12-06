import {markerById, canInteract, start, walkable, openRegion, MAP_REVISION} from './island-map.js?v=5789130d45d5';

export const HOUR=30_000, MIDNIGHT=16*HOUR, BEDTIME=14*HOUR, FAINT=MIDNIGHT+HOUR/2;
export const SAVE='willowbank.island.v1';
export const facings=['north','south','east','west','northeast','northwest','southeast','southwest'];
export const crops={
  wheat:{name:'Wheat',cost:2,price:2,ms:30_000,first:20_000},
  carrot:{name:'Carrot',cost:3,price:3,ms:45_000,first:28_000},
  strawberry:{name:'Strawberry',cost:5,price:5,ms:65_000},
  pumpkin:{name:'Pumpkin',cost:8,price:8,ms:90_000},
  seaBean:{name:'Sea bean',cost:6,price:6,ms:70_000,art:'island-sea-bean',seedArt:'island-sea-bean-seed'},
};
export const goods={
  sunnyfish:{name:'Sunnyfish',price:8},
  sandfish:{name:'Sandfish',price:6,art:'island-sandfish'},
  minnow:{name:'Minnow',price:5,art:'island-minnow'},
  goldfish:{name:'Goldfish',price:9,art:'island-goldfish'},
  pebblefish:{name:'Pebblefish',price:8},
  stripefin:{name:'Stripefin',price:12},
  tidefish:{name:'Tidepool fish',price:11,art:'island-tidefish'},
  shorecrab:{name:'Shore crab',price:13,art:'island-shore-crab'},
  berry:{name:'Wild berry',price:3,energy:20},
  bread:{name:'Bread',price:4,cost:5,energy:35},
};
for (const [id,crop] of Object.entries(crops)) {
  goods[id]={name:crop.name,price:crop.price,art:crop.art};
  goods[id+'Seed']={name:crop.name+' seeds',cost:crop.cost,art:crop.seedArt??id+'Seed'};
}
export const firstSaleFish=s=>!s.sold && Object.keys(s.bag).find(id=>
  ['sunnyfish','sandfish','minnow','goldfish','pebblefish','stripefin','tidefish','shorecrab'].includes(id));

export const cropRegion={wheat:0,carrot:0,strawberry:1,pumpkin:2,seaBean:3};
export const tools=['seed','can','rod','shears'];
export function newIsland() {
  return {version:1,mapRevision:MAP_REVISION,wake:true,player:{...start,facing:'south'},time:0,age:0,day:1,coins:0,energy:100,
    bag:{},seedsGiven:false,beds:{},grown:{},flags:{},catches:{},buckets:{},berries:{},
    sold:false,watered:false,harvested:false,breadDay:0,seed:'wheat',tools:[...tools],
    settings:{music:.26,effects:.48,reduced:false,assist:false}};
}
const nonnegative=n=>Number.isFinite(n)&&n>=0;
const integer=n=>Number.isSafeInteger(n)&&n>=0;
const record=(value,valid)=>!!value && typeof value==='object' && !Array.isArray(value) &&
  Object.entries(value).every(([key,entry])=>valid(key,entry));
export function readIsland(storage) {
  try {
    const s=JSON.parse(storage.getItem(SAVE));
    if (!s || s.version!==1 || !s.player || !integer(s.day) || s.day<1 || !nonnegative(s.age) ||
        !nonnegative(s.time) || s.time>FAINT || !integer(s.coins) || !nonnegative(s.energy) || s.energy>100 ||
        !['wake','sold','watered','harvested'].every(id=>typeof s[id]==='boolean') ||
        !record(s.bag,(id,n)=>Object.hasOwn(goods,id)&&integer(n)&&n>0&&n<=99) ||
        Object.keys(s.bag).length>12 || !record(s.flags,(id,v)=>markerById[id]?.type==='clear'&&v===true) ||
        (s.flags['shell-path']&&!s.flags['river-path']) || (s.flags['river-path']&&!s.flags['fern-path']) ||
        (s.flags['fern-path']&&!s.flags['first-brush']) ||
        !record(s.beds,(id,bed)=>markerById[id]?.type==='plot'&&bed&&Object.hasOwn(crops,bed.crop)&&
          (bed.ready===null || nonnegative(bed.start)&&nonnegative(bed.ready)&&bed.ready>bed.start)) ||
        !record(s.grown,(id,v)=>Object.hasOwn(crops,id)&&v===true) ||
        !record(s.catches,(id,n)=>markerById[id]?.type==='fish'&&integer(n)) ||
        !record(s.buckets,(id,item)=>markerById[id]?.catches?.includes(item)) ||
        !record(s.berries,(id,n)=>markerById[id]?.type==='berry'&&nonnegative(n)) ||
        !integer(s.breadDay) || !Object.hasOwn(crops,s.seed) ||
        !Array.isArray(s.tools) || s.tools.length!==tools.length || !tools.every(tool=>s.tools.includes(tool)) ||
        !s.settings || !['music','effects'].every(id=>nonnegative(s.settings[id])&&s.settings[id]<=1) ||
        !['reduced','assist'].every(id=>typeof s.settings[id]==='boolean')) return newIsland();
    if (typeof s.seedsGiven!=='boolean') s.seedsGiven=true;
    if (s.mapRevision!==MAP_REVISION || !walkable(s.player.x,s.player.y,s.flags) ||
        !facings.includes(s.player.facing)) s.player={...start,facing:'south'};
    s.mapRevision=MAP_REVISION;
    if (s.time>=FAINT) sleep(s,true);
    return s;
  } catch { return newIsland(); }
}
export const phase=(s,id)=>!s.beds[id]?'empty':s.beds[id].ready===null?'dry':s.age<s.beds[id].ready?'growing':'ready';
const amount=(s,id)=>s.bag[id]??0;
const space=(s,id,n=1)=>amount(s,id)+n<=99 && (amount(s,id)>0 || Object.keys(s.bag).length<12);
function change(s,id,n) {
  const total=amount(s,id)+n;
  if (total) s.bag[id]=total;
  else delete s.bag[id];
}
const ok=(message='',effect='confirm')=>({ok:true,message,effect});
const no=message=>({ok:false,message});
const full=()=>no('Bag full. Sell or eat something first.');
function spendEnergy(s,energy) {
  if (s.energy<energy) return false;
  s.energy-=energy;
  return true;
}
const tired=()=>no('Low energy. Eat a berry or some bread.');
export function sleep(s,fainted=false) {
  s.age+=24*HOUR-s.time;
  s.time=0;
  s.day++;
  s.energy=fainted?50:100;
  s.player={...start,facing:'south'};
  s.wake=true;
  return ok(fainted?'A fresh morning. You have half energy.':'A fresh morning!','quest');
}
export function tick(s,ms) {
  const before=s.time;
  s.time=Math.min(FAINT,before+ms);
  s.age+=s.time-before;
  if (s.time>=MIDNIGHT) {
    s.energy=Math.max(0,s.energy-100*(s.time-Math.max(MIDNIGHT,before))/(FAINT-MIDNIGHT));
    if (s.energy===0 || s.time>=FAINT) return sleep(s,true);
  }
  return null;
}
export function castAt(s,id) {
  const m=markerById[id];
  if (s.wake || s.time>=MIDNIGHT || m?.type!=='fish' || !canInteract(s.player,m,s.flags) ||
      s.buckets[id] || s.energy<3) return null;
  const first=['pond-fish','cove-fish'].includes(id) && !s.catches[id];
  const bite=s.age+(first?2000:1500+(s.catches[id]??0)*713%2001);
  return {target:id,started:s.age,bite,end:first||s.settings.assist?Infinity:bite+5000};
}
export function reel(s,cast) {
  if (!cast || s.wake || s.time>=MIDNIGHT) return no('It’s time to go home.');
  if (s.age<cast.bite) return no('Wait for the splash.');
  if (s.age>cast.end) return no('Cast again when you’re ready.');
  const m=markerById[cast.target];
  if (m?.type!=='fish' || !canInteract(s.player,m,s.flags) || s.buckets[m.id]) return no('Walk closer to the water.');
  if (!spendEnergy(s,3)) return tired();
  const index=s.catches[m.id]??0, item=m.catches[index%m.catches.length];
  s.catches[m.id]=index+1;
  if (space(s,item)) {
    change(s,item,1);
    return {...ok('Caught a '+goods[item].name.toLowerCase()+'!','reel'),item};
  }
  s.buckets[m.id]=item;
  return ok('Your catch is safe in the bucket.','reel');
}
export function interact(s,id,crop) {
  const m=markerById[id];
  if (s.wake || !m || !canInteract(s.player,m,s.flags)) return no('Walk a little closer.');
  if (m.type==='seeds') {
    if (s.time>=MIDNIGHT) return no('Head home to sleep.');
    const needsSeeds=!s.coins&&!Object.keys(s.beds).length&&!amount(s,'wheatSeed')&&!amount(s,'carrotSeed');
    if (s.seedsGiven&&!needsSeeds) return no('Mira has more seeds at the shop.');
    if (Object.keys(s.bag).length>10) return no('Make room for two seed packets.');
    s.seedsGiven=true;
    change(s,'wheatSeed',1);change(s,'carrotSeed',1);
    return ok('Wheat and carrot seeds!','collect');
  }
  if (m.type==='home') {
    if (s.time>=BEDTIME || s.energy===0) return sleep(s);
    const recoverable=!s.coins && !Object.keys(s.beds).length && !amount(s,'wheatSeed') && !amount(s,'carrotSeed');
    if (recoverable) {
      if (Object.keys(s.bag).length>10) return no('Make room for two seed packets.');
      change(s,'wheatSeed',1);
      change(s,'carrotSeed',1);
      return ok('Two fresh seed packets!','collect');
    }
    return no('Come back at dusk to sleep.');
  }
  if (s.time>=MIDNIGHT) return no('Head home to sleep.');
  if (m.type==='plot') {
    const current=phase(s,id);
    if (current==='empty') {
      const chosen=crop??m.crop??s.seed;
      if (!Object.hasOwn(crops,chosen) || !amount(s,chosen+'Seed')) return no('Choose seeds from your bag.');
      change(s,chosen+'Seed',-1);
      s.beds[id]={crop:chosen,ready:null};
      return ok('Planted '+crops[chosen].name.toLowerCase()+'.','plant');
    }
    const bed=s.beds[id];
    if (current==='dry') {
      if (!spendEnergy(s,1)) return tired();
      bed.start=s.age;
      bed.ready=s.age+(!s.grown[bed.crop]&&crops[bed.crop].first||crops[bed.crop].ms);
      s.grown[bed.crop]=true;
      s.watered=true;
      return ok('Watered. The leaves will grow while you explore.','water');
    }
    if (current==='growing') return no('The leaves are still growing.');
    if (!space(s,bed.crop,2)) return full();
    change(s,bed.crop,2);
    delete s.beds[id];
    s.harvested=true;
    return {...ok('+2 '+crops[bed.crop].name.toLowerCase(),'harvest'),crop:bed.crop};
  }
  if (m.type==='clear') {
    if (s.coins<m.cost) return no('You need '+(m.cost-s.coins)+' more coins.');
    if (!spendEnergy(s,8)) return tired();
    s.coins-=m.cost;
    s.flags[id]=true;
    return ok(m.name+' is ready to explore!','quest');
  }
  if (m.type==='berry') {
    if ((s.berries[id]??0)>s.age) return no('These berries are growing back.');
    if (!space(s,'berry')) return full();
    s.berries[id]=s.age+120_000;
    change(s,'berry',1);
    return ok('+1 wild berry','collect');
  }
  if (m.type==='fish' && s.buckets[id]) {
    const item=s.buckets[id];
    if (!space(s,item)) return full();
    change(s,item,1);
    delete s.buckets[id];
    return ok('Catch moved to your bag.','collect');
  }
  if (m.type==='discover') return ok(m.message,'quest');
  return no('Look around for something to do.');
}
export function releaseCatch(s,id) {
  const m=markerById[id];
  if (s.wake || s.time>=MIDNIGHT || m?.type!=='fish' || !s.buckets[id] ||
      !canInteract(s.player,m,s.flags)) return no('There is no catch to release here.');
  delete s.buckets[id];
  return ok('Back in the water.','splash');
}
export function trade(s,type,id,quantity=1) {
  if (s.wake || s.time>=MIDNIGHT || !canInteract(s.player,markerById['mira-shop'],s.flags)) return no('Visit Mira’s shop.');
  const item=Object.hasOwn(goods,id)?goods[id]:null;
  if (type==='bread') {
    if (s.energy>15 || amount(s,'berry') || amount(s,'bread') || s.breadDay===s.day) return no('Free bread is for tired visitors with no food.');
    if (!space(s,'bread')) return full();
    s.breadDay=s.day;
    change(s,'bread',1);
    return ok('Mira gave you a loaf of bread.','collect');
  }
  if (!item || ![1,amount(s,id)].includes(quantity) || quantity<1) return no('Choose an item.');
  if (type==='sell' && item.price && amount(s,id)>=quantity) {
    change(s,id,-quantity);
    s.coins+=item.price*quantity;
    s.sold=true;
    return ok('+'+item.price*quantity+' coins','coin');
  }
  if (type==='buy' && item.cost && quantity===1 &&
      (id==='bread'||cropRegion[id.slice(0,-4)]<=openRegion(s.flags))) {
    if (s.coins<item.cost) return no('You need '+(item.cost-s.coins)+' more coins.');
    if (!space(s,id)) return full();
    change(s,id,1);
    s.coins-=item.cost;
    return ok('Bought '+item.name.toLowerCase()+'.','coin');
  }
  return no('Choose an item.');
}
export function eat(s,id) {
  if (s.time>=MIDNIGHT || !Object.hasOwn(goods,id) || !goods[id].energy || !amount(s,id)) return no('Choose food from your bag.');
  if (s.energy===100) return no('Your energy is already full.');
  change(s,id,-1);
  s.energy=Math.min(100,s.energy+goods[id].energy);
  return ok('Energy restored.','eat');
}
