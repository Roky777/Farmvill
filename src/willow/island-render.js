import {Renderer} from './render.js?v=bba021223772';
import {noise} from './scenery.js?v=bba021223772';
import {strideLength} from './avatar-motion.js?v=bba021223772';
import {TILE} from './content.js?v=bba021223772';
import {buildings, markers, markerById, signs, jetty, isWater, regionAt, available, openRegion} from './island-map.js?v=bba021223772';
import {IslandTerrain, paint, oval} from './island-terrain.js?v=bba021223772';
import {breeze,brushBend} from './island-breeze.js?v=bba021223772';
import {IslandWater} from './island-water.js?v=bba021223772';
import {goods,phase,HOUR} from './island-state.js?v=bba021223772';

export const islandArt=('island-cabin island-grass-texture island-trail-texture island-sand-texture island-walk-diagonal island-farm-action island-hand-actions island-cabin-wake island-wheat-harvest island-tool-actions house shop mira south north east west willow-walk0 wheat carrot strawberry pumpkin '+
  'wheat0 wheat1 wheat2 carrot0 carrot1 carrot2 strawberry0 strawberry1 strawberry2 pumpkin0 pumpkin1 pumpkin2 '+
  'island-jetty island-reeds island-lilies island-driftwood island-signpost island-market-display soil wet seed can bag board berry bread bramble dreamOak dreamWillow dreamCherry alder peachTree hydrangea '+
  'dreamGrass dreamGrassAlt clover poppies lupines buttercups mintFescue freshFern mossRock creekPebbles bridge reed fence '+
  'island-sandfish island-minnow island-goldfish island-tidefish island-shore-crab island-sea-bean island-sea-bean-seed island-seed-basket shrub bird bee wood sunnyfish stripefin pebblefish wheatSeed carrotSeed strawberrySeed pumpkinSeed rod shears').split(' ');
