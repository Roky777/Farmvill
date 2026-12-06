import assert from 'node:assert/strict';
import {test} from 'node:test';
import {PRIMARY,BACKUP,PLAYTEST,FarmStore,createClock} from '../src/willow/save.js';
import {SCENARIOS,jumpPoint,runPlaytest} from '../src/willow/playtest.js';
import {canRing,plotPhase,validateFarm} from '../src/willow/game.js';

const NOW=1_900_000_000_000;
function harness() {
  const data=new Map();
  const storage={
    getItem:key=>data.get(key)??null,
    setItem:(key,value)=>data.set(key,value),
    removeItem:key=>data.delete(key),
  };
  const lock=async work=>work();
  const slot=playtest=>new FarmStore(storage,lock,createClock(()=>NOW,()=>0),{playtest});
  return {storage,slot};
}

test('all checkpoints produce valid isolated farms at their intended locations',async()=>{
  const {slot}=harness(), store=slot(true);
  for (const scenario of SCENARIOS) {
    assert.equal((await runPlaytest(store,{type:'scenario',id:scenario.id})).ok,true);
    assert.equal(store.state.chapter,scenario.chapter);
    assert.ok(validateFarm(store.state));
    if (scenario.target) assert.deepEqual(store.state.player,jumpPoint(store.state,scenario.target));
    if (scenario.id==='bell') assert.ok(canRing(store.state));
    if (scenario.id==='restored') assert.equal(store.state.bag.pennant,1);
    if (scenario.id==='firstWheat') assert.equal(plotPhase(store.state.plots[scenario.target],NOW),'ready');
  }
});

test('playtest startup, inventory, clock and restart cannot change the regular farm',async()=>{
  const {storage,slot}=harness(), regular=slot(false), debug=slot(true);
  await regular.start();
  await regular.command({type:'select',crop:'wheat'});
  const regularRaw=storage.getItem(PRIMARY), regularBackup=storage.getItem(BACKUP);
  assert.equal((await runPlaytest(regular,{type:'scenario',id:'restored'})).ok,false);
  await debug.load();
  assert.equal(debug.state,undefined);
  await runPlaytest(debug,{type:'scenario',id:'fresh'});
  assert.notEqual(storage.getItem(PLAYTEST),null);
  const jump=await runPlaytest(debug,{type:'jump',id:'plot-13-7'});
  assert.ok(jump.destination);
  await debug.command({type:'plant',target:'plot-13-7'});
  await debug.command({type:'water',target:'plot-13-7'});
  await runPlaytest(debug,{type:'time',id:'next'});
  assert.equal(debug.clock.now(),NOW+45_000);
  assert.equal(regular.clock.now(),NOW);
  assert.equal((await debug.command({type:'harvest',target:'plot-13-7'})).ok,true);
  const reopened=slot(true);
  await reopened.load();
  assert.equal(reopened.clock.now(),NOW+45_000);
  assert.equal(reopened.state.bag.wheat,2);
  assert.equal(storage.getItem(PRIMARY),regularRaw);
  assert.equal(storage.getItem(BACKUP),regularBackup);
  await reopened.restart();
  assert.equal(storage.getItem(PLAYTEST),null);
  assert.equal(storage.getItem(PLAYTEST+'.backup'),null);
  assert.equal(storage.getItem(PRIMARY),regularRaw);
  assert.equal(storage.getItem(BACKUP),regularBackup);
});

test('tools preserve locked gates, validate inventory requests, and reject a stale test save',async()=>{
  const {slot}=harness(), a=slot(true), b=slot(true);
  await runPlaytest(a,{type:'scenario',id:'morning'});
  assert.equal((await runPlaytest(a,{type:'jump',id:'fish0'})).ok,false);
  assert.equal((await runPlaytest(a,{type:'item',id:'__proto__',quantity:10})).ok,false);
  await runPlaytest(a,{type:'goal'});
  assert.equal(a.state.bag.carrot,2);
  assert.equal(a.state.bag.egg,1);
  await b.load();
  await runPlaytest(a,{type:'item',id:'wheat',quantity:10});
  await assert.rejects(runPlaytest(b,{type:'time',id:'long'}),{code:'stale'});
  assert.equal(b.clock.now(),NOW);
  assert.equal(b.state.bag.wheat,undefined);
  assert.equal(a.state.bag.wheat,10);
});
