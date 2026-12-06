import assert from 'node:assert/strict';
import {test} from 'node:test';
import {existsSync,readFileSync,statSync} from 'node:fs';
import {HOME,center,crops,items,recipes,species,minutes,quests} from '../src/willow/content.js';
import {maps,nodes,canReach,footClear,reachable,validPlacement,mapRoute,inside} from '../src/willow/maps.js';
import {gateAt,joystick,movePlayer,resolveFocus,STEP,Camera} from '../src/willow/engine.js';
import {
  applyCommand,availableQuests,canRing,canSkip,count,createFarm,cyclePhase,recoverySeed,
  plotPhase,startCast,validateContent,validateFarm,
} from '../src/willow/game.js';
import {BACKUP,PRIMARY,SCHEMA,createClock,decode,FarmStore} from '../src/willow/save.js';
import {scenery,wind} from '../src/willow/scenery.js';
import {coreImages,baseTerrain,paintedProps} from '../src/willow/art.js';

const START=1_900_000_000_000;
const farm=()=>createFarm();
const position=(s,id,offset=0)=>{
  const n=nodes[id];
  s.player={mapId:n.mapId,x:n.x,y:n.y+offset,facing:'north'};
};
const action=(s,type,target,more={},now=START)=>{
  if (target) position(s,target);
  return applyCommand(s,{type,target,...more},now);
};
function ok(s,type,target,more,now) {
  const result=action(s,type,target,more,now);
  assert.equal(result.ok,true,JSON.stringify({type,target,more,result}));
  assert.ok(validateFarm(s),'valid snapshot after '+type);
  return result;
}
const travel=(s,exitId,now=START)=>{
  const map=maps[s.player.mapId], exit=map.exits.find(e=>e.id===exitId);
  const along=(Math.floor((exit.from+exit.to)/2)+.5)*32;
  const [w,h]=map.size.map(size=>size*32);
  const point={east:[w-15,along],west:[15,along],north:[along,15],south:[along,h-15]}[exit.side];
  Object.assign(s.player,{x:point[0],y:point[1],facing:exit.side});
  return applyCommand(s,{type:'travel',exit:exitId},now);
};
function memoryStorage() {
  const entries=new Map();
  return {getItem:k=>entries.get(k)??null,setItem:(k,v)=>entries.set(k,v),removeItem:k=>entries.delete(k)};
}
function serialized() {
  let current=Promise.resolve();
  return work=>{
    const next=current.then(work);
    current=next.catch(()=>{});
    return next;
  };
}

test('01: first plot opens immediately, takes exactly 45 seconds, and pays once',()=>{
  const s=farm(), id='plot-13-7';
  assert.equal(count(s,'wheatSeed'),3);
  assert.equal(applyCommand(s,{type:'plant',target:id},START).ok,false,'reach matters');
  ok(s,'plant',id);
  assert.equal(s.tutorial,'water');
  ok(s,'water',id);
  assert.equal(s.plots[id].readyAt,START+45_000);
  assert.equal(plotPhase(s.plots[id],START+44_999),'growing');
  assert.equal(action(s,'harvest',id,{},START+44_999).ok,false);
  ok(s,'harvest',id,{},START+45_000);
  assert.equal(s.tutorial,'deliver');
  assert.equal(count(s,'wheat'),2);
  assert.equal(action(s,'harvest',id,{},START+45_000).ok,false);
});