const look={hair:0,skin:1,shirt:0};
const scale=point=>point.map(n=>n*TILE);
function visibleWorld(view) {
  return (x,y,pad=80)=>x>=view.x-pad&&x<=view.x+view.width+pad&&y>=view.y-pad&&y<=view.y+view.height+pad;
}
export class IslandRenderer extends Renderer {
  constructor(canvas,art) {
    super(canvas,art);
    this.terrain=new IslandTerrain(art);
    this.water=new IslandWater(this.terrain);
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
      this.cabinFarmer(app,time);
      return;
    }
    c.fillStyle='#3ba6be';c.fillRect(0,0,w,h);
    c.save();c.translate(-view.x,-view.y);
    const tiles=this.terrain.prepare(view), visible=visibleWorld(view);
    for (const tile of tiles) c.drawImage(tile.image,tile.x,tile.y);
    this.water.draw(c,view,t,tiles,(...args)=>this.sprite(...args),cast?.target);
    const [lx,,rx,bottom]=jetty, jx=(lx+rx)*TILE/2,jy=(bottom+.48)*TILE;
    if (visible(jx,jy)) this.sprite('island-jetty',jx,jy,89,114);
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
          this.sprite('island-shore-crab',p.x+step,p.y,p.w,p.w,1,step<0);
        } else {
          const touch=p.kind==='grass'?brushBend(s.player,p,app.moving):0;
          this.windPlant(p,p.kind==='rock'?0:t,hidden?.61:overhead?.40:1,touch);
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
        this.sprite('island-signpost',x,y,35,44);
        if (Math.hypot(s.player.x-x,s.player.y-y)<185) {
          this.label(label,x,y-45,{size:15,background:'#41634b'});
        }
      }});
    }
    for (const [tx,ty] of [[110,231.7],[111.5,231.35],[113,231.4],[114.5,231.7],[116,232.05]]) {
      const [x,y]=scale([tx,ty]);
      if (visible(x,y)) queue.push({y,draw:()=>this.sprite('fence',x,y,50,30)});
    }
    for (const [tx,ty,id,w] of [
      [119.8,256.35,'island-reeds',40],[116.1,259.6,'island-reeds',65],[123.2,259.65,'island-reeds',58],
      [125.1,260.25,'island-reeds',61],[130.1,262.4,'island-reeds',54],[140.2,253.25,'island-market-display',60],
      [56.95,147.75,'island-reeds',58],[61.4,148,'island-reeds',63],[179,108.15,'island-reeds',59],
      [154.9,80,'island-reeds',50],[122.6,356.2,'island-driftwood',79],
    ]) {
      const [x,y]=scale([tx,ty]);
      if (visible(x,y) && regionAt(x,y)<=open) queue.push({y,draw:()=>{
        const swayed=t&&id==='island-reeds';
        if (swayed) this.windPlant({x,y,id,w,kind:'grass',phase:tx,flip:ty%1>.5},t);
        else this.sprite(id,x,y,w);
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
      } else if (m.type==='seeds') {
        if (!s.seedsGiven) queue.push({y,draw:()=>{
          this.sprite('island-seed-basket',x,y+8,45);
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
      else if (m.type==='discover') this.sprite(m.art??(m.id==='fallen-log'?'wood':'board'),x,y+7,m.id==='shore-lookout'?68:32);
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
      const handPose={plant:0,harvest:effect?.crop==='carrot'?1:null,eat:2,coin:3}[action]??null;
      const moving=app.moving&&!s.settings.reduced;
      if (!moving&&!s.settings.reduced&&action==='harvest'&&effect.crop==='wheat') {
        this.toolFarmer(x,y,facing,Math.min(3,Math.floor(progress*4)),progress,'island-wheat-harvest');
      } else if (!moving&&!s.settings.reduced&&handPose!==null&&progress>.16&&progress<.88) {
        this.toolFarmer(x,y,facing,handPose,progress,'island-hand-actions');
      } else if (moving || holdingTool===null || s.settings.reduced) {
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
    if (app.effect?.target?.type==='discover' && app.effect.until>s.age && t) {
      const {target,until}=app.effect, p=1-(until-s.age)/650;
      if (target.id==='flower-clearing') {
        this.sprite('bee',target.x+Math.sin(p*6.28)*29,target.y-17-p*37,18,18,1-p*.58);
      }
      for (let i=0;i<4;i++) {
        const r=4+p*16;
        oval(c,target.x+Math.sin(i*1.7)*r,target.y-Math.cos(i*1.3)*r-p*11,2+p,2,
          'rgba(255,236,152,'+(1-p)+')');
      }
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
    if (focus && !cast && !app.dialog.open) {
      const home=focus.type==='home'&&s.time<HOUR*14&&s.energy>0;
      if (!home) this.label(app.label(focus),focus.x,focus.y-46,{size:14});
    }
    c.restore();
    if (app.guide && !app.dialog.open && !cast) this.drawGuide(app.guide,s,view,t);
    this.lighting(s,view,t);
  }
  cabinFarmer(app,time) {
    if (!app.insideReady) return;
    const c=this.ctx, {width,height}=app.view;
    const elapsed=Math.max(0,time-app.cabinStarted);
    const exit=app.cabinExit?Math.min(1,Math.max(0,(time-app.cabinExit)/680)):0;
    const x=width*(.34+.5*exit), y=height*(.82-.07*exit);
    const tall=height*.245;
    this.shadow(x,y-3,tall*.59);
    if (exit) {
      const avatar=this.walkAvatar('east',look,exit*145);
      this.sprite('east',x,y,tall*.68,tall,1,false,avatar);
    } else {
      const image=this.art.get('island-cabin-wake');
      const col=app.s.settings.reduced?3:Math.min(3,Math.floor(elapsed/170));
      c.drawImage(image,col*160,0,160,160,x-tall*.56,y-tall*151/160,tall*1.12,tall);
    }
  }
  lighting(s,view,time) {
    const c=this.ctx, {width,height}=view;
    const hour=8+s.time/HOUR;
    const dusk=Math.max(0,Math.min(1,(hour-18)/4));
    if (dusk===0) {
      const light=.045+Math.max(0,1-s.time/(HOUR*4))*.05;
      const sunlight=c.createLinearGradient(0,0,width,height);
      sunlight.addColorStop(0,'rgba(255,224,162,'+light+')');
      sunlight.addColorStop(1,'#ffe9b800');
      c.fillStyle=sunlight;c.fillRect(0,0,width,height);
      return;
    }
    const night=c.createLinearGradient(0,0,width,height);
    night.addColorStop(0,'rgba(29,41,99,'+(dusk*.40)+')');
    night.addColorStop(.65,'rgba(56,47,114,'+(dusk*.34)+')');
    night.addColorStop(1,'rgba(40,56,103,'+(dusk*.42)+')');
    c.fillStyle=night;c.fillRect(0,0,width,height);
    const visible=visibleWorld(view);
    for (const id of ['cabin','mira-shop']) {
      const {x,y}=markerById[id];
      if (!visible(x,y)) continue;
      const px=x-view.x+24,py=y-view.y-64;
      const glow=c.createRadialGradient(px,py,2,px,py,102);
      glow.addColorStop(0,'rgba(255,207,119,'+(dusk*.44)+')');
      glow.addColorStop(1,'#ffe19a00');
      oval(c,px,py,102,102,glow);
    }
    if (!time) return;
    const seen=Math.floor(view.x/210), down=Math.floor(view.y/210);
    let count=0;
    for (let row=down;row<=down+Math.ceil(height/210);row++) {
      for (let col=seen;col<=seen+Math.ceil(width/210);col++) {
        const x=(col+.15+noise(col,row+81)*.7)*210, y=(row+.13+noise(col-34,row)*.74)*210;
        if (count>=7 || !visible(x,y,0) || regionAt(x,y)<0 || isWater(x/TILE,y/TILE) || noise(row+13,col)<.40) continue;
        const phase=noise(row,col)*6.28, strength=dusk*(.39+Math.sin(time/740+phase)*.26);
        const px=x-view.x+Math.cos(time/1200+phase)*15, py=y-view.y+Math.sin(time/1050+phase)*10;
        oval(c,px,py,7,7,'rgba(255,244,131,'+(strength*.14)+')');
        oval(c,px,py,2,2,'rgba(255,250,167,'+strength+')');
        count++;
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
  toolFarmer(x,y,facing,col,progress,id='island-tool-actions') {
    const c=this.ctx, sheet=this.art.get(id);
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
  windPlant(plant,time,alpha=1,touch=0) {
    const {id,x,y,w,kind,flip}=plant;
    const img=this.art.get(id);
    if (!img) return;
    if (!time) {
      this.sprite(id,x,y,w,Infinity,alpha,flip,img);
      return;
    }
    const c=this.ctx,h=w*img.height/img.width;
    const bend=breeze(time,plant,kind)+touch;
    const sign=flip?-1:1;
    c.save();c.translate(x,y);c.scale(sign,1);c.globalAlpha=alpha;
    if (kind==='tree') {
      // The lower third holds still. The crown bends continuously across three bands.
      const root=Math.floor(img.height*.64);
      const shift=row=>sign*bend*w*.105*Math.max(0,1-row/root)**1.75;
      const rows=[0,Math.floor(root*.36),Math.floor(root*.69),root,img.height];
      for (let i=0;i<rows.length-1;i++) {
        const a=rows[i],b=rows[i+1], top=a*h/img.height-h, size=(b-a)*h/img.height;
        c.save();c.translate(shift(a),top);c.transform(1,0,(shift(b)-shift(a))/size,1,0,0);
        const overlap=i<rows.length-2?.45:0;
        c.drawImage(img,0,a,img.width,b-a,-w/2,0,w,size+overlap);
        c.restore();
      }
    } else {
      const shear=kind==='grass'?.25:.105;
      c.transform(1,0,-sign*bend*shear*w/h,1,0,0);
      c.drawImage(img,-w/2,-h,w,h);
    }
    c.restore();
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
