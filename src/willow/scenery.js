import {TILE} from './content.js?v=1fb7ec252284';
import {inside,maps} from './maps.js?v=1fb7ec252284';

const areas={
  farm:{
    trees:[[2.4,3.1],[4.5,2.3],[10.8,2.2],[17.5,3.6],[19.1,2.0],[23.6,2.8],[32.1,2.7],
      [37.8,3.6],[1.8,8.4],[2.2,18.9],[3.9,23.7],[1.6,25.4],[12.5,25.8],[17.9,25.3],
      [21.4,25.5],[32.5,26.1],[37.8,25.2],[38.1,20.6]],
    species:['willow','tree','rowan','alder'], meadow:'meadowGrass',
  },
  village:{
    trees:[[2.7,3.8],[5.5,2.8],[11.9,3.1],[14.3,4.4],[24.9,3.4],[34.4,3.3],[36,5.6],[35.4,8.1],
      [3.6,7.8],[2.5,18.7],[4.9,20.2],[8.1,23.7],[12.8,21.2],[18.1,23.5],[22.7,22.5],
      [26.7,20.5],[31.9,23.1],[34.0,21.8],[36.4,18.2]],
    species:['rowan','tree','willow','alder'],meadow:'wildflowers',
  },
  river:{
    trees:[[1.8,2.6],[4.1,3.7],[10.6,2.5],[2.6,7.3],[5.7,16.1],[2.4,20.5],[8,22.1],[11.1,21.7],
      [24.7,2.6],[28.6,3.8],[33.8,4.7],[31.0,7.9],[33.2,17.7],[25.0,21.9],[29.9,21.1],[34.8,22.5]],
    species:['willow','alder','tree','willow'],meadow:'riverGrass',
  },
  grove:{
    trees:[[1.8,3.3],[4,2.2],[8.4,3.4],[12.9,2.8],[16.8,2.6],[20.5,3.5],[25.5,2.6],
      [2.4,7.2],[3.2,10.6],[2,15.1],[3.6,18.9],[5.9,21.25],[8.8,21.5],[17.2,21.7],
      [23.6,21.4],[25.5,19.2],[25.9,13.4],[24.8,10.2],[10.3,10.9],[12.4,12.5],[16.2,9.9],[17.8,14.5]],
    species:['alder','tree','alder','rowan'],meadow:'fern',
  },
  orchard:{
    trees:[[3.1,3.8],[5.3,2.1],[8.9,3.5],[12.6,2.9],[18.5,3.5],[21.6,2.2],[23.4,5.0],
      [24.0,8.4],[24.0,14.2],[22.1,17.1],[19.5,17.7],[16.7,16.6],[12.9,17.9],
      [6.7,17.2],[3.8,15.4],[2.1,7.2],[12.0,13.6]],
    species:['youngBlossom','blossom','blossom','rowan'],meadow:'wildflowers',
  },
};

export function noise(x,y) {
  const seed=Math.sin(x*127.1+y*311.7)*43758.5453;
  return seed-Math.floor(seed);
}
function canPlant(map,id,x,y) {
  const tx=x/TILE,ty=y/TILE;
  if (tx<.35 || ty<.35 || tx>map.size[0]-.35 || ty>map.size[1]-.35) return false;
  const zones=[...map.roads,...map.props.map(p=>p.rect)];
  if (map.water) zones.push(map.water);
  if (id==='farm') zones.push([5,17,10,23],[28,17,36,24],[12,5,16,8],[19,5,23,8]);
  if (zones.some(([a,b,c,d])=>inside(tx,ty,[a-.13,b-.14,c+1.13,d+1.14]))) return false;
  return !map.nodes.some(n=>Math.hypot(n.tile[0]+.5-tx,n.tile[1]+.5-ty)<.94);
}

const scenery={};
for (const [id,area] of Object.entries(areas)) {
  const map=maps[id], seed=id.length*8+id.charCodeAt(0);
  const trees=area.trees.map(([tx,ty],i)=>({
    x:tx*TILE,y:ty*TILE,id:area.species[Math.floor(noise(i+5,seed)*area.species.length)],
    w:75+noise(i+seed,4)*65,phase:noise(i,seed)*6.28,flip:noise(seed,i+2)>.55,
  }));
  const patches=[];
  const addPatch=(x,y,i,j,shade=false)=>{
    if (!canPlant(map,id,x,y)) return;
    const kind=noise(i+seed,j+22);
    const art=kind<.12?'fieldstones':kind<.28?'oatGrass':kind<.47?'meadowGrass':
      kind<.59?(id==='orchard'?'petals':'wildflowers'):kind<.76?area.meadow:shade?'bramble':area.meadow;
    patches.push({x,y,id:art,w:(art==='bramble'?24:11)+noise(i+9,j+3)*25,
      phase:noise(i+3,j+seed)*6.28,flip:noise(i+4,j+8)>.5});
  };
  for (const [i,tree] of trees.entries()) {
    const group=3+Math.floor(noise(i,seed)*5);
    for (let j=0;j<group;j++) {
      const angle=noise(i+36,j+seed)*Math.PI*2, range=19+noise(i+13,j+25)*64;
      addPatch(tree.x+Math.cos(angle)*range,tree.y+Math.sin(angle)*range*.73,i,j,true);
    }
  }
  const [w,h]=map.size.map(n=>n*TILE);
  for (let i=0;i<78;i++) {
    const x=noise(i+8,seed+1)*w,y=noise(seed+2,i+18)*h;
    const clustering=Math.sin(x/77+y/125)+Math.cos(y/88-x/114);
    if (clustering<-.35 && noise(i,seed)>.19) continue;
    addPatch(x,y,i,17);
    if (noise(i+7,seed)>.29) addPatch(x+14+noise(i,19)*18,y-10+noise(i,27)*27,i,19);
  }
  scenery[id]={trees,patches};
}
export {scenery};

export function wind(time,x,y,phase=0) {
  return Math.sin(time/1110-x/186+y/249+phase)*.6+Math.sin(time/527+x/238+phase)*.3;
}
