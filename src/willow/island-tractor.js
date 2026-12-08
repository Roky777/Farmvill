import {TILE} from './content.js?v=1cdddde123d9';
import {jetty,walkable} from './island-map.js?v=1cdddde123d9';

export const tractorHome={x:91.7*TILE,y:253.6*TILE,facing:'southeast',riding:false};
export const TRACTOR_SPEED=232;
export const tractorArt=['east','southeast','south','northeast','north'].map(direction=>'island-tractor-'+direction);

export function tractorWalkable(x,y,flags) {
  if (x/TILE>=jetty[0]-.28 && x/TILE<=jetty[2]+.28 && y/TILE>=jetty[1]-.22 && y/TILE<=jetty[3]+.3) return false;
  return walkable(x,y,flags)&&walkable(x-7,y,flags)&&walkable(x+7,y,flags)&&
    walkable(x,y-4,flags)&&walkable(x,y+4,flags);
}

const steeringAngles=[30,-30,55,-55].map(angle=>{
  const radians=angle*Math.PI/180;
  return [Math.cos(radians),Math.sin(radians)];
});

export function tractorStep(from,dx,dy,canDrive,assist) {
  const sweep=dx*dx+dy*dy>49;
  const canMove=(x,y)=>canDrive(from.x+x,from.y+y)&&
    (!sweep||canDrive(from.x+x/2,from.y+y/2));
  if (canMove(dx,dy)) return {x:from.x+dx,y:from.y+dy};
  if (assist) for (const [cos,sin] of steeringAngles) {
    const x=dx*cos-dy*sin, y=dy*cos+dx*sin;
    if (canMove(x,y)) return {x:from.x+x,y:from.y+y};
  }
  return from;
}

export function nearTractor(player,tractor,flags) {
  if (Math.hypot(player.x-tractor.x,player.y-tractor.y)>58) return false;
  return [.33,.66,1].every(step=>walkable(
    player.x+(tractor.x-player.x)*step,player.y+(tractor.y-player.y)*step,flags));
}

// Coordinates match the individual tractor PNGs. Each foreground polygon is
// restored over the rider so the cabin parts sit at the correct depth.
const rigs={
  east:{
    rider:[81,114,112],
    front:[[0,102],[17,87],[41,78],[64,78],[89,86],[108,106],[108,122],[128,122],[133,111],
      [136,53],[154,46],[224,48],[224,188],[0,188]],
    steering:[[84,50],[107,27],[129,15],[142,18],[136,29],[119,43],[114,60],[104,69],[100,67],[107,47],[94,59]],
    wheels:[{x:53,y:139,rx:44,ry:42,hub:.50},{x:184,y:155,rx:25,ry:24,hub:.50}],
  },
  southeast:{
    rider:[97,110,111],
    front:[[0,97],[16,74],[37,80],[55,98],[75,107],[82,116],[103,128],[108,104],
      [117,90],[151,72],[178,79],[224,104],[224,220],[0,220]],
    steering:[[94,71],[100,63],[125,51],[141,50],[147,56],[145,62],[134,74],[124,83],[117,89],[115,78],[103,84]],
    wheels:[{x:30,y:129,rx:23,ry:35,hub:.56,tilt:-.26},
      {x:122,y:188,rx:17,ry:24,hub:.59,tilt:-.30},{x:213,y:174,rx:5,ry:14}],
  },
  south:{
    rider:[84,103,111],
    front:[[0,83],[36,83],[51,91],[65,78],[107,78],[126,90],[142,83],[169,83],[169,224],[0,224]],
    steering:[[55,67],[64,55],[84,51],[102,55],[114,66],[111,71],[100,70],[94,68],[89,68],
      [89,84],[80,84],[79,68],[64,69],[58,74]],
    wheels:[{x:17,y:121,rx:11,ry:16},{x:152,y:121,rx:11,ry:16},{x:32,y:203,rx:9,ry:16},{x:137,y:203,rx:8,ry:16}],
  },
  northeast:{
    rider:[90,126,112],
    front:[[0,126],[27,106],[40,107],[46,105],[64,105],[82,115],[101,115],[126,103],[143,103],
      [158,117],[174,100],[194,89],[222,105],[222,224],[0,224]],
    steering:[[79,57],[84,44],[98,35],[114,32],[127,38],[134,47],[132,63],[122,71],[112,74],[100,70],[88,64]],
    wheels:[{x:20,y:153,rx:13,ry:23,treadDirection:-1},
      {x:129,y:179,rx:23,ry:35,hub:.58,tilt:.39},{x:204,y:133,rx:11,ry:20,hub:.58,tilt:.39}],
  },
  north:{
    rider:[90,142,112],
    front:[[0,126],[12,104],[42,102],[54,109],[70,104],[113,104],[124,109],[145,102],
      [168,111],[182,126],[182,224],[0,224]],
    wheels:[{x:17,y:187,rx:13,ry:24,treadDirection:-1},{x:167,y:187,rx:13,ry:24,treadDirection:-1}],
  },
};

export function wheelTurn(travel,radius) {
  return travel/radius%(Math.PI*2);
}

export function tractorPose({facing}) {
  const flip=facing.endsWith('west');
  const direction=flip?facing.replace('west','east'):facing;
  return {id:'island-tractor-'+direction,riderId:'island-tractor-rider-'+direction,flip,...rigs[direction]};
}
