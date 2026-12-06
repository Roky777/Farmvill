export const stride=62;
export const castRelease=190;

const headings=[
  ['east',1,0],['southeast',Math.SQRT1_2,Math.SQRT1_2],['northeast',Math.SQRT1_2,-Math.SQRT1_2],
  ['west',-1,0],['southwest',-Math.SQRT1_2,Math.SQRT1_2],['northwest',-Math.SQRT1_2,-Math.SQRT1_2],
];
const directions=Object.fromEntries(headings.map(([name,x,y])=>[name,[x,y]]));

export function farmerHeading(dx,dy,old) {
  const speed=Math.hypot(dx,dy);
  if (speed===0) return old;
  const left=old.endsWith('west');
  const previous=old==='north'?(left?'northwest':'northeast'):old==='south'?(left?'southwest':'southeast'):old;
  const [px,py]=directions[previous]??[0,0];
  let picked=previous, score=px*dx+py*dy+.08*speed;
  for (const [name,x,y] of headings) {
    const carry=Math.abs(dx)<Math.abs(dy)*.22&&name.endsWith(left?'west':'east')?.06*speed:0;
    const dot=x*dx+y*dy+carry;
    if (dot>score) { picked=name;score=dot; }
  }
  return picked;
}

const effects={
  water:{sheet:'island-farmer-water',duration:890,frames:[0,1,2,2,2,3]},
  clear:{sheet:'island-farmer-shears',duration:730,frames:[0,1,2,1,2,3]},
  sow:{sheet:'island-farmer-field',duration:625,frames:[0,1,2,2,3]},
  harvest:{sheet:'island-farmer-field',duration:840,frames:[1,2,2,3,0]},
  eat:{sheet:'island-farmer-hands',duration:650,frames:[0,1,2,2,3]},
  coin:{sheet:'island-farmer-hands',duration:650,frames:[4,5,5,6]},
  collect:{sheet:'island-farmer-field',duration:620,frames:[1,2,3,0]},
  reel:{sheet:'island-farmer-fishing',duration:720,frames:[2,3,3,2],lift:1},
};

function actionSpec(effect) {
  return effects[effect?.effect==='plant'?'sow':effect?.effect];
}

export function visualDuration(effect) {
  return actionSpec({effect})?.duration??650;
}

export function farmerFrame({facing,moving,distance,age,time,cast,effect,reduced}) {
  const row=facing.startsWith('north')?2:facing.startsWith('south')?1:0;
  const flip=facing.endsWith('west');
  const pose=(id,col,stretch=1,shift=0)=>({id,col,row,flip,stretch,shift});
  if (reduced) return pose('island-farmer-field',0);
  if (moving) return pose('island-farmer-walk',Math.floor(distance/stride*8)%8);
  if (cast) {
    const elapsed=age-cast.started;
    if (elapsed<castRelease) return pose('island-farmer-fishing',0);
    if (elapsed<castRelease+190) return pose('island-farmer-fishing',1);
    return pose('island-farmer-fishing',2,1+Math.sin(time/450)*.012);
  }
  const action=effect?.interrupted?null:actionSpec(effect);
  if (action&&effect.effect==='harvest'&&effect.crop==='wheat'&&effect.until>age) {
    const t=Math.max(0,Math.min(.999,1-(effect.until-age)/action.duration));
    return pose('island-farmer-wheat',Math.floor(t*4));
  }
  if (action&&effect.until>age) {
    const t=Math.max(0,Math.min(.999,1-(effect.until-age)/action.duration));
    const col=action.frames[Math.floor(t*action.frames.length)];
    const swing=Math.sin(t*Math.PI);
    return pose(action.sheet,col,1+swing*.025,-(action.lift??0)*swing);
  }
  return pose('island-farmer-field',0,1+Math.sin(time/430)*.017);
}
