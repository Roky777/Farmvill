import {TILE,center} from './content.js?v=e427bf6b5a42';
import {maps,nodes,canReach,footClear} from './maps.js?v=e427bf6b5a42';

export const WIDTH=960, HEIGHT=540, STEP=1/60;
export const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
export const directions={north:[0,-1],south:[0,1],west:[-1,0],east:[1,0]};
export function joystick(dx,dy,radius=46) {
  const length=Math.hypot(dx,dy), magnitude=clamp((length/radius-.18)/.82,0,1);
  return length?[dx/length*magnitude,dy/length*magnitude]:[0,0];
}
export function gateAt(player,dx,dy) {
  const map=maps[player.mapId], [w,h]=map.size, x=player.x/TILE,y=player.y/TILE;
  return map.exits.find(e=>{
    const horizontal=e.side==='east'||e.side==='west';
    const along=Math.floor(horizontal?y:x);
    if (along<e.from || along>e.to) return false;
    return (e.side==='east' && dx>0 && x>w-.6) || (e.side==='west' && dx<0 && x<.6) ||
      (e.side==='north' && dy<0 && y<.6) || (e.side==='south' && dy>0 && y>h-.6);
  });
}
export function movePlayer(player,input,placements,dt=STEP) {
  let [dx,dy]=input;
  const magnitude=Math.max(1,Math.hypot(dx,dy));
  dx/=magnitude;
  dy/=magnitude;
  if (!dx && !dy) return;
  player.facing=Math.abs(dx)>Math.abs(dy)?(dx>0?'east':'west'):(dy>0?'south':'north');
  const x=player.x+dx*112*dt,y=player.y+dy*112*dt;
  if (footClear(player.mapId,x,player.y,placements)) player.x=x;
  if (footClear(player.mapId,player.x,y,placements)) player.y=y;
}
export function resolveFocus(player,state,previous=null,explicit=null,facingChanged=false) {
  const [dx,dy]=directions[player.facing];
  const list=maps[player.mapId].nodes.map(n=>nodes[n.id])
    .filter(n=>n.chapter<=state.chapter && n.type!=='discovery' && canReach(player,n,state.decorations))
    .map(n=>{
      const x=n.x-player.x,y=n.y-player.y, distance=Math.hypot(x,y);
      return {node:n,distance,forward:distance===0 || (x*dx+y*dy)/distance>=.45};
    }).sort((a,b)=>Number(b.forward)-Number(a.forward)||a.distance-b.distance||a.node.id.localeCompare(b.node.id));
  const tapped=list.find(x=>x.node.id===explicit), current=list.find(x=>x.node.id===previous);
  let next=tapped ?? list[0];
  if (!tapped && !facingChanged && current && next && current.distance-next.distance<8) next=current;
  return {target:next?.node??null,list:list.map(x=>x.node)};
}

export function viewportFor(width,height) {
  if (width>=height || !width || !height) return {width:WIDTH,height:HEIGHT};
  const logicalWidth=clamp(Math.round(Math.min(width*1.4,width*950/height)),340,660);
  return {width:logicalWidth,height:logicalWidth*height/width};
}

export class Camera {
  constructor() {
    this.x=0;
    this.y=0;
    this.mapId=null;
    this.width=WIDTH;
    this.height=HEIGHT;
  }
  resize({width,height}) {
    if (width===this.width && height===this.height) return;
    this.width=width;
    this.height=height;
    this.mapId=null;
  }
  update(player,reduced,onboarding=false) {
    const [w,h]=maps[player.mapId].size.map(n=>n*TILE);
    const reset=this.mapId!==player.mapId;
    this.mapId=player.mapId;
    const next=(at,value,length,viewport,zone,anchor=.5)=>{
      if (length<=viewport) return (length-viewport)/2;
      let desired=at;
      if (reset) desired=value-viewport*anchor;
      else {
        const gap=value-at-viewport*anchor;
        if (Math.abs(gap)>zone/2) desired+=gap-Math.sign(gap)*zone/2;
      }
      desired=clamp(desired,0,length-viewport);
      return reset || reduced?desired:at+(desired-at)*.28;
    };
    this.x=next(this.x,player.x,w,this.width,96);
    this.y=next(this.y,player.y,h,this.height,64,onboarding ? .69 : .59);
  }
}

export function worldPoint(canvas,camera,event) {
  const bounds=canvas.getBoundingClientRect();
  return {x:(event.clientX-bounds.left)*camera.width/bounds.width+camera.x,
    y:(event.clientY-bounds.top)*camera.height/bounds.height+camera.y};
}

export function destination(mapId,exit) {
  const [w,h]=maps[mapId].size, midpoint=Math.floor((exit.from+exit.to)/2);
  return center(exit.side==='west'?[0,midpoint]:exit.side==='east'?[w-1,midpoint]:
    exit.side==='north'?[midpoint,0]:[midpoint,h-1]);
}
