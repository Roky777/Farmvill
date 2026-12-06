import {TILE} from './content.js?v=bba021223772';
import {waterBody} from './island-water.js?v=bba021223772';
import {noise} from './scenery.js?v=bba021223772';
import {outline, regions, waters, crossing, sand, trails, buildings, markers, signs, yards, clearings,
  contains, isSand, isWater, regionAt} from './island-map.js?v=bba021223772';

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
function insideClearing(x,y) {
  return clearings.some(({x:cx,y:cy,rx,ry})=>((x-cx)/rx)**2+((y-cy)/ry)**2<1);
}

const landmarkTrees = [
  [88,246,'dreamWillow',122], [100,244,'dreamCherry',100], [125,252,'alder',87],
  [146,248,'dreamOak',107], [106,228,'peachTree',93],
];
function canopyAt(cx,cy) {
  const spacing=128, cells=CHUNK/spacing, trees=[];
  for (let row=cy*cells;row<(cy+1)*cells;row++) for (let col=cx*cells;col<(cx+1)*cells;col++) {
    const px=(col+.26+noise(col,row+61)*.48)*spacing;
    const py=(row+.26+noise(col+119,row)*.48)*spacing;
    const x=px/TILE, y=py/TILE, region=regionAt(px,py);
    const grove=Math.sin(x*.10+y*.26)+Math.cos(y*.17-x*.19);
    const density=(region===1?.40:region===0?.23:.27)+(grove>.94?.16:grove<-.4?-.14:0);
    if (noise(col+44,row+12)>density || region<0 || !contains(x,y,outline) ||
        isWater(x,y) || isSand(x,y) || nearTrail(x,y,2.2) || insideClearing(x,y) ||
        localFeatures.some(([fx,fy])=>Math.hypot(fx-x,fy-y)<3.4) ||
        landmarkTrees.some(([tx,ty])=>Math.hypot(tx-x,ty-y)<4)) continue;
    const choices=appearance.tree, index=Math.floor(noise(col-91,row)*choices.length);
    trees.push({x:px,y:py,id:choices[index],kind:'tree',region,w:78+noise(col,row+15)*48,
      phase:noise(row,col)*6.28,flip:noise(col-1,row)>.5});
  }
  for (const [tx,ty,id,w] of landmarkTrees) {
    const x=tx*TILE,y=ty*TILE;
    if (Math.floor(x/CHUNK)===cx && Math.floor(y/CHUNK)===cy) {
      trees.push({x,y,id,w,kind:'tree',region:0,phase:noise(tx,ty)*6.28,flip:false});
    }
  }
  return trees;
}

function trailSurface(points,index) {
  const curve=points.map(scale), samples=[];
  for (let i=0;i<curve.length-1;i++) {
    const p=curve[Math.max(i-1,0)], a=curve[i], b=curve[i+1], q=curve[Math.min(i+2,curve.length-1)];
    const steps=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/9);
    for (let j=0;j<steps;j++) {
      const t=j/steps;
      samples.push(a.map((v,k)=>{
        const tangent=Math.max(-48,Math.min(48,(b[k]-p[k])*.18));
        const next=Math.max(-48,Math.min(48,(q[k]-v)*.18));
        return v*(2*t**3-3*t*t+1)+tangent*(t**3-2*t*t+t) +
          b[k]*(3*t*t-2*t**3)+next*(t**3-t*t);
      }));
    }
  }
  samples.push(curve.at(-1));
  const left=[],right=[];
  let length=0;
  for (const [i,[x,y]] of samples.entries()) {
    const a=samples[Math.max(i-1,0)],b=samples[Math.min(i+1,samples.length-1)];
    const dx=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dx,dy);
    if (i) length+=Math.hypot(x-a[0],y-a[1]);
    const center=index<2?16:index===2?8.5:index>8?13:10.5;
    const base=center+Math.sin(length/82+index)*2.1+Math.sin(length/29)*1.8;
    const l=base+Math.sin(length/43+index)*2+noise(index,i)*2;
    const r=base+Math.cos(length/53+index)*2+noise(i,index)*2;
    left.push([x-dy/d*l,y+dx/d*l]);
    right.push([x+dy/d*r,y-dx/d*r]);
  }
  const path=new Path2D(), edge=[...left,...right.reverse()];
  path.moveTo(...edge[0]);
  for (const point of edge.slice(1)) path.lineTo(...point);
  path.closePath();
  return path;
}

function foliageAt(cx,cy) {
  const result=canopyAt(cx,cy), ripples=[];
  for (let i=0;i<106;i++) {
    const a=noise(cx*164+i,cy*143+7), b=noise(cy*191-i,cx*97+41);
    const px=(cx+a)*CHUNK, py=(cy+b)*CHUNK;
    const x=px/TILE, y=py/TILE;
    const body=waterBody(px,py);
    if (body!==null) {
      if (i<(body<0?29:56)) ripples.push({x:px,y:py,len:9+a*18,phase:b,body});
      continue;
    }
    const nearMarker=localFeatures.some(([fx,fy])=>Math.hypot(fx-x,fy-y)<2.1);
    if (nearMarker || buildings.some(({rect:[a,b,d,e]})=>x>a-1.1&&x<d+1.1&&y>b-.6&&y<e+1.1)) continue;
    const chance=noise(i+cx*73,cy*61), beach=isSand(x,y);
    const grove=Math.sin(x*.13+y*.41)+Math.cos(y*.19-x*.28);
    if (beach && chance>.08 || !beach && grove<-.7 && chance>.3 || nearTrail(x,y,1.2)) continue;
    if (!beach && insideClearing(x,y) && chance>.27) continue;
    const kind=beach?(chance<.018?'crab':'rock'):chance<.62?'grass':chance<.89?'flower':'rock';
    const choices=appearance[kind]??['shorecrab'], index=Math.floor(noise(py,i)*choices.length);
    const tall=kind==='grass'&&grove>.47&&chance<.39;
    result.push({x:px,y:py,id:tall?'dreamGrass':choices[index],kind,region:regionAt(px,py),
      w:(tall?27:12)+noise(i,py)*(tall?30:24),phase:b*6.28,flip:a>.5});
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
    this.shore=sand.map(shape=>pathFor(shape,true,150));
    this.yards=yards.map(({x,y,rx,ry},i)=>pathFor(
      Array.from({length:18},(_,j)=>{
        const angle=j*Math.PI/9, edge=.88+noise(i+129,j)*.19;
        return [x+Math.cos(angle)*rx*edge,y+Math.sin(angle)*ry*edge];
      }),true,14));
    this.waters=waters.map(({shape})=>pathFor(shape));
    this.trails=trails.map(trailSurface);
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
    c.lineJoin='round';
    for (const path of [...this.trails,...this.yards]) paint(c,path,'#d0b27b',4,'#aa9e6531');
    c.globalAlpha=.25;
    for (const path of this.trails) paint(c,path,this.material(c,'trail'));
    c.globalAlpha=1;
    for (const shore of this.shore) {
      c.save();c.clip(shore);
      c.globalAlpha=.83;
      for (const path of this.trails) paint(c,path,'#ebce93');
      c.restore();
    }
    for (const [index,path] of this.waters.entries()) {
      const river=waters[index].type==='river';
      paint(c,path,river?'#468fa2':'#4c9ca9',15,'#628f6c');
      c.save();c.clip(path);
      paint(c,path,null,44,river?'#5bb6b4':'#66bfba');
      paint(c,path,null,21,river?'#78cabc':'#85cfc0');
      paint(c,path,null,6,'#a4d5ad');
      c.restore();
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
