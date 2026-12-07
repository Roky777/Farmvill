import {HOME, center, crops, species, items, recipes, quests, templates, milestones, villagers, decor, minutes, TILE} from './content.js?v=2d3d22fe575e';
import {maps, nodes, canReach, validPlacement, footClear, validateMaps} from './maps.js?v=2d3d22fe575e';

export const DEFAULT_LOOK = {hair:0,skin:1,shirt:0};
export const DEFAULT_SETTINGS = {music:.4,effects:.55,reduced:false,assist:false,help:true};
export const count = (state,id) => state.bag[id] ?? 0;
export const has = (state,needs) => Object.entries(needs).every(([id,qty])=>count(state,id)>=qty);
export const availableQuests = state => quests.filter(q=>q.chapter===state.chapter && !state.done.includes(q.id))
  .slice(0,state.chapter===5?3:1);
export const canRing = state => state.chapter===5 && !state.flags.restored && !availableQuests(state).length;
export const selectedGoal = state => {
  const chosen=[...availableQuests(state),...state.orders].find(q=>q.id===state.pin);
  if (chosen) return chosen;
  if (nodes[state.pin] || state.pin==='decorate') return {id:state.pin,title:nodes[state.pin]?.name ?? 'Decorate your farm',target:state.pin};
  return availableQuests(state)[0] ?? (canRing(state)?{id:'bell',title:'Ring the market bell',target:'bell'}:null);
};
export const plotPhase = (plot,now) => !plot?'empty':!plot.readyAt?'dry':plot.readyAt>now?'growing':'ready';
export const cyclePhase = (cycle,now) => !cycle?.readyAt?'idle':cycle.readyAt>now?'running':'ready';
const integer = value => Number.isSafeInteger(value) && value>=0;
const inRange = (value,max) => integer(value) && value<max;
const dictionary = value => value && typeof value==='object' && !Array.isArray(value);
const record = (value,valid) => dictionary(value) && Object.entries(value).every(([id,entry])=>valid(id,entry));
const smallList = (values,valid) => Array.isArray(values) && new Set(values).size===values.length && values.every(valid);
const lookValid = look => look && inRange(look.hair,3) && inRange(look.skin,4) && inRange(look.shirt,4);
const settingsValid = settings => settings && ['music','effects'].every(key=>Number.isFinite(settings[key]) && settings[key]>=0 && settings[key]<=1)
  && ['reduced','assist','help'].every(key=>typeof settings[key]==='boolean');
const validNeeds = needs => record(needs,(key,n)=>items[key] && integer(n) && n>0);
const validLocation = (state,player) => player && maps[player.mapId]?.chapter<=state.chapter && Number.isFinite(player.x) &&
  Number.isFinite(player.y) && ['north','south','east','west'].includes(player.facing) &&
  footClear(player.mapId,player.x,player.y,state.decorations);
