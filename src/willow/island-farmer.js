export const stride=62;
export const castRelease=190;
export const farmerScale=.52;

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
  chop:{sheet:'island-farmer-field',duration:720,contact:.56,frames:[0,0,1,2,1,0]},
  till:{sheet:'island-farmer-field',duration:560,contact:.56,frames:[0,1,2,2,0]},
  water:{sheet:'island-farmer-water',duration:940,contact:.44,frames:[0,1,2,2,2,3]},
  clear:{sheet:'island-farmer-shears',duration:860,contact:.68,frames:[0,1,2,1,2,3]},
  sow:{sheet:'island-farmer-field',duration:690,contact:.44,frames:[0,1,2,2,3]},
  harvest:{sheet:'island-farmer-field',duration:840,contact:.45,frames:[1,2,2,3,0]},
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

export function toolContact(effect) {
  return actionSpec(effect)?.contact??0;
}

// Coordinates are measured in the original 160 × 160 animation cells.
const walkHands=[
  [[105,81],[103,73],[102,69],[101,69],[100,83],[98,78],[94,76],[102,68]],
  [[104,82],[104,79],[103,78],[104,75],[103,84],[101,83],[101,82],[103,74]],
  [[109,80],[107,76],[103,77],[108,71],[106,83],[105,77],[103,79],[102,72]],
];
const verticalHands=[
  [[98,96],[98,97],[98,95],[98,97],[94,93],[95,98],[95,97],[94,97]],
  [[100,93],[97,97],[99,94],[97,95],[98,94],[97,94],[98,93],[97,96]],
];
const fieldHands=[[[69,106],[105,101],[96,135],[111,100]],
  [[96,103],[109,101],[95,137],[113,101]],[[93,115],[111,101],[101,133],[112,99]]];
const toolTips={
  'island-farmer-fishing':[
    [[33,39],[151,69],[148,81],[125,40]],
    [[57,36],[151,69],[144,83],[130,38]],
    [[33,42],[145,63],[148,78],[130,36]],
  ],
  'island-farmer-water':[
    [[113,121],[123,117],[111,138],[113,120]],
    [[109,122],[123,113],[110,135],[110,122]],
    [[116,122],[131,114],[133,135],[117,119]],
  ],
  'island-farmer-shears':[
    [[115,106],[135,95],[142,110],[116,106]],
    [[115,103],[137,93],[142,105],[116,104]],
    [[118,104],[139,90],[142,101],[118,103]],
  ],
};

export function toolTip(pose) {
  return toolTips[pose.id]?.[pose.row][pose.col];
}

export function farmerPoint(player,pose,[x,y],scale=farmerScale) {
  return [player.x+(pose.flip?-scale:scale)*(x-76+pose.shift),
    player.y+scale*pose.stretch*(y-150)];
}

export function farmerFrame({facing,moving,distance,age,time=0,cast,effect,reduced,tool}) {
  const row=facing.startsWith('north')?2:facing.startsWith('south')?1:0;
  const flip=facing.endsWith('west');
  const pose=(id,col,stretch=1,shift=0)=>({id,col,row,flip,stretch,shift});
  const vertical=facing==='north'||facing==='south';
  const verticalRow=Number(facing==='north');
  const verticalPose=(id,col,stretch=1)=>({id,col,row:verticalRow,flip:false,stretch,shift:0});
  const carry=(frame,hand,angle=0,kind=tool)=>kind?{...frame,held:{kind,hand,angle}}:frame;
  const idle=stretch=>vertical?carry(verticalPose('island-farmer-vertical-idle',0,stretch),[98,108]):
    carry(pose('island-farmer-field',0,stretch),fieldHands[row][0]);
  if (moving) {
    if (reduced) return idle(1);
    const step=Math.floor(distance/stride*8)%8, swing=Math.cos(distance/stride*Math.PI*2)*.23;
    return vertical?carry(verticalPose('island-farmer-vertical-walk',step),verticalHands[verticalRow][step],swing):
      carry(pose('island-farmer-walk',step),walkHands[row][step],swing);
  }
  if (cast) {
    const elapsed=age-cast.started;
    if (reduced) return pose('island-farmer-fishing',2);
    if (elapsed<castRelease) return pose('island-farmer-fishing',0);
    if (elapsed<castRelease+190) return pose('island-farmer-fishing',1);
    const pulling=cast.fight?.holding&&Math.floor(elapsed/155)%2===1;
    const tug=cast.fight?.tugging&&Math.floor(elapsed/105)%2===1;
    return pose('island-farmer-fishing',pulling||tug?3:2,1+Math.sin(time/450)*.012);
  }
  const action=effect?.interrupted?null:actionSpec(effect);
  if (action&&effect.until>age) {
    const t=Math.max(0,Math.min(.999,1-(effect.until-age)/action.duration));
    if (effect.effect==='harvest'&&effect.crop==='wheat') {
      return pose('island-farmer-wheat',reduced?2:Math.floor(t*4));
    }
    const col=reduced?action.frames[Math.floor(action.frames.length/2)]:action.frames[Math.floor(t*action.frames.length)];
    const swing=reduced?0:Math.sin(t*Math.PI);
    const frame=pose(action.sheet,col,1+swing*.025,-(action.lift??0)*swing);
    if (effect.effect==='chop'||effect.effect==='till') {
      const angle=t<.29?-1.8*Math.sin(t/.29*Math.PI/2):t<.56?-1.8+2.65*(t-.29)/.27:.85*(1-t)/.44;
      return carry(frame,fieldHands[row][col],reduced?.33:angle,effect.effect==='till'?'hoe':'axe');
    }
    if (effect.effect==='plant' && (t<action.contact||reduced)) {
      return carry(frame,fieldHands[row][col],-.3+t, 'seed');
    }
    if (effect.effect==='harvest' && t>=action.contact && effect.crop) {
      return carry(frame,fieldHands[row][col],.12,effect.crop);
    }
    return frame;
  }
  return idle(reduced?1:1+Math.sin(time/430)*.017);
}
