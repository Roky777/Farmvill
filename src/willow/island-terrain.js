import {TILE} from './content.js?v=e8ea2ee6b74e';
import {insidePatch,jungleAt,meadows,groundColors,slopeLight,meadowCoverage} from './island-biomes.js?v=e8ea2ee6b74e';
import {waterBody} from './island-water.js?v=e8ea2ee6b74e';
import {noise} from './scenery.js?v=e8ea2ee6b74e';
import {outline, landBank,inlandBanks,regions, waters, crossing, sand, trails, nearTrail,buildings, markers, signs, yards, clearings,fieldSites,treeKey,
  contains, isSand, isWater, regionAt,farmCell,farmTile,farmStep,tutorialFarmId,overlapsLegacyPlot} from './island-map.js?v=e8ea2ee6b74e';

const CHUNK = 512;
const FOLIAGE_MARGIN = 280;
const CACHE_LIMIT = 32;
const STONE_REACH = 34;
const BOULDER_WIDTH = 42;
const farmCoverKinds=new Set(['grass','meadow','tall-grass','flower','understory']);
export const isFarmCover=plant=>farmCoverKinds.has(plant.kind);
export const steppingStones=Array.from({length:6},(_,i)=>'island-flagstone-'+(i+1));
export const meadowArt=['sungrass-short','sungrass-lime','sungrass-seed','sungrass-shade'].map(id=>'island-'+id);
const LIGHT_SAMPLE=4;
const lightColors=[[17,70,63],[43,103,48],[116,155,24],[197,210,39]];
const falloff=(x,y,p,r)=>((x-p.x)/r)**2+((y-p.y)/(r*.69))**2;
const scale = point => point.map(n=>n*TILE);
const appearance = {
  tree:['island-cel-oak','island-cel-willow','island-cel-blossom','island-cel-willow','island-cel-oak'],
  grass:['island-cel-leaves','island-cel-fern','island-cel-seedheads','island-wind-grass','island-mint-grass'],
  flower:['island-cel-flowers','island-cel-grass'],
  rock:['island-cel-rocks'],
};
const localFeatures=[...markers.map(({x,y})=>[x/TILE,y/TILE]),
  ...signs.map(({tile:[x,y]})=>[x+.5,y+.5]), [farmCell(tutorialFarmId).x/TILE,farmCell(tutorialFarmId).y/TILE]];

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
function bankPath(points) {
  const path=new Path2D();
  path.moveTo(...scale(points[0]));
  for (let i=1;i<points.length;i++) path.lineTo(...scale(points[i]));
  path.closePath();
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
  [103.7,250.2,'island-cel-palm',130], [89,257.1,'island-cel-palm',148],
  [125,252,'island-cel-palm',119], [148,247,'island-cel-canopy',172],
  [106,228,'island-cel-blossom',105], [195,171.8,'island-cel-canopy',175],
  [206,168,'island-cel-palm',153],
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
    const choices=jungle?['island-cel-canopy','island-cel-palm','island-cel-willow','island-cel-canopy']:appearance.tree;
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
  for (const tree of Object.values(fieldSites)) {
    if (Math.floor(tree.x/CHUNK)===cx && Math.floor(tree.y/CHUNK)===cy) trees.push(tree);
  }
  return trees;
}

function stonesTooClose(a,b) {
  const span=(a.width+b.width)/2;
  return ((a.x-b.x)/(span+7))**2+((a.y-b.y)/(span*.64+6))**2<1;
}

function trailStones(points,index) {
  const curve=points.map(scale), samples=[];
  for (let i=0;i<curve.length-1;i++) {
    const p=curve[Math.max(i-1,0)], a=curve[i], b=curve[i+1], q=curve[Math.min(i+2,curve.length-1)];
    const steps=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/4);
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
  const stones=[];
  for (const [i,[x,y]] of samples.entries()) {
    if (isWater(x/TILE,y/TILE)) continue;
    const before=samples[Math.max(0,i-1)], after=samples[Math.min(samples.length-1,i+1)];
    const angle=Math.atan2(after[1]-before[1],after[0]-before[0]);
    const slot=stones.length, scatter=(noise(index+21,slot)-.5)*8;
    const stone={x:x+Math.sin(angle)*scatter,y:y-Math.cos(angle)*scatter,
      width:43+noise(slot+3,index)*12,angle:(noise(slot,index+92)-.5)*.21,
      id:steppingStones[(slot+index*2+Math.floor(noise(slot+7,index+31)*3)*2)%steppingStones.length]};
    const previous=stones.at(-1);
    if (!previous || !stonesTooClose(stone,previous)) stones.push(stone);
  }
  return stones;
}

