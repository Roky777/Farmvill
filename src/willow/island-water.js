import {TILE} from './content.js?v=d84868909e72';
import {markers,waters,outline,crossing,fishingDecks,waterBody} from './island-map.js?v=d84868909e72';
import {fishingPoint} from './island-state.js?v=d84868909e72';
import {noise} from './scenery.js?v=d84868909e72';
import {breezeCycle,phaseAngle} from './island-breeze.js?v=d84868909e72';

const ponds=new Set(['pond-fish','lily-fish','fern-fish']);
const fishingSpots=markers.filter(marker=>marker.type==='fish').map(marker=>({
  id:marker.id, shallow:fishingPoint(marker), deep:fishingPoint(marker,'deep'),
}));
const lilyOffsets=[[-162,52],[-94,120],[120,57],[211,134],[282,226]];
const flowGuide=[[412,42],[410,68],[402,90],[391,112],[387,133],[387,147],[395,168],
  [411,198],[411,220],[399,241],[376,267],[360,298],[357,316],[365,353],[379,389]];
const flowSegments=flowGuide.slice(1).map(([x,y],i)=>{
  const [a,b]=flowGuide[i];
  return {x:a*TILE,y:b*TILE,dx:(x-a)*TILE,dy:(y-b)*TILE};
});
const coast=outline.flatMap(([ax,ay],i)=>{
  const [bx,by]=outline[(i+1)%outline.length];
  const dx=(bx-ax)*TILE,dy=(by-ay)*TILE,length=Math.hypot(dx,dy);
  const parts=Math.ceil(length/71);
  return Array.from({length:parts},(_,j)=>{
    const phase=noise(i,j+7), t=(j+.28+.43*phase)/parts;
    return {x:ax*TILE+dx*t,y:ay*TILE+dy*t,dx:dx/length,dy:dy/length,phase};
  });
});

