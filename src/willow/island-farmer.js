export const stride=62;
export const castRelease=190;

const headings=[
  ['east',1,0],['southeast',Math.SQRT1_2,Math.SQRT1_2],['south',0,1],
  ['southwest',-Math.SQRT1_2,Math.SQRT1_2],['west',-1,0],
  ['northwest',-Math.SQRT1_2,-Math.SQRT1_2],['north',0,-1],['northeast',Math.SQRT1_2,-Math.SQRT1_2],
];
const directions=Object.fromEntries(headings.map(([name,x,y])=>[name,[x,y]]));

export function straightenStick([x,y]) {
  const speed=Math.hypot(x,y), margin=.17;
  if (Math.abs(x)<Math.abs(y)*margin) return [0,Math.sign(y)*speed];
  if (Math.abs(y)<Math.abs(x)*margin) return [Math.sign(x)*speed,0];
  return [x,y];
}

export function farmerHeading(dx,dy,old) {
  if (dx===0) return dy<0?'north':dy>0?'south':old;
  if (dy===0) return dx<0?'west':'east';
  const speed=Math.hypot(dx,dy), [px,py]=directions[old]??[0,0];
  let picked=old, score=px*dx+py*dy+.045*speed;
  for (const [name,x,y] of headings) {
    const dot=x*dx+y*dy;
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
  const vertical=facing==='north'||facing==='south';
  const verticalPose=(id,col,stretch=1)=>({id,col,row:facing==='north'?1:0,flip:false,stretch,shift:0});
  const idle=stretch=>vertical?verticalPose('island-farmer-vertical-idle',0,stretch):pose('island-farmer-field',0,stretch);
  if (reduced) return idle(1);
  if (moving) {
    const step=Math.floor(distance/stride*8)%8;
    return vertical?verticalPose('island-farmer-vertical-walk',step):pose('island-farmer-walk',step);
  }
  if (cast) {
    const elapsed=age-cast.started;
    if (elapsed<castRelease) return pose('island-farmer-fishing',0);
    if (elapsed<castRelease+190) return pose('island-farmer-fishing',1);
    const pulling=cast.fight?.holding&&Math.floor(elapsed/155)%2===1;
    return pose('island-farmer-fishing',pulling?3:2,1+Math.sin(time/450)*.012);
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
  return idle(1+Math.sin(time/430)*.017);
}
