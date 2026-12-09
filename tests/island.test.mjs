import {test} from 'node:test';
import assert from 'node:assert/strict';
import {statSync} from 'node:fs';
import {artFile} from '../src/willow/art.js';
import {Sound} from '../src/willow/audio.js';
import {overviewPosition} from '../src/willow/island-overview.js';
import {breeze} from '../src/willow/island-breeze.js';
import {islandMissions} from '../src/willow/island-missions.js';
import {claimIslandMission} from '../src/willow/island-state.js';
import {rainStarts} from '../src/willow/island-weather.js';
import {islandArt} from '../src/willow/island-render.js';
import {IslandTerrain,isFarmCover} from '../src/willow/island-terrain.js';
import {farmerFrame,farmerHeading,straightenStick,stride,castRelease,visualDuration,farmerPoint,farmerScale,toolTip,toolContact} from '../src/willow/island-farmer.js';
import {markers,markerById,start,walkable,canInteract,available,openRegion,regionAt,contains,outline,isWater,waterBody,fishingWaterBody,trails,WALK_SPEED,landBank,inlandBanks,fieldSites} from '../src/willow/island-map.js';
import {SAVE,HOUR,BEDTIME,MIDNIGHT,FAINT,newIsland,readIsland,interact,phase,tick,castAt,reel,trade,eat,bedSeed,returnToBed,fieldWork} from '../src/willow/island-state.js';

import {aimCast,findCast,hookFish,workLine,movingSchool,castAccuracy,timedAim,wetReelPoint} from '../src/willow/island-angling.js';
import {requestStatus} from '../src/willow/island-requests.js';
import {castFromShore,completeRequest} from '../src/willow/island-state.js';
import {cabinFixtures,cabinStart,cabinWalkable,cabinCamera,cabinView,cabinFarmerScale} from '../src/willow/island-cabin.js';
import {enterCabin,restInCabin,moveChestStack} from '../src/willow/island-state.js';
import {tractorHome,tractorArt,tractorWalkable,tractorPose,tractorStep,wheelTurn} from '../src/willow/island-tractor.js';
import {toggleTractor} from '../src/willow/island-state.js';
import {offshore,boatWalkable} from '../src/willow/island-expedition.js';
import {makeBait,dockUpgrade,sailExpedition,turnInExpedition,chopTree} from '../src/willow/island-state.js';
import {walkTo} from '../src/willow/island-walk.js';
import {farmCells,farmCell,farmTile,farmStep,farmGround,nearTrail,tutorialFarmId,visibleFarmCells} from '../src/willow/island-map.js';
import {workFarm,hoeAction,clearFarmGround,plotAction,collectLogs,sleep,farmLesson} from '../src/willow/island-state.js';

const island=()=>({...newIsland(),wake:false});
const legacyIsland=()=>({...island(),legacyFarm:{'wheat-bed':true,'carrot-bed':true}});

test('the six-slot toolbar fills in missing tools and keeps the order from older saves',()=>{
  const s=island(), storage={getItem:()=>JSON.stringify(s)};
  assert.deepEqual(s.tools,['seed','can','rod','axe','hoe','shears']);
  s.tools=['axe','rod','can','seed'];
  assert.deepEqual(readIsland(storage).tools,['axe','rod','can','seed','hoe','shears']);
  s.tools=['shears','hoe','can','seed','rod'];
  assert.deepEqual(readIsland(storage).tools,['shears','hoe','can','seed','rod','axe']);
  s.tools.push('axe');
  assert.deepEqual(readIsland(storage).tools,s.tools);
});
const at=(s,id)=>Object.assign(s.player,{x:markerById[id].x,y:markerById[id].y});

test('optional island missions pay once and keep their rewards across saves',()=>{
  const s=legacyIsland();
  assert.equal(claimIslandMission(s,'picnic').ok,false);
  for (const id of ['wheat-bed','carrot-bed']) {
    const crop=markerById[id].crop;
    at(s,id);
    s.beds[id]={crop,start:0,ready:1};
    s.age=2;
    assert.ok(interact(s,id).ok);
  }
  for(const id of ['shell-dune','shell-cove']) {
    at(s,id);assert.ok(interact(s,id).ok);
  }
  const loaded=readIsland({getItem:()=>JSON.stringify(s)});
  assert.equal(islandMissions.find(m=>m.id==='picnic').progress(loaded),2);
  assert.ok(claimIslandMission(loaded,'picnic').ok);
  assert.ok(claimIslandMission(loaded,'shells').ok);
  assert.equal(loaded.coins,22);
  const saved=readIsland({getItem:()=>JSON.stringify(loaded)});
  assert.equal(claimIslandMission(saved,'picnic').ok,false);
  assert.equal(claimIslandMission(saved,'unknown').ok,false);
  assert.equal(saved.coins,22);
});

test('nearby meadow grasses follow the same travelling gust with small individual variations',()=>{
  const grass={x:3488,y:8992,phase:0}, neighbor={x:grass.x+16,y:grass.y+9,phase:Math.PI};
  const bends=[];
  for (let time=120;time<=8000;time+=120) {
    const bend=breeze(time,grass,'tall-grass');
    bends.push(bend);
    assert.ok(Math.abs(bend-breeze(time,neighbor,'meadow'))<.3);
  }
  assert.ok(Math.max(...bends)-Math.min(...bends)>1.15);
  assert.equal(breeze(0,grass,'tall-grass'),0);
});

test('the island overview maps actual positions outdoors, inside the cabin, and offshore',()=>{
  const s=island();
  at(s,'lily-fish');
  assert.deepEqual(overviewPosition(s),{x:55.5,y:146.5,name:'Starter Cove'});
  enterCabin(s);
  assert.deepEqual(overviewPosition(s),{x:94.5,y:250.5,name:'Inside your cabin'});
  s.indoors=false;s.afloat=true;s.player={...offshore};
  assert.deepEqual(overviewPosition(s),{x:129,y:387,name:'Moonwater'});
});
function reclaim(s,id='extra-bed') {
  at(s,id);
  for (let i=0;i<4;i++) assert.ok(interact(s,id).ok,id);
}

function reachable(flags) {
  const queue=[[start.x,start.y,0]], distances=new Map([[start.x+','+start.y,0]]);
  for (const [x,y,steps] of queue) for (const [dx,dy] of [[0,32],[32,0],[0,-32],[-32,0]]) {
    const next=[x+dx,y+dy], key=next.join(',');
    if (!distances.has(key)&&walkable(...next,flags)) {
      distances.set(key,steps+32);
      queue.push([...next,steps+32]);
    }
  }
  return distances;
}

test('starter cove contains the first loop and future landmarks are accessible only after expansion',()=>{
  const flags={}, gates=['first-brush','fern-path','river-path','shell-path'];
  for (let step=0;step<=gates.length;step++) {
    const distances=reachable(flags);
    for (const m of markers) {
      const key=m.x+','+m.y;
      if (available(m,flags)) assert.ok(distances.has(key),m.id);
      if (regionAt(m.x,m.y)>openRegion(flags)) assert.ok(!distances.has(key),m.id);
      if (m.float) {
        const [x,y]=m.float.map(n=>n+.5);
        assert.ok(isWater(x,y)||!contains(x,y,outline),m.id);
      }
    }
    if (!step) {
      for (const id of ['wheat-bed','carrot-bed','pond-fish','mira-shop']) {
        const {x,y}=markerById[id];
        assert.ok(distances.get(x+','+y)/WALK_SPEED<20,id);
      }
      for (const id of ['cove-fish','lily-fish','far-field']) {
        const {x,y}=markerById[id];
        assert.ok(Math.hypot(x-start.x,y-start.y)/WALK_SPEED>=30,id);
        assert.ok(distances.has(x+','+y),id);
      }
    }
    if (gates[step]) flags[gates[step]]=true;
  }
});

