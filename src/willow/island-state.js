import {cabinStart,cabinDoor,cabinWalkable,inCabin} from './island-cabin.js?v=e8ea2ee6b74e';
import {nearTractor,tractorHome,tractorWalkable} from './island-tractor.js?v=e8ea2ee6b74e';
import {baitRecipes,offshore,boatWalkable,expeditionRequests,fishLength} from './island-expedition.js?v=e8ea2ee6b74e';
import {aimCast,closeToSchool} from './island-angling.js?v=e8ea2ee6b74e';
import {requestStatus,requests} from './island-requests.js?v=e8ea2ee6b74e';
import {TILE} from './content.js?v=e8ea2ee6b74e';
import {rainSoaks,rainStarts} from './island-weather.js?v=e8ea2ee6b74e';
import {islandMissions} from './island-missions.js?v=e8ea2ee6b74e';
import {markers,markerById,available,canInteract,start,walkable,openRegion,MAP_REVISION,fieldSites,farmCell,farmGround,tutorialFarmId,retiredPlots,overlapsLegacyPlot} from './island-map.js?v=e8ea2ee6b74e';

export const HOUR=30_000, MIDNIGHT=16*HOUR, BEDTIME=14*HOUR, FAINT=MIDNIGHT+HOUR/2;
export const SAVE='willowbank.island.v1';
export const facings=['north','south','east','west','northeast','northwest','southeast','southwest'];
export const crops={
  wheat:{name:'Wheat',cost:2,price:2,ms:30_000,first:20_000},
  carrot:{name:'Carrot',cost:3,price:3,ms:45_000,first:28_000},
  strawberry:{name:'Strawberry',cost:5,price:5,ms:65_000},
  pumpkin:{name:'Pumpkin',cost:8,price:8,ms:90_000},
  seaBean:{name:'Sea bean',cost:6,price:6,ms:70_000,art:'island-cel-sea-bean'},
};
export const goods={
  sunnyfish:{name:'Sunnyfish',price:8,art:'island-catch-sunnyfish'},
  sandfish:{name:'Sandfish',price:6,art:'island-catch-sandfish'},
  minnow:{name:'Minnow',price:5,art:'island-catch-minnow'},
  goldfish:{name:'Goldfish',price:9,art:'island-catch-goldfish'},
  pebblefish:{name:'Pebblefish',price:8,art:'island-catch-pebblefish'},
  stripefin:{name:'Stripefin',price:12,art:'island-catch-stripefin'},
  tidefish:{name:'Tidepool fish',price:11,art:'island-catch-tidefish'},
  shorecrab:{name:'Shore crab',price:13,art:'island-catch-shorecrab'},
  moonfin:{name:'Moonfin',price:15,art:'island-catch-moonfin'},
  lanternray:{name:'Lantern ray',price:20,art:'island-catch-lanternray'},
  shell:{name:'Seashell',price:3,art:'island-shore-shells'},
  wood:{name:'Logs',price:3,art:'island-wood-stack'},
  berry:{name:'Wild berry',price:3,art:'island-cel-berry',energy:20},
  bread:{name:'Bread',price:4,art:'island-cel-bread',cost:5,energy:35},
};
for (const [id,bait] of Object.entries(baitRecipes)) goods[id]={name:bait.name,art:'island-expedition-bait'};
export const isFish=id=>goods[id]?.art?.startsWith('island-catch-')===true;
for (const [id,crop] of Object.entries(crops)) {
  goods[id]={name:crop.name,price:crop.price,art:crop.art??'island-cel-'+id};
  goods[id+'Seed']={name:crop.name+' seeds',cost:crop.cost,art:'island-cel-seed'};
}
export const firstSaleFish=s=>!s.sold && Object.keys(s.bag).find(isFish);

export const cabinRewards={
  flowerbox:{name:'Flower box',fish:'goldfish',art:'island-cove-flowerbox'},
  chime:{name:'Shell chime',fish:'tidefish',art:'island-cove-chime'},
};
export const boatPrice=20;
export const soundscapes={island:'By location',music:'Soft music',shore:'Shore sounds'};
export function activityVisible(s,m) {
  return (!retiredPlots.has(m.id)||s.legacyFarm[m.id])&&
    (!m.afterSale||s.sold) && (!m.boat||s.boat) && !(m.type==='shell'&&s.shells[m.id]);
}
export function fishingPoint(marker,depth) {
  return (depth==='deep'?marker.deep.float:marker.float).map(n=>(n+.5)*TILE);
}

