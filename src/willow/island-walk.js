import {walkable} from './island-map.js?v=69b2d61b601f';

const spacing=24;
const around=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);

function clearLine(a,b,flags,canWalk) {
  const checks=Math.ceil(distance(a,b)/7);
  for (let i=1;i<=checks;i++) {
    const t=i/checks;
    if (!canWalk(a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t,flags)) return false;
  }
  return true;
}

// Plan only in the vicinity of a tap. Manual movement remains immediate.
export function walkTo(from,to,flags,canWalk=walkable) {
  if (!canWalk(to.x,to.y,flags)) return [];
  if (clearLine(from,to,flags,canWalk)) return [to];

  const first={...from,row:0,col:0,cost:0,score:distance(from,to),before:null};
  const frontier=[first], best=new Map([['0,0',0]]);
  for (let i=0;i<1400&&frontier.length;i++) {
    let next=0;
    for (let j=1;j<frontier.length;j++) if (frontier[j].score<frontier[next].score) next=j;
    const [here]=frontier.splice(next,1);
    if (here.cost!==best.get(here.row+','+here.col)) continue;
    if (distance(here,to)<spacing*1.8&&clearLine(here,to,flags,canWalk)) {
      const route=[to];
      for (let p=here;p.before;p=p.before) route.push(p);
      route.reverse();
      const trimmed=[];
      let anchor=from;
      for (let step=1;step<route.length;step++) {
        if (!clearLine(anchor,route[step],flags,canWalk)) {
          anchor=route[step-1];
          trimmed.push({x:anchor.x,y:anchor.y});
        }
      }
      return [...trimmed,to];
    }
    for (const [dc,dr] of around) {
      const row=here.row+dr,col=here.col+dc;
      const x=from.x+col*spacing,y=from.y+row*spacing;
      const cost=here.cost+Math.hypot(dc,dr)*spacing, key=row+','+col;
      if (best.has(key)&&best.get(key)<=cost) continue;
      const point={x,y};
      if (!clearLine(here,point,flags,canWalk)) continue;
      best.set(key,cost);
      frontier.push({...point,row,col,cost,before:here,score:cost+distance(point,to)});
    }
  }
  return [];
}