test('a child can water both crops, take repeat catches, and make a new bed after the first sale',()=>{
  const s=legacyIsland();
  at(s,'seed-basket');
  assert.ok(interact(s,'seed-basket').ok);
  assert.equal(interact(s,'seed-basket').ok,false);
  for (const id of ['wheat-bed','carrot-bed']) {
    at(s,id);
    assert.equal(interact(s,id).ok,true);
    assert.equal(phase(s,id),'dry');
    assert.equal(interact(s,id).ok,true);
  }
  at(s,'cove-fish');
  const first=castAt(s,'cove-fish');
  assert.equal(first.bite,2000);
  assert.equal(first.end,Infinity);
  tick(s,19_000);
  assert.equal(reel(s,first).ok,true);
  const second=castAt(s,'cove-fish');
  assert.equal(reel(s,second).ok,false);
  tick(s,second.bite-s.age);
  assert.equal(reel(s,second).ok,true);
  assert.deepEqual(s.bag,{sunnyfish:1,sandfish:1});
  at(s,'mira-shop');
  assert.equal(trade(s,'sell','sunnyfish').ok,true);
  assert.equal(s.coins,8);
  reclaim(s);
  assert.equal(s.coins,8);
  assert.equal(fieldWork(s,'extra-bed'),null);
  tick(s,8000);
  at(s,'wheat-bed');
  assert.equal(interact(s,'wheat-bed').ok,true);
  at(s,'carrot-bed');
  assert.equal(interact(s,'carrot-bed').ok,true);
  assert.equal(s.bag.wheat,2);
  assert.equal(s.bag.carrot,2);
});

test('the fish bucket and ripe crops preserve rewards when capacity is exhausted',()=>{
  const s=legacyIsland();
  s.bag.sunnyfish=99;
  at(s,'cove-fish');
  const hook=castAt(s,'cove-fish');
  tick(s,2000);
  assert.ok(reel(s,hook).ok);
  assert.equal(s.buckets['cove-fish'],'sunnyfish');
  assert.equal(castAt(s,'cove-fish'),null);
  assert.equal(interact(s,'cove-fish').ok,false);
  s.bag.sunnyfish=98;
  assert.ok(interact(s,'cove-fish').ok);
  assert.equal(s.buckets['cove-fish'],undefined);
  at(s,'seed-basket');
  interact(s,'seed-basket');
  at(s,'wheat-bed');
  interact(s,'wheat-bed');
  interact(s,'wheat-bed');
  tick(s,20_000);
  s.bag.wheat=98;
  assert.equal(interact(s,'wheat-bed').ok,false);
  assert.equal(phase(s,'wheat-bed'),'ready');
});

test('active time, mid-cast reload and midnight recovery preserve island progress',()=>{
  const s=island();
  reclaim(s);
  at(s,'cove-fish');
  const cast=castAt(s,'cove-fish');
  assert.equal(reel(s,cast).ok,false);
  tick(s,HOUR);
  const restored=readIsland({getItem:key=>key===SAVE?JSON.stringify(s):null});
  assert.deepEqual(restored,s);
  assert.equal(restored.time,HOUR);
  restored.bag.berry=1;
  assert.ok(eat(restored,'berry').ok);
  restored.time=MIDNIGHT-10;
  tick(restored,100);
  assert.ok(restored.energy<100);
  tick(restored,FAINT-restored.time);
  assert.equal(restored.day,2);
  assert.equal(restored.energy,50);
  assert.deepEqual(restored.player,{...start,facing:'south'});
  assert.equal(restored.flags['first-brush'],true);
  assert.equal(readIsland({getItem:()=>'{bad JSON'}).day,1);
});

test('region prices unlock nearby pockets and zero-coin seed recovery stays available',()=>{
  const s=island();
  s.bag={};
  at(s,'cabin');
  assert.ok(interact(s,'cabin').ok);
  assert.deepEqual(s.bag,{wheatSeed:1,carrotSeed:1});
  s.coins=200;
  at(s,'mira-shop');
  assert.equal(trade(s,'buy','strawberrySeed').ok,false);
  reclaim(s);
  for (const id of ['fern-path','river-path','shell-path']) {
    at(s,id);
    assert.ok(interact(s,id).ok);
  }
  assert.equal(s.coins,52);
  at(s,'mira-shop');
  assert.ok(trade(s,'buy','seaBeanSeed').ok);
});

test('every expansion field waits for the tree and grass, then accepts a seed',()=>{
  const s=island();
  Object.assign(s.flags,{'first-brush':true,'fern-path':true,'river-path':true,'shell-path':true});
  s.bag.wheatSeed=5;
  assert.equal(fieldWork(s,'wheat-bed'),null);
  for (const [id,tree] of Object.entries(fieldSites)) {
    at(s,id);
    const seeds=s.bag.wheatSeed;
    assert.equal(fieldWork(s,id),'tree');
    for (let i=1;i<=3;i++) {
      assert.equal(interact(s,id,'wheat').effect,'chop');
      assert.equal(s.treeCuts[tree.key],i);
    }
    assert.equal(s.bag.wheatSeed,seeds);
    assert.equal(fieldWork(s,id),'grass');
    assert.equal(interact(s,id,'wheat').effect,'clear');
    assert.equal(fieldWork(s,id),null);
    assert.equal(interact(s,id,'wheat').effect,'plant');
  }
  assert.equal(s.coins,0);
  assert.equal(s.bag.wood,10);
  const loaded=readIsland({getItem:()=>JSON.stringify(s)});
  assert.deepEqual(loaded.fields,s.fields);
  assert.deepEqual(loaded.beds,s.beds);
});

test('a player can clear, till, plant, harvest and rearrange a saved custom farm',()=>{
  const s=island();
  [s.tools[3],s.tools[4]]=[s.tools[4],s.tools[3]];
  const wild=farmCells.find(cell=>cell.id!==tutorialFarmId&&cell.wild&&farmGround(cell,s.flags));
  const plain=farmCells.find(cell=>!cell.wild&&farmGround(cell,s.flags));
  for (const cell of [wild,plain]) assert.equal(farmTile(cell.x,cell.y),cell);
  s.player={...s.player,x:wild.x,y:wild.y};
  assert.equal(interact(s,wild.id,'wheat').ok,false);
  assert.equal(hoeAction(s,wild),'Clear grass');
  assert.equal(workFarm(s,wild.id,true).ok,false);
  assert.equal(workFarm(s,wild.id).ok,false);
  assert.equal(s.energy,100);
  assert.ok(workFarm(s,wild.id,false,{tool:'shears'}).ok);
  assert.equal(hoeAction(s,wild),'Till soil');
  assert.ok(workFarm(s,wild.id).ok);
  s.bag.wheatSeed=1;
  assert.ok(interact(s,wild.id,'wheat').ok);
  assert.equal(workFarm(s,wild.id).ok,false);
  assert.ok(interact(s,wild.id).ok);
  const loaded=readIsland({getItem:()=>JSON.stringify(s)});
  assert.equal(loaded.tools[3],'hoe');
  assert.equal(phase(loaded,wild.id),'growing');
  tick(loaded,20_000);
  assert.ok(interact(loaded,wild.id).ok);
  assert.equal(loaded.bag.wheat,2);
  assert.ok(workFarm(loaded,wild.id).ok);
  assert.equal(loaded.farm[wild.id],'cleared');
  loaded.player={...s.player,x:plain.x,y:plain.y};
  assert.ok(workFarm(loaded,plain.id).ok);
  assert.equal(loaded.farm[plain.id],'tilled');
  assert.equal(workFarm(loaded,'wheat-bed').ok,false);
});

