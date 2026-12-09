import {center, TILE} from './content.js?v=7f289c34384f';

export const ISLAND_WIDTH = 576;
export const ISLAND_HEIGHT = 432;
export const WALK_SPEED = 112;
export const MAP_REVISION = 2;

const worldScale = points => points.map(([x,y])=>[x*12,y*12]);
export const outline = worldScale([[3,13],[4,8],[8,5],[12,3],[17,4],[22,2],[27,3],[31,3],[37,5],[39,8],
  [43,10],[44,14],[46,17],[44,21],[45,24],[41,27],[40,30],[35,32],[30,32],[26,35],[20,34],
  [16,32],[12,32],[10,30],[6,29],[5,25],[2,23],[3,20],[1,17]]);
const region = (name, color, points) => ({name,color,shape:worldScale(points)});
export const regions = [
  region('Starter Cove','#a1d376',[[0,12],[6,11.5],[10,11.5],[15,13],[18,15],[21,19],[21,23],[19,26],[20,31],[18,36],[0,36]]),
  region('Fern Hollow','#599d84',[[0,0],[26,0],[26,9],[25,12],[22,15],[21,19],[18,15],[15,13],[10,11.5],[6,11.5],[0,12]]),
  region('Willow River','#86c98e',[[26,0],[48,0],[48,15],[40,16],[36,18],[30,18],[26,20],[24,23],[21,23],[21,19],[22,15],[25,12],[26,9]]),
  region('Shell Beach','#b5d883',[[48,15],[48,36],[18,36],[20,31],[19,26],[21,23],[24,23],[26,20],[30,18],[36,18],[40,16]]),
];

export const waters = [
  {shape:[[111,263],[115,259],[120,258.5],[127,260],[133,263],[131,268],[127,270],[119,271],[113,268]],type:'pond'},
  {shape:[[39,149],[48,145],[55,147],[62,150],[68,148],[76,154],[76,161],[70,166],[59,168],
    [49,166],[41,161]], type:'pond'},
  {shape:[[153,80],[166,71],[184,69],[204,75],[214,94],[202,106],[180,108],[161,98]], type:'pond'},
  {shape:[[411,43],[407,67],[399,90],[388,111],[383,130],[383,149],[391,169],[405,195],[405,218],[395,239],
    [372,265],[355,297],[352,317],[361,353],[376,391],[385,394],[371,353],[362,315],[366,296],[381,270],
    [404,245],[416,220],[415,192],[401,164],[390,147],[390,131],[394,113],[407,92],[414,70],[419,43]],type:'river'},
  {shape:[[442,303],[458,295],[477,297],[489,309],[481,326],[464,330],[446,324]], type:'pond'},
];
export const crossing = [381,142,393,144];
export const jetty = [118.72,257.8,120.3,260.03];
export const sand = [
  [[0,0],[0,432],[290,432],[214,375],[186,368],[162,372],[147,363],[131,346],[119,349],[112,339],
    [85,337],[76,333],[69,311],[63,300],[61,294],[53,281],[40,271],[47,249],[36,229],[38,209],[26,197],
    [39,167],[49,156],[51,133],[60,101],[56,79],[94,68],[132,45],[145,0]],
  [[576,259],[576,432],[323,432],[353,385],[405,373],[434,367],[459,355],[474,342],[484,327],
    [504,318],[508,298],[528,280],[525,256],[534,243],[549,246]],
];

