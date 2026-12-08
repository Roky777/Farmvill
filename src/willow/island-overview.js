import {TILE} from './content.js?v=0aa12ea99ca4';
import {inCabin} from './island-cabin.js?v=0aa12ea99ca4';
import {ISLAND_WIDTH,ISLAND_HEIGHT,landBank,inlandBanks,regions,sand,trails,markerById,openRegion,regionAt} from './island-map.js?v=0aa12ea99ca4';

const colors=['#a7ce84','#79b698','#93c999','#c5d993'];
const landmarks=[
  ['cabin','house'],['wheat-bed','farm'],['pond-fish','pond'],
  ['mira-shop','shop'],['lily-fish','pond'],['cove-fish','beach'],
  ['fern-fish','pond'],['river-fish','river'],['shell-fish','pond'],['nori','dock'],
];

export function overviewPosition(s) {
  const point=inCabin(s)?markerById.cabin:s.player;
  const area=regions[regionAt(point.x,point.y)]?.name??regions[0].name;
  return {x:point.x/TILE,y:point.y/TILE,name:inCabin(s)?'Inside your cabin':s.afloat?'Moonwater':area};
}

function trace(ctx,points,close=true) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  if (close) ctx.closePath();
}

export function drawOverview(canvas,s) {
  canvas.width=ISLAND_WIDTH*2;
  canvas.height=ISLAND_HEIGHT*2;
  const c=canvas.getContext('2d'), open=openRegion(s.flags);
  c.scale(2,2);
  const sea=c.createLinearGradient(0,0,0,ISLAND_HEIGHT);
  sea.addColorStop(0,'#398fa6');
  sea.addColorStop(1,'#28637f');
  c.fillStyle=sea;
  c.fillRect(0,0,ISLAND_WIDTH,ISLAND_HEIGHT);
  c.lineJoin='round';
  c.lineCap='round';
  c.strokeStyle='#bbebdd48';
  c.lineWidth=1.4;
  for (let row=0;row<9;row++) for (let col=0;col<11;col++) {
    const x=17+col*54+row%2*14,y=17+row*49+(col*13%9);
    c.beginPath();
    c.moveTo(x,y);
    c.quadraticCurveTo(x+5,y-3,x+10,y);
    c.quadraticCurveTo(x+15,y+2,x+19,y-1);
    c.stroke();
  }
  trace(c,landBank);
  for (const [width,color] of [[16,'#5fb0b9'],[9,'#8ed0cb'],[3,'#ecdfaa']]) {
    c.lineWidth=width;c.strokeStyle=color;c.stroke();
  }
  c.save();
  c.clip();
  c.fillStyle=colors[0];c.fill();
  for (const [i,{shape}] of regions.entries()) {
    trace(c,shape);c.fillStyle=i>open?'#758d81':colors[i];c.fill();
  }
  for (const shape of sand) {
    trace(c,shape);c.fillStyle='#e9cc8f';c.fill();
  }
  c.strokeStyle='#f8e1ac';
  c.lineWidth=2.5;
  c.setLineDash([2,3]);
  for (const line of trails) {trace(c,line,false);c.stroke();}
  c.setLineDash([]);
  for (const shape of inlandBanks) {
    trace(c,shape);c.fillStyle='#3d93ab';c.fill();c.lineWidth=2;c.strokeStyle='#93c9bd';c.stroke();
  }
  c.restore();

  const opened=landmarks.filter(([id])=>{
    const {x,y}=markerById[id];
    return regionAt(x,y)<=open;
  });
  const position=overviewPosition(s);
  for (const [id,kind] of opened) {
    const marker=markerById[id], x=marker.x/TILE,y=marker.y/TILE;
    c.beginPath();c.arc(x,y,3.2,0,Math.PI*2);
    c.fillStyle=['pond','river','beach','dock'].includes(kind)?'#246c86':'#fff3c8';
    c.fill();c.strokeStyle='#37594f';c.lineWidth=1;c.stroke();
  }
  c.font='bold 14px system-ui';
  c.textAlign='center';c.textBaseline='middle';
  c.strokeStyle='#203e38a0';c.fillStyle='#fff9e6';c.lineWidth=3;
  const labels=[[103,205],[130,110],[331,119],[431,239]];
  for (const [i,{name}] of regions.entries()) {
    c.strokeText(name,...labels[i]);c.fillText(name,...labels[i]);
  }
  const {x,y}=position;
  c.textAlign='left';c.font='bold 13px system-ui';
  c.strokeStyle='#234f52';c.lineWidth=3;c.strokeText('N',23,30);
  c.fillStyle='#fff7d7';c.fillText('N',23,30);
  trace(c,[[28,40],[23,54],[28,51],[33,54]]);
  c.fill();
  trace(c,[[x,y],[x-7,y-9],[x+7,y-9]]);
  c.fillStyle='#ef7850';c.strokeStyle='#fff4db';c.lineWidth=2;c.fill();c.stroke();
  c.beginPath();c.arc(x,y-13,8,0,Math.PI*2);c.fill();c.stroke();
  c.beginPath();c.arc(x,y-13,2.8,0,Math.PI*2);c.fillStyle='#fff8dc';c.fill();
  return position;
}