test('the first farming lesson requires shears, hoe, seed and water before a timed harvest',()=>{
  const s=island(), plot=farmCells.find(cell=>cell.id!==tutorialFarmId&&farmGround(cell,{}));
  at(s,'seed-basket');
  assert.ok(interact(s,'seed-basket').ok);
  Object.assign(s.player,{x:plot.x,y:plot.y});
  assert.equal(farmLesson(s),'grass');
  assert.equal(interact(s,plot.id,'wheat').ok,false);
  assert.ok(workFarm(s,plot.id,false,{tool:'shears'}).ok);
  assert.equal(farmLesson(s),'till');
  assert.equal(s.lessonPlot,plot.id);
  assert.equal(readIsland({getItem:()=>JSON.stringify(s)}).lessonPlot,plot.id);
  assert.equal(workFarm(s,plot.id,false,{tool:'shears'}).ok,false);
  assert.ok(workFarm(s,plot.id).ok);
  assert.equal(farmLesson(s),'sow');
  assert.ok(interact(s,plot.id,'wheat').ok);
  assert.equal(farmLesson(s),'water');
  assert.ok(interact(s,plot.id).ok);
  assert.equal(farmLesson(s),null);
  tick(s,34_999);
  assert.equal(phase(s,plot.id),'growing');
  const loaded=readIsland({getItem:()=>JSON.stringify(s)});
  assert.ok(loaded.farmLessonDone);
  tick(loaded,1);
  assert.equal(phase(loaded,plot.id),'ready');
});

test('visible ground cover makes an ordinary farm square cuttable once',()=>{
  const s=island(), terrain=Object.create(IslandTerrain.prototype);
  terrain.geometryCache=new Map();
  const covered=farmCells.find(cell=>!cell.wild&&farmGround(cell,s.flags)&&terrain.hasFarmCover(cell));
  assert.ok(covered);
  for (const kind of ['grass','meadow','tall-grass','flower','understory']) assert.ok(isFarmCover({kind}));
  for (const kind of ['rock','tree','shell','crab']) assert.equal(isFarmCover({kind}),false);
  s.player={...s.player,x:covered.x,y:covered.y};
  const hasCover=terrain.hasFarmCover(covered);
  assert.equal(hoeAction(s,covered,hasCover),'Clear grass');
  assert.equal(workFarm(s,covered.id,false,{hasCover}).ok,false);
  assert.equal(workFarm(s,covered.id,false,{hasCover,tool:'shears'}).ok,true);
  assert.equal(s.energy,99);
  const loaded=readIsland({getItem:()=>JSON.stringify(s)});
  assert.equal(hoeAction(loaded,covered,hasCover),'Till soil');
  assert.equal(workFarm(loaded,covered.id,false,{hasCover,tool:'shears'}).ok,false);
  assert.equal(workFarm(loaded,covered.id,false,{hasCover}).ok,true);
});

test('new islands have no free beds at the old garden and older active crops remain harvestable',()=>{
  const s=island();
  assert.deepEqual(s.farm,{});
  assert.deepEqual(s.beds,{});
  at(s,'wheat-bed');
  s.bag.wheatSeed=1;
  assert.equal(interact(s,'wheat-bed','wheat').ok,false);
  assert.equal(s.bag.wheatSeed,1);
  delete s.legacyFarm;
  s.beds['wheat-bed']={crop:'wheat',start:0,ready:1};
  s.age=1;
  const loaded=readIsland({getItem:()=>JSON.stringify(s)});
  assert.ok(interact(loaded,'wheat-bed').ok);
  assert.equal(loaded.bag.wheat,2);
  assert.equal(loaded.legacyFarm['carrot-bed'],undefined);
});

test('the tutorial follows a different planted bed and repairs an older stuck guide on reload',()=>{
  const s=island();
  at(s,'seed-basket');
  assert.ok(interact(s,'seed-basket').ok);
  const [original,next]=farmCells.filter(cell=>farmGround(cell,s.flags));
  s.farm[original.id]='tilled';
  s.farm[next.id]='tilled';
  s.lessonPlot=original.id;
  Object.assign(s.player,{x:next.x,y:next.y});
  assert.equal(farmLesson(s,next.id),'sow');
  assert.ok(interact(s,next.id,'wheat').ok);
  assert.equal(s.lessonPlot,next.id);
  assert.equal(farmLesson(s),'water');
  s.lessonPlot=original.id;
  const loaded=readIsland({getItem:()=>JSON.stringify(s)});
  assert.equal(loaded.lessonPlot,next.id);
  assert.ok(interact(loaded,next.id).ok);
  assert.equal(farmLesson(loaded),null);
  assert.equal(phase(loaded,next.id),'growing');
});

test('custom farms can be made beyond the old farm areas without opening beaches or footpaths',()=>{
  const s=island();
  const view={x:3050,y:8900,width:800,height:440};
  const cell=visibleFarmCells(view).find(item=>!farmCells.includes(item)&&!item.wild&&farmGround(item,s.flags));
  assert.ok(cell);
  Object.assign(s.player,{x:cell.x,y:cell.y});
  assert.ok(workFarm(s,cell.id).ok);
  const loaded=readIsland({getItem:()=>JSON.stringify(s)});
  assert.equal(loaded.farm[cell.id],'tilled');
  assert.ok(visibleFarmCells({x:0,y:0,width:300,height:300}).every(item=>!farmGround(item,s.flags)));
});

test('farm squares connect for rows and respect paths, gates, range, and midnight',()=>{
  const s=island();
  const home=farmCells.filter(cell=>farmGround(cell,s.flags));
  assert.ok(home.some(cell=>home.includes(farmTile(cell.x+farmStep.x,cell.y))));
  assert.ok(home.every(cell=>!nearTrail(cell.x/32,cell.y/32,1.55)));
  const inland=farmCells.find(cell=>regionAt(cell.x,cell.y)>0);
  s.player={...s.player,x:inland.x,y:inland.y};
  assert.equal(workFarm(s,inland.id).ok,false);
  const [cell]=home;
  assert.equal(workFarm(s,cell.id).ok,false);
  s.player={...s.player,x:cell.x,y:cell.y};s.time=MIDNIGHT;
  assert.equal(workFarm(s,cell.id).ok,false);
  s.time=0;s.energy=0;
  assert.equal(workFarm(s,cell.id).ok,false);
  assert.deepEqual(s.farm,{});
});