test('02 and 08: absolute due times survive multi-day absence and clock movement',async()=>{
  const storage=memoryStorage(), lock=serialized();
  let wall=START, monotonic=0;
  const clock=createClock(()=>wall,()=>monotonic);
  const a=new FarmStore(storage,lock,clock);
  await a.load();
  await a.start();
  const s=structuredClone(a.state);
  s.chapter=2;s.done=['miraWheat'];s.tutorial='done';s.animals.chicken1={species:'chicken',readyAt:null};
  s.bag.chickenFeed=1;s.bag.wheat=2;
  ok(s,'plant','plot-13-7');
  ok(s,'water','plot-13-7');
  ok(s,'feed','coop',{animal:'chicken1'});
  ok(s,'startJob','oven',{recipe:'bread'});
  await a.write(s);
  wall-=minutes(90);
  monotonic+=minutes(3);
  assert.equal(clock.now(),START+minutes(3));
  wall=START+minutes(60*24*4);
  const b=new FarmStore(storage,lock,createClock(()=>wall,()=>0));
  await b.load();
  const loaded=b.state;
  assert.equal(plotPhase(loaded.plots['plot-13-7'],b.clock.now()),'ready');
  assert.equal(cyclePhase(loaded.animals.chicken1,b.clock.now()),'ready');
  assert.equal(cyclePhase(loaded.jobs.oven,b.clock.now()),'ready');
  const move=id=>{const p=structuredClone(b.state);position(p,id);return p.player;};
  assert.equal((await b.command({type:'collectJob',target:'oven'},move('oven'))).ok,true);
  assert.equal((await b.command({type:'collectJob',target:'oven'},move('oven'))).ok,false);
  assert.equal((await b.command({type:'collectAnimal',target:'coop',animal:'chicken1'},move('coop'))).ok,true);
  assert.equal((await b.command({type:'collectAnimal',target:'coop',animal:'chicken1'},move('coop'))).ok,false);
  assert.equal(count(b.state,'egg'),1);
  assert.equal(count(b.state,'bread'),1);
});

test('03 and 04: same revision purchases and deliveries cannot both commit',async()=>{
  const storage=memoryStorage(), lock=serialized();
  const a=new FarmStore(storage,lock), b=new FarmStore(storage,lock);
  await a.load();await a.start();
  const s=structuredClone(a.state);
  s.chapter=2;s.done=['miraWheat'];s.tutorial='done';s.coins=24;
  position(s,'shop');
  await a.write(s);
  await b.load();
  const two=await Promise.allSettled([a,b].map(store=>store.command({type:'buySeed',target:'shop',crop:'carrot',quantity:3})));
  assert.equal(two.filter(v=>v.status==='fulfilled').length,1);
  assert.equal(two.find(v=>v.status==='rejected').reason.code,'stale');
  assert.equal(decode(storage.getItem(PRIMARY)).payload.coins,12);
  assert.equal(decode(storage.getItem(PRIMARY)).payload.bag.carrotSeed,3);
  const duplicate=await Promise.allSettled([
    a.command({type:'buySeed',target:'shop',crop:'wheat',quantity:1}),
    a.command({type:'buySeed',target:'shop',crop:'wheat',quantity:1}),
  ]);
  assert.equal(duplicate.filter(v=>v.status==='fulfilled').length,1);
});

test('05: empty inventories can recover seed, feed, orders, and money',()=>{
  const s=farm();
  s.bag={};s.coins=0;
  assert.equal(recoverySeed(s),'wheat');
  ok(s,'recovery','sign');
  assert.equal(action(s,'recovery','sign').ok,false);
  ok(s,'plant','plot-13-7');
  assert.equal(recoverySeed(s),null);
  ok(s,'water','plot-13-7');
  ok(s,'harvest','plot-13-7',{},START+45_000);
  assert.ok(travel(s,'farmEast',START+45_000).ok);
  ok(s,'deliver','mira',{order:'miraWheat'},START+45_000);
  assert.equal(s.chapter,2);
  assert.equal(s.coins,15);
  const skipped=s.orders[0];
  assert.ok(canSkip(s,skipped));
  ok(s,'skip','board',{order:skipped.id});
  assert.ok(s.orders.every(o=>o.id!==skipped.id && o.template!==skipped.template));
  assert.ok(travel(s,'villageWest').ok);
  s.coins=0;
  delete s.bag.chickenFeed;
  assert.equal(recoverySeed(s),'carrot');
  ok(s,'recovery','sign');
  ok(s,'spareFeed','feed',{species:'chicken'});
  assert.equal(action(s,'spareFeed','feed',{species:'chicken'}).ok,false);
  ok(s,'feed','coop',{animal:'chicken1'});
  assert.equal(action(s,'spareFeed','feed',{species:'chicken'},START+minutes(121)).ok,false);
  ok(s,'collectAnimal','coop',{animal:'chicken1'},START+minutes(121));
  ok(s,'spareFeed','feed',{species:'chicken'},START+minutes(121));
  ok(s,'recovery','sign');
  ok(s,'plant','plot-13-7');
  ok(s,'water','plot-13-7');
  ok(s,'harvest','plot-13-7',{},START+45_000);
  assert.ok(travel(s,'farmEast').ok);
  ok(s,'sell','shop',{item:'wheat',quantity:2,confirmed:true});
  assert.equal(s.coins,4);
  ok(s,'buySeed','shop',{crop:'carrot',quantity:1});
});