const homePlayer = () => ({mapId:'farm',...center(HOME),facing:'north'});
export function createFarm(look=DEFAULT_LOOK,settings=DEFAULT_SETTINGS) {
  return {player:homePlayer(),look:{...look},settings:{...settings},coins:10,bag:{wheatSeed:3},
    plots:{},animals:{},jobs:{},decorations:[],nextDecor:1,chapter:1,done:[],flags:{},tutorial:'plant',tutorialPlot:null,
    selectedCrop:'wheat',pin:null,discoveries:[],introduced:[],orders:[],cursor:0,nextOrder:1,catches:{},gather:{},scoops:{}};
}
export function validateFarm(state) {
  if (!state || !integer(state.coins) || !inRange(state.chapter-1,5) || !lookValid(state.look) || !settingsValid(state.settings) ||
      !record(state.bag,(id,n)=>items[id] && integer(n)) ||
      !record(state.plots,(id,p)=>nodes[id]?.type==='plot' && nodes[id].chapter<=state.chapter && crops[p?.crop]?.chapter<=state.chapter &&
        integer(p.plantedAt) && (p.readyAt===null || (integer(p.wateredAt) && integer(p.readyAt) && p.readyAt>p.wateredAt))) ||
      !record(state.animals,(id,a)=>species[a?.species]?.chapter<=state.chapter && [a.species+'1',a.species+'2'].includes(id) &&
        (a.readyAt===null || integer(a.readyAt))) ||
      !record(state.jobs,(id,j)=>recipes[j?.recipe]?.station===id && recipes[j.recipe].chapter<=state.chapter &&
        recipes[j.recipe].duration>0 && integer(j.readyAt) && validNeeds(j.paid) && integer(j.cost)) ||
      !Array.isArray(state.decorations) || state.decorations.length>30 ||
      !state.decorations.every(p=>p && integer(p.id) && p.id>0 && p.id<state.nextDecor && decor[p.item] &&
        integer(p.x) && integer(p.y) && [0,1].includes(p.rotation) && (!p.rotation || decor[p.item].rotate)) ||
      new Set(state.decorations.map(p=>p.id)).size!==state.decorations.length ||
      !integer(state.nextDecor) || state.nextDecor<1 ||
      !smallList(state.done,id=>quests.some(q=>q.id===id && q.chapter<=state.chapter)) ||
      quests.some(q=>q.chapter<state.chapter && !state.done.includes(q.id)) ||
      !record(state.flags,(id,v)=>['flower','annex','restored','gardenSign'].includes(id) && v===true) ||
      (state.flags.restored && (state.chapter!==5 || quests.some(q=>!state.done.includes(q.id)))) ||
      !['plant','water','wait','deliver','done'].includes(state.tutorial) ||
      !(state.tutorialPlot===null || nodes[state.tutorialPlot]?.type==='plot') || !crops[state.selectedCrop] ||
      !smallList(state.discoveries,id=>Object.hasOwn(milestones,id)) || !smallList(state.introduced,id=>Object.hasOwn(villagers,id)) ||
      !Array.isArray(state.orders) || state.orders.length>3 || !integer(state.cursor) || state.cursor>=templates.length ||
      !integer(state.nextOrder) || state.nextOrder<1 ||
      !state.orders.every(o=>o && typeof o.id==='string' && /^order-[1-9]\d*$/.test(o.id) && Number(o.id.slice(6))<state.nextOrder &&
        templates.some(t=>t.id===o.template && t.chapter<=state.chapter) && typeof o.title==='string' && o.target==='board' &&
        validNeeds(o.needs) && integer(o.reward)) ||
      new Set(state.orders.map(o=>o.id)).size!==state.orders.length ||
      new Set(state.orders.map(o=>o.template)).size!==state.orders.length ||
      !(state.pin===null || state.pin==='decorate' || nodes[state.pin] || quests.some(q=>q.id===state.pin) || state.orders.some(o=>o.id===state.pin)) ||
      !record(state.catches,(id,n)=>nodes[id]?.type==='fish' && integer(n)) ||
      !record(state.gather,(id,n)=>nodes[id]?.type==='gather' && integer(n)) ||
      !record(state.scoops,(id,n)=>species[id] && integer(n))) return false;
  const safe={...state,player:homePlayer()};
  return state.decorations.every(p=>validPlacement(safe,p));
}
export function repairLocation(state) {
  if (!validLocation(state,state.player)) state.player=homePlayer();
}
export function validateContent() {
  validateMaps();
  const unique = values=>new Set(values.map(v=>v.id)).size===values.length;
  const sources={};
  const source=(id,ch)=>{sources[id]=Math.min(sources[id]??Infinity,ch);};
  for (const c of Object.values(crops)) {
    if (c.duration<=0 || !integer(c.cost) || c.yield<1) throw Error('Invalid crop '+c.id);
    source(c.id,c.chapter);
  }
  for (const a of Object.values(species)) {
    if (!(a.duration>0) || !items[a.feed] || !nodes[a.pen] || sources[a.input]>a.chapter) throw Error('Invalid animal '+a.name);
    source(a.product,a.chapter);
  }
  for (const n of Object.values(nodes)) {
    if (n.type==='gather') source(n.item,maps[n.mapId].chapter);
    if (n.type==='fish') n.catches.forEach(id=>source(id,maps[n.mapId].chapter));
  }
  for (const r of Object.values(recipes)) {
    if (!nodes[r.station] || nodes[r.station].chapter>r.chapter || !validNeeds(r.inputs) ||
        !integer(r.cost) || !integer(r.duration) || (!decor[r.output] && !r.duration) ||
        Object.keys(r.inputs).some(id=>!(sources[id]<=r.chapter))) throw Error('Invalid recipe '+r.id);
    source(r.output,r.chapter);
  }
  if (!unique(quests) || !unique(templates)) throw Error('Duplicate order IDs');
  for (const q of [...quests,...templates]) {
    if (!validNeeds(q.needs) || !integer(q.reward) || (q.target && !nodes[q.target]) ||
        Object.keys(q.needs).some(id=>!(sources[id]<=q.chapter))) throw Error('Invalid delivery '+q.id);
  }
  for (const t of templates) {
    if (Object.entries(t.needs).reduce((sum,[id,n])=>sum+items[id].price*n,0)>=t.reward) throw Error('Invalid reward '+t.id);
  }
}
function change(state,id,delta) {
  const total=count(state,id)+delta;
  if (total) state.bag[id]=total;
  else delete state.bag[id];
}
function spend(state,needs) {
  for (const [id,qty] of Object.entries(needs)) change(state,id,-qty);
}
function discover(state,id) {
  if (!state.discoveries.includes(id)) state.discoveries.push(id);
}
export function fillOrders(state,excluded=null) {
  while (state.orders.length<3) {
    let found=false;
    for (let i=0;i<templates.length;i++) {
      const template=templates[state.cursor];
      state.cursor=(state.cursor+1)%templates.length;
      if (template.id===excluded || template.chapter>state.chapter || state.orders.some(o=>o.template===template.id)) continue;
      state.orders.push({id:'order-'+state.nextOrder++,template:template.id,title:template.title,
        needs:{...template.needs},reward:template.reward,target:'board'});
      found=true;
      break;
    }
    if (!found) return;
  }
}
export function canSkip(state,order) {
  return templates.some(t=>t.chapter<=state.chapter && !state.orders.some(o=>o.template===t.id) && t.id!==order.template);
}
export function recoverySeed(state) {
  const absent=id=>!count(state,crops[id].seed) && !Object.values(state.plots).some(p=>p.crop===id);
  const goal=selectedGoal(state);
  for (const id of ['carrot','pumpkin','sunflower']) {
    if (goal?.needs?.[id]>count(state,id) && absent(id) && state.coins<crops[id].cost) return id;
  }
  return absent('wheat')?'wheat':null;
}
const success = (message='',effect='confirm') => ({ok:true,message,effect});
const failure = (message='That action is unavailable.') => ({ok:false,message});
const quantity = n => integer(n) && n>0;
const give = (s,id,n=1,effect='collect') => {
  change(s,id,n);
  return success('+'+n+' '+items[id].name,effect);
};
function requireSpend(state,needs,confirmed) {
  for (const [id,n] of Object.entries(needs)) {
    if (count(state,id)<n) return failure('Need '+(n-count(state,id))+' more '+items[id].name.toLowerCase()+'.');
  }
  const goal=selectedGoal(state);
  if (!confirmed && goal?.needs && Object.entries(needs).some(([id,n])=>
    goal.needs[id] && count(state,id)-n<goal.needs[id])) {
    return {...failure('Save these items for '+goal.title+'?'),confirm:true};
  }
  return null;
}
function plantAction(s,c,target,now) {
  const plot=s.plots[target.id], phase=plotPhase(plot,now), crop=crops[c.crop ?? s.selectedCrop];
  if (c.type==='plant' && phase==='empty' && crop?.chapter<=s.chapter && count(s,crop.seed)>0) {
    change(s,crop.seed,-1);
    if (c.equip) s.selectedCrop=crop.id;
    s.plots[target.id]={crop:crop.id,plantedAt:now,readyAt:null};
    if (s.tutorial==='plant' && crop.id==='wheat') {
      s.tutorial='water';
      s.tutorialPlot=target.id;
    }
    return success(crop.name+' planted','plant');
  }
  if (c.type==='water' && phase==='dry') {
    plot.wateredAt=now;
    plot.readyAt=now+crops[plot.crop].duration;
    if (s.tutorial==='water' && s.tutorialPlot===target.id) s.tutorial='wait';
    return success('Watered','water');
  }
  if (c.type==='harvest' && phase==='ready') {
    delete s.plots[target.id];
    discover(s,'firstHarvest');
    if (s.tutorialPlot===target.id && s.tutorial==='wait') s.tutorial='deliver';
    return give(s,plot.crop,crops[plot.crop].yield,'harvest');
  }
  if (c.type==='cancelPlant' && phase==='dry') {
    delete s.plots[target.id];
    if (s.tutorialPlot===target.id && s.tutorial==='water') {
      s.tutorial='plant';
      s.tutorialPlot=null;
    }
    return give(s,crops[plot.crop].seed);
  }
  return failure(c.type==='plant'?'Choose a seed you own.':'This plot is not ready for that action.');
}
function animalAction(s,c,target,now) {
  const a=species[target.species], current=s.animals[c.animal];
  if (c.type==='buyAnimal') {
    if (!s.animals[target.species+'1'] || s.animals[target.species+'2']) return failure('The pen is full.');
    if (s.coins<a.cost) return failure('Need '+(a.cost-s.coins)+' more coins.');
    s.coins-=a.cost;
    s.animals[target.species+'2']={species:target.species,readyAt:null};
    return success(a.name+' joined your farm','coin');
  }
  if (!current || current.species!==target.species) return failure();
  const phase=cyclePhase(current,now);
  if (c.type==='feed' && phase==='idle') {
    if (!count(s,a.feed)) return failure('Make feed at the bin.');
    change(s,a.feed,-1);
    current.readyAt=now+a.duration;
    return success(a.name+' fed','feed');
  }
  if (c.type==='collectAnimal' && phase==='ready') {
    current.readyAt=null;
    discover(s,'firstProduct');
    return give(s,a.product);
  }
  return failure('Check back when the animal is ready.');
}
function feedAction(s,c,now) {
  const a=species[c.species];
  if (!a || a.chapter>s.chapter) return failure();
  if (c.type==='makeFeed') {
    const issue=requireSpend(s,{[a.input]:1},c.confirmed);
    if (issue) return issue;
    change(s,a.input,-1);
    return give(s,a.feed,2,'feed');
  }
  if (c.type==='buyFeed') {
    if (s.coins<a.fee) return failure('Need '+(a.fee-s.coins)+' more coins.');
    s.coins-=a.fee;
    return give(s,a.feed,1,'coin');
  }
  const animals=Object.values(s.animals).filter(entry=>entry.species===c.species);
  if (count(s,a.feed) || !animals.length || animals.some(entry=>entry.readyAt!==null) || (s.scoops[c.species]??0)>now) {
    return failure('The spare scoop is unavailable.');
  }
  s.scoops[c.species]=now+minutes(120);
  return give(s,a.feed);
}
function stationAction(s,c,target,now) {
  const job=s.jobs[target.id], phase=cyclePhase(job,now), recipe=recipes[c.recipe];
  if (c.type==='startJob' && phase==='idle' && recipe?.station===target.id && recipe.chapter<=s.chapter) {
    const issue=requireSpend(s,recipe.inputs,c.confirmed);
    if (issue) return issue;
    if (s.coins<recipe.cost) return failure('Need '+(recipe.cost-s.coins)+' more coins.');
    spend(s,recipe.inputs);
    s.coins-=recipe.cost;
    if (!recipe.duration) {
      discover(s,'firstRecipe');
      return give(s,recipe.output);
    }
    s.jobs[target.id]={recipe:recipe.id,readyAt:now+recipe.duration,paid:{...recipe.inputs},cost:recipe.cost};
    return success(recipe.name+' started','plant');
  }
  if (c.type==='cancelJob' && phase==='running' && c.confirmed) {
    for (const [id,amount] of Object.entries(job.paid)) change(s,id,amount);
    s.coins+=job.cost;
    delete s.jobs[target.id];
    return success('Ingredients returned');
  }
  if (c.type==='collectJob' && phase==='ready') {
    delete s.jobs[target.id];
    discover(s,'firstRecipe');
    return give(s,recipes[job.recipe].output);
  }
  return failure(phase==='ready'?'Your goods are ready to collect.':'Check the station again.');
}
function deliver(s,c,target) {
  const story=availableQuests(s).find(q=>q.id===c.order);
  const order=story ?? s.orders.find(q=>q.id===c.order);
  if (!order || (target.id!=='board' && (!story || target.id!==story.target))) return failure('That order has changed.');
  if (story?.id==='miraWheat' && s.tutorial!=='deliver') return failure('Harvest your first wheat.');
  const issue=requireSpend(s,order.needs,true);
  if (issue) return issue;
  spend(s,order.needs);
  s.coins+=order.reward;
  if (s.pin===order.id) s.pin=null;
  if (story) {
    s.done.push(order.id);
    if (story.id==='miraWheat') s.tutorial='done';
    if (s.chapter<5 && !availableQuests(s).length) {
      s.chapter++;
      for (const [id,a] of Object.entries(species)) if (a.chapter===s.chapter) {
        s.animals[id+'1']={species:id,readyAt:null};
        change(s,a.feed,1);
      }
    }
  } else s.orders=s.orders.filter(o=>o.id!==order.id);
  fillOrders(s);
  return success(order.title+' · +'+order.reward+' coins','quest');
}
const localKinds = {
  plant:'plot',water:'plot',harvest:'plot',cancelPlant:'plot',plantRow:'plot',waterRow:'plot',
  feed:'animal',collectAnimal:'animal',buyAnimal:'animal',makeFeed:'feed',buyFeed:'feed',spareFeed:'feed',
  startJob:'station',cancelJob:'station',collectJob:'station',buySeed:'shop',sell:'shop',deliver:['board','npc'],
  skip:'board',gift:'sign',recovery:'sign',talk:'npc',gather:'gather',reel:'fish',annex:'annex',ring:'bell',
};
export function applyCommand(s,c,now) {
  const target=nodes[c.target], kinds=localKinds[c.type];
  if (kinds && (!target || ![kinds].flat().includes(target.type) || target.chapter>s.chapter ||
    !canReach(s.player,target,s.decorations))) return failure('Move a little closer.');
  if (kinds==='plot') {
    if (c.type!=='plantRow' && c.type!=='waterRow') return plantAction(s,c,target,now);
    if (s.chapter<3 || !c.confirmed) return failure();
    let changed=0;
    for (const p of Object.values(nodes).filter(n=>n.type==='plot' && n.row===target.row && n.chapter<=s.chapter)) {
      if (plantAction(s,{...c,type:c.type==='plantRow'?'plant':'water'},p,now).ok) changed++;
    }
    return changed?success(changed+' plots tended',c.type==='plantRow'?'plant':'water'):failure('No plots are ready for this.');
  }
  if (kinds==='animal') return animalAction(s,c,target,now);
  if (kinds==='feed') return feedAction(s,c,now);
  if (kinds==='station') return stationAction(s,c,target,now);
  switch (c.type) {
    case 'move':
      if (!validLocation(s,c.player) || c.player.mapId!==s.player.mapId) return failure('Use a marked path.');
      s.player={...c.player};
      return success();
    case 'home':
      s.player=homePlayer();
      return success('Back at Willow Farm');
    case 'travel': {
      const exit=maps[s.player.mapId].exits.find(e=>e.id===c.exit);
      if (!exit || exit.chapter>s.chapter) return failure('This path is still closed.');
      const [w,h]=maps[s.player.mapId].size;
      const x=s.player.x/TILE,y=s.player.y/TILE, along=Math.floor(['east','west'].includes(exit.side)?y:x);
      const near={east:x>w-1,west:x<1,north:y<1,south:y>h-1};
      if (!near[exit.side] || along<exit.from || along>exit.to) return failure('Try the path again.');
      if (exit.id==='farmEast') discover(s,'homeGate');
      s.player={mapId:exit.target,...center(exit.arrival),facing:s.player.facing};
      return success(maps[exit.target].name);
    }
    case 'look':
      if (!lookValid(c.look) || (s.player.mapId!=='farm' || !canReach(s.player,nodes.house,s.decorations))) return failure();
      s.look={...c.look};
      return success('Look updated');
    case 'settings':
      if (!settingsValid(c.settings)) return failure();
      s.settings={...c.settings};
      return success();
    case 'select':
      if (!(crops[c.crop]?.chapter<=s.chapter)) return failure();
      s.selectedCrop=c.crop;
      return success();
    case 'pin':
      if (c.id!==null && c.id!=='decorate' && !(nodes[c.id]?.chapter<=s.chapter) &&
        ![...availableQuests(s),...s.orders].some(o=>o.id===c.id)) return failure();
      s.pin=c.id;
      return success('Goal pinned');
    case 'buySeed': {
      const crop=crops[c.crop];
      if (!(crop?.chapter<=s.chapter) || !quantity(c.quantity)) return failure();
      const cost=crop.cost*c.quantity;
      if (s.coins<cost) return failure('Need '+(cost-s.coins)+' more coins.');
      s.coins-=cost;
      return give(s,crop.seed,c.quantity,'coin');
    }
    case 'sell': {
      if (!(items[c.item]?.price>0) || !quantity(c.quantity)) return failure();
      const issue=requireSpend(s,{[c.item]:c.quantity},c.confirmed);
      if (issue) return issue;
      const coins=items[c.item].price*c.quantity;
      change(s,c.item,-c.quantity);
      s.coins+=coins;
      return success('+'+coins+' coins','coin');
    }
    case 'deliver': return deliver(s,c,target);
    case 'skip': {
      const order=s.orders.find(o=>o.id===c.order);
      if (!order || !canSkip(s,order)) return failure();
      s.orders=s.orders.filter(o=>o.id!==order.id);
      if (s.pin===c.order) s.pin=null;
      fillOrders(s,order.template);
      return success('New order on the board');
    }
    case 'gift':
      if (s.flags.flower) return failure('Your flower is already yours.');
      s.flags.flower=true;
      return give(s,'pot');
    case 'recovery': {
      const crop=recoverySeed(s);
      return crop?give(s,crops[crop].seed):failure('Your farm has seeds to grow.');
    }
    case 'talk':
      if (target.id==='mira') discover(s,'marketSquare');
      if (!s.introduced.includes(target.id)) s.introduced.push(target.id);
      if (s.introduced.length===4) discover(s,'villagers');
      return success();
    case 'discover':
      if (target?.type!=='discovery' || target.mapId!==s.player.mapId || Math.hypot(target.x-s.player.x,target.y-s.player.y)>64 ||
          (target.id==='blossomLookout' && s.chapter<4)) return failure();
      if (s.discoveries.includes(target.id)) return failure();
      discover(s,target.id);
      if (target.id==='blossomLookout' && !s.flags.gardenSign && decor.gardenSign) {
        s.flags.gardenSign=true;
        change(s,'gardenSign',1);
        return success('Blossom Lookout · Garden sign earned','quest');
      }
      return success(target.name+' discovered','quest');
    case 'gather':
      if ((s.gather[target.id]??0)>now) return failure('Give it a little time to grow back.');
      s.gather[target.id]=now+minutes(target.time);
      return give(s,target.item);
    case 'reel': {
      const cast=c.cast;
      if (!cast || cast.target!==target.id || cast.index!==(s.catches[target.id]??0) || !integer(c.pressedAt) ||
          c.pressedAt>now || c.pressedAt<cast.bite || c.pressedAt>cast.end) {
        return failure('Try casting again.');
      }
      const index=cast.index;
      s.catches[target.id]=index+1;
      return give(s,target.catches[index%target.catches.length],1,'reel');
    }
    case 'annex':
      if (s.flags.annex || s.coins<90) return failure(s.flags.annex?'The annex is already open.':'The annex costs 90 coins.');
      s.coins-=90;
      s.flags.annex=true;
      return success('Farm annex opened','quest');
    case 'place': {
      if (s.player.mapId!=='farm') return failure('Decorate at home.');
      const old=s.decorations.find(p=>p.id===c.piece.id), piece={...c.piece,item:old?.item??c.piece.item,id:old?.id??s.nextDecor};
      if ((!old && !count(s,piece.item)) || (c.piece.id && !old) || !validPlacement(s,piece)) return failure('Pick an open spot.');
      if (!old) {
        s.nextDecor++;
        change(s,piece.item,-1);
      }
      s.decorations=s.decorations.filter(p=>p.id!==piece.id).concat(piece);
      return success(old?'Decoration moved':'Decoration placed');
    }
    case 'store': {
      const old=s.decorations.find(p=>p.id===c.id);
      if (s.player.mapId!=='farm' || !old) return failure();
      s.decorations=s.decorations.filter(p=>p.id!==c.id);
      return give(s,old.item);
    }
    case 'ring':
      if (!canRing(s)) return failure('Deliver all three Market Day baskets.');
      s.flags.restored=true;
      discover(s,'restored');
      change(s,'pennant',1);
      return success('Willowbank Market is restored!','quest');
    default: return failure();
  }
}
export function startCast(state,target,now,practice=false) {
  if (target?.type!=='fish' || state.chapter<3 || !canReach(state.player,target,state.decorations)) return null;
  const index=state.catches[target.id]??0;
  const bite=now+1500+((index*907+Number(target.id.at(-1))*593)%2001);
  return {target:target.id,index,bite,end:bite+(practice || state.settings.assist?5000:2500)};
}