test('watering bare tilled soil costs energy once and planting starts growth immediately',()=>{
  const s=legacyIsland(), id='wheat-bed';
  at(s,id);
  assert.equal(plotAction(s,id,'can'),'water');
  assert.ok(interact(s,id,undefined,'water').ok);
  assert.equal(s.energy,99);
  assert.equal(plotAction(s,id,'can'),null);
  assert.equal(interact(s,id,undefined,'water').ok,false);
  s.bag.wheatSeed=1;
  assert.ok(interact(s,id,'wheat','plant').ok);
  assert.equal(phase(s,id),'growing');
  assert.equal(s.wetSoil[id],undefined);
  at(s,'carrot-bed');
  assert.ok(interact(s,'carrot-bed',undefined,'water').ok);
  assert.equal(readIsland({getItem:()=>JSON.stringify(s)}).wetSoil['carrot-bed'],true);
  sleep(s);
  assert.deepEqual(s.wetSoil,{});
});

test('rain waters unlocked beds once, starts dry crops at the time rain arrived, and preserves energy',()=>{
  const s=legacyIsland(), id='wheat-bed', storm=rainStarts(s.day);
  const cell=farmCells.find(item=>item.id!==tutorialFarmId&&farmGround(item,s.flags));
  s.farm[cell.id]='tilled';
  at(s,id);
  s.bag.wheatSeed=1;
  assert.ok(interact(s,id,'wheat').ok);
  tick(s,storm-1);
  assert.equal(phase(s,id),'dry');
  tick(s,5_001);
  assert.equal(phase(s,id),'growing');
  assert.equal(s.beds[id].start,storm);
  assert.equal(s.energy,100);
  assert.equal(s.wetSoil[cell.id],true);
  assert.equal(s.wetSoil['carrot-bed'],true);
  assert.equal(s.wetSoil['extra-bed'],undefined);
  assert.equal(s.wetSoil['pumpkin-bed'],undefined);
  const restored=readIsland({getItem:()=>JSON.stringify(s)});
  assert.deepEqual(restored.beds,s.beds);
  assert.equal(interact(restored,id,undefined,'water').ok,false);
  tick(restored,20_000);
  assert.equal(plotAction(restored,id,'can'),null);
  assert.equal(plotAction(restored,id),'harvest');
  assert.ok(interact(restored,id).ok);
  assert.equal(restored.wetSoil[id],true);
});

test('a full bag leaves logs at the cleared tree for later pickup',()=>{
  const s=island();
  at(s,'extra-bed');
  const tree=fieldSites['extra-bed'];
  s.bag.wood=98;
  for (let i=0;i<3;i++) assert.ok(chopTree(s,tree).ok);
  assert.equal(fieldWork(s,'extra-bed'),'grass');
  assert.ok(interact(s,'extra-bed',undefined,'clear').ok);
  const loaded=readIsland({getItem:()=>JSON.stringify(s)});
  assert.equal(loaded.logDrops[tree.key],2);
  assert.equal(collectLogs(loaded,tree).ok,false);
  loaded.bag.wood=97;
  assert.ok(collectLogs(loaded,tree).ok);
  assert.equal(loaded.bag.wood,99);
  assert.equal(collectLogs(loaded,tree).ok,false);
});

test('moving small debris is local, spends energy once, and survives a reload',()=>{
  const s=island();
  const cell=farmCells.find(candidate=>farmGround(candidate,s.flags));
  const rock={kind:'rock',x:cell.x+8,y:cell.y,key:(cell.x+8)+','+cell.y};
  assert.equal(clearFarmGround(s,cell.id,rock).ok,false);
  s.player={...s.player,x:cell.x,y:cell.y};
  assert.equal(clearFarmGround(s,cell.id,{...rock,kind:'tree'}).ok,false);
  assert.ok(clearFarmGround(s,cell.id,rock).ok);
  assert.equal(clearFarmGround(s,cell.id,rock).ok,false);
  assert.equal(s.energy,99);
  assert.equal(readIsland({getItem:()=>JSON.stringify(s)}).groundCleared[rock.key],true);
});

test('reloading preserves clearing progress and keeps fields already earned in older saves',()=>{
  const s=island();
  at(s,'extra-bed');
  assert.ok(interact(s,'extra-bed').ok);
  const restored=readIsland({getItem:()=>JSON.stringify(s)});
  assert.equal(restored.treeCuts[fieldSites['extra-bed'].key],1);
  assert.equal(fieldWork(restored,'extra-bed'),'tree');
  s.flags['first-brush']=true;
  s.beds['strawberry-bed']={crop:'strawberry',ready:null};
  delete s.fields;
  const legacy=readIsland({getItem:()=>JSON.stringify(s)});
  assert.equal(fieldWork(legacy,'extra-bed'),null);
  assert.equal(fieldWork(legacy,'far-field'),null);
  assert.equal(fieldWork(legacy,'strawberry-bed'),null);
  assert.equal(fieldWork(legacy,'pumpkin-bed'),'tree');
});

test('marked trails remain walkable end to end when their regions open',()=>{
  const unlocked={'first-brush':true,'fern-path':true,'river-path':true,'shell-path':true};
  for (const [index,trail] of trails.entries()) {
    const flags=index<9?{}:unlocked;
    let length=0;
    for (let i=1;i<trail.length;i++) {
      const [a,b]=trail[i-1], [x,y]=trail[i];
      const steps=Math.ceil(Math.hypot(x-a,y-b)*2);
      length+=Math.hypot(x-a,y-b)*32;
      for (let step=0;step<=steps;step++) {
        const t=step/steps;
        assert.ok(walkable((a+t*(x-a))*32,(b+t*(y-b))*32,flags),[a,b,x,y,t].join(','));
      }
    }
    if ([0,4,5].includes(index)) assert.ok(length/WALK_SPEED>=30 && length/WALK_SPEED<=60);
  }
});

test('loading an earlier island save relocates the farmer and preserves progress',()=>{
  const old={...island(),coins:19,flags:{'first-brush':true},player:{x:280,y:645,facing:'west'}};
  delete old.mapRevision;
  const loaded=readIsland({getItem:()=>JSON.stringify(old)});
  assert.deepEqual(loaded.player,{...start,facing:'south'});
  assert.deepEqual(loaded.bag,old.bag);
  assert.deepEqual(loaded.flags,old.flags);
  assert.equal(loaded.coins,19);
});

test('the rounded shore lookup matches the rendered land and pond polygons',()=>{
  for (const [i,bank] of [landBank,...inlandBanks].entries()) {
    for (let j=0;j<bank.length;j+=3) {
      const [x,y]=bank[j];
      for (const [dx,dy] of [[-.2,-.2],[.2,-.2],[-.2,.2],[.2,.2]]) {
        const px=x+dx,py=y+dy;
        const inland=inlandBanks.findIndex(shape=>contains(px,py,shape));
        const expected=contains(px,py,landBank)?inland<0?null:inland:-1;
        assert.equal(waterBody(px*32,py*32),expected,[i,x,y,dx,dy].join(','));
      }
    }
  }
});

test('the first bed can suggest and plant a seed the player actually has',()=>{
  const s=legacyIsland();
  at(s,'wheat-bed');
  s.bag.carrotSeed=1;
  assert.equal(bedSeed(s,markerById['wheat-bed'],true),'carrot');
  assert.ok(interact(s,'wheat-bed').ok);
  assert.equal(s.beds['wheat-bed'].crop,'carrot');
  assert.equal(s.bag.carrotSeed,undefined);
});

