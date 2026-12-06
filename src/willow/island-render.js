import {Renderer} from './render.js?v=86fe5c1e4001';
import {noise} from './scenery.js?v=86fe5c1e4001';
import {strideLength} from './avatar-motion.js?v=86fe5c1e4001';
import {TILE} from './content.js?v=86fe5c1e4001';
import {buildings, markers, markerById, signs, regionAt, available, openRegion} from './island-map.js?v=86fe5c1e4001';
import {IslandTerrain, paint, oval} from './island-terrain.js?v=86fe5c1e4001';
import {goods,phase,HOUR} from './island-state.js?v=86fe5c1e4001';

export const islandArt=('island-cabin island-grass-texture island-trail-texture island-sand-texture island-walk-diagonal island-farm-action island-tool-actions house shop mira south north east west willow-walk0 wheat carrot strawberry pumpkin '+
  'wheat0 wheat1 wheat2 carrot0 carrot1 carrot2 strawberry0 strawberry1 strawberry2 pumpkin0 pumpkin1 pumpkin2 '+
  'soil wet seed crate can bag board berry bread bramble dreamOak dreamWillow dreamCherry alder peachTree hydrangea '+
  'dreamGrass dreamGrassAlt clover poppies lupines buttercups mintFescue freshFern mossRock creekPebbles bridge reed fence '+
  'shrub bird bee wood sunnyfish stripefin pebblefish wheatSeed carrotSeed strawberrySeed pumpkinSeed shorecrab rod shears').split(' ');
