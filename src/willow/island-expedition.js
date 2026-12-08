import {TILE} from './content.js?v=fad05a1c2894';
import {contains,outline} from './island-map.js?v=fad05a1c2894';

export const baitRecipes={
  crumbBait:{name:'Oat crumbs',crop:'wheat',attracts:['sunnyfish','minnow','pebblefish'],color:'#ffe09e'},
  berryBait:{name:'Berry bites',crop:'berry',attracts:['goldfish','stripefin','tidefish'],color:'#ff9fb7'},
  glowBait:{name:'Glow bait',crop:'seaBean',attracts:['lanternray','moonfin','shorecrab'],color:'#c2ffde'},
};
export const expeditionArt=['island-expedition-bait','island-expedition-bench','island-expedition-pennant','island-expedition-nori'];
export const offshore={x:129*TILE,y:387*TILE,facing:'east'};
export function boatWalkable(x,y) {
  return Math.hypot(x-offshore.x,y-offshore.y)<=570 && !contains(x/TILE,y/TILE,outline);
}
export const expeditionRequests=[
  {fish:'moonfin',title:'Nori’s moonlight sketch',hint:'Cast near the surface at Moonwater. Moonfin have crescent tails.',coins:14},
  {fish:'lanternray',title:'A light for the fleet',hint:'Take Glow bait to Moonwater and cast farther for a Lantern ray.',coins:26},
];

export function fishLength(id,index,deep) {
  const hash=[...id].reduce((sum,letter)=>sum+letter.charCodeAt(0),0);
  return 9+(hash*7+index*13)%23+(deep?7:0);
}