test('06: fresh farm completes all five chapters using obtainable goods and continues playing',()=>{
  const s=farm();
  let now=START;
  const visit=target=>{
    const to=nodes[target].mapId;
    if (s.player.mapId!==to) {
      const path=mapRoute(s.player.mapId,to,s.chapter);
      assert.ok(path.length,'map available for '+target);
      for (const e of path) assert.ok(travel(s,e.id,now).ok,e.id);
    }
  };
  const doIt=(type,target,more={})=>{visit(target);return ok(s,type,target,more,now);};
  const takeTime=delta=>{now+=delta;};
  function grow(crop,runs=1) {
    for (let i=0;i<runs;i++) {
      if (!count(s,crops[crop].seed)) doIt('buySeed','shop',{crop,quantity:1});
      doIt('plant','plot-13-7',{crop});
      doIt('water','plot-13-7');
      takeTime(crops[crop].duration);
      doIt('harvest','plot-13-7');
    }
  }
  function make(id,runs=1) {
    const recipe=recipes[id];
    for (let i=0;i<runs;i++) {
      doIt('startJob',recipe.station,{recipe:id,confirmed:true});
      if (recipe.duration) {
        takeTime(recipe.duration);
        doIt('collectJob',recipe.station);
      }
    }
  }
  function animal(id) {
    const data=species[id];
    if (!count(s,data.feed)) doIt('makeFeed','feed',{species:id,confirmed:true});
    doIt('feed',data.pen,{animal:id+'1'});
    takeTime(data.duration);
    doIt('collectAnimal',data.pen,{animal:id+'1'});
  }
  function give(id,target=quests.find(q=>q.id===id).target) {doIt('deliver',target,{order:id});}
  function fish(id) {
    visit(id);
    position(s,id);
    const cast=startCast(s,nodes[id],now);
    now=cast.bite;
    doIt('reel',id,{cast,pressedAt:now});
  }
  grow('wheat');doIt('gift','sign');give('miraWheat');
  grow('carrot');animal('chicken');give('miraCarrot');
  grow('wheat',2);make('bread',2);give('pipBread');
  for (let i=0;i<3;i++) {doIt('gather','wood'+i);doIt('gather','reed'+i);}
  give('ribbons');grow('strawberry');make('berryJam');fish('fish0');give('riverDelivery');
  for (let i=0;i<3;i++) doIt('gather','wood'+i);
  for (let i=0;i<2;i++) doIt('gather','apple'+i);
  doIt('discover','blossomLookout');assert.equal(count(s,'gardenSign'),1);
  give('gatherTable');
  animal('cow');make('cheese');grow('blueberry');make('blueJam');
  grow('wheat',2);make('bread',2);give('celebrationFood');
  grow('pumpkin');grow('sunflower');give('grower');
  grow('strawberry');make('berryJam');grow('wheat',2);make('bread',2);give('baker');
  fish('fish1');fish('fish1');
  doIt('gather','apple0');doIt('gather','apple1');give('riverside');
  assert.equal(availableQuests(s).length,0);
  assert.ok(canRing(s));
  doIt('ring','bell');
  assert.equal(action(s,'ring','bell').ok,false);
  assert.equal(count(s,'pennant'),1);
  assert.equal(count(s,'pot'),1);
  assert.equal(s.flags.restored,true);
  assert.equal(s.orders.length,3);
  assert.ok(s.coins>90);
  doIt('annex','annex');
  fish('fish0');
  assert.equal(count(s,'pebblefish'),2);
});