const look={hair:0,skin:1,shirt:0};
const scale=point=>point.map(n=>n*TILE);
function visibleWorld(view) {
  return (x,y,pad=80)=>x>=view.x-pad&&x<=view.x+view.width+pad&&y>=view.y-pad&&y<=view.y+view.height+pad;
}
export class IslandRenderer extends Renderer {
  constructor(canvas,art) {
    super(canvas,art);
    this.terrain=new IslandTerrain(art);
    this.pondEffects=markers.filter(m=>m.type==='fish');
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
    const tiles=this.terrain.prepare(view), visible=visibleWorld(view);
    for (const tile of tiles) c.drawImage(tile.image,tile.x,tile.y);
    this.waterMotion(t,visible,tiles);
    const open=openRegion(s.flags);
    for (let i=open+1;i<this.terrain.regions.length;i++) {
      c.save();c.clip(this.terrain.land);paint(c,this.terrain.regions[i],'#255137a1');c.restore();
    }
    const queue=[];
    for (const tile of tiles) for (const p of tile.plants) if (visible(p.x,p.y,145)) {
      const hidden=p.region>open;
      if (hidden && p.kind!=='tree') continue;
      if (p.kind==='tree') oval(c,p.x+6,p.y+2,p.w*.34,p.w*.09,'#35563838');
      queue.push({y:p.y,draw:()=>{
        const overhead=p.kind==='tree' && Math.abs(s.player.x-p.x)<p.w*.33 && s.player.y<p.y && s.player.y>p.y-p.w*.72;
        if (p.kind==='crab') {
          const step=t?Math.sin(t/980+p.phase)*11:0;
          this.sprite('shorecrab',p.x+step,p.y,p.w,p.w,1,step<0);
        } else {
          const brush=app.moving && p.kind==='grass' && Math.hypot(p.x-s.player.x,p.y-s.player.y)<33;
          this.foliage(p,p.kind==='rock'?0:brush&&t?t+120: t,hidden?.61:overhead?.40:1);
        }
      }});
    }
    for (const {art,rect:[a,b,d,e],width} of buildings) {
      const x=(a+d)*TILE/2,y=e*TILE;
      if (!visible(x,y,width)) continue;
      queue.push({y,draw:()=>{
        this.shadow(x,y,width);
        this.sprite(art,x,y,width);
        if (art==='shop') this.label('Mira’s shop',x,y-width*.64,{size:13,background:'#567447'});
      }});
    }
    for (const {tile,label} of signs) {
      const [x,y]=scale(tile.map(n=>n+.5));
      if (!visible(x,y) || regionAt(x,y)>open) continue;
      queue.push({y,draw:()=>{
        this.sprite('board',x,y,31,38);
        if (Math.hypot(s.player.x-x,s.player.y-y)<185) {
          this.label(label,x,y-45,{size:15,background:'#41634b'});
        }
      }});
    }
    for (const [tx,ty] of [[110,231.7],[111.5,231.35],[113,231.4],[114.5,231.7],[116,232.05]]) {
      const [x,y]=scale([tx,ty]);
      if (visible(x,y)) queue.push({y,draw:()=>this.sprite('fence',x,y,50,30)});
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
      } else if (m.type==='seeds') {
        if (!s.seedsGiven) queue.push({y,draw:()=>{
          this.sprite('crate',x,y+8,47);
          this.sprite('wheatSeed',x-7,y-10,20);
          this.sprite('carrotSeed',x+9,y-8,20);
        }});
      } else if (m.type==='shop') queue.push({y,draw:()=>this.sprite('mira',x,y+4,37,49)});
      else if (m.type==='berry') queue.push({y,draw:()=>{
        this.sprite('shrub',x,y+9,43);
        if ((s.berries[m.id]??0)<=s.age) this.sprite('berry',x+5,y-4,20);
      }});
      else if (m.type==='fish') queue.push({y,draw:()=>{
        this.sprite(s.buckets[m.id]?'bag':'rod',x+19,y-3,26,33);
        if (!s.buckets[m.id] && ['pond-fish','cove-fish','lily-fish'].includes(m.id)) this.label(m.name,x,y+24,{size:12,background:'#527c72'});
        if (s.buckets[m.id]) this.sprite(goods[s.buckets[m.id]].art??s.buckets[m.id],x+18,y-22,17);
      }});
      else if (m.type==='clear') queue.push({y,draw:()=>{
        this.sprite('bramble',x,y+7,53);
        this.sprite('bramble',x+22,y+2,28,30,1,true);
      }});
      else if (m.type==='discover') this.sprite(m.art??(m.id==='fallen-log'?'wood':'board'),x,y+7,32);
    }
    if (focus && !cast) {
      c.strokeStyle='#fff4b8';c.lineWidth=2.5;
      c.beginPath();c.ellipse(focus.x,focus.y+7,22,12,0,0,Math.PI*2);c.stroke();
    }
    const {x,y,facing}=s.player;
    queue.push({y,draw:()=>{
      this.shadow(x,y,36);
      const effect=app.effect&&s.age<app.effect.until?app.effect:null;
      const action=effect?.effect, progress=effect?1-(effect.until-s.age)/650:0;
      const toolPose={water:0,cast:progress<.39?1:2,reel:2,clear:3};
      const holdingTool=Object.hasOwn(toolPose,action)?toolPose[action]:cast?2:null;
      const moving=app.moving&&!s.settings.reduced;
      if (moving || holdingTool===null || s.settings.reduced) {
        const gesture=action&&!s.settings.reduced&&['plant','harvest','collect'].includes(action)?progress:null;
        this.farmer(x,y,facing,moving,app.distance,moving?null:gesture);
      } else {
        this.toolFarmer(x,y,facing,holdingTool,progress);
      }
    }});
    queue.sort((a,b)=>a.y-b.y).forEach(entry=>entry.draw());
    if (app.effect && s.age<app.effect.until && app.effect.target && !['confirm','quest'].includes(app.effect.effect)) {
      this.feedback({target:app.effect.target,until:app.effect.until,kind:app.effect.effect},s.age,s.settings.reduced);
    }
    if (cast) this.drawCast(cast,s,t);
    const reward=app.effect;
    if (reward?.item && reward.target && s.age<reward.until) {
      const k=s.settings.reduced?1:1-(reward.until-s.age)/650;
      const [x,y]=scale(reward.target.float.map(n=>n+.5));
      const progress=1-Math.pow(1-k,2);
      this.sprite(goods[reward.item].art??reward.item,x+(s.player.x-x)*progress,
        y+(s.player.y-y)*progress-37-Math.sin(Math.PI*progress)*60,37);
    }
    if (focus && !cast && !app.dialog.open) this.label(app.label(focus),focus.x,focus.y-46,{size:14});
    c.restore();
    if (app.guide && !app.dialog.open && !cast) this.drawGuide(app.guide,s,view,t);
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
  drawGuide(guide,s,view,t) {
    const m=markerById[guide.target], c=this.ctx;
    const px=s.player.x-view.x, py=s.player.y-view.y;
    const x=m.x-view.x, y=m.y-view.y-66;
    const dx=x-px,dy=y-py, distance=Math.hypot(dx,dy);
    if (Math.hypot(m.x-s.player.x,m.y-s.player.y)<56) return;
    const atTarget=x>85&&x<view.width-85&&y>100&&y<view.height-110;
    const angle=atTarget?Math.PI/2:Math.atan2(dy,dx);
    const sx=atTarget?x:Math.max(88,Math.min(view.width-88,px+dx/distance*142));
    const sy=atTarget?y:Math.max(100,Math.min(view.height-114,py+dy/distance*142));
    const bob=t?Math.sin(t/285)*3:0;
    c.save();c.translate(sx,sy+bob);c.rotate(angle);
    c.fillStyle='#ffe48d';c.strokeStyle='#6e593b';c.lineWidth=2.4;
    c.beginPath();c.moveTo(12,0);c.lineTo(-8,-9);c.lineTo(-8,9);c.closePath();c.fill();c.stroke();
    c.restore();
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
  toolFarmer(x,y,facing,col,progress) {
    const c=this.ctx, sheet=this.art.get('island-tool-actions');
    const row=facing.startsWith('north')?2:facing.length>5||facing==='south'?1:0;
    const recoil=Math.sin(Math.PI*progress)*(col===2?.09:.045);
    c.save();c.translate(x,y);
    if (facing.endsWith('west')) c.scale(-1,1);
    c.rotate(recoil);
    c.drawImage(sheet,col*192,row*160,192,160,-43,-75,96,80);
    c.restore();
  }
  farmerCell(id,col,row,x,y,left) {
    const c=this.ctx, sheet=this.art.get(id);
    c.save();
    c.translate(x,y);
    if (left) c.scale(-1,1);
    c.drawImage(sheet,col*128,row*128,128,128,-32,-60,64,64);
    c.restore();
  }
  waterMotion(t,visible,tiles) {
    const c=this.ctx;
    for (const tile of tiles) for (const {x,y,len,phase} of tile.ripples) {
      if (!visible(x,y,24)) continue;
      const p=(t/3100+phase)%1;
      oval(c,x+p*13,y+Math.sin(p*6.28)*2,len,1.25,'rgba(230,255,225,'+(.14+Math.sin(p*Math.PI)*.32)+')');
    }
    for (const m of this.pondEffects) {
      const [x,y]=scale(m.float.map(n=>n+.5));
      if (['pond-fish','lily-fish','fern-fish'].includes(m.id)) for (const [dx,dy] of [[-62,32],[-38,47],[57,23],[78,52],[101,31]]) {
        if (!visible(x+dx,y+dy)) continue;
        oval(c,x+dx,y+dy,8,4,'#549e65',-.2);
        if (dx%2===0) oval(c,x+dx+1,y+dy-2,3,2.2,'#ffd4cb');
      }
      if (!visible(x,y,20)) continue;
      const p=(t/1600+noise(x,y))%1;
      c.strokeStyle='rgba(229,255,231,'+(.45*(1-p))+')';
      c.beginPath();c.ellipse(x,y,4+p*18,2+p*7,0,0,Math.PI*2);c.stroke();
    }
  }
  drawCast(cast,s,t) {
    const c=this.ctx, [endX,endY]=scale(markers.find(m=>m.id===cast.target).float.map(n=>n+.5));
    const dir=s.player.facing.endsWith('west')?-1:1;
    const startX=s.player.x+dir*20, startY=s.player.y-34;
    const flight=t?Math.min(1,(s.age-cast.started)/430):1;
    const x=startX+(endX-startX)*flight;
    const y=startY+(endY-startY)*flight-Math.sin(Math.PI*flight)*43;
    const bite=s.age>=cast.bite, bob=t&&flight===1?Math.sin(t/190)*(bite?4:1.5):0;
    c.strokeStyle='#fff7d8';c.lineWidth=1.6;c.beginPath();
    c.moveTo(startX,startY);c.quadraticCurveTo((startX+x)/2,Math.min(y,startY)-29,x,y+bob);c.stroke();
    oval(c,x,y+bob,5,6,bite?'#ffed96':'#ec6946');
    if (bite) for (const [rx,ry] of [[13,6],[21,9]]) {
      c.beginPath();c.ellipse(x,y+bob,rx,ry,0,0,Math.PI*2);c.stroke();
    }
    if (flight===1) this.label(bite?'Reel!':'Watch the bobber',x,y-29,{size:15});
  }
}