function downstream(x,y) {
  let distance=Infinity, result;
  for (const segment of flowSegments) {
    const {x:a,y:b,dx,dy}=segment;
    const at=Math.max(0,Math.min(1,((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy)));
    const d=(x-a-at*dx)**2+(y-b-at*dy)**2;
    if (d<distance) { distance=d;result=segment; }
  }
  const length=Math.hypot(result.dx,result.dy);
  return {x:result.dx/length,y:result.dy/length};
}
function bounds(points) {
  const x=points.map(point=>point[0]*TILE),y=points.map(point=>point[1]*TILE);
  return {left:Math.min(...x),right:Math.max(...x),top:Math.min(...y),bottom:Math.max(...y)};
}
const waterBounds=waters.map(w=>bounds(w.shape));
const overlays=[-1,...waters.map((_,i)=>i)];

export {waterBody};

export class IslandWater {
  constructor(terrain) {
    this.terrain=terrain;
    this.seaMask=new Path2D();
    this.seaMask.rect(-2048,-2048,24000,19500);
    this.seaMask.addPath(terrain.land);
    this.openWaterMask=new Path2D();
    this.openWaterMask.rect(-2048,-2048,24000,19500);
    for (const [l,t,r,b] of fishingDecks) this.openWaterMask.rect(l*TILE,t*TILE,(r-l)*TILE,(b-t)*TILE);
    const [x,y,right,bottom]=crossing.map(n=>n*TILE);
    // The bridge spans the river, so clip current streaks before drawing.
    this.bridgeCut={x,y:y-6,width:right-x,height:bottom-y+12};
  }
  clipFishingSurface(c,body) {
    if (body===-1) c.clip(this.seaMask,'evenodd');
    else { c.clip(this.terrain.land);c.clip(this.terrain.waters[body]); }
    c.clip(this.openWaterMask,'evenodd');
  }
  draw(c,view,time,tiles,sprite,castTarget,showDeep) {
    const {x,y,width,height}=view;
    const visible=(px,py,pad=0)=>px>=x-pad&&px<=x+width+pad&&py>=y-pad&&py<=y+height+pad;
    const tilesOnScreen=tiles.filter(tile=>visible(tile.x+256,tile.y+256,286));
    for (const index of overlays) {
      const box=waterBounds[index];
      if (box && (box.right<x||box.left>x+width||box.bottom<y||box.top>y+height)) continue;
      const surface=box?this.terrain.waters[index]:new Path2D();
      if (!box) {
        surface.rect(x-88,y-88,width+176,height+176);
        surface.addPath(this.terrain.land);
      }
      c.save();c.clip(surface,box?'nonzero':'evenodd');
      if (waters[index]?.type==='river') {
        const {x,y,width,height}=this.bridgeCut, clear=new Path2D();
        clear.rect(view.x-8,view.y-8,view.width+16,view.height+16);
        clear.rect(x,y,width,height);
        c.clip(clear,'evenodd');
      }
      if (!box) this.surf(c,time,visible);
      else this.depthColor(c,box,view,index);
      for (const tile of tilesOnScreen) for (const entry of tile.ripples) {
        if (entry.body===index&&visible(entry.x,entry.y,58)) this.glint(c,entry,time,index);
      }
      for (const marker of fishingSpots) {
        const [px,py]=marker.shallow;
        if (waterBody(px,py)!==index||!visible(px,py,320)) continue;
        if (ponds.has(marker.id)) for (const [dx,dy] of lilyOffsets) {
          if (!visible(px+dx,py+dy,20)||waterBody(px+dx,py+dy)!==index) continue;
          const wobble=time?Math.sin(time/1120+dx)*3.6:0;
          sprite('island-cel-lilies',px+dx+wobble*.45,py+dy+wobble,25+noise(dx,dy)*18,32,1,dx<0);
        }
        if (marker.id!==castTarget) {
          this.poolRings(c,px,py,time);
          const [dx,dy]=marker.deep;
          if (visible(dx,dy,70)) {
            if (showDeep) this.poolRings(c,dx,dy,time,'221,199,250');
            if (time) this.swimmers(c,dx,dy,time,index);
          }
        }
      }
      c.restore();
    }
  }
  depthColor(c,box,view,index) {
    const cx=(box.left+box.right)*.5,cy=(box.top+box.bottom)*.5;
    const radius=Math.max(90,Math.min(box.right-box.left,box.bottom-box.top)*.59);
    const shade=c.createRadialGradient(cx,cy,0,cx,cy,radius);
    shade.addColorStop(0,index===2?'#17686880':'#164c8677');
    shade.addColorStop(.6,index===2?'#1c8e7350':'#2367a64b');
    shade.addColorStop(1,'#387bc900');
    c.fillStyle=shade;c.fillRect(view.x,view.y,view.width,view.height);
  }
  swimmers(c,x,y,time,body) {
    for (let i=0;i<3;i++) {
      const phase=breezeCycle(time,6300+i*1170,i*.34+noise(x,y));
      const turn=phaseAngle(phase);
      const sx=x+Math.sin(turn)*(54+i*15),sy=y+Math.cos(turn)*17+(i-1)*15;
      if (waterBody(sx,sy)!==body) continue;
      const size=4.6+i*.7, sign=Math.cos(turn)>=0?1:-1;
      c.fillStyle='rgba(18,68,105,'+(.13+.12*Math.sin(phase*Math.PI))+')';
      c.beginPath();c.ellipse(sx,sy,size,2.2,.14*sign,0,Math.PI*2);c.fill();
      c.beginPath();c.moveTo(sx-sign*size,sy);c.lineTo(sx-sign*(size+4),sy-2.5);
      c.lineTo(sx-sign*(size+4),sy+2);c.closePath();c.fill();
    }
  }
  surf(c,time,visible) {
    c.lineCap='round';
    for (const {x,y,dx,dy,phase} of coast) {
      if (!visible(x,y,57)) continue;
      for (let i=0;i<2;i++) {
        const t=breezeCycle(time,5400,i*.49+phase*.30);
        const tide=8+(1-t)*41, opacity=Math.sin(Math.PI*t)**2;
        const cx=x+dy*tide,cy=y-dx*tide;
        const span=6+opacity*(10+phase*22);
        c.strokeStyle='rgba(218,250,224,'+(opacity*.72)+')';
        c.lineWidth=1.4+opacity*.9;
        c.beginPath();
        c.moveTo(cx-span*dx,cy-span*dy);
        c.quadraticCurveTo(cx+dy*2,cy-dx*2,cx+span*dx,cy+span*dy);
        c.stroke();
      }
    }
  }
  glint(c,{x,y,len,phase},time,index) {
    const river=waters[index]?.type==='river', ocean=index===-1;
    const p=breezeCycle(time,river?2200:ocean?4300:3350,phase);
    const swell=Math.sin(p*Math.PI);
    const dir=river?downstream(x,y):{x:1,y:ocean?.12:0};
    const drift=(p-.5)*(river?84:ocean?40:13);
    const cx=x+dir.x*drift,cy=y+dir.y*drift+Math.sin(phaseAngle(p))*1.6;
    const span=len*(.45+swell*(river?.87:.52));
    const dx=dir.x*span,dy=dir.y*span;
    c.strokeStyle='rgba(222,253,231,'+(.11+swell*(river?.30:.38))+')';
    c.lineWidth=river?1.8:1.35;c.lineCap='round';
    c.beginPath();c.moveTo(cx-dx*.60,cy-dy*.60);
    c.quadraticCurveTo(cx,cy-(river?2:3),cx+dx*.60,cy+dy*.60);
    c.stroke();
  }
  poolRings(c,x,y,time,color='227,255,232') {
    for (let i=0;i<2;i++) {
      const p=breezeCycle(time,2650,noise(x,y)+i*.42);
      c.strokeStyle='rgba('+color+','+(Math.sin(Math.PI*p)*.38)+')';
      c.lineWidth=1.25;
      c.beginPath();c.ellipse(x,y,6+p*34,3+p*10,0,0,Math.PI*2);c.stroke();
    }
  }
}