test('07 and 13: movement vectors normalize, paths slide, targets stay deterministic',()=>{
  const s=farm();
  assert.deepEqual(joystick(5,0),[0,0]);
  assert.deepEqual(joystick(46,0),[1,0]);
  const cardinal={...s.player}, diagonal={...s.player};
  movePlayer(cardinal,[1,0],[],STEP);
  movePlayer(diagonal,[1,1],[],STEP);
  assert.ok(Math.abs(Math.hypot(diagonal.x-s.player.x,diagonal.y-s.player.y)-(cardinal.x-s.player.x))<1e-9);
  position(s,'plot-13-7',25);
  const focused=resolveFocus(s.player,s);
  assert.equal(focused.target.id,'plot-13-7');
  const picked=resolveFocus(s.player,s,focused.target.id,'plot-14-7');
  assert.equal(picked.target.id,'plot-14-7');
  const cam=new Camera();
  cam.update(s.player,true);
  const before=cam.x;
  cam.update({...s.player,x:s.player.x+4},true);
  assert.equal(cam.x,before);
});

test('09: quota failure keeps current state, backup recovers, schema migrates, and future saves stay intact',async()=>{
  const storage=memoryStorage(), lock=serialized();
  const a=new FarmStore(storage,lock);
  await a.load();await a.start();
  const previous=a.raw;
  const originalWrite=storage.setItem;
  storage.setItem=(key,value)=>{if (key===PRIMARY) throw Error('Quota');originalWrite(key,value);};
  const target=nodes['plot-13-7'];
  await assert.rejects(a.command({type:'plant',target:target.id},{mapId:'farm',x:target.x,y:target.y,facing:'north'}),/Quota/);
  assert.equal(a.raw,previous);
  assert.equal(a.state.bag.wheatSeed,3);
  storage.setItem=originalWrite;
  storage.setItem(PRIMARY,'malformed');
  const recovered=await a.load();
  assert.equal(recovered.recovered,true);
  assert.equal(a.state.coins,10);
  const old=JSON.parse(a.raw);
  old.schemaVersion=1;
  delete old.highWaterMs;
  delete old.payload.settings.help;
  old.payload.bag.carrot=3;
  old.payload.player.x=-100;
  storage.setItem(PRIMARY,JSON.stringify(old));
  await a.load();
  assert.deepEqual(a.state.player,{mapId:'farm',...center(HOME),facing:'north'});
  assert.equal(a.state.bag.carrot,3);
  assert.equal(a.state.settings.help,true);
  assert.equal(JSON.parse(a.raw).schemaVersion,SCHEMA);
  const future=JSON.stringify({...old,schemaVersion:SCHEMA+1});
  storage.setItem(PRIMARY,future);
  await assert.rejects(a.load(),{code:'future'});
  await assert.rejects(a.restart(true),{code:'future'});
  assert.equal(storage.getItem(PRIMARY),future);
  storage.setItem(PRIMARY,'bad primary');
  storage.setItem(BACKUP,'bad backup');
  await assert.rejects(a.load(),{code:'reset'});
  await a.restart(true);
  assert.equal(storage.getItem(PRIMARY),null);
  assert.equal(storage.getItem(BACKUP),null);
});

test('10: fishing windows, practice, duplicates, and per-spot cycles are deterministic',()=>{
  const s=farm();
  s.chapter=3;s.done=['miraWheat','miraCarrot','pipBread'];s.tutorial='done';
  position(s,'fish0');
  const normal=startCast(s,nodes.fish0,START);
  const practice=startCast(s,nodes.fish0,START,true);
  assert.equal(normal.bite-START,1500);
  assert.equal(normal.end-normal.bite,2500);
  assert.equal(practice.end-practice.bite,5000);
  for (const pressedAt of [normal.bite-1,normal.end+1]) {
    assert.equal(action(s,'reel','fish0',{cast:normal,pressedAt},pressedAt).ok,false);
    assert.equal(s.catches.fish0,undefined);
  }
  ok(s,'reel','fish0',{cast:normal,pressedAt:normal.end},normal.end+10);
  assert.equal(action(s,'reel','fish0',{cast:normal,pressedAt:normal.end},normal.end).ok,false);
  const second=startCast(s,nodes.fish0,START+8000,true);
  ok(s,'reel','fish0',{cast:second,pressedAt:second.end},second.end);
  assert.equal(count(s,'sunnyfish'),1);
  assert.equal(count(s,'pebblefish'),1);
  assert.equal(startCast({...s,player:{...s.player,x:0}},nodes.fish0,START),null);
});

