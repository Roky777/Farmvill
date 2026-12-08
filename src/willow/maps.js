import {TILE, HOME, center, plots, villagers, decor} from './content.js?v=258f4564df77';

const node = (id,type,tile,name,options={}) => ({id,type,tile,name,chapter:1,...options});
const prop = (art,rect,scale) => ({art,rect,scale});
const gate = (id,side,from,to,target,arrival,chapter,name) => ({id,side,from,to,target,arrival,chapter,name});
const farm = {
  name:'Willow Farm', size:[40,28], chapter:1, arrivals:[HOME,[37,14]],
  roads:[[0,13,39,15],[7,10,9,16],[12,8,15,13],[19,8,22,13],[28,11,36,13],[10,15,25,16],[9,19,26,20],[27,15,29,25]],
  props:[prop('house',[5,5,10,9]),prop('coop',[27,6,31,10]),prop('barn',[33,6,37,10]),
    prop('workbench',[11,17,12,18]),prop('oven',[15,17,16,18]),prop('jamPot',[19,17,20,18]),prop('dairy',[23,17,24,18])],
  nodes:[...plots,node('house','house',[8,10],'Farmhouse'),node('sign','sign',[11,14],'Farm sign'),
    node('workbench','station',[11,19],'Workbench',{chapter:3,side:'south'}),
    node('oven','station',[15,19],'Oven',{chapter:2,side:'south'}),
    node('jamPot','station',[19,19],'Jam Pot',{chapter:3,side:'south'}),
    node('dairy','station',[23,19],'Dairy Bench',{chapter:4,side:'south'}),
    node('coop','animal',[29,11],'Chicken coop',{chapter:2,side:'south',species:'chicken'}),
    node('feed','feed',[31,11],'Feed Bin',{chapter:2,side:'south'}),
    node('barn','animal',[35,11],'Cow barn',{chapter:4,side:'south',species:'cow'}),
    node('annex','annex',[29,17],'Farm annex',{chapter:4})],
  exits:[gate('farmEast','east',13,15,'village',[2,13],1,'Village')],
};
const village = {
  name:'Market Village',size:[38,26],chapter:1,arrivals:[[2,13],[35,13],[20,2]],
  roads:[[0,12,37,14],[12,9,25,17],[19,0,21,12],[8,9,10,12],[26,9,28,12]],
  props:[prop('shop',[7,5,11,7]),prop('miraStall',[16,7,19,9]),prop('pipStall',[22,7,25,9]),
    prop('workshop',[26,5,30,7]),prop('fountain',[20,15,20,15],90)],
  nodes:[node('board','board',[14,11],'Market board'),node('shop','shop',[9,8],'Seed shop',{chapter:2}),
    node('mira','npc',[18,10],'Mira'),node('pip','npc',[23,10],'Pip'),node('dev','npc',[27,8],'Dev'),
    node('fountain','landmark',[20,16],'Village fountain'),node('bell','bell',[17,15],'Market bell',{chapter:5})],
  exits:[gate('villageWest','west',12,14,'farm',[37,14],1,'Farm'),
    gate('villageEast','east',12,14,'river',[2,12],3,'Riverbank'),
    gate('villageNorth','north',19,21,'grove',[13,21],3,'Grove')],
};
const river = {
  name:'Blue Bend Riverbank',size:[36,24],chapter:3,arrivals:[[2,12],[33,12]],
  roads:[[0,11,35,13],[10,5,12,19],[23,5,25,19]],
  props:[],water:[14,0,21,23],bridge:[14,11,21,13],
  nodes:[
    ...[[12,7],[12,17],[23,7]].map((tile,i)=>node('fish'+i,'fish',tile,'Fishing spot '+['A','B','C'][i],{
      catches:[['sunnyfish','pebblefish'],['pebblefish','stripefin','sunnyfish'],['sunnyfish','stripefin','pebblefish']][i],
      float:[i===2?21:14,tile[1]]})),
    ...[[8,5],[10,18],[27,16]].map((tile,i)=>node('reed'+i,'gather',tile,'Reeds',{item:'reed',time:3})),
    node('lumi','npc',[10,10],'Lumi'),node('blueBend','discovery',[23,14],'Blue Bend')],
  exits:[gate('riverWest','west',11,13,'village',[35,13],1,'Village'),
    gate('riverEast','east',11,13,'orchard',[2,10],4,'Orchard')],
};
const grove = {
  name:'Acorn Grove',size:[28,24],chapter:3,arrivals:[[13,21]],
  roads:[[5,5,22,7],[5,7,7,18],[20,7,22,18],[5,16,22,18],[12,17,14,23]],
  props:[],nodes:[
    ...[[6,6],[18,7],[19,17]].map((tile,i)=>node('berry'+i,'gather',tile,'Wild berries',{item:'berry',time:3})),
    ...[[8,9],[13,15],[21,12]].map((tile,i)=>node('wood'+i,'gather',tile,'Fallen wood',{item:'wood',time:5})),
    node('acornStone','discovery',[7,14],'Acorn Stone')],
  exits:[gate('groveSouth','south',12,14,'village',[20,2],1,'Village')],
};
const orchard = {
  name:'Blossom Orchard',size:[26,20],chapter:4,arrivals:[[2,10]],
  roads:[[0,9,23,11],[7,5,10,16],[14,6,17,15],[18,9,20,15]],
  props:[prop('picnicTable',[14,12,14,12],104)],
  nodes:[
    ...[[9,6],[15,7],[19,13],[10,15]].map((tile,i)=>node('apple'+i,'gather',tile,'Apple tree',{item:'apple',time:8})),
    node('blossomLookout','discovery',[20,7],'Blossom Lookout')],
  exits:[gate('orchardWest','west',9,11,'river',[33,12],1,'Riverbank')],
};
export const maps = {farm,village,river,grove,orchard};
export const nodes = Object.fromEntries(Object.entries(maps).flatMap(([mapId,map]) =>
  map.nodes.map(entry=>[entry.id,{...entry,mapId,...center(entry.tile)}])));