export const cropRegion={wheat:0,carrot:0,strawberry:1,pumpkin:2,seaBean:3};
export const tools=['seed','can','rod','axe','hoe','shears'];
export function newIsland() {
  return {version:1,mapRevision:MAP_REVISION,wake:true,indoors:false,room:{...cabinStart},chest:{},napDay:0,windowOpen:true,tractor:{...tractorHome},player:{...start,facing:'south'},time:0,age:0,day:1,coins:0,energy:100,
    bag:{},seedsGiven:false,beds:{},fields:{},farm:{},wetSoil:{},groundCleared:{},grown:{},flags:{},catches:{},buckets:{},berries:{},deepCatches:{},decor:{},basket:null,boat:false,request:0,fieldCatches:{},records:{},gear:{},bait:null,afloat:false,expedition:0,boatName:'Sea Daisy',treeCuts:{},logDrops:{},taught:{},shells:{},
    sold:false,watered:false,harvested:false,farmLessonDone:false,lessonPlot:null,legacyFarm:{},harvestedCrops:{},missionClaims:{},breadDay:0,seed:'wheat',tools:[...tools],
    settings:{music:.26,effects:.48,reduced:false,assist:false,soundscape:'island',sellDrift:false}};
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
        Object.keys(s.bag).length>12 || !record(s.flags,(id,v)=>(id==='first-brush'||markerById[id]?.type==='clear')&&v===true) ||
        (s.flags['shell-path']&&!s.flags['river-path']) || (s.flags['river-path']&&!s.flags['fern-path']) ||
        (s.flags['fern-path']&&!s.flags['first-brush']) ||
        !record(s.beds,(id,bed)=>(markerById[id]?.type==='plot'||farmCell(id))&&bed&&Object.hasOwn(crops,bed.crop)&&
          (bed.ready===null || nonnegative(bed.start)&&nonnegative(bed.ready)&&bed.ready>bed.start)) ||
        !record(s.grown,(id,v)=>Object.hasOwn(crops,id)&&v===true) ||
        !record(s.catches,(id,n)=>markerById[id]?.type==='fish'&&integer(n)) ||
        (s.request!==undefined && (!integer(s.request)||s.request>requests.length)) ||
        !record(s.fieldCatches??{},(id,items)=>markerById[id]?.type==='fish'&&record(items,(fish,v)=>v===true&&
          (markerById[id].catches.includes(fish)||markerById[id].deep.catches.includes(fish)))) ||
        !record(s.buckets,(id,item)=>markerById[id]?.catches?.includes(item)||markerById[id]?.deep?.catches.includes(item)) ||
        !record(s.deepCatches??{},(id,n)=>!!markerById[id]?.deep&&integer(n)) ||
        !record(s.decor??{},(id,v)=>Object.hasOwn(cabinRewards,id)&&v===true) ||
        (s.basket!=null && (!s.sold || !nonnegative(s.basket))) ||
        (s.boat!==undefined && (typeof s.boat!=='boolean' || s.boat&&!s.flags['shell-path'])) ||
        !record(s.berries,(id,n)=>markerById[id]?.type==='berry'&&nonnegative(n)) ||
        !integer(s.breadDay) || !Object.hasOwn(crops,s.seed) ||
        !Array.isArray(s.tools) || s.tools.length<4 || s.tools.length>tools.length ||
        new Set(s.tools).size!==s.tools.length ||
        !s.tools.every(tool=>tools.includes(tool)) ||
        !s.settings || !['music','effects'].every(id=>nonnegative(s.settings[id])&&s.settings[id]<=1) ||
        !['reduced','assist'].every(id=>typeof s.settings[id]==='boolean')) return newIsland();
    if (!record(s.shells,(id,v)=>markerById[id]?.type==='shell'&&v===true)) s.shells={};
    if (!record(s.taught,(id,v)=>['reel','park','axe','hoe','shears'].includes(id)&&v===true)) s.taught={};
    if (typeof s.farmLessonDone!=='boolean') {
      s.farmLessonDone=s.seedsGiven||s.watered||s.sold;
      if (s.tools.includes('shears')&&!s.tools.includes('axe')) s.tools=s.tools.map(tool=>tool==='shears'?'axe':tool);
    }
    if (s.tools.length<tools.length) s.tools=[...new Set([...s.tools,'hoe','shears',...tools])];
    if (!record(s.treeCuts,(id,n)=>/^\d{1,5},\d{1,5}$/.test(id)&&[1,2,3].includes(n))) s.treeCuts={};
    if (!record(s.logDrops,(id,n)=>s.treeCuts[id]===3&&n===2)) s.logDrops={};
    if (!record(s.groundCleared,(id,v)=>/^\d{1,5},\d{1,5}$/.test(id)&&v===true)) s.groundCleared={};
    if (!record(s.wetSoil,(id,v)=>(markerById[id]?.type==='plot'||farmCell(id))&&v===true)) s.wetSoil={};
    if (s.fields===undefined && s.flags['first-brush']) s.fields={'extra-bed':true,'far-field':true};
    if (!record(s.fields,(id,v)=>Object.hasOwn(fieldSites,id)&&v===true)) s.fields={};
    if (!record(s.farm,(id,v)=>!!farmCell(id)&&['cleared','tilled'].includes(v))) s.farm={};
    if (s.lessonPlot===undefined) s.lessonPlot=s.farm[tutorialFarmId]?tutorialFarmId:null;
    if (!farmCell(s.lessonPlot)||!s.farm[s.lessonPlot]) s.lessonPlot=null;
    if (!record(s.legacyFarm,(id,v)=>retiredPlots.has(id)&&v===true)) s.legacyFarm={};
    for (const id of retiredPlots) if (s.beds[id]) s.legacyFarm[id]=true;
    if (!record(s.harvestedCrops,(id,v)=>Object.hasOwn(crops,id)&&v===true)) {
      s.harvestedCrops=Object.fromEntries(Object.keys(crops).filter(id=>s.bag[id]||s.chest?.[id]).map(id=>[id,true]));
    }
    if (!record(s.missionClaims,(id,v)=>islandMissions.some(m=>m.id===id)&&v===true)) s.missionClaims={};
    for (const id of Object.keys(s.beds)) if (farmCell(id)) s.farm[id]='tilled';
    for (const id of Object.keys(s.beds)) if (fieldSites[id]) s.fields[id]=true;
    if (s.fields['extra-bed']) s.flags['first-brush']=true;
    s.indoors=s.indoors===true;
    if (!s.room||!cabinWalkable(s.room.x,s.room.y)||!facings.includes(s.room.facing)) s.room={...cabinStart};
    if (!record(s.chest,(id,n)=>Object.hasOwn(goods,id)&&integer(n)&&n>0&&n<=99) ||
        Object.keys(s.chest).length>24) s.chest={};
    if (!integer(s.napDay)||s.napDay>s.day) s.napDay=0;
    s.windowOpen=s.windowOpen!==false;
    s.settings.sellDrift=s.settings.sellDrift===true;
    if (!Object.hasOwn(soundscapes,s.settings.soundscape)) s.settings.soundscape='island';
    s.deepCatches??={};s.decor??={};s.basket??=null;s.boat??=false;s.request??=0;s.fieldCatches??={};
    if (!record(s.records,(id,n)=>isFish(id)&&integer(n)&&n>=9&&n<=40)) s.records={};
    if (!record(s.gear,(id,v)=>['rod','line','rig','pennant'].includes(id)&&v===true)) s.gear={};
    if (!Object.hasOwn(baitRecipes,s.bait)||!s.bag[s.bait]) s.bait=null;
    if (!integer(s.expedition)||s.expedition>expeditionRequests.length) s.expedition=0;
    s.boatName=typeof s.boatName==='string'?s.boatName.trim().slice(0,18)||'Sea Daisy':'Sea Daisy';
    s.afloat=s.afloat===true&&s.boat&&s.gear.rig&&!inCabin(s);
    if (typeof s.seedsGiven!=='boolean') s.seedsGiven=true;
    syncFarmLesson(s);
    const validPosition=s.afloat?boatWalkable(s.player.x,s.player.y):walkable(s.player.x,s.player.y,s.flags);
    if (s.mapRevision!==MAP_REVISION || !validPosition || !facings.includes(s.player.facing)) {
      s.player=s.afloat?{...offshore}:{...start,facing:'south'};
    }
    s.mapRevision=MAP_REVISION;
    if (!s.tractor || !facings.includes(s.tractor.facing) || !tractorWalkable(s.tractor.x,s.tractor.y,s.flags)) {
      s.tractor={...tractorHome};
    } else {
      s.tractor.riding=s.tractor.riding===true&&!inCabin(s)&&tractorWalkable(s.player.x,s.player.y,s.flags);
    }
    if (s.time>=FAINT) sleep(s,true);
    else if (rainSoaks(s.day,s.time)) waterFromRain(s,s.age);
    return s;
  } catch { return newIsland(); }
}
export const phase=(s,id)=>!s.beds[id]?'empty':s.beds[id].ready===null?'dry':s.age<s.beds[id].ready?'growing':'ready';
export function fieldWork(s,id) {
  const tree=fieldSites[id];
  if (!tree||s.fields[id]) return null;
  return s.treeCuts[tree.key]===3?'grass':'tree';
}
export function needsGrassClear(s,cell,hasCover=false) {
  return !s.farm[cell.id]&&(cell.wild||hasCover||
    ((!s.lessonPlot||s.lessonPlot===cell.id)&&farmLesson(s,cell.id)==='grass'));
}
export function hoeAction(s,cell,hasCover=false) {
  if (s.farm[cell.id]==='tilled') return s.beds[cell.id]?null:'Flatten bed';
  return needsGrassClear(s,cell,hasCover)?'Clear grass':'Till soil';
}
export function farmLesson(s,id=s.lessonPlot) {
  if (!s.seedsGiven||s.farmLessonDone) return null;
  if (!id||!s.farm[id]) return 'grass';
  if (s.farm[id]!=='tilled') return 'till';
  return s.beds[id]?.ready===null?'water':'sow';
}
export function syncFarmLesson(s) {
  if (!farmLesson(s)) return;
  if (s.watered) { s.farmLessonDone=true;return; }
  const dry=Object.keys(s.beds).find(id=>s.beds[id].ready===null&&s.farm[id]==='tilled');
  if (dry) s.lessonPlot=dry;
  else if (s.lessonPlot&&s.farm[s.lessonPlot]!=='tilled') {
    s.lessonPlot=Object.keys(s.farm).find(id=>s.farm[id]==='tilled')??s.lessonPlot;
  }
}
export function workFarm(s,id,blocked=false,{expected,tool='hoe',hasCover=false}={}) {
  const cell=farmCell(id);
  if (inCabin(s)||s.afloat||s.tractor.riding||s.time>=MIDNIGHT||!farmGround(cell,s.flags)||
      !canInteract(s.player,cell,s.flags)||overlapsLegacyPlot(cell,s.legacyFarm)) return no('Step closer to open farm ground.');
  const action=hoeAction(s,cell,hasCover);
  if (!action) return no('A crop is growing here.');
  if (expected && action!==expected) return no('Choose a different square.');
  if (tool!==(action==='Clear grass'?'shears':'hoe')) return no(action==='Clear grass'?'Cut the grass with shears first.':'Use the hoe to till.');
  if (blocked) return no('Clear the tree or choose another square.');
  if (action==='Flatten bed') {
    s.farm[id]='cleared';
    delete s.wetSoil[id];
    return ok('Bed flattened.','till');
  }
  if (!spendEnergy(s,1)) return tired();
  if (farmLesson(s)&&!s.beds[s.lessonPlot]) s.lessonPlot=id;
  s.farm[id]=action==='Clear grass'?'cleared':'tilled';
  if (s.farm[id]==='tilled'&&(id!==s.lessonPlot||s.farmLessonDone)&&rainSoaks(s.day,s.time)) s.wetSoil[id]=true;
  return action==='Clear grass'?ok('Grass cleared. Till the soil next.','clear'):ok('Ready to sow.','till');
}
export function clearFarmGround(s,id,obstruction) {
  const cell=farmCell(id);
  if (!cell||!['rock','stump'].includes(obstruction?.kind)||inCabin(s)||s.afloat||s.tractor.riding||
      s.time>=MIDNIGHT||!farmGround(cell,s.flags)||!canInteract(s.player,cell,s.flags)||
      s.groundCleared[obstruction.key]||Math.abs(obstruction.x-cell.x)>=43||
      Math.abs(obstruction.y-cell.y)>=37) return no('Choose a nearby stone or stump.');
  if (!spendEnergy(s,1)) return tired();
  s.groundCleared[obstruction.key]=true;
  return ok(obstruction.kind==='rock'?'Stone moved.':'Stump cleared.','collect');
}
export function plotAction(s,id,tool) {
  const work=fieldWork(s,id);
  if (work) return tool==='can'?null:work==='tree'?'chop':'clear';
  const current=phase(s,id);
  if (tool==='can') return current==='dry'||current==='empty'&&!s.wetSoil[id]?'water':null;
  if (current==='empty') return 'plant';
  return {dry:'water',growing:null,ready:'harvest'}[current];
}
const amount=(s,id)=>s.bag[id]??0;
export function bedSeed(s,bed,manual=false) {
  const preferred=manual?s.seed:bed.crop??s.seed;
  return [preferred,bed.crop,s.seed,...Object.keys(crops)].find(id=>id&&amount(s,id+'Seed'))??preferred;
}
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
export function claimIslandMission(s,id) {
  const mission=islandMissions.find(m=>m.id===id);
  if (!mission||s.wake||s.missionClaims[id]||mission.progress(s)<mission.goal) return no('Finish the mission to claim its reward.');
  s.missionClaims[id]=true;
  s.coins+=mission.coins;
  return ok('Mission reward · +'+mission.coins+' coins','coin');
}
export function sleep(s,fainted=false) {
  if (s.tractor?.riding) s.tractor={...tractorHome};
  s.age+=24*HOUR-s.time;
  s.time=0;
  s.day++;
  s.energy=fainted?50:100;
  s.wetSoil={};
  s.player={...start,facing:'south'};
  s.wake=true;
  s.indoors=false;
  s.afloat=false;
  s.room={...cabinStart};
  return ok(fainted?'A fresh morning. You have half energy.':'A fresh morning!','quest');
}
export function returnToBed(s) {
  if (s.wake || s.energy>0&&s.time<BEDTIME) return no('Come back at dusk to sleep.');
  return sleep(s);
}
export function toggleTractor(s,canStep=walkable) {
  if (inCabin(s) || s.afloat) return no('The tractor is on the island.');
  if (s.tractor.riding) {
    const {x,y}=s.player;
    const exit=[[-32,0],[32,0],[0,26],[0,-26]].find(([dx,dy])=>
      [.25,.5,.75,1].every(step=>canStep(x+dx*step,y+dy*step,s.flags)));
    if (!exit) return no('Drive to a clear spot to hop off.');
    s.tractor={...s.player,riding:false};
    s.player={...s.player,x:x+exit[0],y:y+exit[1]};
    return ok('Tractor parked.','confirm');
  }
  if (!nearTractor(s.player,s.tractor,s.flags)) return no('Walk a little closer to the tractor.');
  const {x,y,facing}=s.tractor;
  s.player={x,y,facing};
  s.tractor.riding=true;
  return ok('Use the same controls to drive.','quest');
}
export function enterCabin(s) {
  if (s.tractor?.riding) toggleTractor(s);
  s.indoors=true;
  s.room={...cabinDoor};
}
export function restInCabin(s) {
  if (!inCabin(s)||s.wake) return no('Go to your bed to rest.');
  if (s.time>=BEDTIME || s.energy===0) return returnToBed(s);
  if (s.energy>=100 || s.napDay===s.day) return no('Come back at dusk to sleep.');
  s.napDay=s.day;
  const rest=Math.min(HOUR,BEDTIME-s.time);
  tick(s,rest);
  const gained=Math.min(25,100-s.energy);
  s.energy+=gained;
  return ok('Rested. +'+Math.round(gained)+' energy.','quest');
}
export function canRecoverSeeds(s) {
  return s.coins<crops.wheat.cost&&!Object.keys(s.beds).length&&['wheatSeed','carrotSeed'].every(id=>!s.bag[id]&&!s.chest?.[id]);
}
export function recoverSeeds(s) {
  if (!canRecoverSeeds(s)) return no('Mira has more seed packets.');
  if (Object.keys(s.bag).length>10) return no('Make room for two seed packets.');
  change(s,'wheatSeed',1);change(s,'carrotSeed',1);
  return ok('Two fresh seed packets!','collect');
}
export function moveChestStack(s,id,toChest) {
  if (!inCabin(s)||s.wake || !Object.hasOwn(goods,id)) return no('Open the cabin chest.');
  const source=toChest?s.bag:s.chest, destination=toChest?s.chest:s.bag;
  if (!source[id]) return no('That stack is empty.');
  if (!destination[id] && Object.keys(destination).length>=(toChest?24:12)) return no(toChest?'Chest full.':'Bag full.');
  const moved=Math.min(source[id],99-(destination[id]??0));
  if (!moved) return no('That stack is full.');
  destination[id]=(destination[id]??0)+moved;
  source[id]-=moved;
  if (source[id]===0) delete source[id];
  return ok(toChest?'Put away '+goods[id].name+'.':'Packed '+goods[id].name+'.','collect');
}