test('11: decor permits a legal move, preserves an invalid move, and keeps routes clear',()=>{
  const s=farm();
  ok(s,'gift','sign');
  ok(s,'place',null,{piece:{item:'pot',x:6,y:18,rotation:0}});
  const [piece]=s.decorations;
  assert.equal(action(s,'place',null,{piece:{...piece,x:8,y:10}}).ok,false);
  assert.deepEqual(s.decorations,[piece]);
  assert.equal(validPlacement(s,{item:'pot',x:6,y:18,rotation:0}),false);
  assert.equal(validPlacement(s,{item:'pot',x:29,y:18,rotation:0}),false);
  ok(s,'place',null,{piece:{...piece,x:6,y:21}});
  assert.equal(count(s,'pot'),0);
  ok(s,'store',null,{id:piece.id});
  assert.equal(count(s,'pot'),1);
  s.flags.annex=true;
  assert.equal(validPlacement(s,{item:'bench',x:32,y:19,rotation:1}),false);
});

test('12: every map marker is reachable, gates are two-way, and locks have no side effects',()=>{
  validateContent();
  const s=farm();
  assert.ok(travel(s,'farmEast').ok);
  assert.equal(travel(s,'villageEast').ok,false);
  assert.equal(travel(s,'villageNorth').ok,false);
  assert.equal(s.player.mapId,'village');
  s.chapter=5;
  const routes=['villageNorth','groveSouth','villageEast','riverEast','orchardWest','riverWest','villageWest'];
  for (const id of routes) {
    assert.ok(travel(s,id).ok,id);
    assert.equal(gateAt(s.player,1,1),undefined);
    assert.ok(footClear(s.player.mapId,s.player.x,s.player.y,[]));
  }
  assert.equal(s.player.mapId,'farm');
  assert.deepEqual(s.discoveries,['homeGate']);
  for (const [id,map] of Object.entries(maps)) for (const a of map.arrivals) {
    const path=reachable(id,a);
    assert.ok(map.nodes.every(n=>path.has(n.tile.join(','))));
  }
  position(s,'oven',-20);
  assert.equal(canReach(s.player,nodes.oven),false);
});

test('Craft cancellation refunds exact inputs until due and pinned spends require confirmation',()=>{
  const s=farm();
  s.chapter=2;s.done=['miraWheat'];s.tutorial='done';
  s.bag.wheat=3;s.bag.carrot=2;s.bag.egg=1;
  const result=action(s,'makeFeed','feed',{species:'chicken'});
  assert.equal(result.ok,true);
  ok(s,'startJob','oven',{recipe:'bread'});
  assert.equal(count(s,'wheat'),0);
  ok(s,'cancelJob','oven',{confirmed:true},START+10);
  assert.equal(count(s,'wheat'),2);
  ok(s,'startJob','oven',{recipe:'bread'});
  assert.equal(action(s,'cancelJob','oven',{confirmed:true},START+60_000).ok,false);
  ok(s,'collectJob','oven',{},START+60_000);
  const sell=action(s,'sell','shop',{item:'carrot',quantity:1});
  assert.equal(sell.confirm,true);
  assert.equal(count(s,'carrot'),2);
  ok(s,'sell','shop',{item:'carrot',quantity:1,confirmed:true});
});

