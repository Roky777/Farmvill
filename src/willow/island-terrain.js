import {TILE} from './content.js?v=3607bafc70b5';
import {insidePatch,jungleAt,meadows} from './island-biomes.js?v=3607bafc70b5';
import {waterBody} from './island-water.js?v=3607bafc70b5';
import {noise} from './scenery.js?v=3607bafc70b5';
import {outline, regions, waters, crossing, sand, trails, buildings, markers, signs, yards, clearings,
  contains, isSand, isWater, regionAt} from './island-map.js?v=3607bafc70b5';

const CHUNK = 512;
const FOLIAGE_MARGIN = 280;
const CACHE_LIMIT = 32;
const scale = point => point.map(n=>n*TILE);
const appearance = {
  tree:['island-cel-oak','dreamWillow','island-cel-blossom','alder','island-cel-oak'],
  grass:['dreamGrass','dreamGrassAlt','mintFescue','island-cel-fern'],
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
  [87.1,245.2,'island-cel-canopy',188], [100.7,243.2,'island-cel-blossom',112],
  [103.7,250.2,'island-jungle-palm',130], [89,257.1,'island-jungle-palm',148],
  [125,252,'island-jungle-palm',119], [148,247,'island-cel-canopy',172],
  [106,228,'island-cel-blossom',105], [195,171.8,'island-cel-canopy',175],
  [206,168,'island-jungle-palm',153],
];
function canopyAt(cx,cy) {
  const spacing=128, cells=CHUNK/spacing, trees=[];
  for (let row=cy*cells;row<(cy+1)*cells;row++) for (let col=cx*cells;col<(cx+1)*cells;col++) {
    const px=(col+.26+noise(col,row+61)*.48)*spacing;
    const py=(row+.26+noise(col+119,row)*.48)*spacing;
    const x=px/TILE, y=py/TILE, region=regionAt(px,py);
    const grove=Math.sin(x*.10+y*.26)+Math.cos(y*.17-x*.19);
    const jungle=jungleAt(x,y,region);
    const density=(jungle?.68:region===0?.20:.24)+(grove>.94?.16:grove<-.4?-.16:0);
    if (noise(col+44,row+12)>density || region<0 || !contains(x,y,outline) ||
        isWater(x,y) || isSand(x,y) || nearTrail(x,y,2.2) || insideClearing(x,y) ||
        localFeatures.some(([fx,fy])=>Math.hypot(fx-x,fy-y)<3.4) ||
        landmarkTrees.some(([tx,ty])=>Math.hypot(tx-x,ty-y)<4)) continue;
    const choices=jungle?['island-cel-canopy','island-jungle-palm','dreamWillow','island-cel-canopy']:appearance.tree;
    const index=Math.floor(noise(col-91,row)*choices.length);
    trees.push({x:px,y:py,id:choices[index],kind:'tree',region,w:jungle?118+noise(col,row+15)*61:78+noise(col,row+15)*48,
      phase:noise(row,col)*6.28,flip:noise(col-1,row)>.5});
  }
  for (const [tx,ty,id,w] of landmarkTrees) {
    const x=tx*TILE,y=ty*TILE;
    if (Math.floor(x/CHUNK)===cx && Math.floor(y/CHUNK)===cy) {
      trees.push({x,y,id,w,kind:'tree',region:regionAt(x,y),phase:noise(tx,ty)*6.28,flip:false});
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

function meadowAt(cx,cy) {
  const blades=[];
  for (const [index,patch] of meadows.entries()) {
    if (!insidePatch((cx+.5)*CHUNK/TILE,(cy+.5)*CHUNK/TILE,patch,16)) continue;
    for (let i=0;i<Math.ceil(patch.rx*patch.ry*.98);i++) {
      const a=noise(i,index+705)*Math.PI*2,r=Math.sqrt(noise(index+617,i));
      const tx=patch.x+Math.cos(a)*r*patch.rx, ty=patch.y+Math.sin(a)*r*patch.ry;
      const x=tx*TILE,y=ty*TILE;
      if (Math.floor(x/CHUNK)!==cx||Math.floor(y/CHUNK)!==cy||waterBody(x,y)!==null||isSand(tx,ty)||
          nearTrail(tx,ty,1.72)||localFeatures.some(([px,py])=>Math.hypot(px-tx,py-ty)<2.1)||
          buildings.some(({rect:[a,b,d,e]})=>tx>a-1.65&&tx<d+1.65&&ty>b-1.1&&ty<e+1.25)) continue;
      const phase=noise(i,index+321), id=phase<.48?'island-cel-fern':phase<.69?'island-grass-seedheads':'island-cel-grass';
      blades.push({x,y,id,kind:'meadow',region:regionAt(x,y),w:45+noise(i,index+39)*46,phase:phase*6.28,flip:phase<.37});
    }
  }
  return blades;
}

function foliageAt(cx,cy) {
  const result=[...canopyAt(cx,cy),...meadowAt(cx,cy)], ripples=[];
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
    const region=regionAt(px,py);
    const wild=!beach&&jungleAt(x,y,region)&&!insideClearing(x,y)&&chance<.34;
    const kind=wild?'understory':beach?(chance<.018?'crab':'rock'):chance<.63?'grass':chance<.90?'flower':'rock';
    const choices=appearance[kind]??['shorecrab'], index=Math.floor(noise(py,i)*choices.length);
    result.push({x:px,y:py,id:wild?'island-cel-leaves':choices[index],kind,region,
      w:wild?51+noise(i,py)*51:12+noise(i,py)*24,phase:b*6.28,flip:a>.5});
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
    c.fillStyle='#4b80b6';c.fillRect(x,y,CHUNK,CHUNK);
    for (const [w,color] of [[78,'#5eb4d0'],[49,'#73c6d4'],[23,'#9dded8'],[7,'#dcfae8']]) {
      paint(c,this.land,null,w,color);
    }
    paint(c,this.land,'#a5ca86');
    c.save();c.clip(this.land);
    this.regions.forEach((path,i)=>paint(c,path,regions[i].color,4,regions[i].color));
    c.globalAlpha=.27;
    c.fillStyle=this.material(c,'grass');c.fillRect(x,y,CHUNK,CHUNK);
    c.globalAlpha=1;
    for (let gy=row-1;gy<=row+1;gy++) for (let gx=col-1;gx<=col+1;gx++) {
      for (let i=0;i<13;i++) {
        const px=(gx+noise(i,gx*81+9))*CHUNK,py=(gy+noise(i,gy*65+19))*CHUNK;
        const r=62+noise(i,gx+gy+12)*130;
        if (px+r<x || px-r>x+CHUNK || py+r<y || py-r>y+CHUNK) continue;
        const glow=c.createRadialGradient(px,py,0,px,py,r);
        glow.addColorStop(0,i%2?'#ffedb640':'#397d6b3b');glow.addColorStop(1,'#ffffff00');
        oval(c,px,py,r,r*.72,glow);
      }
    }
    for (const patch of meadows) {
      const [mx,my]=scale([patch.x,patch.y]),rx=patch.rx*TILE,ry=patch.ry*TILE;
      if (mx+rx<x||mx-rx>x+CHUNK||my+ry<y||my-ry>y+CHUNK) continue;
      const sheen=c.createRadialGradient(mx,my,0,mx,my,rx);
      sheen.addColorStop(0,'#c9ed9d59');sheen.addColorStop(.54,'#86be8542');sheen.addColorStop(1,'#679e7b00');
      oval(c,mx,my,rx,ry,sheen,-.09);
    }
    for (let sy=row-1;sy<=row+1;sy++) for (let sx=col-1;sx<=col+1;sx++) {
      const trees=sx===col&&sy===row?entries.plants:canopyAt(sx,sy);
      for (const plant of trees) {
        if (plant.kind!=='tree'||!['island-cel-canopy','island-jungle-palm'].includes(plant.id)) continue;
        const px=plant.x+12,py=plant.y-10,spread=plant.w*.86,h=spread*.65;
        if (px+spread<x||px-spread>x+CHUNK||py+h<y||py-h>y+CHUNK) continue;
        const shade=c.createRadialGradient(px,py,0,px,py,spread);
        shade.addColorStop(0,'#295d653b');shade.addColorStop(1,'#295d6500');
        oval(c,px,py,spread,h,shade);
      }
    }
    for (const path of this.shore) {
      paint(c,path,'#f0d9af',21,'#ccbf7973');
      c.globalAlpha=.42;paint(c,path,this.material(c,'sand'));c.globalAlpha=1;
    }
    for (let i=0;i<145;i++) {
      const px=x+noise(i,col*73+23)*CHUNK,py=y+noise(i,row*59+17)*CHUNK;
      oval(c,px,py,1.1+noise(i,row+col)*1.8,.8,
        isSand(px/TILE,py/TILE)?(i%2?'#ba9c6563':'#fff0bf'):(i%2?'#598e483b':'#faffba69'));
    }
    c.lineJoin='round';
    for (const path of [...this.trails,...this.yards]) paint(c,path,'#d2b887',4,'#b4946230');
    c.globalAlpha=.25;
    for (const path of this.trails) paint(c,path,this.material(c,'trail'));
    c.globalAlpha=1;
    for (const shore of this.shore) {
      c.save();c.clip(shore);
      c.globalAlpha=.83;
      for (const path of this.trails) paint(c,path,'#ebcfac');
      c.restore();
    }
    for (const [index,path] of this.waters.entries()) {
      const river=waters[index].type==='river';
      paint(c,path,river?'#508fae':'#529cb6',15,'#628f6c');
      c.save();c.clip(path);
      paint(c,path,null,44,river?'#60b1c0':'#66bdc9');
      paint(c,path,null,21,river?'#81cfd1':'#91d7d1');
      paint(c,path,null,6,'#b3e1cb');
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
