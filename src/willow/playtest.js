import {HOME,center,crops,items,quests,species,decor,minutes} from './content.js?v=37821c8185bd';
import {maps,nodes,footClear} from './maps.js?v=37821c8185bd';
import {count,createFarm,fillOrders,selectedGoal} from './game.js?v=37821c8185bd';

export const SCENARIOS=[
  {id:'fresh',chapter:1,title:'First arrival',detail:'Three wheat seeds and the opening tutorial.'},
  {id:'firstWheat',chapter:1,title:'First wheat ready',detail:'Harvest immediately, then deliver to Mira.',target:'plot-13-7'},
  {id:'morning',chapter:2,title:'Morning Stall',detail:'Try the first chicken, carrots, or the oven.',target:'coop'},
  {id:'river',chapter:3,title:'Both Sides of the River',detail:'Start at the river with fishing and bridge repair open.',target:'fish0'},
  {id:'gathering',chapter:4,title:'A Place to Gather',detail:'The orchard, cow, dairy bench, and annex are open.',target:'barn'},
  {id:'baskets',chapter:5,title:'Market Day baskets',detail:'Start at the market board with three baskets to fill.',target:'board'},
  {id:'bell',chapter:5,title:'Ring the bell',detail:'All three baskets are complete. Preview the celebration.',target:'bell'},
  {id:'restored',chapter:5,title:'After Market Day',detail:'Preview the restored plaza or head home to decorate.',target:'bell'},
];

export const DESTINATIONS=[
  ['home','Farmhouse'],['plot-13-7','Starter field'],['sign','Farm sign'],['feed','Feed Bin'],['coop','Coop'],
  ['oven','Oven'],['workbench','Workbench'],['jamPot','Jam Pot'],['dairy','Dairy Bench'],['barn','Barn'],
  ['annex','Farm annex'],['board','Market board'],['shop','Seed shop'],['mira','Mira'],['pip','Pip'],['dev','Dev'],
  ['bell','Market bell'],['fish0','River · Fishing spot A'],['fish1','River · Fishing spot B'],['fish2','River · Fishing spot C'],
  ['wood0','Acorn Grove'],['apple0','Blossom Orchard'],
];

const ok=(message,extra={})=>({ok:true,message,...extra});
const fail=message=>({ok:false,message});
export function jumpPoint(state,id) {
  if (id==='home') return {mapId:'farm',...center(HOME),facing:'north'};
  const node=nodes[id];
  if (!node || !DESTINATIONS.some(([key])=>key===id) ||
      Math.max(maps[node.mapId].chapter,node.chapter)>state.chapter) return null;
  const {x,y,mapId}=node;
  const offsets=[[0,24,'north'],[-24,0,'east'],[24,0,'west'],[0,-24,'south'],[0,0,'north']];
  const approach=offsets.find(([dx,dy])=>(node.side!=='south' || dy>=-15) &&
    footClear(mapId,x+dx,y+dy,state.decorations));
  if (!approach) return null;
  const [dx,dy,dir]=approach;
  return {mapId,x:x+dx,y:y+dy,facing:dir};
}

function scenarioFarm(scenario,now,previous,settings) {
  const state=createFarm(previous?.look,previous?.settings??settings);
  const {id,chapter,target}=scenario;
  state.chapter=chapter;
  state.done=quests.filter(q=>q.chapter<chapter || ['bell','restored'].includes(id)).map(q=>q.id);
  if (chapter>1) {
    state.coins=chapter===2?25:80;
    state.tutorial='done';
    state.discoveries=['firstHarvest','homeGate','marketSquare'];
    state.introduced=['mira'];
    for (const [kind,animal] of Object.entries(species)) if (animal.chapter<=chapter) {
      state.animals[kind+'1']={species:kind,readyAt:null};
      state.bag[animal.feed]=1;
    }
    fillOrders(state);
  }
  if (id==='firstWheat') {
    state.tutorial='wait';
    state.tutorialPlot=target;
    state.bag.wheatSeed=2;
    state.plots[target]={crop:'wheat',plantedAt:now-46_000,wateredAt:now-45_000,readyAt:now};
  }
  if (id==='restored') {
    state.flags.restored=true;
    state.discoveries.push('restored');
    state.bag.pennant=1;
  }
  if (target) state.player=jumpPoint(state,target);
  return state;
}

export function activeTimers(state,now) {
  return Object.values(state?.plots??{}).concat(Object.values(state?.animals??{}),Object.values(state?.jobs??{}))
    .map(item=>item.readyAt).filter(at=>at>now).sort((a,b)=>a-b);
}

const inventoryGroups={
  supplies:['wood','reed','berry','apple','wheat','carrot','egg','milk','chickenFeed','cowFeed'],
  decor:Object.keys(decor).filter(id=>id!=='pennant'),
};
function stockBag(state,ids,n) {
  for (const id of ids) state.bag[id]=Math.max(count(state,id),n);
}
export async function runPlaytest(store,command,position,settings) {
  if (!store.playtest) return fail('Open the playtest farm first.');
  const raw=store.raw, now=store.clock.now();
  if (command.type==='scenario') {
    const scenario=SCENARIOS.find(s=>s.id===command.id);
    if (!scenario) return fail('Choose a checkpoint.');
    await store.write(scenarioFarm(scenario,now,store.state,settings),raw);
    return ok(scenario.title+' loaded',{enter:true});
  }
  if (!store.state) return fail('Start a farm or load a checkpoint first.');
  const state=structuredClone(store.state);
  if (position) state.player={...position};
  let message, floor=0, destination=false;
  switch (command.type) {
    case 'jump': {
      const target=jumpPoint(state,command.id);
      if (!target) return fail('That stop is unavailable in this chapter.');
      state.player=target;
      message='Jumped to '+DESTINATIONS.find(([id])=>id===command.id)[1];
      destination=true;
      break;
    }
    case 'time': {
      const timers=activeTimers(state,now);
      if (command.id==='next') floor=timers[0];
      else if (command.id==='all') floor=timers.at(-1);
      else if (command.id==='short') floor=now+45_000;
      else if (command.id==='medium') floor=now+minutes(2);
      else if (command.id==='long') floor=now+minutes(10);
      if (!floor) return fail('There are no running timers.');
      message='Playtest clock advanced';
      break;
    }
    case 'goal': {
      const goal=selectedGoal(state);
      if (!goal?.needs) return fail('Pin a delivery with item requirements first.');
      for (const [id,n] of Object.entries(goal.needs)) stockBag(state,[id],n);
      message='Filled bag for '+goal.title;
      break;
    }
    case 'stock': {
      if (command.id==='coins') state.coins+=100;
      else if (command.id==='seeds') stockBag(state,Object.values(crops).filter(c=>c.chapter<=state.chapter).map(c=>c.seed),6);
      else if (Object.hasOwn(inventoryGroups,command.id)) stockBag(state,inventoryGroups[command.id],6);
      else return fail('Choose a supply pack.');
      message=command.id==='coins'?'+100 coins':'Supplies added to your bag';
      break;
    }
    case 'item':
      if (!Object.hasOwn(items,command.id) || ![1,10].includes(command.quantity)) return fail('Choose a valid item.');
      state.bag[command.id]=count(state,command.id)+command.quantity;
      message='+'+command.quantity+' '+items[command.id].name;
      break;
    default: return fail('Choose a playtest tool.');
  }
  await store.write(state,raw,floor);
  return ok(message,{destination});
}