test('14: painterly assets ship locally with first-play images below the 5 MB budget',()=>{
  const dir=new URL('../assets/willow/',import.meta.url);
  const png=[...coreImages,'wheatSeed','carrotSeed','wheat0','wheat1','wheat2','carrot0','carrot1','carrot2',
    'south1','south2','willow-walk0'];
  const webp=baseTerrain;
  let bytes=0;
  for (const [list,ext] of [[png,'png'],[webp,'webp']]) for (const id of list) {
    const file=new URL((paintedProps[id]??id)+'.'+ext,dir);
    assert.ok(existsSync(file),id);
    bytes+=statSync(file).size;
    if (ext==='png') assert.equal(readFileSync(file).subarray(1,4).toString(),'PNG');
  }
  const audio=['farm-theme','step-a','seed','water','harvest','soft-impact','wood'];
  bytes+=audio.reduce((sum,name)=>sum+statSync(new URL('../assets/audio/'+name+'.mp3',import.meta.url)).size,0);
  const startupFiles=['../index.html','../willow.js','../willow.css','../assets/fredoka.woff2','../src/willow/main.js'];
  bytes+=startupFiles.reduce((sum,name)=>sum+statSync(new URL(name,import.meta.url)).size,0);
  assert.ok(bytes<4_850_000,'First-play payload plus room for remaining modules: '+bytes);
  for (const name of ['gardenSign','bridge','blossom','orchard','water','nature']) {
    const suffix={orchard:'storybook-orchard.webp',water:'storybook-river.webp',nature:'nature.mp3'}[name]??(paintedProps[name]??name)+'.png';
    assert.ok(existsSync(new URL(suffix,dir)));
  }
});

test('Scenery leaves crop beds, lanes, points of interest, and buildable areas clear',()=>{
  const farmProtected=[[5,17,10,23],[28,17,36,24],[12,5,16,8],[19,5,23,8]];
  for (const [id,{patches,trees}] of Object.entries(scenery)) {
    assert.ok(new Set(trees.map(p=>p.id)).size>=3);
    assert.ok(patches.length>30);
    const protectedAreas=[...maps[id].roads,...(id==='farm'?farmProtected:[])];
    for (const patch of patches) {
      const x=Math.floor(patch.x/32),y=Math.floor(patch.y/32);
      assert.ok(!protectedAreas.some(rect=>inside(x,y,rect)));
      if (maps[id].water) assert.ok(!inside(x,y,maps[id].water));
      assert.ok(maps[id].nodes.every(n=>Math.hypot(patch.x/32-n.tile[0]-.5,patch.y/32-n.tile[1]-.5)>=.94));
    }
  }
  assert.notEqual(wind(900,210,120,1),wind(1100,210,120,1));
  assert.notEqual(wind(900,210,120,1),wind(900,390,120,1));
});

test('Batch planting and watering are gated and consume only eligible cells left to right',()=>{
  const s=farm();
  s.bag.wheatSeed=2;
  assert.equal(action(s,'plantRow','plot-16-7',{confirmed:true}).ok,false);
  s.chapter=3;
  s.done=['miraWheat','miraCarrot','pipBread'];
  s.tutorial='done';
  assert.equal(action(s,'plantRow','plot-16-7',{}).ok,false);
  ok(s,'plantRow','plot-16-7',{confirmed:true});
  assert.deepEqual(Object.keys(s.plots),['plot-13-7','plot-14-7']);
  assert.equal(count(s,'wheatSeed'),0);
  assert.equal(action(s,'plantRow','plot-16-7',{confirmed:true}).ok,false);
  ok(s,'waterRow','plot-13-7',{confirmed:true});
  assert.ok(Object.values(s.plots).every(plot=>plot.readyAt===START+45_000));
  assert.equal(action(s,'waterRow','plot-13-7',{confirmed:true},START+1).ok,false);
});

test('choosing a seed for an empty plot plants and equips it in one command',()=>{
  const s=farm();
  s.chapter=2;
  s.done=['miraWheat'];
  s.tutorial='done';
  s.bag.carrotSeed=2;
  ok(s,'plant','plot-13-7',{crop:'carrot',equip:true});
  assert.equal(s.selectedCrop,'carrot');
  assert.equal(count(s,'carrotSeed'),1);
  assert.equal(s.plots['plot-13-7'].crop,'carrot');
  assert.equal(action(s,'plant','plot-13-7',{crop:'wheat',equip:true}).ok,false);
  assert.equal(s.selectedCrop,'carrot');
  assert.equal(count(s,'wheatSeed'),3);
});
