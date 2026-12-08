import {TILE} from './content.js?v=8103868da91b';
import {markerById,available,regionAt,waterBody,fishingWaterBody} from './island-map.js?v=8103868da91b';

const lakes=['pond-fish','lily-fish','fern-fish','river-fish','shell-fish'];
const directions=Array.from({length:24},(_,i)=>[Math.cos(i*Math.PI/12),Math.sin(i*Math.PI/12)]);
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const limit=s=>s.gear?.rod?370:s.request>0?320:270;

function waterAt({x,y},fishable=false) {
  const body=fishable?fishingWaterBody(x,y):waterBody(x,y);
  return body===-1?'sea':body===null?null:lakes[body];
}

export function movingSchool(marker,age) {
  const crab=marker.id==='shell-fish';
  const [tx,ty]=crab?[474,325.2]:marker.id==='offshore-fish'?marker.float:marker.deep.float;
  const [x,y]=[(tx+.5)*TILE,(ty+.5)*TILE];
  const phase=age/5100+tx*.13;
  const point={x:x+Math.cos(phase)*34,y:y+Math.sin(phase*.86)*15};
  return waterAt(point,true)&&waterAt(point,true)===waterAt({x,y},true)?point:{x,y};
}

export function closeToSchool(aim,marker,age) {
  const school=movingSchool(marker,age);
  return Math.hypot(school.x-aim.point[0],school.y-aim.point[1])<74;
}

export function castAccuracy(elapsed) {
  const sweep=((Math.max(0,elapsed)%1350)/1350)*2;
  return sweep>1?2-sweep:sweep;
}

export function timedAim(s,aim,accuracy) {
  const {x,y}=s.player,[tx,ty]=aim.point;
  const range=Math.hypot(tx-x,ty-y);
  const strength=accuracy>=.75?1:.52+accuracy*.59;
  const desired=range*strength;
  for (let offset=0;offset<=range;offset+=8) {
    const attempt=desired-offset;
    if (attempt<18) break;
    const grounded=aimCast(s,{x:x+(tx-x)*attempt/range,y:y+(ty-y)*attempt/range});
    if (grounded?.target===aim.target) return grounded;
  }
  return null;
}

export function wetReelPoint(from,to,bodyAt) {
  const body=bodyAt(...from);
  if (body===null) return null;
  const steps=Math.max(1,Math.ceil(Math.hypot(to[0]-from[0],to[1]-from[1])/3));
  for (let n=1;n<=steps;n++) {
    const ratio=n/steps, point=[from[0]+(to[0]-from[0])*ratio,from[1]+(to[1]-from[1])*ratio];
    if (bodyAt(...point)!==body) {
      const previous=(n-1)/steps;
      return [from[0]+(to[0]-from[0])*previous,from[1]+(to[1]-from[1])*previous];
    }
  }
  return to;
}

export function aimCast(s,point) {
  const range=distance(s.player,point);
  if (!Number.isFinite(range) || range<18 || range>limit(s)) return null;
  const body=waterAt(point,true);
  const target=markerById[body==='sea'?(s.afloat?'offshore-fish':regionAt(s.player.x,s.player.y)===3?'shell-fish':'cove-fish'):body];
  if (!target || !available(target,s.flags)) return null;
  // Reject water across a strip of land once the line has already crossed the shore.
  let overWater=false, shoreDistance=0;
  for (let step=1;step<=Math.ceil(range/16);step++) {
    const fraction=Math.min(1,step*16/range);
    const sample=waterAt({x:s.player.x+(point.x-s.player.x)*fraction,y:s.player.y+(point.y-s.player.y)*fraction});
    if (sample) {
      if (sample!==body) return null;
      if (!overWater) shoreDistance=range*fraction;
      overWater=true;
    } else if (overWater) return null;
  }
  return {target:target.id,point:[point.x,point.y],depth:s.sold && range-shoreDistance>=89?'deep':'shallow'};
}

export function findCast(s,deep=false) {
  const {x,y}=s.player;
  let shallow=null;
  for (let range=52;range<=limit(s);range+=25) {
    if (deep && range<110) continue;
    for (const [dx,dy] of directions) {
      const spot=aimCast(s,{x:x+range*dx,y:y+range*dy});
      if (!spot) continue;
      if ((spot.depth==='deep')===deep) return spot;
      shallow??=spot;
    }
  }
  return deep?null:shallow;
}

const strongFish=new Set(['goldfish','stripefin','tidefish','shorecrab','lanternray']);
export function hookFish(s,cast) {
  if (cast.fight || s.age<cast.bite || s.age>cast.end) return false;
  cast.fight={started:s.age,progress:0,tension:.12,holding:false,tugging:false,
    strong:strongFish.has(cast.item),gentle:!s.sold||s.settings.assist};
  return true;
}

export function workLine(s,cast,ms) {
  const f=cast.fight, elapsed=s.age-f.started;
  // Start with a calm stretch so the instruction can be read before the first tug.
  const cycle=f.strong?2190:2380;
  const pulse=(elapsed-1170)%cycle;
  const resistance=(f.strong?900:710)+Math.sin(Math.floor(elapsed/cycle)*2.1)*180;
  f.tugging=elapsed>=1170 && pulse<resistance;
  const dt=ms/1000;
  if (f.holding) {
    f.progress=Math.min(1,f.progress+dt*(f.tugging?.045:.37+Math.min(s.request,2)*.045));
    f.tension=Math.min(1,f.tension+dt*(f.tugging?(f.strong?(s.gear?.line?.60:.90):.63):.13));
    f.released=0;
  } else {
    f.released=(f.released??0)+dt;
    f.tension=Math.max(0,f.tension-dt*.60);
    if (f.released>1.5 && !f.gentle) f.progress=Math.max(0,f.progress-dt*.08);
  }
  if (f.progress>=1) return 'landed';
  if (!f.gentle && (f.tension>=1 || elapsed>=24_000)) return 'escaped';
  return null;
}

export function fishOffset(cast,age) {
  if (cast.fight) {
    const {progress,tugging}=cast.fight;
    const wiggle=age/(tugging?83:155);
    return [Math.sin(wiggle)*(tugging?14:5)*(1-progress),Math.cos(wiggle)*3];
  }
  const remaining=Math.max(0,Math.min(1,(cast.bite-age)/1550));
  return [Math.cos(age/210)*9+remaining*45,remaining*20];
}