test('returning to bed is available at night or zero energy and preserves the island',()=>{
  const s=island();
  s.coins=12;s.bag.carrot=2;
  assert.equal(returnToBed(s).ok,false);
  s.time=BEDTIME;
  assert.ok(returnToBed(s).ok);
  assert.equal(s.day,2);
  assert.equal(s.energy,100);
  assert.equal(s.coins,12);
  assert.deepEqual(s.bag,{carrot:2});
  assert.equal(returnToBed(s).ok,false);
  s.wake=false;s.energy=0;
  assert.ok(returnToBed(s).ok);
});

test('tap navigation goes around the cabin and never sends the farmer into the pond',()=>{
  const garden=markerById['wheat-bed'], flags={};
  const route=walkTo(start,garden,flags);
  assert.ok(route.length>=2);
  assert.equal(route.at(-1),garden);
  let previous=start;
  for (const point of route) {
    const segments=Math.ceil(Math.hypot(point.x-previous.x,point.y-previous.y)/5);
    for (let i=1;i<=segments;i++) {
      assert.ok(walkable(previous.x+(point.x-previous.x)*i/segments,
        previous.y+(point.y-previous.y)*i/segments,flags));
    }
    previous=point;
  }
  assert.deepEqual(walkTo(start,{x:120*32,y:266*32},flags),[]);
  assert.deepEqual(walkTo(start,markerById['river-fish'],flags),[]);
});

test('the jetty is walkable and offers fishing from its end',()=>{
  const player={x:119.5*32,y:259.75*32};
  assert.ok(walkable(player.x,player.y,{}));
  assert.ok(canInteract(player,markerById['pond-fish'],{}));
  assert.ok(!walkable(player.x,player.y+30,{}));
});

test('the first scene has every required PNG and stays within its 5 MB image budget',()=>{
  const folder=new URL('../assets/willow/',import.meta.url);
  const bytes=islandArt.reduce((size,id)=>size+statSync(new URL(artFile(id)+'.png',folder)).size,0);
  assert.ok(bytes<5_000_000,'Opening PNG bytes: '+bytes);
});

test('backgrounding pauses audio immediately and an interrupted rain start can retry',async()=>{
  const sound=new Sound({layered:true});
  const makeTrack=()=>({paused:false,volume:.4,pause(){this.paused=true;}});
  sound.music=[makeTrack()];sound.effects={step:makeTrack()};
  const rain=sound.rain=makeTrack();
  const settings=newIsland().settings;
  sound.setMuted(true,settings,'shore');
  assert.ok([sound.music[0],sound.effects.step,rain].every(track=>track.paused));
  assert.equal(sound.music[0].volume,0);

  sound.started=true;sound.muted=false;
  rain.play=()=>Promise.reject(Error('interrupted'));
  sound.weather(1,settings);
  assert.equal(sound.rainStarting,true);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(sound.rainStarting,false);

  let resumed=false;
  sound.rainRetryAt=0;
  rain.play=()=>{resumed=true;return Promise.resolve();};
  sound.weather(1,settings);
  assert.equal(resumed,true);
});

test('farmer playback uses eight stride frames across the cardinal and diagonal headings',()=>{
  const facings=['east','west','southeast','southwest','northeast','northwest'];
  const sample={moving:true,time:10};
  for (const [index,facing] of facings.entries()) {
    const poses=Array.from({length:8},(_,frame)=>farmerFrame({...sample,facing,distance:(frame+.5)*stride/8}));
    assert.deepEqual(poses.map(pose=>pose.col),[0,1,2,3,4,5,6,7]);
    assert.ok(poses.every(pose=>pose.row===Math.floor(index/2)&&pose.flip===(index%2===1)));
  }
  for (const [facing,row] of [['south',0],['north',1]]) {
    const poses=Array.from({length:8},(_,frame)=>farmerFrame({...sample,facing,distance:(frame+.5)*stride/8}));
    assert.deepEqual(poses.map(pose=>pose.col),[0,1,2,3,4,5,6,7]);
    assert.ok(poses.every(pose=>pose.id==='island-farmer-vertical-walk'&&pose.row===row&&!pose.flip));
    const idle=farmerFrame({facing,moving:false,time:100});
    assert.equal(idle.id,'island-farmer-vertical-idle');
    assert.equal(idle.row,row);
  }
  assert.equal(farmerHeading(0,-1,'west'),'north');
  assert.equal(farmerHeading(0,1,'east'),'south');
  assert.equal(farmerHeading(1,0,'northwest'),'east');
  assert.equal(farmerHeading(-1,0,'south'),'west');
  assert.equal(farmerHeading(.2,-1,'northwest'),'north');
  assert.equal(farmerHeading(1,-1,'north'),'northeast');
  assert.deepEqual(straightenStick([.08,-.8]),[0,-Math.hypot(.08,.8)]);
  assert.deepEqual(straightenStick([-.8,.08]),[-Math.hypot(.8,.08),0]);
  assert.deepEqual(straightenStick([.7,.6]),[.7,.6]);
});

test('fishing releases after wind-up and reduced motion freezes the held rod',()=>{
  const pose=(age,extra={})=>farmerFrame({facing:'southwest',time:age,age,cast:{started:0},...extra});
  assert.equal(pose(castRelease-1).col,0);
  assert.equal(pose(castRelease+1).col,1);
  assert.equal(pose(castRelease+250).col,2);
  assert.equal(pose(castRelease+1,{reduced:true}).col,2);
  assert.ok(toolTip(pose(castRelease+1,{reduced:true})));
  const duration=visualDuration('water');
  const water=effect=>farmerFrame({facing:'west',age:500,time:500,effect});
  assert.equal(water({effect:'water',until:duration}).col,2);
  assert.equal(water({effect:'water',until:499}).col,0);
});

test('the first catch stays simple and a sale opens the deeper fishing school',()=>{
  const s=island();
  at(s,'pond-fish');
  assert.equal(castAt(s,'pond-fish','deep'),null);
  const shallow=castAt(s,'pond-fish');
  assert.equal(shallow.end,Infinity);
  tick(s,shallow.bite-s.age);
  assert.equal(reel(s,shallow).item,'sunnyfish');
  at(s,'mira-shop');
  assert.ok(trade(s,'sell','sunnyfish').ok);
  at(s,'pond-fish');
  const deep=castAt(s,'pond-fish','deep');
  assert.ok(deep.bite>castAt(s,'pond-fish').bite);
  assert.equal(reel(s,deep).ok,false);
  tick(s,deep.bite-s.age);
  assert.equal(reel(s,deep).item,'goldfish');
  assert.equal(s.catches['pond-fish'],1);
  assert.equal(s.deepCatches['pond-fish'],1);
  at(s,'mira-shop');
  assert.ok(trade(s,'decorate','flowerbox').ok);
  assert.equal(s.bag.goldfish,undefined);
  assert.equal(trade(s,'decorate','flowerbox').ok,false);
  assert.deepEqual(readIsland({getItem:()=>JSON.stringify(s)}).decor,{flowerbox:true});
});

