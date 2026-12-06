import {center, TILE} from './content.js?v=543c0d908562';

export const outline = [[3,13],[4,8],[8,5],[12,3],[17,4],[22,2],[27,3],[31,3],[37,5],[39,8],
  [43,10],[44,14],[46,17],[44,21],[45,24],[41,27],[40,30],[35,32],[30,32],[26,35],[20,34],
  [16,32],[12,32],[10,30],[6,29],[5,25],[2,23],[3,20],[1,17]];
export const regions = [
  {name:'Starter Cove', shape:[[0,13],[6,13],[10,12],[15,13],[18,15],[21,19],[21,23],[19,26],[20,31],[18,36],[0,36]], color:'#a9d774'},
  {name:'Fern Hollow', shape:[[0,0],[26,0],[26,9],[25,12],[22,15],[21,19],[18,15],[15,13],[10,12],[6,13],[0,13]], color:'#92c773'},
  {name:'Willow River', shape:[[26,0],[48,0],[48,15],[40,16],[36,18],[30,18],[26,20],[24,23],[21,23],[21,19],[22,15],[25,12],[26,9]], color:'#92ce8a'},
  {name:'Shell Beach', shape:[[48,15],[48,36],[18,36],[20,31],[19,26],[21,23],[24,23],[26,20],[30,18],[36,18],[40,16]], color:'#bcd881'},
];

export const waters = [
  {shape:[[9,15],[11,14.3],[13,14.7],[14,16],[13.8,17.1],[12,18],[10,17.7],[8.9,16.7]], type:'pond'},
  {shape:[[13,8],[14,6.5],[17,6],[19,7],[19,8.5],[17,10],[14.5,9.6]], type:'pond'},
  {shape:[[34,3],[33,7],[31,10],[31,13],[33,16],[33.5,20],[31,23],[29,27],[29.8,31],[32,33],
    [35,33],[32.7,29],[33,26],[36,22],[36.4,18],[35,14],[34,12],[34,10],[36,7],[37,4]], type:'river'},
  {shape:[[36,25],[38,23.5],[40,24],[41,26],[39,27],[36.5,27]], type:'pond'},
];
export const crossing = [31,11,34.5,12.7];
export const sand = [
  [[1,17],[4,19],[6,21],[5,23],[9,24],[11,27],[13,29],[17,30],[18,36],[0,36]],
  [[41,20],[48,21],[48,36],[28,36],[32,31],[36,29],[39,27],[41,24]],
];
export const trails = [
  [[8.5,20],[8,21],[6,22.7],[6.2,24.4],[8.1,27.2]],
  [[8.5,20],[10.8,21],[13.5,21],[15.5,19.5],[17.4,19.3]],
  [[8.5,20],[7,18.5],[8,17.2],[9.7,18.4],[12,19],[14,19],[15.5,19.5]],
  [[8.1,27.2],[10.6,26.7],[12,25],[15.5,24],[17.4,24.7],[18,23],[17.4,19.3]],
  [[15.5,19.5],[17.5,17.4],[17.5,15.5],[19,12],[17,10.6],[12,10.4]],
  [[19,12],[22,11.5],[24.8,10],[27.5,10],[30.3,11.9],[35.5,11.9],[39,13.5]],
  [[39,13.5],[40,16],[41,20],[39,22.7],[36,24],[35,28],[37,30]],
];
export const buildings = [
  {art:'house', rect:[6,16,10,19], width:168},
  {art:'shop', rect:[14,22,16.8,24.1], width:128},
];
const marker = (id, type, tile, name, extra={}) => ({id,type,tile,name,...center(tile),...extra});
export const markers = [
  marker('cabin','home',[8,20],'Cabin'),
  marker('wheat-bed','plot',[15,19],'Wheat bed',{crop:'wheat'}),
  marker('carrot-bed','plot',[17,19],'Carrot bed',{crop:'carrot'}),
  marker('cove-fish','fish',[8,27],'Starter beach',{float:[7.3,29.4],catches:['sunnyfish','sandfish']}),
  marker('pond-fish','fish',[11,18],'Lily pond',{float:[11,16],catches:['minnow','goldfish']}),
  marker('mira-shop','shop',[15,24],'Mira’s shop'),
  marker('berry-cove','berry',[17,22],'Wild berries'),
  marker('first-brush','clear',[19,18],'Open a new bed',{cost:8}),
  marker('extra-bed','plot',[18,16],'New bed',{requires:'first-brush'}),
  marker('fern-path','clear',[17,15],'Fern Hollow',{cost:24,requires:'first-brush'}),
  marker('fern-fish','fish',[16,10],'Shaded pool',{float:[16,8],catches:['minnow','goldfish']}),
  marker('berry-fern','berry',[12,10],'Wild berries'),
  marker('strawberry-bed','plot',[14,11],'Strawberry bed',{crop:'strawberry'}),
  marker('fallen-log','discover',[20,10],'Fallen log',{message:'A tiny beetle peeks out.'}),
  marker('river-path','clear',[24,10],'Willow River',{cost:48}),
  marker('river-fish','fish',[30,12],'Willow River',{float:[32.2,13.5],catches:['pebblefish','stripefin']}),
  marker('pumpkin-bed','plot',[39,13],'Pumpkin bed',{crop:'pumpkin'}),
  marker('shell-path','clear',[40,15],'Shell Beach',{cost:76}),
  marker('shell-fish','fish',[39,28],'Tide pools',{float:[38,26],catches:['tidefish','shorecrab']}),
  marker('shell-chime','discover',[37,30],'Shell chime',{message:'The shells chime in the sea breeze.'}),
  marker('sea-bean-bed','plot',[35,28],'Sea bean bed',{crop:'seaBean'}),
];
export const markerById = Object.fromEntries(markers.map(m=>[m.id,m]));
export const start = center([8,20]);