export function tick(s,ms) {
  const before=s.time;
  s.time=Math.min(FAINT,before+ms);
  s.age+=s.time-before;
  const soaking=rainStarts(s.day);
  if (before<soaking&&s.time>=soaking) waterFromRain(s,s.age-(s.time-soaking));
  if (s.time>=MIDNIGHT) {
    s.energy=Math.max(0,s.energy-100*(s.time-Math.max(MIDNIGHT,before))/(FAINT-MIDNIGHT));
    if (s.energy===0 || s.time>=FAINT) return sleep(s,true);
  }
  return null;
}
export function castAt(s,id,depth='shallow') {
  const m=markerById[id];
  if (s.wake || s.time>=MIDNIGHT || m?.type!=='fish' || !canInteract(s.player,m,s.flags) ||
      s.buckets[id] || s.energy<3 || (depth!=='shallow' && (depth!=='deep'||!s.sold||!m.deep))) return null;
  const first=depth==='shallow' && ['pond-fish','cove-fish'].includes(id) && !s.catches[id];
  const wait=first?2000:1500+(s.catches[id]??0)*713%2001;
  const bite=s.age+wait+(depth==='deep'?900:0);
  return {target:id,depth,started:s.age,bite,end:first||s.settings.assist?Infinity:bite+5000};
}
export function castFromShore(s,aim,{timed=false}={}) {
  if (!aim || s.tractor?.riding || s.wake || s.time>=MIDNIGHT || s.energy<3) return null;
  const [x,y]=aim.point;
  const spot=aimCast(s,{x,y});
  if (!spot || s.buckets[spot.target]) return null;
  const m=markerById[spot.target];
  const deep=spot.depth==='deep';
  const counts=(deep?s.deepCatches:s.catches)[m.id]??0;
  const bait=s.request>0&&s.bag[s.bait]?s.bait:null;
  const school=(deep?m.deep.catches:m.catches).filter(id=>id!=='lanternray'||bait==='glowBait');
  const favorites=bait?school.filter(id=>baitRecipes[bait].attracts.includes(id)):[];
  const lure=s.request>=2 && deep && m.id==='river-fish';
  const inSchool=timed&&closeToSchool(spot,m,s.age);
  const crab=spot.target==='shell-fish' && inSchool;
  const item=crab?'shorecrab':bait==='glowBait'&&deep&&s.afloat?'lanternray':lure?'stripefin':
    (favorites.length?favorites[counts%favorites.length]:school[counts%school.length]);
  const wait=timed&&s.sold?(inSchool?5650:8950):2350;
  const bite=s.age+wait+(counts*703%1800)+(deep?670:0)-(lure||favorites.length?630:0);
  return {...spot,item,bait,started:s.age,bite,end:!s.sold||s.settings.assist?Infinity:bite+6500};
}
export function reel(s,cast,{sell=false}={}) {
  if (!cast || cast.landed || s.wake || s.time>=MIDNIGHT) return no('It’s time to go home.');
  if (s.age<cast.bite) return no('Wait for the splash.');
  if (cast.point ? !(cast.fight?.progress>=1) : s.age>cast.end) return no('Cast again when you’re ready.');
  const m=markerById[cast.target];
  const inReach=cast.point?aimCast(s,{x:cast.point[0],y:cast.point[1]})?.target===cast.target:
    m&&canInteract(s.player,m,s.flags);
  if (m?.type!=='fish' || !inReach || s.buckets[m.id]) return no('Walk closer to the water.');
  const deep=cast.depth==='deep';
  if (deep && (!s.sold || !m.deep)) return no('Sell a catch to learn about deeper water.');
  if (!spendEnergy(s,3)) return tired();
  cast.landed=true;
  const school=deep?m.deep.catches:m.catches;
  const counts=deep?s.deepCatches:s.catches;
  const index=counts[m.id]??0, item=cast.item??school[index%school.length];
  counts[m.id]=index+1;
  (s.fieldCatches[m.id]??={})[item]=true;
  if (cast.bait&&amount(s,cast.bait)) {
    change(s,cast.bait,-1);
    if (!s.bag[cast.bait]) s.bait=null;
  }
  const length=fishLength(item,index,deep), best=s.records[item]??0;
  s.records[item]=Math.max(best,length);
  if (s.sold && best && length>best) s.coins+=2;
  if (sell && s.sold) {
    s.coins+=goods[item].price;
    return {...ok('Sold '+goods[item].name+' · +'+goods[item].price+' coins','reel'),item,
      origin:cast.landing??cast.point??fishingPoint(m,cast.depth)};
  }
  if (space(s,item)) {
    change(s,item,1);
    return {...ok('Caught a '+goods[item].name.toLowerCase()+(s.sold?' · '+length+' cm'+(best&&length>best?' · New best!':''):'!'),'reel'),item,origin:cast.landing??cast.point??fishingPoint(m,cast.depth)};
  }
  s.buckets[m.id]=item;
  return ok('Your catch is safe in the bucket.','reel');
}
const atTarget=(s,m)=>m?.id==='offshore-fish'?s.afloat:canInteract(s.player,m,s.flags);
export function chopTree(s,tree) {
  if (!tree || inCabin(s) || s.afloat || s.tractor.riding || s.time>=MIDNIGHT ||
      Math.hypot(tree.x-s.player.x,tree.y-s.player.y)>65 || tree.region>openRegion(s.flags)) return no('Walk up to a tree.');
  if (tree.field&&(!fieldWork(s,tree.field)||!available(markerById[tree.field],s.flags))) return no('That field is unavailable.');
  const key=tree.key, cuts=s.treeCuts[key]??0;
  if (cuts>=3) return no('The tree is already cut.');
  if (!spendEnergy(s,2)) return tired();
  s.treeCuts[key]=cuts+1;
  if (cuts===2) {
    if (space(s,'wood',2)) change(s,'wood',2);
    else {
      s.logDrops[key]=2;
      return ok('Logs left beside the stump.','chop');
    }
  }
  return ok(cuts===2?tree.field?'Clear the tall grass next. · +2 logs':'+2 logs':'','chop');
}
export function collectLogs(s,tree) {
  const count=s.logDrops[tree.key];
  if (!count||inCabin(s)||s.afloat||s.tractor.riding||s.time>=MIDNIGHT||tree.region>openRegion(s.flags)||
      Math.hypot(tree.x-s.player.x,tree.y-s.player.y)>63) return no('Walk closer to the logs.');
  if (!space(s,'wood',count)) return full();
  change(s,'wood',count);
  delete s.logDrops[tree.key];
  return ok('+2 logs','collect');
}
function startGrowth(s,bed,age=s.age,id) {
  bed.start=age;
  const {first,ms}=crops[bed.crop];
  const lesson=!!farmLesson(s)&&s.farm[id]==='tilled';
  bed.ready=age+(lesson?35_000:!s.grown[bed.crop]&&first||ms);
  if (lesson) {
    s.lessonPlot=id;
    s.farmLessonDone=true;
  }
  s.grown[bed.crop]=true;
  s.watered=true;
}
function waterFromRain(s,age) {
  const ready=[
    ...markers.filter(m=>m.type==='plot'&&activityVisible(s,m)&&available(m,s.flags)&&!fieldWork(s,m.id)).map(m=>m.id),
    ...Object.keys(s.farm).filter(id=>s.farm[id]==='tilled'&&farmGround(farmCell(id),s.flags)),
  ];
  for (const id of ready) {
    if (id===s.lessonPlot&&!s.farmLessonDone) continue;
    const bed=s.beds[id];
    if (!bed) s.wetSoil[id]=true;
    else if (bed.ready===null) startGrowth(s,bed,age,id);
  }
}
export function interact(s,id,crop,expected) {
  const m=markerById[id]??(s.farm[id]==='tilled'?farmCell(id):null);
  if (s.wake || !m || !activityVisible(s,m) || !atTarget(s,m)) return no('Walk a little closer.');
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
    if (canRecoverSeeds(s)) return recoverSeeds(s);
    return no('Come back at dusk to sleep.');
  }
  if (s.time>=MIDNIGHT) return no('Head home to sleep.');
  if (m.type==='basket') {
    if (s.basket===null) {
      s.basket=s.age+2*HOUR;
      return ok('Basket set. Come back in two island hours.','splash');
    }
    if (s.age<s.basket) return no('Leave the basket a little longer.');
    if (!space(s,'sandfish')) return full();
    change(s,'sandfish',1);
    s.basket=null;
    return {...ok('A sandfish drifted into your basket!','collect'),item:'sandfish'};
  }
  if (m.type==='boat') {
    const {x,y}=markerById[m.destination];
    s.player={x,y,facing:'south'};
    return {...ok(m.destination==='shell-boat'?'Welcome to Shell Beach!':'Back at Starter Cove.','splash'),travel:true};
  }
  if (m.type==='plot') {
    if (inCabin(s)||s.afloat||s.tractor.riding) return no('Stand beside the bed.');
    const work=fieldWork(s,id);
    const action=plotAction(s,id,expected==='water'?'can':undefined);
    if (expected&&expected!==action) return no('That bed has changed.');
    if (work==='tree') return chopTree(s,fieldSites[id]);
    if (work==='grass') {
      if (s.tractor.riding) return no('Hop off the tractor to clear the grass.');
      if (!spendEnergy(s,2)) return tired();
      s.fields[id]=true;
      if (id==='extra-bed') s.flags['first-brush']=true;
      if (rainSoaks(s.day,s.time)) s.wetSoil[id]=true;
      return ok('Field ready to plant!','clear');
    }
    const current=phase(s,id);
    if (current==='empty') {
      if (action==='water') {
        if (!spendEnergy(s,1)) return tired();
        s.wetSoil[id]=true;
        return ok('Soil watered.','water');
      }
      const chosen=crop??bedSeed(s,m);
      if (!Object.hasOwn(crops,chosen) || !amount(s,chosen+'Seed')) return no('Choose seeds from your bag.');
      change(s,chosen+'Seed',-1);
      s.beds[id]={crop:chosen,ready:null};
      if (farmLesson(s)&&s.farm[id]==='tilled') s.lessonPlot=id;
      if (s.wetSoil[id]||(id!==s.lessonPlot||s.farmLessonDone)&&rainSoaks(s.day,s.time)) {
        startGrowth(s,s.beds[id],s.age,id);
        delete s.wetSoil[id];
      }
      return ok('Planted '+crops[chosen].name.toLowerCase()+'.','plant');
    }
    const bed=s.beds[id];
    if (current==='dry') {
      if (!spendEnergy(s,1)) return tired();
      startGrowth(s,bed,s.age,id);
      return ok('Watered!','water');
    }
    if (current==='growing') return no('The leaves are still growing.');
    if (!space(s,bed.crop,2)) return full();
    change(s,bed.crop,2);
    delete s.beds[id];
    if (rainSoaks(s.day,s.time)) s.wetSoil[id]=true;
    s.harvested=true;
    s.harvestedCrops[bed.crop]=true;
    return {...ok('+2 '+crops[bed.crop].name.toLowerCase(),'harvest'),crop:bed.crop};
  }
  if (m.type==='clear') {
    if (s.coins<m.cost) return no('You need '+(m.cost-s.coins)+' more coins.');
    if (!spendEnergy(s,8)) return tired();
    s.coins-=m.cost;
    s.flags[id]=true;
    return ok(m.name+' is ready to explore!','quest');
  }
  if (m.type==='shell') {
    if (!space(s,'shell')) return full();
    change(s,'shell',1);
    s.shells[m.id]=true;
    return ok('+1 seashell','collect');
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
      !atTarget(s,m)) return no('There is no catch to release here.');
  delete s.buckets[id];
  return ok('Back in the water.','splash');
}
export function makeBait(s,id) {
  const recipe=baitRecipes[id];
  if (!recipe || s.request<1 || s.wake || s.time>=MIDNIGHT ||
      (!canInteract(s.player,markerById['mira-shop'],s.flags)&&!canInteract(s.player,markerById.nori,s.flags))) return no('Visit the workbench.');
  if (!amount(s,recipe.crop)) return no('Bring '+goods[recipe.crop].name+' to make this bait.');
  if (amount(s,id)>96 || !space(s,id,3)&&amount(s,recipe.crop)!==1) return full();
  change(s,recipe.crop,-1);change(s,id,3);
  s.bait=id;
  return ok('Made and packed 3 '+recipe.name.toLowerCase()+'.','collect');
}
export function dockUpgrade(s,id) {
  if (s.wake || s.time>=MIDNIGHT || !canInteract(s.player,markerById.nori,s.flags) || s.gear[id]) return no('Visit Nori’s dock.');
  const prices={rod:38,line:25,rig:30};
  const price=prices[id];
  if (!price || (id==='rig'&&!s.boat)) return no('You need a beach boat first.');
  if (s.coins<price) return no('You need '+(price-s.coins)+' more coins.');
  s.coins-=price;s.gear[id]=true;
  return ok(id==='rig'?'Moonwater is open. Sail from Shell Beach.':'Fishing gear fitted.','quest');
}
export function sailExpedition(s) {
  if (s.afloat) {
    const {x,y}=markerById['shell-boat'];
    s.player={x,y,facing:'south'};
    s.afloat=false;
    return {...ok('Back at Shell Beach.','splash'),travel:true};
  }
  if (!s.boat || !s.gear.rig || s.wake || s.time>=MIDNIGHT ||
      !canInteract(s.player,markerById['shell-boat'],s.flags)) return no('Board at Shell Beach.');
  s.afloat=true;
  s.player={...offshore};
  return {...ok('Welcome to Moonwater. Cast from the boat.','splash'),travel:true};
}

