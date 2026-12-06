import {TILE} from './content.js?v=127b04d7071c';
import {noise} from './scenery.js?v=127b04d7071c';
import {outline, regions, waters, crossing, sand, trails, buildings, markers, signs,
  contains, isSand, isWater, regionAt} from './island-map.js?v=127b04d7071c';

const CHUNK = 512;
const FOLIAGE_MARGIN = 160;
const CACHE_LIMIT = 32;
const scale = point => point.map(n=>n*TILE);
const appearance = {
  tree:['dreamOak','dreamWillow','dreamCherry','alder','peachTree'],
  grass:['dreamGrass','dreamGrassAlt','mintFescue','freshFern'],
  flower:['poppies','buttercups','lupines','clover','hydrangea'],
  rock:['mossRock','creekPebbles'],
};
const trailSegments = trails.flatMap(line=>line.slice(1).map(([x,y],i)=>{
  const [a,b]=line[i];
  return {a,b,dx:x-a,dy:y-b};
}));
function nearTrail(x,y,margin) {
  return trailSegments.some(({a,b,dx,dy})=>{
    const fraction=Math.max(0,Math.min(1,((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy)));
    return Math.hypot(x-a-fraction*dx,y-b-fraction*dy)<margin;
  });
}
const localFeatures=[...markers.map(({x,y})=>[x/TILE,y/TILE]),
  ...signs.map(({tile:[x,y]})=>[x+.5,y+.5])];

function roundEdge(p,q,radius) {
  const t=Math.min(.4,radius/Math.hypot(q[0]-p[0],q[1]-p[1]));
  return [p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t];
}
function pathFor(points,closed=true,radius=38) {
  const path=new Path2D(), vertices=points.map(scale);
  const first=vertices[0];
  path.moveTo(...(closed?roundEdge(first,vertices[1],radius):first));
  for (let i=1;i<vertices.length+Number(closed);i++) {
    const point=vertices[i%vertices.length], next=vertices[(i+1)%vertices.length];
    if (!closed && i===vertices.length-1) {
      path.lineTo(...point);
      break;
    }
    path.lineTo(...roundEdge(point,vertices[i-1],radius));
    path.quadraticCurveTo(...point,...roundEdge(point,next,radius));
  }
  if (closed) path.closePath();
  return path;
}
export function paint(c,path,fill,width=0,stroke=fill) {
  if (fill) { c.fillStyle=fill;c.fill(path); }
  if (width) { c.strokeStyle=stroke;c.lineWidth=width;c.stroke(path); }
}
export function oval(c,x,y,w,h,fill,angle=0) {
  c.fillStyle=fill;
  c.beginPath();c.ellipse(x,y,w,h,angle,0,Math.PI*2);c.fill();
}
function foliageAt(cx,cy) {
  const result=[], ripples=[];
  for (let i=0;i<150;i++) {
    const a=noise(cx*164+i,cy*143+7), b=noise(cy*191-i,cx*97+41);
    const px=(cx+a)*CHUNK, py=(cy+b)*CHUNK;
    const x=px/TILE, y=py/TILE;
    const land=contains(x,y,outline), water=isWater(x,y);
    if (!land||water) {
      if (i<34) ripples.push({x:px,y:py,len:6+a*12,phase:b});
      continue;
    }
    const nearMarker=localFeatures.some(([fx,fy])=>Math.hypot(fx-x,fy-y)<2.1);
    if (nearMarker || buildings.some(({rect:[a,b,d,e]})=>x>a-1.1&&x<d+1.1&&y>b-.6&&y<e+1.1)) continue;
    const chance=noise(i+cx*73,cy*61), beach=isSand(x,y);
    const grove=Math.sin(x*.13+y*.41)+Math.cos(y*.19-x*.28);
    if (beach && chance>.08 || !beach && grove<-.7 && chance>.3 || nearTrail(x,y,1.2)) continue;
    const kind=beach?(chance<.018?'crab':'rock'):chance<.25?'tree':chance<.65?'grass':chance<.93?'flower':'rock';
    if (kind==='tree' && (grove<-.3 || nearTrail(x,y,2.2) ||
        result.some(p=>p.kind==='tree'&&Math.hypot(px-p.x,py-p.y)<55))) continue;
    const choices=appearance[kind]??['shorecrab'], index=Math.floor(noise(py,i)*choices.length);
    result.push({x:px,y:py,id:choices[index],kind,region:regionAt(px,py),
      w:kind==='tree'?79+noise(i,px)*74:12+noise(i,py)*30,phase:b*6.28,flip:a>.5});
  }
  return {plants:result,ripples};
}

export class IslandTerrain {
  constructor(art) {
    this.art=art;
    this.cache=new Map();
    this.patterns=new Map();
    this.land=pathFor(outline);
    this.regions=regions.map(({shape})=>pathFor(shape));
    this.shore=sand.map(shape=>pathFor(shape));
    this.waters=waters.map(({shape})=>pathFor(shape));
    this.trails=new Path2D();
    for (const trail of trails) this.trails.addPath(pathFor(trail,false,95));
  }
  prepare(view) {
    const {x,y,width,height}=view, tiles=[];
    const firstX=Math.floor((x-FOLIAGE_MARGIN)/CHUNK), lastX=Math.floor((x+width+FOLIAGE_MARGIN)/CHUNK);
    const firstY=Math.floor((y-FOLIAGE_MARGIN)/CHUNK), lastY=Math.floor((y+height+FOLIAGE_MARGIN)/CHUNK);
    for (let row=firstY;row<=lastY;row++) for (let col=firstX;col<=lastX;col++) {
      tiles.push(this.chunk(col,row));
    }
    return tiles;
  }
  material(context,name) {
    if (!this.patterns.has(name)) {
      const texture=this.art.get('island-'+name+'-texture');
      this.patterns.set(name,context.createPattern(texture,'repeat'));
    }
    return this.patterns.get(name);
  }
  chunk(col,row) {
    const key=col+','+row, cached=this.cache.get(key);
    if (cached) {
      this.cache.delete(key);this.cache.set(key,cached);
      return cached;
    }
    const x=col*CHUNK,y=row*CHUNK;
    const image=document.createElement('canvas');
    image.width=image.height=CHUNK;
    const c=image.getContext('2d'), entries=foliageAt(col,row);
    c.translate(-x,-y);
    c.fillStyle='#439fba';c.fillRect(x,y,CHUNK,CHUNK);
    for (const [w,color] of [[78,'#68c7ca'],[49,'#83d9cb'],[23,'#a7e8cd'],[7,'#daf2d8']]) {
      paint(c,this.land,null,w,color);
    }
    paint(c,this.land,'#a9d774');
    c.save();c.clip(this.land);
    this.regions.forEach((path,i)=>paint(c,path,regions[i].color,4,regions[i].color));
    c.globalAlpha=.46;
    c.fillStyle=this.material(c,'grass');c.fillRect(x,y,CHUNK,CHUNK);
    c.globalAlpha=1;
    for (let gy=row-1;gy<=row+1;gy++) for (let gx=col-1;gx<=col+1;gx++) {
      for (let i=0;i<13;i++) {
        const px=(gx+noise(i,gx*81+9))*CHUNK,py=(gy+noise(i,gy*65+19))*CHUNK;
        const r=62+noise(i,gx+gy+12)*130;
        if (px+r<x || px-r>x+CHUNK || py+r<y || py-r>y+CHUNK) continue;
        const glow=c.createRadialGradient(px,py,0,px,py,r);
        glow.addColorStop(0,i%2?'#f5f4a24c':'#4d964342');glow.addColorStop(1,'#ffffff00');
        oval(c,px,py,r,r*.72,glow);
      }
    }
    for (const path of this.shore) {
      paint(c,path,'#f0d698',21,'#ccbf7973');
      c.globalAlpha=.64;paint(c,path,this.material(c,'sand'));c.globalAlpha=1;
    }
    for (let i=0;i<145;i++) {
      const px=x+noise(i,col*73+23)*CHUNK,py=y+noise(i,row*59+17)*CHUNK;
      oval(c,px,py,1.1+noise(i,row+col)*1.8,.8,
        isSand(px/TILE,py/TILE)?(i%2?'#ba9c6563':'#fff0bf'):(i%2?'#598e483b':'#faffba69'));
    }
    c.lineCap='round';c.lineJoin='round';
    paint(c,this.trails,null,50,'#80985354');
    paint(c,this.trails,null,42,'#d3b57b');
    paint(c,this.trails,null,32,'#ebce91');
    c.globalAlpha=.52;paint(c,this.trails,null,32,this.material(c,'trail'));c.globalAlpha=1;
    for (const path of this.waters) {
      paint(c,path,'#59aeb9',14,'#679b71');paint(c,path,null,7,'#98c79c');
    }
    c.restore();
    const [a,b,d,e]=crossing.map(n=>n*TILE), bridge=this.art.get('bridge');
    if (bridge && x<d && x+CHUNK>a && y<e+22 && y+CHUNK>b-22) c.drawImage(bridge,a,b-8,d-a,e-b+16);
    const tile={x,y,image,...entries};
    this.cache.set(key,tile);
    if (this.cache.size>CACHE_LIMIT) this.cache.delete(this.cache.keys().next().value);
    return tile;
  }
}
