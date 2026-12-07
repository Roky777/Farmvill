import {TILE} from './content.js?v=603c7d60c11e';
import {jetty,walkable} from './island-map.js?v=603c7d60c11e';

export const tractorHome={x:91.7*TILE,y:253.6*TILE,facing:'southeast',riding:false};
export const TRACTOR_SPEED=232;
export const tractorArt=['east','southeast','south','northeast','north'].map(direction=>'island-tractor-'+direction);

export function tractorWalkable(x,y,flags) {
  if (x/TILE>=jetty[0]-.28 && x/TILE<=jetty[2]+.28 && y/TILE>=jetty[1]-.22 && y/TILE<=jetty[3]+.3) return false;
  return walkable(x-7,y,flags)&&walkable(x+7,y,flags)&&
    walkable(x,y-4,flags)&&walkable(x,y+4,flags);
}

export function nearTractor(player,tractor,flags) {
  if (Math.hypot(player.x-tractor.x,player.y-tractor.y)>58) return false;
  return [.33,.66,1].every(step=>walkable(
    player.x+(tractor.x-player.x)*step,player.y+(tractor.y-player.y)*step,flags));
}

export function tractorPose({facing}) {
  const flip=facing.endsWith('west');
  const direction=flip?facing.replace('west','east'):facing;
  const seats={east:[-.16,.67],southeast:[-.14,.61],south:[0,.72],northeast:[-.10,.55],north:[0,.50]};
  const [seatX,seatY]=seats[direction];
  return {id:'island-tractor-'+direction,flip,seatX:flip?-seatX:seatX,seatY};
}