test('deep casts land in water and a full bag preserves the deeper catch after reloading',()=>{
  for (const {id,deep} of markers.filter(m=>m.deep)) {
    const [x,y]=deep.float.map(n=>n+.5);
    assert.ok(isWater(x,y)||!contains(x,y,outline),id);
  }
  const s=island();
  s.sold=true;
  s.bag.tidefish=99;
  at(s,'cove-fish');
  const cast=castAt(s,'cove-fish','deep');
  tick(s,cast.bite);
  assert.ok(reel(s,cast).ok);
  const loaded=readIsland({getItem:()=>JSON.stringify(s)});
  assert.equal(loaded.buckets['cove-fish'],'tidefish');
  assert.equal(loaded.deepCatches['cove-fish'],1);
  loaded.bag.tidefish--;
  assert.ok(interact(loaded,'cove-fish').ok);
  assert.equal(loaded.bag.tidefish,99);
});

test('the tide basket waits while players explore and retains catches when the bag is full',()=>{
  const s=island();
  at(s,'tide-basket');
  assert.equal(interact(s,'tide-basket').ok,false);
  s.sold=true;
  assert.ok(interact(s,'tide-basket').ok);
  tick(s,2*HOUR-1);
  assert.equal(interact(s,'tide-basket').ok,false);
  tick(s,1);
  const loaded=readIsland({getItem:()=>JSON.stringify(s)});
  loaded.bag.sandfish=99;
  assert.equal(interact(loaded,'tide-basket').ok,false);
  assert.equal(loaded.basket,2*HOUR);
  loaded.bag.sandfish--;
  assert.ok(interact(loaded,'tide-basket').ok);
  assert.equal(loaded.basket,null);
  assert.equal(loaded.bag.sandfish,99);
});

test('the boat comes after both shores have been explored and travels in both directions',()=>{
  const s=island();
  const legacy=({...s,deepCatches:undefined,basket:undefined,boat:undefined,decor:undefined});
  assert.equal(readIsland({getItem:()=>JSON.stringify(legacy)}).boat,false);
  s.coins=30;
  at(s,'mira-shop');
  assert.equal(trade(s,'boat').ok,false);
  s.flags={'first-brush':true,'fern-path':true,'river-path':true,'shell-path':true};
  assert.ok(trade(s,'boat').ok);
  assert.equal(s.coins,10);
  assert.equal(trade(s,'boat').ok,false);
  at(s,'cove-boat');
  assert.equal(interact(s,'cove-boat').travel,true);
  assert.equal(s.player.x,markerById['shell-boat'].x);
  assert.ok(interact(s,'shell-boat').ok);
  assert.equal(s.player.y,markerById['cove-boat'].y);
  assert.equal(readIsland({getItem:()=>JSON.stringify(s)}).boat,true);
});

test('casts start from different banks, stay in open water, and reward resting a tugging line',()=>{
  const s=island();
  s.sold=true;
  at(s,'pond-fish');
  const bank={...s.player,x:s.player.x-70};
  assert.equal(canInteract(bank,markerById['pond-fish'],s.flags),false);
  s.player=bank;
  assert.equal(aimCast(s,{x:bank.x,y:bank.y-75}),null);
  assert.equal(aimCast(s,{x:Infinity,y:0}),null);
  const aim=findCast(s,true);
  assert.equal(aim.target,'pond-fish');
  assert.equal(aim.depth,'deep');
  const cast=castFromShore(s,aim);
  assert.equal(hookFish(s,cast),false);
  tick(s,cast.bite-s.age);
  assert.equal(hookFish(s,cast),true);
  assert.equal(reel(s,cast).ok,false);
  let result, touchedTug=false;
  for (let frame=0;frame<260&&!result;frame++) {
    cast.fight.holding=!cast.fight.tugging;
    tick(s,30);
    result=workLine(s,cast,30);
    touchedTug||=cast.fight.tugging;
  }
  assert.equal(result,'landed');
  assert.equal(touchedTug,true);
  assert.equal(reel(s,cast).item,'goldfish');
});

test('holding through every tug can lose a later fish without charging energy',()=>{
  const s=island();
  s.sold=true;
  at(s,'pond-fish');
  const cast=castFromShore(s,findCast(s,true));
  tick(s,cast.bite-s.age);
  assert.ok(hookFish(s,cast));
  cast.fight.holding=true;
  let result;
  for (let i=0;i<160&&!result;i++) {
    tick(s,30);
    result=workLine(s,cast,30);
  }
  assert.equal(result,'escaped');
  assert.equal(s.energy,100);
  assert.deepEqual(s.bag,{});
});

test('Mira’s chain rewards each delivery once and requires newer water as paths open',()=>{
  const s=island();
  s.sold=true;
  at(s,'mira-shop');
  s.bag={goldfish:1,wheat:1};
  assert.equal(completeRequest(s).ok,false);
  s.fieldCatches={'pond-fish':{goldfish:true}};
  assert.equal(requestStatus(s).ready,true);
  assert.ok(completeRequest(s).ok);
  assert.equal(s.request,1);
  assert.equal(s.coins,26);
  assert.deepEqual(s.bag,{});
  assert.equal(completeRequest(s).ok,false);
  assert.equal(requestStatus(s).gate,'fern-path');
  const loaded=readIsland({getItem:()=>JSON.stringify(s)});
  assert.equal(loaded.request,1);
  assert.deepEqual(loaded.fieldCatches,s.fieldCatches);
  Object.assign(loaded.flags,{'first-brush':true,'fern-path':true});
  loaded.bag.pebblefish=1;
  loaded.fieldCatches['fern-fish']={pebblefish:true};
  assert.ok(completeRequest(loaded).ok);
  loaded.flags['river-path']=true;
  at(loaded,'river-fish');
  assert.equal(castFromShore(loaded,findCast(loaded,true)).item,'stripefin');
  at(loaded,'mira-shop');
  loaded.bag.stripefin=1;
  loaded.fieldCatches['river-fish']={stripefin:true};
  assert.ok(completeRequest(loaded).ok);
  loaded.flags['shell-path']=true;
  at(loaded,'shell-fish');
  assert.equal(castFromShore(loaded,findCast(loaded,true)).item,'shorecrab');
  at(loaded,'mira-shop');
  loaded.bag={shorecrab:1,seaBean:1};
  loaded.fieldCatches['shell-fish']={shorecrab:true};
  assert.ok(completeRequest(loaded).ok);
  assert.equal(requestStatus(loaded),null);
  assert.equal(loaded.coins,170);
});


test('every walking heading has an in-frame hand grip and facing west mirrors the tool',()=>{
  const headings=['north','south','east','west','northeast','northwest','southeast','southwest'];
  for (const facing of headings) {
    for (let step=0;step<8;step++) {
      const pose=farmerFrame({facing,moving:true,distance:stride*(step+.5)/8,tool:'can'});
      assert.equal(pose.held.kind,'can');
      assert.ok(pose.held.hand.every(value=>value>0&&value<160),facing);
    }
  }
  const point={x:200,y:300};
  const cast={started:0,fight:{holding:true}};
  const east=farmerFrame({facing:'east',age:410,cast});
  const west=farmerFrame({facing:'west',age:410,cast});
  const [eastX,eastY]=farmerPoint(point,east,toolTip(east));
  const [westX,westY]=farmerPoint(point,west,toolTip(west));
  assert.equal(eastX+westX,400);
  assert.equal(eastY,westY);
});

