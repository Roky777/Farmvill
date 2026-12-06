import {Renderer} from './render.js?v=543c0d908562';
import {noise} from './scenery.js?v=543c0d908562';
import {strideLength} from './avatar-motion.js?v=543c0d908562';
import {TILE} from './content.js?v=543c0d908562';
import {outline, regions, waters, crossing, sand, trails, buildings, markers, contains, regionAt,
  isSand, isWater, available, openRegion} from './island-map.js?v=543c0d908562';
import {goods,phase,HOUR} from './island-state.js?v=543c0d908562';

export const islandArt=('island-cabin island-walk-diagonal island-farm-action house shop mira south north east west willow-walk0 wheat carrot strawberry pumpkin '+
  'wheat0 wheat1 wheat2 carrot0 carrot1 carrot2 strawberry0 strawberry1 strawberry2 pumpkin0 pumpkin1 pumpkin2 '+
  'soil wet seed can bag board berry bread bramble dreamOak dreamWillow dreamCherry alder peachTree hydrangea '+
  'dreamGrass dreamGrassAlt clover poppies lupines buttercups mintFescue freshFern mossRock creekPebbles bridge reed '+
  'shrub bird bee wood sunnyfish stripefin pebblefish wheatSeed carrotSeed strawberrySeed pumpkinSeed shorecrab rod shears').split(' ');
const look={hair:0,skin:1,shirt:0};
const scale=point=>point.map(n=>n*TILE);
function shape(points,closed=true) {
  const path=new Path2D();
  const [first,...rest]=points.map(scale);
  const last=rest.at(-1);
  path.moveTo(...(closed?last.map((n,i)=>(n+first[i])/2):first));
  const vertices=[...(closed?[first]:[]),...rest];
  vertices.forEach((p,i)=>{
    const q=vertices[i+1]??(closed?first:p);
    path.quadraticCurveTo(...p,...p.map((n,k)=>(n+q[k])/2));
  });
  if (closed) path.closePath();
  return path;
}
function paint(c,path,fill,width=0,stroke=fill) {
  if (fill) { c.fillStyle=fill;c.fill(path); }
  if (width) { c.strokeStyle=stroke;c.lineWidth=width;c.stroke(path); }
}
function oval(c,x,y,w,h,fill,angle=0) {
  c.fillStyle=fill;
  c.beginPath();c.ellipse(x,y,w,h,angle,0,Math.PI*2);c.fill();
}
function visibleWorld(view) {
  return (x,y,pad=80)=>x>=view.x-pad&&x<=view.x+view.width+pad&&y>=view.y-pad&&y<=view.y+view.height+pad;
}
function scatter() {
  const result=[];
  for (let i=0;i<600;i++) {
    const x=noise(i,404)*47,y=noise(i,708)*35;
    const inTrail=trails.some(line=>line.some(([a,b],j)=>{
      if (!j) return false;
      const [p,q]=line[j-1], dx=a-p,dy=b-q;
      const t=Math.min(1,Math.max(0,((x-p)*dx+(y-q)*dy)/(dx*dx+dy*dy)));
      return Math.hypot(x-p-t*dx,y-q-t*dy)<.85;
    }));
    if (!contains(x,y,outline) || isWater(x,y) || isSand(x,y) || inTrail ||
        markers.some(m=>Math.hypot(m.x/TILE-x,m.y/TILE-y)<1) ||
        buildings.some(({rect:[a,b,d,e]})=>x>a-.6&&x<d+.6&&y>b-.3&&y<e+.7)) continue;
    const chance=noise(i,95), field=Math.sin(x*.64+y*.91)+Math.cos(y*.77-x*.35);
    if (field<-.5 && chance>.18) continue;
    const kind=chance<.22?'tree':chance<.62?'grass':chance<.9?'flower':'still';
    const choices={tree:['dreamOak','dreamWillow','dreamCherry','alder','peachTree'],grass:['dreamGrass','dreamGrassAlt','mintFescue','freshFern'],
      flower:['poppies','buttercups','lupines','clover','hydrangea'],still:['mossRock','creekPebbles']}[kind];
    const art=choices[Math.floor(noise(i,11)*choices.length)];
    if (kind==='tree' && (Math.hypot(x-8,y-20)<2.6 ||
        (x>13 && x<19 && y>17.5 && y<23.2) ||
        markers.some(m=>m.type==='plot' && Math.abs(m.x/TILE-x)<1.7 && y>m.y/TILE-.6 && y<m.y/TILE+2.5) ||
        result.some(tree=>tree.kind==='tree' && Math.hypot(tree.x/TILE-x,tree.y/TILE-y)<1.6))) continue;
    result.push({x:x*TILE,y:y*TILE,id:art,kind,w:kind==='tree'?79+noise(i,6)*63:14+noise(i,7)*29,
      phase:noise(i,37)*6,flip:chance%0.13>.065});
  }
  for (const [x,y,id,w] of [[5.1,19.6,'dreamWillow',153],[8,14.8,'dreamCherry',128],[19.2,23.9,'dreamOak',108],
    [14.2,20.4,'poppies',40],[4.2,21,'buttercups',36],[10.3,22.1,'lupines',44],[17.9,17.8,'mintFescue',46]]) {
    result.push({x:x*TILE,y:y*TILE,id,w,kind:w>70?'tree':'flower',phase:1,flip:false});
  }
  return result;
}
const plants=scatter();

