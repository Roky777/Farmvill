import {TILE} from './content.js?v=e8ea2ee6b74e';
import {inCabin} from './island-cabin.js?v=e8ea2ee6b74e';
import {ISLAND_WIDTH,ISLAND_HEIGHT,landBank,inlandBanks,regions,sand,trails,markerById,openRegion,regionAt} from './island-map.js?v=e8ea2ee6b74e';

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

export function bindOverviewControls(viewport,canvas,controls,position) {
  const maxZoom=4, step=1.5;
  const playerAnchor={x:position.x/ISLAND_WIDTH,y:position.y/ISLAND_HEIGHT};
  const pointers=new Map();
  let zoom=1, x=0, y=0;
  const limit=(n,min,max)=>Math.min(max,Math.max(min,n));
  const update=()=>{
    x=limit(x,1-zoom,0);
    y=limit(y,1-zoom,0);
    canvas.style.transform='translate('+x*100+'%, '+y*100+'%) scale('+zoom+')';
    controls.out.disabled=zoom===1;
    controls.in.disabled=zoom===maxZoom;
    controls.reset.disabled=zoom===1;
    viewport.classList.toggle('can-pan',zoom>1);
  };
  const zoomAt=(next,anchor={x:.5,y:.5},destination=anchor)=>{
    const target=limit(next,1,maxZoom), ratio=target/zoom;
    x=destination.x-(anchor.x-x)*ratio;
    y=destination.y-(anchor.y-y)*ratio;
    zoom=target;
    update();
  };
  const point=event=>{
    const rect=canvas.parentElement.getBoundingClientRect();
    return {x:(event.clientX-rect.left)/rect.width,y:(event.clientY-rect.top)/rect.height,
      clientX:event.clientX,clientY:event.clientY};
  };
  const center=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
  const distance=(a,b)=>Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);
  const zoomIn=()=>zoom===1?zoomAt(step,playerAnchor,{x:.5,y:.5}):zoomAt(zoom*step);
  controls.in.onclick=zoomIn;
  controls.out.onclick=()=>zoomAt(zoom/step);
  controls.reset.onclick=()=>zoomAt(1);
  viewport.addEventListener('wheel',event=>{
    event.preventDefault();
    if (event.deltaY) zoomAt(zoom*(event.deltaY<0?1.12:1/1.12),point(event));
  },{passive:false});
  viewport.addEventListener('pointerdown',event=>{
    if (event.button!==0||pointers.size>=2) return;
    viewport.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId,point(event));
  });
  viewport.addEventListener('pointermove',event=>{
    const previous=pointers.get(event.pointerId);
    if (!previous) return;
    const next=point(event);
    const other=[...pointers].find(([id])=>id!==event.pointerId)?.[1];
    pointers.set(event.pointerId,next);
    if (other) {
      zoomAt(zoom*distance(next,other)/Math.max(1,distance(previous,other)),
        center(previous,other),center(next,other));
    } else {
      x+=next.x-previous.x;
      y+=next.y-previous.y;
      update();
    }
  });
  for (const type of ['pointerup','pointercancel','lostpointercapture']) {
    viewport.addEventListener(type,event=>pointers.delete(event.pointerId));
  }
  viewport.addEventListener('keydown',event=>{
    const arrows={ArrowLeft:[.12,0],ArrowRight:[-.12,0],ArrowUp:[0,.12],ArrowDown:[0,-.12]};
    if (event.key==='+'||event.key==='=') zoomIn();
    else if (event.key==='-') zoomAt(zoom/step);
    else if (event.key==='0') zoomAt(1);
    else if (arrows[event.key]) {
      const [dx,dy]=arrows[event.key];
      x+=dx;y+=dy;update();
    } else return;
    event.preventDefault();
  });
  update();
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