test('sowing shows the packet through release and watering and shears stay in hand at contact',()=>{
  const pose=(effect,p)=> {
    const duration=visualDuration(effect);
    return farmerFrame({facing:'northwest',age:p*duration,effect:{effect,duration,until:duration}});
  };
  assert.equal(pose('plant',.3).held.kind,'seed');
  assert.equal(pose('plant',.55).held,undefined);
  for (const effect of ['water','clear']) {
    const frame=pose(effect,toolContact({effect}));
    assert.equal(frame.col,2);
    assert.ok(toolTip(frame));
  }
});

test('the garden tool sheet uses a registered contact frame in every heading',()=>{
  for (const facing of ['north','south','east','west','northeast','northwest','southeast','southwest']) {
    for (const [effect,toolRow] of [['till',0],['chop',1],['water',2]]) {
      const duration=visualDuration(effect);
      const frame=farmerFrame({facing,age:duration*toolContact({effect}),
        effect:{effect,duration,until:duration}});
      assert.equal(frame.id,'island-farmer-garden-tools');
      assert.equal(frame.row,toolRow+(facing.startsWith('north')?3:0));
      assert.equal(frame.col,2);
      assert.equal(frame.flip,facing.endsWith('west'));
      assert.equal(frame.held,undefined);
    }
  }
});

test('the cabin has walkable routes to all furnishings and blocks the beds and chest footprints',()=>{
  for (const fixture of cabinFixtures) {
    assert.ok(cabinWalkable(fixture.x,fixture.y),fixture.id);
    const route=walkTo(cabinStart,fixture,null,cabinWalkable);
    assert.deepEqual(route.at(-1),fixture);
  }
  assert.equal(cabinWalkable(190,230),false);
  assert.equal(cabinWalkable(750,150),false);
  assert.equal(cabinWalkable(495,497),false);
});

test('the cabin fits the landscape view and matches the outdoor farmer size',()=>{
  for (const [aspect,height] of [[4/3,435],[16/9,560],[2.15,458],[3.2,435]]) {
    const island={width:height*aspect,height};
    const view=cabinCamera(island);
    assert.ok(Math.abs(view.width/view.height-aspect)<1e-9);
    assert.equal(view.x,(cabinView.width-view.width)/2);
    assert.equal(view.y,(cabinView.height-view.height)/2);
    assert.ok(view.width>cabinView.width&&view.height>cabinView.height);
    assert.ok(Math.abs(cabinFarmerScale/view.height-farmerScale/island.height)<1e-9);
  }
});

test('cabin storage safely transfers capacity, persists, and daytime rest works once per day',()=>{
  const s=island();
  s.energy=60;
  assert.equal(moveChestStack(s,'wheatSeed',true).ok,false);
  enterCabin(s);
  s.bag.wheatSeed=5;
  s.chest.wheatSeed=97;
  assert.equal(moveChestStack(s,'wheatSeed',true).ok,true);
  assert.equal(s.chest.wheatSeed,99);
  assert.equal(s.bag.wheatSeed,3);
  assert.equal(moveChestStack(s,'wheatSeed',true).ok,false);
  const loaded=readIsland({getItem:()=>JSON.stringify(s)});
  assert.equal(loaded.indoors,true);
  assert.deepEqual(loaded.room,s.room);
  assert.equal(moveChestStack(loaded,'wheatSeed',false).ok,true);
  assert.equal(loaded.bag.wheatSeed,99);
  assert.equal(loaded.chest.wheatSeed,3);
  assert.equal(restInCabin(loaded).ok,true);
  assert.equal(loaded.energy,85);
  assert.equal(loaded.time,HOUR);
  assert.equal(restInCabin(loaded).ok,false);
  loaded.time=MIDNIGHT-1;
  assert.ok(restInCabin(loaded).ok);
  assert.equal(loaded.wake,true);
  assert.deepEqual(loaded.room,cabinStart);
  assert.equal(loaded.energy,100);
  assert.equal(loaded.day,2);
});

test('the tractor mounts nearby and saves both riding and parked positions',()=>{
  const s=island();
  assert.equal(toggleTractor(s).ok,false);
  assert.ok(tractorWalkable(tractorHome.x,tractorHome.y,s.flags));
  s.player={x:tractorHome.x+34,y:tractorHome.y,facing:'west'};
  assert.ok(toggleTractor(s).ok);
  assert.equal(s.tractor.riding,true);
  s.player.y+=80;
  const storage={getItem:()=>JSON.stringify(s)};
  const loaded=readIsland(storage);
  assert.ok(loaded.tractor.riding);
  assert.equal(loaded.player.y,s.player.y);
  assert.ok(toggleTractor(loaded).ok);
  assert.equal(loaded.tractor.riding,false);
  assert.equal(loaded.tractor.y,s.player.y);
  assert.notEqual(loaded.player.x,loaded.tractor.x);
});

test('the tractor stays on land and uses the open river crossing',()=>{
  const flags={'first-brush':true,'fern-path':true,'river-path':true,'shell-path':true};
  assert.equal(tractorWalkable(119.5*32,259.3*32,flags),false);
  assert.equal(tractorWalkable(120*32,263*32,flags),false);
  assert.equal(tractorWalkable(387*32,143*32,{}),false);
  assert.ok(tractorWalkable(387*32,143*32,flags));
  const bridge=walkTo({x:380*32,y:143*32},{x:394*32,y:143*32},flags,tractorWalkable);
  assert.ok(bridge.length);
  for (const facing of ['north','south','east','west','northeast','northwest','southeast','southwest']) {
    const pose=tractorPose({facing});
    assert.ok(tractorArt.includes(pose.id));
    assert.match(pose.riderId,/^island-tractor-rider-/);
    assert.ok(pose.rider.every(Number.isFinite));
  }
});

test('small rocks give the tractor a soft bump while solid obstacles keep a tight footprint',()=>{
  const rock={x:100,y:100,w:34,kind:'rock'};
  const tree={x:200,y:100,w:138,kind:'tree'};
  const boulder={x:300,y:100,w:58,kind:'rock'};
  const terrain=Object.create(IslandTerrain.prototype);
  terrain.nearbyObstacles=(x,y,reach)=>[rock,tree,boulder].filter(p=>Math.hypot(p.x-x,p.y-y)<reach);

  assert.equal(terrain.blocks(100,100,{},true),false);
  assert.equal(terrain.blocks(100,100,{}),false);
  assert.ok(terrain.tractorBump(100,100,{})>terrain.tractorBump(111,100,{}));
  assert.equal(terrain.tractorBump(100,100,{'100,100':true}),0);
  assert.equal(terrain.tractorBump(300,100,{}),0);
  assert.equal(terrain.blocks(300,100,{},true),true);
  assert.equal(terrain.blocks(200,100,{},true),true);
  assert.equal(terrain.blocks(226,100,{},true),false);
  assert.equal(terrain.blocks(200,100,{'200,100':3},true),true);
  assert.equal(terrain.blocks(214,100,{'200,100':3},true),false);
  assert.equal(terrain.blocks(216,100,{},true,tree),false);
});

test('manual tractor steering glances off edges and still respects solid boundaries',()=>{
  const from={x:0,y:0};
  const canDrive=(x,y)=>x<3||y>1;
  assert.deepEqual(tractorStep(from,2,0,canDrive,true),{x:2,y:0});
  const glancing=tractorStep(from,4,0,canDrive,true);
  assert.ok(glancing.x>0&&glancing.y>1&&canDrive(glancing.x,glancing.y));
  assert.deepEqual(tractorStep(from,4,0,canDrive,false),from);
  assert.deepEqual(tractorStep(from,10,0,x=>x<4||x>6,true),from);
  assert.deepEqual(tractorStep(from,4,0,x=>x<1,true),from);
});

