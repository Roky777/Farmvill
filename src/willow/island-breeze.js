const turn=2*Math.PI;

export function breeze(time,{x,y,phase},kind) {
  if (!time) return 0;
  const slow=Math.sin(time/1420-x/215+y/470);
  if (kind==='meadow'||kind==='tall-grass') {
    const front=time/980-x/156-y/288;
    const sweep=Math.sin(front)*.70+Math.sin(front*.47+.8)*.23;
    return .23+sweep+Math.sin(front*1.6+phase)*.075;
  }
  if (kind==='tree') {
    return slow*.68+Math.sin(time/490-x/157+phase)*.19+Math.sin(time/3200+phase)*.13;
  }
  const front=Math.sin(time/680-x/102+y/255);
  const gust=.66+.27*Math.sin(time/2250-x/375);
  return front*gust+slow*.22+Math.sin(time/310+phase)*.12;
}

export function breezeCycle(time,duration,phase=0) {
  return ((time/duration+phase)%1+1)%1;
}

export function brushBend(player,plant,moving) {
  if (!moving) return 0;
  const dx=plant.x-player.x,dy=plant.y-player.y;
  const weight=Math.max(0,1-Math.hypot(dx,dy)/42);
  return weight*Math.tanh(dx/8)*.8;
}

export const phaseAngle=phase=>phase*turn;