function meadowAt(cx,cy) {
  const blades=[];
  for (const [index,patch] of meadows.entries()) {
    if (!insidePatch((cx+.5)*CHUNK/TILE,(cy+.5)*CHUNK/TILE,patch,16)) continue;
    for (let i=0;i<Math.ceil(patch.rx*patch.ry*1.33);i++) {
      const a=noise(i,index+705)*Math.PI*2,r=Math.sqrt(noise(index+617,i));
      const tx=patch.x+Math.cos(a)*r*patch.rx, ty=patch.y+Math.sin(a)*r*patch.ry;
      const x=tx*TILE,y=ty*TILE;
      if (Math.floor(x/CHUNK)!==cx||Math.floor(y/CHUNK)!==cy||waterBody(x,y)!==null||isSand(tx,ty)||
          nearTrail(tx,ty,1.72)||localFeatures.some(([px,py])=>Math.hypot(px-tx,py-ty)<2.1)||
          buildings.some(({rect:[a,b,d,e]})=>tx>a-1.65&&tx<d+1.65&&ty>b-1.1&&ty<e+1.25)) continue;
      const phase=noise(i,index+321), size=noise(i,index+39);
      const grove=.5+.5*Math.sin(tx*.61+ty*.43+index);
      const tall=patch.tall&&r<.92&&phase<grove*.67;
      const id=tall?meadowArt[1+Math.floor(noise(i,index+51)*3)]:phase<.82?meadowArt[0]:'island-cel-grass';
      blades.push({x,y,id,kind:tall?'tall-grass':'meadow',region:regionAt(x,y),
        w:tall?60+size*48:34+size*35,phase:phase*6.28,flip:phase<.37});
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
    if (beach && chance>.24 || !beach && grove<-.7 && chance>.3 || nearTrail(x,y,1.2)) continue;
    if (!beach && insideClearing(x,y) && chance>.27) continue;
    const region=regionAt(px,py);
    const wild=!beach&&jungleAt(x,y,region)&&!insideClearing(x,y)&&chance<.34;
    const kind=wild?'understory':beach?(chance<.024?'crab':chance<.10?'shell':chance<.18?'grass':'rock'):chance<.63?'grass':chance<.90?'flower':'rock';
    const choices=beach&&kind==='grass'?['island-dune-grass']:kind==='shell'?['island-shore-shells']:appearance[kind]??['shorecrab'], index=Math.floor(noise(py,i)*choices.length);
    result.push({x:px,y:py,id:wild?'island-cel-leaves':choices[index],kind,region,
      w:wild?51+noise(i,py)*51:12+noise(i,py)*24,phase:b*6.28,flip:a>.5});
  }
  return {plants:result,ripples};
}

export class IslandTerrain {
  constructor(art) {
    this.art=art;
    this.meadowLight=document.createElement('canvas');
    this.meadowLight.width=this.meadowLight.height=CHUNK/LIGHT_SAMPLE;
    this.cache=new Map();
    this.geometryCache=new Map();
    this.land=bankPath(landBank);
    this.regions=regions.map(({shape})=>pathFor(shape));
    this.shore=sand.map(shape=>pathFor(shape,true,150));
    this.yards=yards.map(({x,y,rx,ry},i)=>pathFor(
      Array.from({length:18},(_,j)=>{
        const angle=j*Math.PI/9, edge=.88+noise(i+129,j)*.19;
        return [x+Math.cos(angle)*rx*edge,y+Math.sin(angle)*ry*edge];
      }),true,14));
    this.waters=inlandBanks.map(bankPath);
    this.stones=new Map();
    for (const stone of trails.flatMap(trailStones)) {
      const chunks=[];
      for (let row=Math.floor((stone.y-STONE_REACH)/CHUNK);row<=Math.floor((stone.y+STONE_REACH)/CHUNK);row++) {
        for (let col=Math.floor((stone.x-STONE_REACH)/CHUNK);col<=Math.floor((stone.x+STONE_REACH)/CHUNK);col++) {
          const key=col+','+row;
          chunks.push(key);
        }
      }
      if (chunks.some(key=>this.stones.get(key)?.some(other=>stonesTooClose(stone,other)))) continue;
      for (const key of chunks) {
        if (!this.stones.has(key)) this.stones.set(key,[]);
        this.stones.get(key).push(stone);
      }
    }
  }
  paintMeadowLight(c,x,y) {
    const tx=x/TILE,ty=y/TILE,span=CHUNK/TILE;
    const patches=meadows.filter(p=>p.x+p.rx>=tx&&p.x-p.rx<=tx+span&&p.y+p.ry>=ty&&p.y-p.ry<=ty+span);
    if (!patches.length) return;
    const canvas=this.meadowLight,width=canvas.width, light=canvas.getContext('2d');
    const image=light.createImageData(width,width);
    for (let row=0;row<width;row++) for (let col=0;col<width;col++) {
      const px=x+(col+.5)*LIGHT_SAMPLE,py=y+(row+.5)*LIGHT_SAMPLE;
      const coverage=meadowCoverage(px/TILE,py/TILE,patches);
      if (!coverage) continue;
      const sun=slopeLight(px,py)*3, index=Math.min(2,Math.floor(sun)), mix=sun-index;
      const a=lightColors[index],b=lightColors[index+1], i=(row*width+col)*4;
      const texture=Math.sin(py*.32+px*.12)*2+(noise(px,py)-.5)*6;
      for (let channel=0;channel<3;channel++) image.data[i+channel]=a[channel]+(b[channel]-a[channel])*mix+texture;
      image.data[i+3]=255*coverage;
    }
    light.putImageData(image,0,0);
    c.drawImage(canvas,x,y,CHUNK,CHUNK);
  }
  paintTurf(c,x,y) {
    const strokes=Array.from({length:4},()=>new Path2D());
    const spacing=9;
    for (let row=Math.floor((y-12)/spacing);row<Math.ceil((y+CHUNK+12)/spacing);row++) {
      for (let col=Math.floor((x-12)/spacing);col<Math.ceil((x+CHUNK+12)/spacing);col++) {
        const a=noise(col,row),b=noise(row+91,col-42);
        if (a<.17) continue;
        const px=(col+a)*spacing,py=(row+b)*spacing;
        const sun=slopeLight(px,py);
        const length=2.8+noise(col+18,row+7)*6.8, lean=1.4+sun*2+b*1.5;
        const path=strokes[(sun>.55?2:0)+(a>.56?1:0)];
        path.moveTo(px,py);
        path.quadraticCurveTo(px+lean*.3,py-length*.57,px+lean,py-length);
        if (a>.74) {
          path.moveTo(px+.4,py+.2);
          path.quadraticCurveTo(px-.8,py-length*.36,px-1.7,py-length*.67);
        }
      }
    }
    c.lineCap='round';
    for (const [i,color] of ['#173e2f50','#77ac694f','#455c1d51','#ebed7e70'].entries()) {
      c.strokeStyle=color;c.lineWidth=i%2?.87:1.18;c.stroke(strokes[i]);
    }
  }
  *chunkCoordinates(view) {
    const {x,y,width,height}=view;
    const firstX=Math.floor((x-FOLIAGE_MARGIN)/CHUNK), lastX=Math.floor((x+width+FOLIAGE_MARGIN)/CHUNK);
    const firstY=Math.floor((y-FOLIAGE_MARGIN)/CHUNK), lastY=Math.floor((y+height+FOLIAGE_MARGIN)/CHUNK);
    for (let row=firstY;row<=lastY;row++) for (let col=firstX;col<=lastX;col++) {
      yield [col,row];
    }
  }
  prepare(view) {
    return Array.from(this.chunkCoordinates(view),([col,row])=>this.chunk(col,row));
  }
  async warm(view) {
    let slice=performance.now();
    for (const [col,row] of this.chunkCoordinates(view)) {
      this.chunk(col,row);
      if (performance.now()-slice>=8) {
        await new Promise(resolve=>setTimeout(resolve,0));
        slice=performance.now();
      }
    }
  }
  geometry(col,row) {
    const key=col+','+row;
    if (this.geometryCache.has(key)) return this.geometryCache.get(key);
    const entries=foliageAt(col,row);
    entries.solids=entries.plants.filter(p=>p.kind==='tree'||p.kind==='rock'&&p.w>27);
    entries.farmCover=new Set();
    for (const plant of entries.plants) {
      if (!isFarmCover(plant)) continue;
      const cell=farmTile(plant.x,plant.y);
      if (cell) entries.farmCover.add(cell.id);
    }
    this.geometryCache.set(key,entries);
    if (this.geometryCache.size>64) this.geometryCache.delete(this.geometryCache.keys().next().value);
    return entries;
  }
  hasFarmCover(cell) {
    const left=cell.x-farmStep.x/2, top=cell.y-farmStep.y/2;
    for (let row=Math.floor(top/CHUNK);row*CHUNK<top+farmStep.y;row++) {
      for (let col=Math.floor(left/CHUNK);col*CHUNK<left+farmStep.x;col++) {
        if (this.geometry(col,row).farmCover.has(cell.id)) return true;
      }
    }
    return false;
  }
  nearbyObstacles(x,y,reach) {
    const solids=[];
    for (let row=Math.floor((y-reach)/CHUNK);row<=Math.floor((y+reach)/CHUNK);row++) {
      for (let col=Math.floor((x-reach)/CHUNK);col<=Math.floor((x+reach)/CHUNK);col++) {
        for (const p of this.geometry(col,row).solids) if (Math.hypot(x-p.x,y-p.y)<reach) solids.push(p);
      }
    }
    return solids;
  }
  farmBlocked(cell,s) {
    return !!this.farmObstruction(cell,s);
  }
  farmObstruction(cell,s) {
    const {x,y}=cell;
    if (overlapsLegacyPlot(cell,s.legacyFarm)) return {kind:'bed'};
    if (!s.tractor.riding&&Math.abs(s.tractor.x-x)<50&&Math.abs(s.tractor.y-y)<34) return {kind:'tractor'};
    const object=this.nearbyObstacles(x,y,77).find(p=>!(p.field&&s.fields[p.field])&&
      !s.groundCleared[treeKey(p)]&&Math.abs(p.x-x)<43&&Math.abs(p.y-y)<37&&
      !(s.farm[cell.id]==='tilled'&&s.treeCuts[treeKey(p)]===3));
    if (!object) return null;
    const key=treeKey(object);
    return {...object,key,kind:s.treeCuts[key]===3?'stump':object.kind};
  }
  blocks(x,y,chopped,vehicle=false,from,fields={},groundCleared={}) {
    return this.nearbyObstacles(x,y,46).some(p=>{
      if (p.kind==='rock'&&p.w<BOULDER_WIDTH) return false;
      const key=treeKey(p);
      if (p.field&&fields[p.field]||groundCleared[key]) return false;
      const r=p.kind==='tree'?(chopped[key]===3?9:12+p.w*.052):p.w*.32;
      const reach=r+(vehicle?4:2);
      const next=falloff(x,y,p,reach);
      return next<1&&(!from||next<falloff(from.x,from.y,p,reach));
    });
  }
  tractorBump(x,y,groundCleared) {
    let rise=0;
    for (const rock of this.nearbyObstacles(x,y,25)) {
      if (rock.kind!=='rock'||rock.w>=BOULDER_WIDTH||groundCleared[treeKey(rock)]) continue;
      const proximity=Math.max(0,1-falloff(x,y,rock,rock.w*.65));
      rise=Math.max(rise,proximity*proximity*2.5);
    }
    return rise;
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
    const c=image.getContext('2d'), entries=this.geometry(col,row);
    c.translate(-x,-y);
    c.fillStyle='#386db6';c.fillRect(x,y,CHUNK,CHUNK);
    for (const [w,color] of [[78,'#4a9ed7'],[49,'#61c8de'],[23,'#88e1e2'],[7,'#d5fff1']]) {
      paint(c,this.land,null,w,color);
    }
    paint(c,this.land,groundColors[0]);
    c.save();c.clip(this.land);
    this.regions.forEach((path,i)=>paint(c,path,groundColors[i],4,groundColors[i]));
    for (let gy=row-1;gy<=row+1;gy++) for (let gx=col-1;gx<=col+1;gx++) {
      for (let i=0;i<13;i++) {
        const px=(gx+noise(i,gx*81+9))*CHUNK,py=(gy+noise(i,gy*65+19))*CHUNK;
        const r=62+noise(i,gx+gy+12)*130;
        if (px+r<x || px-r>x+CHUNK || py+r<y || py-r>y+CHUNK) continue;
        const glow=c.createRadialGradient(px,py,0,px,py,r);
        glow.addColorStop(0,i%2?'#dbc94e39':'#154d493d');glow.addColorStop(1,'#ffffff00');
        oval(c,px,py,r,r*.72,glow);
      }
    }
    this.paintMeadowLight(c,x,y);
    this.paintTurf(c,x,y);
    for (let sy=row-1;sy<=row+1;sy++) for (let sx=col-1;sx<=col+1;sx++) {
      const trees=sx===col&&sy===row?entries.plants:canopyAt(sx,sy);
      for (const plant of trees) {
        if (plant.field||plant.kind!=='tree'||!['island-cel-canopy','island-cel-palm'].includes(plant.id)) continue;
        const px=plant.x+12,py=plant.y-10,spread=plant.w*.86,h=spread*.65;
        if (px+spread<x||px-spread>x+CHUNK||py+h<y||py-h>y+CHUNK) continue;
        const shade=c.createRadialGradient(px,py,0,px,py,spread);
        shade.addColorStop(0,'#225d714b');shade.addColorStop(1,'#295d6500');
        oval(c,px,py,spread,h,shade);
      }
    }
    for (const path of this.shore) {
      paint(c,path,'#f4d7a3',25,'#cbad7768');
    }
    for (let i=0;i<145;i++) {
      const px=x+noise(i,col*73+23)*CHUNK,py=y+noise(i,row*59+17)*CHUNK;
      oval(c,px,py,1.1+noise(i,row+col)*1.8,.8,
        isSand(px/TILE,py/TILE)?(i%2?'#ba9c6563':'#fff0bf'):(i%2?'#598e483b':'#faffba69'));
    }
    for (const path of this.yards) paint(c,path,'#d9c38a',2,'#bca37145');
    for (const stone of this.stones.get(key)??[]) {
      const art=this.art.get(stone.id), height=stone.width*art.height/art.width;
      c.save();c.translate(stone.x,stone.y);c.rotate(stone.angle);
      oval(c,0,height*.23,stone.width*.47,height*.3,'#49633b2b');
      c.drawImage(art,-stone.width/2,-height/2,stone.width,height);
      c.restore();
    }
    for (const [index,path] of this.waters.entries()) {
      const river=waters[index].type==='river';
      paint(c,path,river?'#388fbf':'#328db6',15,'#628f6c');
      c.save();c.clip(path);
      paint(c,path,null,44,river?'#45b9cf':'#52bfd2');
      paint(c,path,null,21,river?'#6bd7dd':'#7fdfdc');
      paint(c,path,null,6,'#b3f0d3');
      c.restore();
    }
    c.restore();
    const [a,b,d,e]=crossing.map(n=>n*TILE), bridge=this.art.get('island-cel-bridge');
    if (bridge && x<d && x+CHUNK>a && y<e+22 && y+CHUNK>b-22) c.drawImage(bridge,a,b-8,d-a,e-b+16);
    const tile={x,y,image,...entries};
    this.cache.set(key,tile);
    if (this.cache.size>CACHE_LIMIT) this.cache.delete(this.cache.keys().next().value);
    return tile;
  }
}