export function contains(x,y,poly) {
  let inside=false;
  for (let i=0,j=poly.length-1;i<poly.length;j=i++) {
    const [ax,ay]=poly[i], [bx,by]=poly[j];
    if ((ay>y)!==(by>y) && x<(bx-ax)*(y-ay)/(by-ay)+ax) inside=!inside;
  }
  return inside;
}
export const regionAt=(x,y)=>regions.findIndex(region=>contains(x/TILE,y/TILE,region.shape));
export const isSand=(x,y)=>sand.some(shape=>contains(x,y,shape));
export const isWater=(x,y)=>waters.some(w=>contains(x,y,w.shape));
export function openRegion(flags) {
  if (flags['shell-path']) return 3;
  if (flags['river-path']) return 2;
  return flags['fern-path']?1:0;
}
export function walkable(x,y,flags) {
  return [-6,6].every(dx=>[-5,5].every(dy=>{
    const tx=(x+dx)/TILE, ty=(y+dy)/TILE;
    const region=regionAt(x+dx,y+dy);
    if (region<0 || region>openRegion(flags) || !contains(tx,ty,outline)) return false;
    const [a,b,c,d]=crossing;
    if (isWater(tx,ty) && !(tx>=a && tx<=c && ty>=b && ty<=d)) return false;
    return !buildings.some(({rect:[l,t,r,base]})=>tx>=l && tx<=r && ty>=t && ty<=base);
  }));
}
export const available=(m,flags)=>regionAt(m.x,m.y)<=openRegion(flags) &&
  (!m.requires || flags[m.requires]) && !(m.type==='clear' && flags[m.id]);

export function canInteract(player,m,flags) {
  const dx=m.x-player.x, dy=m.y-player.y;
  return available(m,flags) && Math.hypot(dx,dy)<43 &&
    [.25,.5,.75,1].every(t=>walkable(player.x+dx*t,player.y+dy*t,flags));
}