export function turnInExpedition(s) {
  if (s.wake || s.time>=MIDNIGHT || !canInteract(s.player,markerById.nori,s.flags)) return no('Visit Nori’s dock.');
  const task=expeditionRequests[s.expedition];
  if (!task || !s.fieldCatches['offshore-fish']?.[task.fish] || !amount(s,task.fish)) return no('Bring the fish from Moonwater.');
  change(s,task.fish,-1);
  s.coins+=task.coins;s.expedition++;
  if (s.expedition===expeditionRequests.length) s.gear.pennant=true;
  return ok(s.gear.pennant?'Your boat has a new star pennant!':'Nori added the Moonfin to the dock mural.','quest');
}

export function completeRequest(s) {
  if (s.wake || s.time>=MIDNIGHT || !canInteract(s.player,markerById['mira-shop'],s.flags)) return no('Visit Mira’s shop.');
  const status=requestStatus(s);
  if (!status?.ready) return no('Mira is still waiting for those items.');
  for (const [id,n] of Object.entries(status.request.items)) change(s,id,-n);
  s.coins+=status.request.coins;
  s.request++;
  return ok('Mira gave you '+status.request.reward.toLowerCase()+'!','quest');
}
export function trade(s,type,id,quantity=1) {
  if (s.wake || s.time>=MIDNIGHT || !canInteract(s.player,markerById['mira-shop'],s.flags)) return no('Visit Mira’s shop.');
  if (type==='decorate' && s.sold && Object.hasOwn(cabinRewards,id) && !s.decor[id]) {
    const reward=cabinRewards[id];
    if (!amount(s,reward.fish)) return no('Bring Mira a '+goods[reward.fish].name.toLowerCase()+'.');
    change(s,reward.fish,-1);
    s.decor[id]=true;
    return ok(reward.name+' added to your cabin.','quest');
  }
  if (type==='boat' && s.flags['shell-path'] && !s.boat) {
    if (s.coins<boatPrice) return no('You need '+(boatPrice-s.coins)+' more coins.');
    s.coins-=boatPrice;
    s.boat=true;
    return ok('Your boat is waiting by the beach.','quest');
  }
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
