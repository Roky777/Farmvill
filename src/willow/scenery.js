import {TILE} from './content.js?v=1c22edcaf573';
import {inside,maps} from './maps.js?v=1c22edcaf573';

const areas={
  farm:{
    trees:[[2.4,3.1],[4.5,2.3],[10.8,2.2],[17.5,3.6],[19.1,2.0],[23.6,2.8],[32.1,2.7],
      [37.8,3.6],[1.8,8.4],[2.2,18.9],[3.9,23.7],[1.6,25.4],[12.5,25.8],[17.9,25.3],
      [21.4,25.5],[32.5,26.1],[37.8,25.2],[38.1,20.6]],
    species:['dreamOak','dreamWillow','peachTree','alder'], meadow:'dreamGrass',
    accents:[[4.45,10.48,'poppies'],[5.7,10.47,'clover'],[10.4,10.45,'lupines'],[11.3,10.77,'poppies'],
      [12.25,6.06,'buttercups'],[16.9,8.1,'lupines'],[12.4,13.1,'clover'],[16.3,12.36,'poppies'],
      [3.5,16.65,'lupines'],[4.41,22.42,'pinkMeadow'],[21.8,21.25,'lupines'],[38,12.39,'poppies']],
    featured:[[3.2,9.3,'dreamWillow',148],[11.70,3.91,'dreamCherry',133],[25.6,9.6,'dreamOak',115]],
  },
  village:{
    trees:[[2.7,3.8],[5.5,2.8],[11.9,3.1],[14.3,4.4],[24.9,3.4],[34.4,3.3],[36,5.6],[35.4,8.1],
      [3.6,7.8],[2.5,18.7],[4.9,20.2],[8.1,23.7],[12.8,21.2],[18.1,23.5],[22.7,22.5],
      [26.7,20.5],[31.9,23.1],[34.0,21.8],[36.4,18.2]],
    species:['dreamCherry','dreamOak','peachTree','dreamWillow'],meadow:'pinkMeadow',
    accents:[[11.37,7.9,'hydrangea'],[14.1,7.7,'lupines'],[12.6,7.95,'flowerbox'],[26.1,16.7,'flowerbox'],
      [18.1,18.6,'hydrangea'],[29.3,15.7,'poppies'],[12.35,17.8,'clover'],[8.1,15.75,'lupines']],
    featured:[[15.05,5.35,'dreamCherry',154],[29.6,18.9,'peachTree',106]],
  },
  river:{
    trees:[[1.8,2.6],[4.1,3.7],[10.6,2.5],[2.6,7.3],[5.7,16.1],[2.4,20.5],[8,22.1],[11.1,21.7],
      [24.7,2.6],[28.6,3.8],[33.8,4.7],[31.0,7.9],[33.2,17.7],[25.0,21.9],[29.9,21.1],[34.8,22.5]],
    species:['dreamWillow','alder','dreamOak','dreamWillow'],meadow:'mintFescue',
    accents:[[12.96,5.2,'mintFescue'],[13.2,8.85,'buttercups'],[13.3,10.08,'mintFescue'],[12.98,14.43,'mintFescue'],
      [13.36,19.55,'oatGrass'],[22.65,9.8,'riverGrass'],[22.48,5.82,'mintFescue'],[22.7,19.15,'creekPebbles'],[22.5,17.4,'mintFescue']],
    featured:[[10.6,4.13,'dreamWillow',158],[25.3,17.8,'dreamWillow',139]],
  },
  grove:{
    trees:[[1.8,3.3],[4,2.2],[8.4,3.4],[12.9,2.8],[16.8,2.6],[20.5,3.5],[25.5,2.6],
      [2.4,7.2],[3.2,10.6],[2,15.1],[3.6,18.9],[5.9,21.25],[8.8,21.5],[17.2,21.7],
      [23.6,21.4],[25.5,19.2],[25.9,13.4],[24.8,10.2],[10.3,10.9],[12.4,12.5],[16.2,9.9],[17.8,14.5]],
    species:['alder','dreamOak','dreamWillow','peachTree'],meadow:'freshFern',
    accents:[[8.35,10.65,'freshFern'],[8.8,12.65,'lupines'],[9.65,12.36,'mossRock'],[11.3,9.15,'clover'],
      [18.3,13.5,'poppies'],[19.47,11.81,'freshFern'],[2.73,14.93,'mintFescue'],[17.35,15.36,'buttercups']],
    featured:[[11.15,11.55,'dreamOak',160],[17.2,12.43,'peachTree',117]],
  },
  orchard:{
    trees:[[3.1,3.8],[5.3,2.1],[8.9,3.5],[12.6,2.9],[18.5,3.5],[21.6,2.2],[23.4,5.0],
      [24.0,8.4],[24.0,14.2],[22.1,17.1],[19.5,17.7],[16.7,16.6],[12.9,17.9],
      [6.7,17.2],[3.8,15.4],[2.1,7.2],[12.0,13.6]],
    species:['youngBlossom','dreamCherry','dreamCherry','peachTree'],meadow:'pinkMeadow',
    accents:[[6.35,8.4,'pinkMeadow'],[11.22,8.66,'springPetals'],[14.12,5.16,'lupines'],[17.9,6.97,'hydrangea'],
      [15.39,13.62,'clover'],[12.82,13.88,'pinkMeadow'],[19.05,17.78,'poppies'],[8.15,16.94,'pinkMeadow']],
    featured:[[5.65,4.67,'dreamCherry',126],[21.5,14.7,'dreamCherry',143]],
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

const grasses=new Set(['dreamGrass','dreamGrassAlt','mintFescue','riverGrass','oatGrass','meadowGrass','freshFern']);
const staticPlants=new Set(['mossRock','creekPebbles','springPetals','freshTurf','flowerbox']);
const scenery={};
for (const [id,area] of Object.entries(areas)) {
  const map=maps[id], seed=id.length*8+id.charCodeAt(0);
  const trees=area.trees.map(([tx,ty],i)=>({
    x:tx*TILE,y:ty*TILE,id:area.species[Math.floor(noise(i+5,seed)*area.species.length)],
    w:71+noise(i+seed,4)*69,phase:noise(i,seed)*6.28,flip:noise(seed,i+2)>.55,kind:'tree',
  }));
  for (const [tx,ty,art,width] of area.featured) {
    const x=tx*TILE,y=ty*TILE;
    if (canPlant(map,id,x,y)) trees.push({x,y,id:art,w:width,kind:'tree',phase:noise(x,y)*6,flip:false});
  }
  const patches=[];
  const plant=(id,x,y,size,phase,flip=false)=>patches.push({x,y,id,w:size,phase,flip,
    kind:staticPlants.has(id)?'still':grasses.has(id)?'grass':'flower'});
  for (const [tx,ty,name] of area.accents) {
    const x=tx*TILE,y=ty*TILE;
    if (!canPlant(map,id,x,y)) continue;
    plant(name,x,y,28+noise(tx,ty)*16,noise(ty,tx)*5);
    if (name==='flowerbox') continue;
    for (let i=1;i<=4;i++) {
      const px=x+(noise(tx,i)-.5)*61,py=y+(noise(ty,i+6)-.5)*36;
      if (canPlant(map,id,px,py)) plant(i===1?'dreamGrassAlt':name,px,py,10+noise(i,tx)*15,noise(i,ty));
    }
  }
  const addPatch=(x,y,i,j,shade=false)=>{
    if (!canPlant(map,id,x,y)) return;
    const kind=noise(i+seed,j+22);
    const art=kind<.085?'mossRock':kind<.24?'dreamGrassAlt':kind<.48?'dreamGrass':
      kind<.60?(id==='orchard'?'springPetals':'buttercups'):kind<.83?area.meadow:shade?'freshFern':'freshTurf';
    plant(art,x,y,12+noise(i+9,j+3)*29,noise(i+3,j+seed)*3,noise(i+4,j+8)>.5);
  };
  for (const [i,tree] of trees.entries()) {
    const group=4+Math.floor(noise(i,seed)*5);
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
  scenery[id]={trees,patches,butterflies:id==='village'?[]:patches.filter(p=>p.kind==='flower').slice(0,7)};
}
export {scenery};

export function wind(time,x,y,phase=0) {
  const front=time/780-x/92+y/254;
  const breeze=Math.sin(front)*.62+Math.sin(front*.57+phase*.25)*.30;
  return breeze+Math.sin(time/395+phase)*.16;
}