export const mapRoute = (from,to,chapter) => {
  const queue=[[from,[]]], visited=new Set([from]);
  for (const [name,path] of queue) {
    if (name===to) return path;
    for (const exit of maps[name].exits) if (chapter>=exit.chapter && !visited.has(exit.target)) {
      visited.add(exit.target);
      queue.push([exit.target,[...path,exit]]);
    }
  }
  return [];
};
export function inside(x,y,[a,b,c,d]) {
  return x>=a && x<=c && y>=b && y<=d;
}
export function footprint(piece) {
  const [w,h]=decor[piece.item].size, {x,y}=piece;
  return [x,y,x+(piece.rotation?h:w)-1,y+(piece.rotation?w:h)-1];
}
export function blocked(id,x,y,placements=[]) {
  const map=maps[id];
  if (x<0 || y<0 || x>=map.size[0] || y>=map.size[1]) return true;
  if (map.water && inside(x,y,map.water) && !inside(x,y,map.bridge)) return true;
  if (map.props.some(p=>inside(x,y,p.rect))) return true;
  return id==='farm' && placements.some(p=>inside(x,y,footprint(p)));
}
export function footClear(id,x,y,placements) {
  return [-7,7].every(dx=>[-5,5].every(dy=>!blocked(id,Math.floor((x+dx)/TILE),Math.floor((y+dy)/TILE),placements)));
}
export function reachable(id,start,placements=[]) {
  const queue=[start], visited=new Set([start.join(',')]);
  for (const [x,y] of queue) for (const [dx,dy] of [[0,1],[0,-1],[1,0],[-1,0]]) {
    const a=x+dx,b=y+dy,key=a+','+b;
    if (!visited.has(key) && !blocked(id,a,b,placements)) {
      visited.add(key);
      queue.push([a,b]);
    }
  }
  return visited;
}
export function validPlacement(state,piece) {
  if (!decor[piece.item] || !Number.isInteger(piece.x) || !Number.isInteger(piece.y) ||
      ![0,1].includes(piece.rotation) || (piece.rotation && !decor[piece.item].rotate)) return false;
  const rest=state.decorations.filter(entry=>entry.id!==piece.id);
  if (rest.length>=30) return false;
  const [x,y,right,bottom]=footprint(piece);
  const [px,py]=[Math.floor(state.player.x/TILE),Math.floor(state.player.y/TILE)];
  for (let a=x;a<=right;a++) for (let b=y;b<=bottom;b++) {
    const mainland=inside(a,b,[5,17,10,23]);
    const annex=state.flags.annex && inside(a,b,[28,17,36,24]) && b!==20 && a!==28 && !(a===29 && b===17);
    if ((!mainland && !annex) || blocked('farm',a,b,rest) || farm.roads.some(rect=>inside(a,b,rect)) ||
         farm.nodes.some(n=>n.tile[0]===a && n.tile[1]===b) || (a===px && b===py)) return false;
  }
  const paths=reachable('farm',HOME,[...rest,piece]);
  return [[8,10],[5,16],[10,24],[28,20],[36,20],...farm.arrivals,...farm.nodes.map(n=>n.tile)]
    .every(tile=>paths.has(tile.join(',')));
}
export function canReach(player,target,placements=[]) {
  if (target.mapId!==player.mapId || Math.hypot(target.x-player.x,target.y-player.y)>44) return false;
  if (target.side==='south' && player.y<target.y-15) return false;
  for (let i=1;i<=4;i++) {
    const x=player.x+(target.x-player.x)*i/4,y=player.y+(target.y-player.y)*i/4;
    if (blocked(player.mapId,Math.floor(x/TILE),Math.floor(y/TILE),placements)) return false;
  }
  return true;
}
export function validateMaps() {
  const ids=new Set();
  for (const [id,map] of Object.entries(maps)) {
    for (const marker of [...map.nodes,...map.exits]) {
      if (ids.has(marker.id)) throw Error('Duplicate map marker '+marker.id);
      ids.add(marker.id);
      if (marker.type==='npc' && !villagers[marker.id]) throw Error('Unknown villager');
    }
    for (const start of map.arrivals) {
      const paths=reachable(id,start);
      const points=map.nodes.map(n=>n.tile);
      for (const e of map.exits) {
        const [w,h]=map.size;
        for (let edge=e.from;edge<=e.to;edge++) {
          points.push(e.side==='west'?[0,edge]:e.side==='east'?[w-1,edge]:e.side==='north'?[edge,0]:[edge,h-1]);
        }
        if (!maps[e.target]?.arrivals.some(tile=>tile.join()===e.arrival.join())) throw Error('Invalid gate '+e.id);
      }
      for (const tile of points) if (blocked(id,...tile) || !paths.has(tile.join(','))) throw Error('Unreachable '+id+' '+tile);
    }
  }
}