test('dismounting skips blocked exits and leaves the tractor riding if they are all blocked',()=>{
  const s=island();
  const {x,y}=tractorHome;
  s.player={x,y,facing:'east'};
  assert.ok(toggleTractor(s).ok);
  assert.equal(toggleTractor(s,()=>false).ok,false);
  assert.equal(s.tractor.riding,true);
  assert.deepEqual({x:s.player.x,y:s.player.y},{x,y});
  assert.ok(toggleTractor(s,(px,py)=>px>x&&py===y).ok);
  assert.equal(s.tractor.riding,false);
  assert.equal(s.player.x,x+32);
  assert.equal(s.tractor.x,x);
});

test('tractor wheels turn in proportion to distance and wheel size',()=>{
  assert.equal(wheelTurn(0,10),0);
  assert.equal(wheelTurn(5,10),.5);
  assert.equal(wheelTurn(5,5),1);
  assert.ok(Math.abs(wheelTurn(20*Math.PI,10))<1e-12);
  const east=tractorPose({facing:'east'}), west=tractorPose({facing:'west'});
  assert.equal(west.riderId,east.riderId);
  assert.equal(west.flip,true);
});


test('workbench bait attracts a preferred fish and is consumed only after landing',()=>{
  const s=island();
  s.sold=true;s.request=1;
  s.bag.berry=1;
  at(s,'mira-shop');
  assert.ok(makeBait(s,'berryBait').ok);
  assert.equal(s.bag.berryBait,3);
  at(s,'pond-fish');
  const cast=castFromShore(s,findCast(s));
  assert.equal(cast.item,'goldfish');
  assert.equal(reel(s,cast).ok,false);
  assert.equal(s.bag.berryBait,3);
  tick(s,cast.bite-s.age);
  hookFish(s,cast);
  cast.fight.progress=1;
  assert.equal(reel(s,cast).item,'goldfish');
  assert.equal(s.bag.berryBait,2);
  assert.ok(s.records.goldfish>=9);
  assert.equal(reel(s,cast).ok,false);
  assert.equal(s.bag.berryBait,2);
  const sale=castFromShore(s,findCast(s));
  tick(s,sale.bite-s.age);hookFish(s,sale);sale.fight.progress=1;
  assert.ok(reel(s,sale,{sell:true}).ok);
  assert.equal(s.bag.goldfish,1);
  assert.equal(s.coins>=9,true);
  assert.equal(s.bag.berryBait,1);
});

test('Nori outfits the boat for Moonwater and both expedition requests persist',()=>{
  const s=island();
  s.sold=true;s.request=4;s.coins=60;s.boat=true;
  s.flags={'first-brush':true,'fern-path':true,'river-path':true,'shell-path':true};
  at(s,'nori');
  assert.ok(dockUpgrade(s,'rig').ok);
  at(s,'shell-boat');
  assert.ok(sailExpedition(s).travel);
  assert.ok(boatWalkable(offshore.x+95,offshore.y));
  s.player.x+=95;
  const loaded=readIsland({getItem:()=>JSON.stringify(s)});
  assert.equal(loaded.afloat,true);
  assert.equal(loaded.player.x,s.player.x);
  const land=deep=>{
    const cast=castFromShore(loaded,findCast(loaded,deep));
    tick(loaded,cast.bite-loaded.age);hookFish(loaded,cast);cast.fight.progress=1;
    return reel(loaded,cast).item;
  };
  assert.equal(land(false),'moonfin');
  assert.ok(sailExpedition(loaded).travel);
  at(loaded,'nori');
  assert.ok(turnInExpedition(loaded).ok);
  assert.equal(loaded.expedition,1);
  loaded.bag.seaBean=1;
  assert.ok(makeBait(loaded,'glowBait').ok);
  at(loaded,'shell-boat');
  assert.ok(sailExpedition(loaded).travel);
  assert.equal(land(true),'lanternray');
  assert.equal(loaded.bag.glowBait,2);
  assert.ok(sailExpedition(loaded).travel);
  at(loaded,'nori');
  assert.ok(turnInExpedition(loaded).ok);
  assert.equal(loaded.gear.pennant,true);
  assert.equal(loaded.expedition,2);
});


test('timing affects casting range and gold bubbles reliably lead to a shore crab',()=>{
  const s=island();
  s.sold=true;s.request=3;s.flags={'first-brush':true,'fern-path':true,'river-path':true,'shell-path':true};
  at(s,'shell-fish');
  const target=markerById['shell-fish'];
  const initial=aimCast(s,movingSchool(target,s.age));
  assert.ok(initial);
  const good=timedAim(s,initial,castAccuracy(660));
  assert.deepEqual(good.point,initial.point);
  const short=timedAim(s,initial,castAccuracy(90));
  if (short) assert.notDeepEqual(short.point,good.point);
  assert.equal(castFromShore(s,good,{timed:true}).item,'shorecrab');
  assert.ok(castFromShore(s,good,{timed:true}).bite>5000);
});

test('the reel path stays on the water side of shore and does not cross a land strip',()=>{
  const body=x=>x>80||x<20?0:null;
  const [x,y]=wetReelPoint([100,42],[0,24],body);
  assert.ok(x>80);
  assert.ok(y<42);
});

test('three axe strikes leave a persistent stump and add logs once',()=>{
  const s=island();
  const tree={x:s.player.x-34,y:s.player.y,key:'3000,8000',region:0};
  assert.ok(chopTree(s,tree).ok);
  assert.ok(chopTree(s,tree).ok);
  assert.equal(s.bag.wood,undefined);
  assert.ok(chopTree(s,tree).ok);
  assert.equal(s.bag.wood,2);
  assert.equal(chopTree(s,tree).ok,false);
  const loaded=readIsland({getItem:()=>JSON.stringify(s)});
  assert.equal(loaded.treeCuts[tree.key],3);
  assert.equal(loaded.bag.wood,2);
});


test('long Cove Beach reels stop at wet sand and reject dry starts',()=>{
  const s=island();
  s.sold=true;s.request=1;s.gear.rod=true;
  at(s,'cove-fish');
  const from=[s.player.x-80,s.player.y+226];
  const aim=aimCast(s,{x:from[0],y:from[1]});
  assert.equal(aim?.target,'cove-fish');
  assert.equal(fishingWaterBody(...from),-1);
  const end=wetReelPoint(from,[s.player.x,s.player.y],fishingWaterBody);
  assert.equal(fishingWaterBody(...end),-1);
  assert.ok(Math.hypot(end[0]-s.player.x,end[1]-s.player.y)>20);
  assert.equal(wetReelPoint([s.player.x,s.player.y],from,fishingWaterBody),null);
});

test('a dock can be walked on without letting a bobber land on its planks',()=>{
  const s=island();
  at(s,'pond-fish');
  const plank={x:119.5*32,y:259.75*32};
  assert.equal(waterBody(plank.x,plank.y),0);
  assert.equal(fishingWaterBody(plank.x,plank.y),null);
  assert.ok(walkable(plank.x,plank.y,s.flags));
  assert.equal(aimCast(s,plank),null);
  assert.ok(findCast(s));
});