export class IslandRenderer extends Renderer {
  constructor(canvas,art) {
    super(canvas,art);
    this.land=shape(outline);
    this.waters=waters.map(entry=>shape(entry.shape));
    this.shore=sand.map(points=>shape(points));
    this.regionPaths=regions.map(region=>shape(region.shape));
    this.pondEffects=markers.filter(m=>m.type==='fish');
  }
  terrain() {
    if (this.terrainImage) return this.terrainImage;
    const ground=document.createElement('canvas');
    ground.width=48*TILE;ground.height=36*TILE;
    const c=ground.getContext('2d');
    const ocean=c.createLinearGradient(0,0,ground.width*.55,ground.height);
    ocean.addColorStop(0,'#237eaa');ocean.addColorStop(.58,'#3ba6be');ocean.addColorStop(1,'#62c6cc');
    c.fillStyle=ocean;c.fillRect(0,0,ground.width,ground.height);
    for (const [width,color] of [[84,'#61cad078'],[52,'#6dddd1c9'],[25,'#a3ead7'],[9,'#d7f5db']]) paint(c,this.land,null,width,color);
    paint(c,this.land,'#acd878');
    c.save();c.clip(this.land);
    regions.forEach((region,i)=>paint(c,this.regionPaths[i],region.color,4,region.color));
    for (let i=0;i<220;i++) {
      const x=noise(i,91)*ground.width,y=noise(i,107)*ground.height,r=22+noise(i,62)*111;
      const glow=c.createRadialGradient(x,y,0,x,y,r);
      glow.addColorStop(0,i%2?'#f3f3a051':'#52994842');glow.addColorStop(1,'#ffffff00');
      oval(c,x,y,r,r*.75,glow);
    }
    for (const path of this.shore) {
      paint(c,path,'#f4d998',16,'#d9c47e65');
      c.save();c.clip(path);
      for (let i=0;i<1900;i++) {
        const x=noise(i,97)*ground.width,y=noise(i,47)*ground.height;
        oval(c,x,y,.7+noise(i,35)*1.6,.7,i%3?'#ae855452':'#fff0bf');
      }
      c.restore();
    }
    c.lineCap='round';c.lineJoin='round';
    for (const trail of trails) {
      const path=shape(trail,false);
      paint(c,path,null,32,'#8ca65360');paint(c,path,null,25,'#e3c482');paint(c,path,null,18,'#f5dca1');
    }
    this.waters.forEach(path=>{
      paint(c,path,'#478caa',16,'#70a97c');paint(c,path,'#58b0b3',8,'#aad2a3');
      paint(c,path,'#56afbb',3,'#d0e8bb');
    });
    for (const plant of plants) if (plant.kind==='tree') {
      const {x,y,w}=plant, glow=c.createRadialGradient(x+13,y+4,2,x+13,y+4,w*.56);
      glow.addColorStop(0,'#35655273');glow.addColorStop(1,'#35655200');
      oval(c,x+13,y+4,w*.56,w*.33,glow);
    }
    c.restore();
    const [a,b,d,e]=crossing.map(n=>n*TILE);
    const bridge=this.art.get('bridge');
    if (bridge) c.drawImage(bridge,a-5,b-12,d-a+10,e-b+24);
    this.terrainImage=ground;
    return ground;
  }
  drawIsland(app,time) {
    const {ctx:c}=this, {s,view,focus,cast}=app;
    const {width:w,height:h}=view, t=s.settings.reduced?0:time;
    c.clearRect(0,0,w,h);
    if (s.wake) {
      c.drawImage(this.art.get('island-cabin'),0,0,w,h);
      const light=c.createRadialGradient(w*.48,h*.53,0,w*.48,h*.53,w*.37);
      light.addColorStop(0,'#fff2ad25');light.addColorStop(1,'#fff2ad00');
      c.fillStyle=light;c.fillRect(0,0,w,h);
      return;
    }
    c.fillStyle='#3ba6be';c.fillRect(0,0,w,h);
    c.save();c.translate(-view.x,-view.y);
    c.drawImage(this.terrain(),0,0);
    this.drawShoreDetails(t,visibleWorld(view));
    const visible=visibleWorld(view);
    this.waterMotion(t,visible);
    for (let i=openRegion(s.flags)+1;i<this.regionPaths.length;i++) {
      c.save();c.clip(this.land);paint(c,this.regionPaths[i],'#255137a1');c.restore();
    }
    const queue=[];
    for (const p of plants) if (visible(p.x,p.y,145)) {
      const hidden=regionAt(p.x,p.y)>openRegion(s.flags);
      if (hidden && p.kind!=='tree') continue;
      queue.push({y:p.y,draw:()=>{
        const overhead=p.kind==='tree' && Math.abs(s.player.x-p.x)<p.w*.33 && s.player.y<p.y && s.player.y>p.y-p.w*.72;
        this.foliage(p,p.kind==='still'?0:t,hidden?.61:overhead?.40:1);
      }});
    }
    for (const {art,rect:[a,b,d,e],width} of buildings) {
      const x=(a+d)*TILE/2,y=e*TILE;
      queue.push({y,draw:()=>{
        this.shadow(x,y,width);
        this.sprite(art,x,y,width);
        if (art==='shop') this.label('Mira’s shop',x,y-width*.64,{size:13,background:'#567447'});
      }});
    }
    for (const m of markers) if (available(m,s.flags)&&visible(m.x,m.y)) {
      const {x,y}=m;
      if (m.type==='plot') {
        const p=phase(s,m.id), bed=s.beds[m.id];
        this.sprite(p==='growing'||p==='ready'?'wet':'soil',x,y+13,55,33);
        if (bed) queue.push({y,draw:()=>{
          const progress=(s.age-bed.start)/(bed.ready-bed.start), stage=progress>.7?2:progress>.35?1:0;
          const crop=goods[bed.crop].art??bed.crop;
          this.sprite(p==='dry'?'seed':p==='ready'||goods[bed.crop].art?crop:crop+stage,x,y+7,38,40);
          if (p==='dry') this.sprite('can',x+15,y-16,15);
          if (p==='ready') oval(c,x+12,y-20,3,3,'#fff3a8');
        }});
        else if (m.crop && !s.harvested) this.sprite(goods[m.crop].art??m.crop,x,y+2,18,18,.55);
      } else if (m.type==='shop') queue.push({y,draw:()=>this.sprite('mira',x,y+4,37,49)});
      else if (m.type==='berry') queue.push({y,draw:()=>{
        this.sprite('shrub',x,y+9,43);
        if ((s.berries[m.id]??0)<=s.age) this.sprite('berry',x+5,y-4,20);
      }});
      else if (m.type==='fish') queue.push({y,draw:()=>{
        this.sprite(s.buckets[m.id]?'bag':'rod',x+19,y-3,26,33);
        if (!s.buckets[m.id] && m.id==='cove-fish') this.label('Beach',x,y+24,{size:12,background:'#527c72'});
        if (s.buckets[m.id]) this.sprite(goods[s.buckets[m.id]].art??s.buckets[m.id],x+18,y-22,17);
      }});
      else if (m.type==='clear') queue.push({y,draw:()=>{
        this.sprite('bramble',x,y+7,53);
        this.sprite('bramble',x+22,y+2,28,30,1,true);
      }});
      else if (m.type==='discover') this.sprite(m.id==='fallen-log'?'wood':'board',x,y+7,32);
    }
    if (focus && !cast) {
      c.strokeStyle='#fff4b8';c.lineWidth=2.5;
      c.beginPath();c.ellipse(focus.x,focus.y+7,22,12,0,0,Math.PI*2);c.stroke();
    }
    const {x,y,facing}=s.player;
    queue.push({y,draw:()=>{
      this.shadow(x,y,36);
      const effect=app.effect&&s.age<app.effect.until?app.effect:null;
      const toolByEffect={water:'can',plant:'seed',harvest:'wheat',clear:'shears',reel:'rod',cast:'rod',collect:'berry'};
      const action=effect?.effect, useTool=cast?'rod':toolByEffect[action];
      const progress=effect?1-(effect.until-s.age)/650:0;
      const farmerAction=useTool&&!s.settings.reduced&&!['cast','reel'].includes(action)&&!cast?progress:null;
      const moving=app.moving&&!s.settings.reduced;
      this.farmer(x,y,facing,moving,app.distance,moving?null:farmerAction);
      if (useTool) {
        const sign=facing.endsWith('west')?-1:1;
        const fishMotion=t&&['cast','reel'].includes(action)?Math.sin(progress*Math.PI)*10:0;
        this.sprite(useTool,x+sign*17,y-10-fishMotion,27,34,1,sign<0);
      }
    }});
    queue.sort((a,b)=>a.y-b.y).forEach(entry=>entry.draw());
    if (app.effect && s.age<app.effect.until && app.effect.target && !['confirm','quest'].includes(app.effect.effect)) {
      this.feedback({target:app.effect.target,until:app.effect.until,kind:app.effect.effect},s.age,s.settings.reduced);
    }
    if (cast) this.drawCast(cast,s,t);
    if (focus && !cast && !app.dialog.open) this.label(app.label(focus),focus.x,focus.y-46,{size:14});
    c.restore();
    const dusk=Math.max(0,Math.min(1,(s.time-HOUR*10)/(HOUR*4)));
    if (dusk) {
      c.fillStyle='rgba(43,48,105,'+(dusk*.39)+')';c.fillRect(0,0,w,h);
      if (t) for (let i=0;i<7;i++) {
        const px=x+(noise(i,33)-.5)*w,py=y+(noise(i,58)-.5)*h;
        if (!visible(px,py) || regionAt(px,py)<0) continue;
        const glow=.42+Math.sin(t/610+i)*.33;
        oval(c,px-view.x+Math.cos(t/740+i)*12,py-view.y+Math.sin(t/810+i)*8,2.1,2.1,'rgba(255,250,160,'+glow+')');
      }
    }
  }
  farmer(x,y,facing,moving,distance,action) {
    const diagonal=facing.length>5, left=facing.endsWith('west');
    const row=facing.startsWith('north')?2:diagonal||facing==='south'?1:0;
    if (action!==null) {
      const col=action<.23?0:action<.7?1:2;
      this.farmerCell('island-farm-action',col,row,x,y,left);
      return;
    }
    if (diagonal) {
      if (moving) this.farmerCell('island-walk-diagonal',Math.floor(distance/strideLength*4)%4,row===2?1:0,x,y,left);
      else this.farmerCell('island-farm-action',0,row,x,y,left);
      return;
    }
    const avatar=moving?this.walkAvatar(facing,look,distance):this.avatar(facing,look);
    this.sprite(facing,x,y,53,59,1,false,avatar);
  }
  farmerCell(id,col,row,x,y,left) {
    const c=this.ctx, sheet=this.art.get(id);
    c.save();
    c.translate(x,y);
    if (left) c.scale(-1,1);
    c.drawImage(sheet,col*128,row*128,128,128,-32,-60,64,64);
    c.restore();
  }
  drawShoreDetails(t,visible) {
    const c=this.ctx;
    for (const [x,y] of [[4.7,19.7],[4.6,23.2],[7,25.7],[8.4,28.3],[10.7,28.8],[12.4,30.1],[38,30.9],[41.4,25.7]]) {
      if (!visible(x*TILE,y*TILE)) continue;
      this.sprite('creekPebbles',x*TILE,y*TILE,21+noise(x,y)*22);
    }
    for (const [x,y] of [[7.3,25.6],[10.1,29.1],[41.1,26.7]]) {
      if (!visible(x*TILE,y*TILE)) continue;
      const step=t?Math.sin(t/1050+x)*8:0;
      this.sprite('shorecrab',x*TILE+step,y*TILE,18,16,1,step<0);
    }
    for (const [x,y] of [[10.2,15.9],[12.7,16.6],[11.5,16.9],[15.2,8],[16.7,9]]) {
      if (!visible(x*TILE,y*TILE)) continue;
      oval(c,x*TILE,y*TILE,8,3.8,'#559b60',-.2);
      oval(c,x*TILE-1,y*TILE-.8,6,2.8,'#83c878',-.2);
      if (x<12) oval(c,x*TILE+2,y*TILE-2.5,2.7,2.5,'#ffd6ca');
    }
  }
  waterMotion(t,visible) {
    const c=this.ctx;
    for (let i=0;i<110;i++) {
      const x=noise(i,241)*48,y=noise(i,62)*36;
      if (!visible(x*TILE,y*TILE,30) || contains(x,y,outline)&&!isWater(x,y)) continue;
      const phase=(t/3100+noise(i,297))%1;
      oval(c,x*TILE+phase*13,y*TILE+Math.sin(phase*6.28)*2,5+noise(i,11)*13,1.25,
        'rgba(230,255,225,'+(.14+Math.sin(phase*Math.PI)*.32)+')');
    }
    for (const m of this.pondEffects) {
      const [x,y]=scale(m.float);
      if (!visible(x,y,20)) continue;
      const p=(t/1600+noise(x,y))%1;
      c.strokeStyle='rgba(229,255,231,'+(.45*(1-p))+')';
      c.beginPath();c.ellipse(x,y,4+p*18,2+p*7,0,0,Math.PI*2);c.stroke();
    }
  }
  drawCast(cast,s,t) {
    const c=this.ctx, [x,y]=scale(markers.find(m=>m.id===cast.target).float.map(n=>n+.5));
    const bite=s.age>=cast.bite, bob=t?Math.sin(t/190)*(bite?4:1.5):0;
    c.strokeStyle='#fff7d8';c.lineWidth=1.6;c.beginPath();
    c.moveTo(s.player.x+17,s.player.y-37);c.quadraticCurveTo((s.player.x+x)/2,Math.min(y,s.player.y)-45,x,y+bob);c.stroke();
    oval(c,x,y+bob,5,6,bite?'#ffed96':'#ec6946');
    if (bite) for (const [rx,ry] of [[13,6],[21,9]]) {
      c.beginPath();c.ellipse(x,y+bob,rx,ry,0,0,Math.PI*2);c.stroke();
    }
    this.label(bite?'Reel!':'Watch the bobber',x,y-29,{size:15});
  }
}