export const trails = [
  [[94.5,250.5],[99.4,250.5],[101.8,245],[104,239],[111,234.2],[118,234.5],[132,229],[148,221],[162,213],[181,206],[204,188]],
  [[94.5,250.5],[102,253.5],[110,255],[119,256.8],[130,256.6],[138,255],[143.5,254]],
  [[111,234.2],[115,239],[117.8,246],[118,250],[119,256.8]],
  [[143.5,254],[157,264],[171,287],[191,301],[219,295]],
  [[94.5,250.5],[94.6,258],[93.5,267],[93,278],[96,291],[102,303],[104,314],[105,328],[112,340],[115,349],[121,357]],
  [[94.5,250.5],[89,251],[86,246],[83,233],[80,222],[77,202],[80,183],[83,169],[82,160],[78,148],[72,143],[66,143.7],[59,144],[55,146]],
  [[121,357],[139,340],[155,328],[176,317],[200,315],[219,295]],
  [[204,188],[197,216],[208,236],[223,255],[221,276],[219,295]],
  [[72,143],[78,145],[98,152],[117,168],[138,178],[159,181],[183,184],[204,188]],
  [[204,188],[208,175],[202,154],[199,132],[187,110],[180.5,110.5]],
  [[180.5,110.5],[206,112],[223,112],[247,117],[272,122],[298,113],[321,113],[346,127],[361,143],[387,143],[412,143],[438,152],[463,153]],
  [[463,153],[472,176],[484,193],[477,225],[456,249],[448,267],[440,287],[437,316],[445,332],[452,336],[475,339]],
];
const trailSegments=trails.flatMap(line=>line.slice(1).map(([x,y],i)=>{
  const [a,b]=line[i];
  return {a,b,dx:x-a,dy:y-b};
}));
export function nearTrail(x,y,margin) {
  return trailSegments.some(({a,b,dx,dy})=>{
    const fraction=Math.max(0,Math.min(1,((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy)));
    return Math.hypot(x-a-fraction*dx,y-b-fraction*dy)<margin;
  });
}
// Maintained ground around the busiest landmarks, in map tiles.
export const yards = [
  {x:94.6,y:249.9,rx:2.5,ry:1.2},
  {x:143.5,y:253.8,rx:2.6,ry:1.15},
  {x:204,y:187.7,rx:3.9,ry:2.5},
];
export const clearings = [
  {x:95,y:249,rx:11,ry:8},
  {x:113,y:233,rx:11,ry:7},
  {x:122,y:259,rx:15,ry:9},
  {x:143,y:253,rx:9,ry:7},
  {x:204,y:188,rx:17,ry:11},
  {x:121,y:356,rx:12,ry:10},
];
export const buildings = [
  {art:'house',rect:[91.5,245.9,97.5,249],width:182},
  {art:'shop',rect:[141,249.4,146,253],width:153},
];
export const signs = [
  {tile:[101,251],label:'Garden ↗'},
  {tile:[102,237],label:'Garden ↗'},
  {tile:[106,252],label:'Starter Pond →'},
  {tile:[133,256],label:'Mira’s Shop →'},
  {tile:[95,264],label:'Beach ↓'},
  {tile:[81,226],label:'Lily Pond ↖'},
  {tile:[151,219],label:'Garden ↗'},
  {tile:[104,307],label:'Beach ↓'},
  {tile:[151,329],label:'Starter Cove ↗'},
  {tile:[220,273],label:'Starter Cove ↙'},
  {tile:[197,214],label:'Garden ↑'},
  {tile:[117,168],label:'Lily Pond ↖'},
  {tile:[242,117],label:'Willow River →'},
  {tile:[477,224],label:'Shell Beach ↙'},
];

const marker = (id,type,tile,name,extra={}) => ({id,type,tile,name,...center(tile),...extra});
export const markers = [
  marker('cabin','home',[94,250],'Cabin'),
  marker('seed-basket','seeds',[97,250],'Seed basket'),
  marker('wheat-bed','plot',[111,233],'Wheat bed',{crop:'wheat'}),
  marker('carrot-bed','plot',[114,234],'Carrot bed',{crop:'carrot'}),
  marker('cove-fish','fish',[121,357],'Cove Beach',{float:[118,363],catches:['sunnyfish','sandfish'],deep:{float:[116,365],catches:['tidefish','sandfish']}}),
  marker('tide-basket','basket',[124,358],'Tide basket',{afterSale:true}),
  marker('cove-boat','boat',[119,359],'Sail to Shell Beach',{boat:true,destination:'shell-boat'}),
  marker('shell-boat','boat',[476,337],'Sail to Starter Cove',{boat:true,destination:'cove-boat'}),
  marker('pond-fish','fish',[119,257],'Starter pond',{float:[119,260],catches:['sunnyfish','minnow','goldfish'],deep:{float:[122,264],catches:['goldfish']}}),
  marker('lily-fish','fish',[55,146],'Lily pond',{float:[55,153],catches:['minnow','goldfish'],deep:{float:[59,156],catches:['goldfish','pebblefish']}}),
  marker('mira-shop','shop',[143,253],'Mira’s shop'),
  marker('far-field','plot',[204,187],'Meadow bed',{requires:'first-brush'}),
  marker('berry-cove','berry',[173,319],'Wild berries'),
  marker('berry-trail','berry',[126,231],'Wild berries'),
  marker('berry-dune','berry',[103,326],'Wild berries'),
  marker('extra-bed','plot',[125,228],'New bed'),
  marker('fern-path','clear',[203,175],'Fern Hollow',{cost:24,requires:'first-brush'}),
  marker('fern-fish','fish',[180,110],'Shaded pool',{float:[182,105],catches:['minnow','goldfish'],deep:{float:[187,95],catches:['pebblefish','stripefin']}}),
  marker('berry-fern','berry',[209,108],'Wild berries'),
  marker('strawberry-bed','plot',[230,116],'Strawberry bed',{crop:'strawberry'}),
  marker('fallen-log','discover',[112,306],'Fallen log',{message:'A tiny beetle peeks out.'}),
  marker('flower-clearing','discover',[151,218],'Wildflowers',{art:'island-cel-flowers',message:'A bee hums among the wildflowers.'}),
  marker('shell-dune','shell',[108,336],'Seashell'),
  marker('shell-cove','shell',[128,353],'Seashell'),
  marker('shore-lookout','discover',[141,342],'Driftwood lookout',{art:'island-cel-driftwood',message:'You can hear the waves from here.'}),
  marker('river-path','clear',[295,114],'Willow River',{cost:48}),
  marker('river-fish','fish',[382,151],'Willow River',{float:[387,151],catches:['pebblefish','stripefin'],deep:{float:[388,153],catches:['stripefin','goldfish']}}),
  marker('pumpkin-bed','plot',[463,153],'Pumpkin bed',{crop:'pumpkin'}),
  marker('shell-path','clear',[482,189],'Shell Beach',{cost:76}),
  marker('shell-fish','fish',[475,332],'Tide pools',{float:[476,324],catches:['tidefish','shorecrab'],deep:{float:[471,317],catches:['shorecrab','stripefin']}}),
  marker('nori','workshop',[469,336],'Nori’s dock',{requires:'shell-path'}),
  marker('shell-chime','discover',[482,340],'Shell chime',{message:'The shells chime in the sea breeze.'}),
  marker('sea-bean-bed','plot',[445,289],'Sea bean bed',{crop:'seaBean'}),
];
export const markerById=Object.fromEntries(markers.map(m=>[m.id,m]));
markerById['offshore-fish']=marker('offshore-fish','fish',[129,387],'Moonwater',
  {float:[131,387],catches:['moonfin','tidefish'],deep:{float:[134,387],catches:['moonfin','lanternray']}});
export const start=center(markerById.cabin.tile);
export const retiredPlots=new Set(['wheat-bed','carrot-bed']);
export function overlapsLegacyPlot(cell,legacyFarm) {
  return Object.keys(legacyFarm).some(id=>{
    const plot=markerById[id];
    return Math.abs(plot.x-cell.x)<60&&Math.abs(plot.y-cell.y)<37;
  });
}

export function contains(x,y,poly) {
  let inside=false;
  for (let i=0,j=poly.length-1;i<poly.length;j=i++) {
    const [ax,ay]=poly[i], [bx,by]=poly[j];
    if ((ay>y)!==(by>y) && x<(bx-ax)*(y-ay)/(by-ay)+ax) inside=!inside;
  }
  return inside;
}
// Sample the same rounded corners used to paint the coastline and pond beds.
function roundedBank(points) {
  const radius=38/TILE;
  return points.flatMap(([x,y],i)=>{
    const edge=([px,py])=>{
      const t=Math.min(.4,radius/Math.hypot(px-x,py-y));
      return [x+(px-x)*t,y+(py-y)*t];
    };
    const [ax,ay]=edge(points[(i+points.length-1)%points.length]);
    const [bx,by]=edge(points[(i+1)%points.length]);
    return Array.from({length:9},(_,j)=>{
      const t=j/8, a=1-t;
      return [a*a*ax+2*a*t*x+t*t*bx,a*a*ay+2*a*t*y+t*t*by];
    });
  });
}

export const landBank=roundedBank(outline);
export const inlandBanks=waters.map(({shape})=>roundedBank(shape));
// Keep only the edges that can cross the query row. Water is checked by movement,
// pathfinding, casting and the renderer, so avoid scanning whole rounded banks.
const bankRow=y=>Math.floor(y/8);
function indexBank(points) {
  const rows=new Map();
  for (let i=0;i<points.length;i++) {
    const [ax,ay]=points[i], [bx,by]=points[(i+1)%points.length];
    if (ay===by) continue;
    const edge={ax,ay,by,slope:(bx-ax)/(by-ay)};
    for (let row=bankRow(Math.min(ay,by));row<=bankRow(Math.max(ay,by));row++) {
      if (!rows.has(row)) rows.set(row,[]);
      rows.get(row).push(edge);
    }
  }
  return rows;
}
function insideBank(x,y,bank) {
  let inside=false;
  for (const {ax,ay,by,slope} of bank.get(bankRow(y))??[]) {
    if ((ay>y)!==(by>y) && x<slope*(y-ay)+ax) inside=!inside;
  }
  return inside;
}
const landEdges=indexBank(landBank);
const inlandEdges=inlandBanks.map(indexBank);
export const fishingDecks=[
  [jetty[0]-.61,jetty[1]-.88,jetty[2]+.61,jetty[3]+.48],
  [crossing[0],crossing[1]-.25,crossing[2],crossing[3]+.5],
];
export function waterBody(x,y) {
  const tx=x/TILE,ty=y/TILE;
  if (!insideBank(tx,ty,landEdges)) return -1;
  const index=inlandEdges.findIndex(bank=>insideBank(tx,ty,bank));
  return index<0?null:index;
}
export function fishingWaterBody(x,y) {
  if (!Number.isFinite(x)||!Number.isFinite(y)||fishingDecks.some(rect=>insideRect(x/TILE,y/TILE,rect))) return null;
  return waterBody(x,y);
}
export const regionAt=(x,y)=>regions.findIndex(region=>contains(x/TILE,y/TILE,region.shape));
export const treeKey=p=>Math.round(p.x)+','+Math.round(p.y);
export const fieldSites=Object.fromEntries([
  ['extra-bed','island-cel-oak',-30,3],
  ['far-field','island-cel-willow',27,6],
  ['strawberry-bed','island-cel-blossom',-29,4],
  ['pumpkin-bed','island-cel-oak',29,6],
  ['sea-bean-bed','island-cel-palm',-30,7],
].map(([field,id,dx,dy],i)=>{
  const {x,y}=markerById[field];
  const tree={field,id,kind:'tree',type:'tree',x:x+dx,y:y+dy,w:101+i*3,flip:dx>0,phase:i*.8,
    region:regionAt(x+dx,y+dy)};
  return [field,{...tree,key:treeKey(tree)}];
}));
export const farmStep={x:64,y:48};
const farmAreas=[
  [107,237,116,245], [122,222,134,228], [196,189,210,197],
  [216,118,228,127], [409,147,423,157], [443,282,454,288],
];
const farmGrid=new Map();
export const farmCells=[];
export const tutorialFarmId='farm:54,158';
export function farmCell(id) {
  if (farmGrid.has(id)) return farmGrid.get(id);
  const match=/^farm:(\d{1,3}),(\d{1,3})$/.exec(id);
  if (!match) return undefined;
  const col=Number(match[1]),row=Number(match[2]);
  if (id!=='farm:'+col+','+row) return undefined;
  const x=(col+.5)*farmStep.x,y=(row+.5)*farmStep.y;
  if (x>=ISLAND_WIDTH*TILE||y>=ISLAND_HEIGHT*TILE||
      nearTrail(x/TILE,y/TILE,1.55)||markers.some(m=>!retiredPlots.has(m.id)&&Math.abs(m.x-x)<47&&Math.abs(m.y-y)<35)||
      signs.some(({tile:[tx,ty]})=>Math.abs((tx+.5)*TILE-x)<42&&Math.abs((ty+.5)*TILE-y)<33)) {
    farmGrid.set(id,undefined);
    return undefined;
  }
  const cell={id,x,y,type:'plot',wild:id===tutorialFarmId||(col*7+row*11+col*row)%11<3};
  farmGrid.set(id,cell);
  return cell;
}
for (const [left,top,right,bottom] of farmAreas) {
  for (let row=Math.ceil(top*TILE/farmStep.y);(row+.5)*farmStep.y<bottom*TILE;row++) {
    for (let col=Math.ceil(left*TILE/farmStep.x);(col+.5)*farmStep.x<right*TILE;col++) {
      const cell=farmCell('farm:'+col+','+row);
      if (cell) {
        cell.wild=cell.id===tutorialFarmId||(col*7+row*11+col*row)%11<4;
        farmCells.push(cell);
      }
    }
  }
}
export const farmTile=(x,y)=>farmCell('farm:'+Math.floor(x/farmStep.x)+','+Math.floor(y/farmStep.y));
export function visibleFarmCells(view,padding=0) {
  const cells=[];
  for(let row=Math.max(0,Math.floor((view.y-padding)/farmStep.y));row<=Math.floor((view.y+view.height+padding)/farmStep.y);row++) {
    for(let col=Math.max(0,Math.floor((view.x-padding)/farmStep.x));col<=Math.floor((view.x+view.width+padding)/farmStep.x);col++) {
      const cell=farmCell('farm:'+col+','+row);
      if (cell) cells.push(cell);
    }
  }
  return cells;
}
const farmAccess=new WeakMap();
const farmFlags={'first-brush':true,'fern-path':true,'river-path':true,'shell-path':true};
export function farmGround(cell,flags) {
  if (!cell) return false;
  if (!farmAccess.has(cell)) {
    let region=0;
    const dry=[-29,29].every(dx=>[-21,21].every(dy=>{
      const x=cell.x+dx,y=cell.y+dy;
      region=Math.max(region,regionAt(x,y),regionAt(x+6,y+5),regionAt(x-6,y-5),
        regionAt(x+6,y-5),regionAt(x-6,y+5));
      return !isSand(x/TILE,y/TILE)&&walkable(x,y,farmFlags);
    }));
    farmAccess.set(cell,dry?region:Infinity);
  }
  return openRegion(flags)>=farmAccess.get(cell);
}
export const isSand=(x,y)=>sand.some(shape=>contains(x,y,shape));
export const isWater=(x,y)=>waters.some(w=>contains(x,y,w.shape));
export function openRegion(flags) {
  if (flags['shell-path']) return 3;
  if (flags['river-path']) return 2;
  return flags['fern-path']?1:0;
}
const insideRect=(x,y,[a,b,c,d])=>x>=a&&x<=c&&y>=b&&y<=d;
export function walkable(x,y,flags) {
  return [-6,6].every(dx=>[-5,5].every(dy=>{
    const px=x+dx, py=y+dy, tx=px/TILE, ty=py/TILE;
    const region=regionAt(px,py);
    if (region<0 || region>openRegion(flags)) return false;
    const body=waterBody(px,py);
    if (body===-1 || body!==null&&!insideRect(tx,ty,crossing)&&!insideRect(tx,ty,jetty)) return false;
    return !buildings.some(({rect:[l,t,r,base]})=>tx>=l && tx<=r && ty>=t && ty<=base);
  }));
}
export const available=(m,flags)=>regionAt(m.x,m.y)<=openRegion(flags) &&
  (!m.requires || flags[m.requires]) && !(m.type==='clear' && flags[m.id]);

export function canInteract(player,m,flags) {
  const dx=m.x-player.x, dy=m.y-player.y;
  if (!available(m,flags)) return false;
  if (m.id==='pond-fish' && insideRect(player.x/TILE,player.y/TILE,jetty)) return true;
  return Math.hypot(dx,dy)<43 &&
    [.25,.5,.75,1].every(t=>walkable(player.x+dx*t,player.y+dy*t,flags));
}
