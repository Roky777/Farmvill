import {TILE} from './content.js?v=603c7d60c11e';
import {markerById,available,regionAt,waters,contains,outline} from './island-map.js?v=603c7d60c11e';

const lakes=['pond-fish','lily-fish','fern-fish','river-fish','shell-fish'];
const directions=Array.from({length:24},(_,i)=>[Math.cos(i*Math.PI/12),Math.sin(i*Math.PI/12)]);
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const limit=s=>s.gear?.rod?370:s.request>0?320:270;

function waterAt({x,y}) {
  const body=waters.findIndex(w=>contains(x/TILE,y/TILE,w.shape));
  if (body>=0) return lakes[body];
  return contains(x/TILE,y/TILE,outline)?null:'sea';
}

export function aimCast(s,point) {
  const range=distance(s.player,point);
  if (!Number.isFinite(range) || range<18 || range>limit(s)) return null;
  const body=waterAt(point);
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
  const cycle=f.strong?2350:2650;
  f.tugging=elapsed>=1400 && (elapsed-1400)%cycle<(f.strong?970:750);
  const dt=ms/1000;
  if (f.holding) {
    f.progress=Math.min(1,f.progress+dt*(f.tugging?.075:.41+Math.min(s.request,2)*.065));
    f.tension=Math.min(1,f.tension+dt*(f.tugging?(f.strong?(s.gear?.line?.54:.84):.49):.10));
  } else {
    f.tension=Math.max(0,f.tension-dt*.60);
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
