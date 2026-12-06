export const TILE = 32;
export const HOME = [8, 15];
export const center = ([x, y]) => ({x: x * TILE + 16, y: y * TILE + 16});
export const minutes = value => value * 60_000;
export const crops = Object.fromEntries([
  ['wheat','Wheat',1,.75,2,2,2], ['carrot','Carrot',2,2,4,2,4],
  ['strawberry','Strawberry',3,6,8,2,8], ['blueberry','Blueberry',4,12,12,3,9],
  ['pumpkin','Pumpkin',5,35,20,2,22], ['sunflower','Sunflower',5,60,24,2,26],
].map(([id,name,chapter,time,cost,yieldCount,price]) => [id,{id,name,chapter,duration:minutes(time),cost,yield:yieldCount,price,seed:id+'Seed'}]));
export const species = {
  chicken:{name:'Chicken', chapter:2, duration:minutes(2), feed:'chickenFeed', input:'wheat', product:'egg', fee:3, cost:45, pen:'coop'},
  cow:{name:'Cow', chapter:4, duration:minutes(7), feed:'cowFeed', input:'carrot', product:'milk', fee:5, cost:100, pen:'barn'},
};
export const decor = {
  pot:{name:'Flower pot',size:[1,1]}, bench:{name:'Garden bench',size:[2,1],rotate:true},
  lantern:{name:'River lantern',size:[1,1]}, arch:{name:'Blossom arch',size:[2,1]},
  pennant:{name:'Market pennant',size:[1,1]}, gardenSign:{name:'Painted garden sign',size:[1,1]},
};
export const items = {};
for (const crop of Object.values(crops)) {
  items[crop.id] = {name:crop.name,price:crop.price,group:'Crops',icon:crop.id};
  items[crop.seed] = {name:crop.name+' seeds',group:'Seeds',icon:crop.seed};
}
for (const [id,name,price,group] of [
  ['egg','Egg',7,'Goods'],['milk','Milk',13,'Goods'],['bread','Bread',7,'Goods'],['jam','Jam',22,'Goods'],
  ['cheese','Cheese',20,'Goods'],['chickenFeed','Chicken feed',0,'Goods'],['cowFeed','Cow feed',0,'Goods'],
  ['wood','Wood',2,'Gathered'],['reed','Reed',2,'Gathered'],['berry','Wild berry',3,'Gathered'],['apple','Apple',4,'Gathered'],
  ['sunnyfish','Sunnyfish',8,'Gathered'],['stripefin','Stripefin',12,'Gathered'],['pebblefish','Pebblefish',6,'Gathered'],
]) items[id] = {name,price,group,icon:id};
for (const [id,entry] of Object.entries(decor)) items[id] = {name:entry.name,group:'Decor',icon:id};
export const recipes = Object.fromEntries([
  ['bread','Bread','oven',2,{wheat:2},0,1,'bread'],
  ['berryJam','Berry jam','jamPot',3,{strawberry:2},0,3,'jam'],
  ['blueJam','Blueberry jam','jamPot',4,{blueberry:2},0,4,'jam'],
  ['cheese','Cheese','dairy',4,{milk:1},0,4,'cheese'],
  ['pot','Flower pot','workbench',3,{wood:1},10,0,'pot'],
  ['bench','Garden bench','workbench',3,{wood:2},20,0,'bench'],
  ['lantern','River lantern','workbench',3,{reed:2},18,0,'lantern'],
  ['arch','Blossom arch','workbench',4,{wood:2,apple:2},35,0,'arch'],
].map(([id,name,station,chapter,inputs,cost,duration,output]) => [id,{id,name,station,chapter,inputs,cost,duration:minutes(duration),output}]));
export const quests = [
  {id:'miraWheat',chapter:1,title:'A Basket for Mira',target:'mira',needs:{wheat:2},reward:15},
  {id:'miraCarrot',chapter:2,title:'The Morning Stall',target:'mira',needs:{carrot:2,egg:1},reward:28},
  {id:'pipBread',chapter:2,title:'Bread for Pip',target:'pip',needs:{bread:2},reward:32},
  {id:'ribbons',chapter:3,title:'Both Sides of the River',target:'dev',needs:{reed:3,wood:3},reward:20},
  {id:'riverDelivery',chapter:3,title:'Jam and a Sunnyfish',target:'mira',needs:{jam:1,sunnyfish:1},reward:45},
  {id:'gatherTable',chapter:4,title:'A Place to Gather',target:'dev',needs:{wood:3,apple:2},reward:35},
  {id:'celebrationFood',chapter:4,title:'Food for the Celebration',target:'pip',needs:{cheese:1,jam:1,bread:2},reward:60},
  {id:'grower',chapter:5,title:'Grower Basket',target:'board',needs:{pumpkin:2,sunflower:2},reward:60},
  {id:'baker',chapter:5,title:'Baker Basket',target:'board',needs:{bread:2,jam:1},reward:48},
  {id:'riverside',chapter:5,title:'Riverside Basket',target:'board',needs:{stripefin:1,apple:2},reward:42},
];
export const templates = [
  ['grain','Grain Basket',2,{wheat:2},7], ['garden','Garden Basket',2,{carrot:2},12],
  ['bakers','Baker’s Basket',2,{bread:1,wheat:1},12], ['morning','Morning Basket',2,{egg:1,carrot:1},15],
  ['river','River Basket',3,{sunnyfish:1,reed:1},14], ['jam','Jam Basket',3,{jam:1,strawberry:1},37],
  ['orchard','Orchard Basket',4,{apple:2,jam:1},36], ['dairy','Dairy Basket',4,{cheese:1,bread:1},36],
  ['bright','Bright Basket',5,{pumpkin:1,sunflower:1},59],
].map(([id,title,chapter,needs,reward]) => ({id,title,chapter,needs,reward}));
export const milestones = {
  homeGate:'Home Gate', marketSquare:'Market Square', acornStone:'Acorn Stone',blueBend:'Blue Bend',
  blossomLookout:'Blossom Lookout',firstHarvest:'First harvest',firstProduct:'First animal product',
  firstRecipe:'First recipe',villagers:'Willowbank friends',restored:'Market restored',
};
export const villagers = {
  mira:{name:'Mira',line:'Two wheat will fill my basket.'},
  pip:{name:'Pip',line:'Wheat goes in. Warm bread comes out!'},
  dev:{name:'Dev',line:'Bring three pieces of wood.'},
  lumi:{name:'Lumi',line:'Wait for the splash. Then tap!'},
};
export const plots = [];
for (const [left,chapter] of [[13,1],[20,3]]) {
  for (let y=6;y<=8;y++) for (let x=left;x<left+4;x++) {
    plots.push({id:'plot-'+x+'-'+y, type:'plot', tile:[x,y], row:left+'-'+y, name:'Soil',
      chapter:chapter===1 && (x===16 || y===8) ? 2 : chapter});
  }
}
