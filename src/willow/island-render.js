import {Renderer} from './render.js?v=8a82cbeef176';
import {noise} from './scenery.js?v=8a82cbeef176';
import {farmerFrame,castRelease} from './island-farmer.js?v=8a82cbeef176';
import {TILE} from './content.js?v=8a82cbeef176';
import {buildings, markers, markerById, signs, jetty, isWater, regionAt, available, openRegion} from './island-map.js?v=8a82cbeef176';
import {IslandTerrain, paint, oval} from './island-terrain.js?v=8a82cbeef176';
import {breeze,brushBend} from './island-breeze.js?v=8a82cbeef176';
import {fishOffset} from './island-angling.js?v=8a82cbeef176';
import {IslandWater,waterBody} from './island-water.js?v=8a82cbeef176';
import {goods,phase,HOUR,activityVisible} from './island-state.js?v=8a82cbeef176';

const sceneArt=`island-room-cutaway island-farmer-walk island-farmer-vertical-walk island-farmer-vertical-idle
  island-farmer-field island-farmer-water island-farmer-fishing island-farmer-shears island-farmer-wheat
  island-farmer-hands island-cabin-wake island-cove-house island-cove-shop island-cove-boat
  island-cove-flowerbox island-tide-basket island-cove-chime island-cel-grass island-cel-leaves
  island-cel-oak island-cel-canopy island-cel-blossom island-cel-fern island-cel-willow island-cel-palm
  island-cel-seedheads island-cel-reeds island-cel-lilies island-cel-rocks island-cel-jetty
  island-cel-sign island-cel-fence island-cel-bridge island-cel-seed-basket island-cel-driftwood
  island-cel-bramble island-cel-mira island-cel-flowers island-cel-berry-bush island-cel-produce
  island-cel-can island-cel-rod island-cel-shears island-cel-bag island-cel-sprout`;
export const islandArt=[...new Set([...sceneArt.split(/\s+/),...Object.values(goods).map(item=>item.art)])];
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
      c.drawImage(this.art.get('island-room-cutaway'),0,0,w,h);
      const light=c.createRadialGradient(w*.48,h*.53,0,w*.48,h*.53,w*.37);
      light.addColorStop(0,'#fff2ad25');light.addColorStop(1,'#fff2ad00');
      c.fillStyle=light;c.fillRect(0,0,w,h);
      if (s.decor.flowerbox) this.sprite('island-cove-flowerbox',w*.355,h*.245,w*.079);
      if (s.decor.chime) this.sprite('island-cove-chime',w*.450,h*.175,w*.028);
      this.cabinFarmer(app,time);
      return;
    }
    c.fillStyle='#386db6';c.fillRect(0,0,w,h);
    c.save();c.translate(-view.x,-view.y);
    const tiles=this.terrain.prepare(view), visible=visibleWorld(view);
    for (const tile of tiles) c.drawImage(tile.image,tile.x,tile.y);
    this.water.draw(c,view,t,tiles,(...args)=>this.sprite(...args),cast?.target,s.sold);
    if (app.fishingAim && !cast && !app.dialog.open) {
      const [x,y]=app.fishingAim.point, pulse=t?(t%1250)/1250:.5;
      c.save();c.globalAlpha=.7-pulse*.28;c.strokeStyle='#e1fff0';c.lineWidth=2;
      c.beginPath();c.ellipse(x,y,10+pulse*14,5+pulse*7,0,0,Math.PI*2);c.stroke();c.restore();
    }
    const [lx,,rx,bottom]=jetty, jx=(lx+rx)*TILE/2,jy=(bottom+.48)*TILE;
    if (visible(jx,jy)) this.sprite('island-cel-jetty',jx,jy,89,114);
    const open=openRegion(s.flags);
    for (let i=open+1;i<this.terrain.regions.length;i++) {
      c.save();c.clip(this.terrain.land);paint(c,this.terrain.regions[i],'#245269a1');c.restore();
    }
    const queue=[];
    for (const tile of tiles) for (const p of tile.plants) if (visible(p.x,p.y,Math.max(100,p.w*1.4))) {
      const hidden=p.region>open;
      if (hidden && !['tree','understory'].includes(p.kind)) continue;
      if (p.kind==='tree') oval(c,p.x+6,p.y+2,p.w*.34,p.w*.09,'#35563838');
      queue.push({y:p.y,draw:()=>{
        const canopy=p.kind==='tree'||p.kind==='understory';
        const overhead=canopy&&Math.abs(s.player.x-p.x)<p.w*.53&&s.player.y<p.y&&s.player.y>p.y-p.w*1.2;
        if (p.kind==='crab') {
          const step=t?Math.sin(t/980+p.phase)*11:0;
          this.sprite(goods.shorecrab.art,p.x+step,p.y,p.w,p.w,1,step<0);
        } else {
          const touch=['grass','meadow'].includes(p.kind)?brushBend(s.player,p,app.moving):0;
          this.windPlant(p,p.kind==='rock'?0:t,hidden?.61:overhead?.32:1,touch);
        }
      }});
    }
    for (const {art,rect:[a,b,d,e],width} of buildings) {
      const x=(a+d)*TILE/2,y=e*TILE;
      if (!visible(x,y,width)) continue;
      queue.push({y,draw:()=>{
        this.shadow(x,y,width);
        this.sprite('island-cove-'+art,x,y,width);
        if (art==='shop') this.label('Mira’s shop',x,y-width-11,{size:13,background:'#3b6664'});
      }});
    }
    for (const {tile,label} of signs) {
      const [x,y]=scale(tile.map(n=>n+.5));
      if (!visible(x,y) || regionAt(x,y)>open) continue;
      queue.push({y,draw:()=>{
        this.sprite('island-cel-sign',x,y,35,44);
        if (Math.hypot(s.player.x-x,s.player.y-y)<185) {
          this.label(label,x,y-45,{size:15,background:'#41634b'});
        }
      }});
    }
    for (const [tx,ty] of [[110,231.7],[111.5,231.35],[113,231.4],[114.5,231.7],[116,232.05]]) {
      const [x,y]=scale([tx,ty]);
      if (visible(x,y)) queue.push({y,draw:()=>this.sprite('island-cel-fence',x,y,50,30)});
    }
    for (const [tx,ty,id,w] of [
      [119.8,256.35,'island-cel-reeds',40],[116.1,259.6,'island-cel-reeds',65],[123.2,259.65,'island-cel-reeds',58],
      [125.1,260.25,'island-cel-reeds',61],[130.1,262.4,'island-cel-reeds',54],[140.2,253.25,'island-cel-produce',60],
      [56.95,147.75,'island-cel-reeds',58],[61.4,148,'island-cel-reeds',63],[179,108.15,'island-cel-reeds',59],
      [154.9,80,'island-cel-reeds',50],[122.6,356.2,'island-cel-driftwood',79],
      [114,355.5,'island-cel-rocks',52],[125,362,'island-cel-fern',55],[113.7,354.8,'island-cel-fern',42],
    ]) {
      const [x,y]=scale([tx,ty]);
      if (visible(x,y) && regionAt(x,y)<=open) queue.push({y,draw:()=>{
        const swayed=t&&id==='island-cel-reeds';
        if (swayed) this.windPlant({x,y,id,w,kind:'grass',phase:tx,flip:ty%1>.5},t);
        else this.sprite(id,x,y,w);
      }});
    }
    for (const [id,tx,ty,w] of [['flowerbox',96.2,249.5,56],['chime',95.7,247.6,29]]) {
      const [x,y]=scale([tx,ty]);
      if (s.decor[id]&&visible(x,y)) queue.push({y:y+95,draw:()=>this.sprite('island-cove-'+id,x,y,w)});
    }
    for (const m of markers) if (activityVisible(s,m)&&available(m,s.flags)&&visible(m.x,m.y)) {
      const {x,y}=m;
      if (m.type==='plot') {
        const p=phase(s,m.id), bed=s.beds[m.id];
        const wet=p==='growing'||p==='ready';
        oval(c,x,y+6,26,14,'#826147');
        oval(c,x,y+4,24,12,wet?'#816056':'#bd8756');
        for (let row=-1;row<=1;row++) oval(c,x,y+3+row*5,16-Math.abs(row)*3,1.1,wet?'#a07e6d':'#dca373');
        if (bed) queue.push({y,draw:()=>{
          const progress=(s.age-bed.start)/(bed.ready-bed.start), stage=progress>.7?2:progress>.35?1:0;
          const crop=goods[bed.crop].art??bed.crop;
          this.sprite(p==='dry'?'seed':p==='ready'||goods[bed.crop].art?crop:crop+stage,x,y+7,38,40);
          if (p==='dry') this.sprite('island-cel-can',x+15,y-16,15);
          if (p==='ready') oval(c,x+12,y-20,3,3,'#fff3a8');
        }});
        else if (m.crop && !s.harvested) this.sprite(goods[m.crop].art??m.crop,x,y+2,18,18,.55);
      } else if (m.type==='seeds') {
        if (!s.seedsGiven) queue.push({y,draw:()=>{
          this.sprite('island-cel-seed-basket',x,y+8,45);
        }});
      } else if (m.type==='shop') queue.push({y,draw:()=>this.sprite('island-cel-mira',x,y+4,37,49)});
      else if (m.type==='berry') queue.push({y,draw:()=>{
        this.sprite('island-cel-berry-bush',x,y+9,43);
        if ((s.berries[m.id]??0)<=s.age) this.sprite(goods.berry.art,x+5,y-4,16);
      }});
      else if (m.type==='fish') queue.push({y,draw:()=>{
        this.sprite(s.buckets[m.id]?'island-cel-bag':'island-cel-rod',x+19,y-3,26,33);
        if (!s.buckets[m.id] && ['pond-fish','cove-fish','lily-fish'].includes(m.id)) this.label(m.name,x,y+24,{size:12,background:'#527c72'});
        if (s.buckets[m.id]) this.sprite(goods[s.buckets[m.id]].art??s.buckets[m.id],x+18,y-22,17);
      }});
      else if (m.type==='basket') queue.push({y,draw:()=>{
        this.sprite('island-tide-basket',x,y+5,43);
        if (s.basket!==null && s.basket<=s.age) this.sprite(goods.sandfish.art,x,y-21,24);
        else if (s.basket!==null) oval(c,x,y-17,3,3,'#f8e4a0');
      }});
      else if (m.type==='boat') queue.push({y,draw:()=>{
        const drift=t?Math.sin(t/850)*2.2:0;
        this.sprite('island-cove-boat',x-26,y+29+drift,86);
      }});
      else if (m.type==='clear') queue.push({y,draw:()=>{
        this.sprite('island-cel-bramble',x,y+7,53);
        this.sprite('island-cel-bramble',x+22,y+2,28,30,1,true);
      }});
      else if (m.type==='discover') this.sprite(m.art??(m.id==='fallen-log'?'island-cel-driftwood':'island-cove-chime'),x,y+7,m.id==='shore-lookout'?68:32);
    }
    if (focus && !cast) {
      c.strokeStyle='#fff4b8';c.lineWidth=2.5;
      c.beginPath();c.ellipse(focus.x,focus.y+7,22,12,0,0,Math.PI*2);c.stroke();
    }
    const {x,y,facing}=s.player;
    queue.push({y,draw:()=>{
      this.shadow(x,y,36);
      const pose=farmerFrame({facing,moving:app.moving,distance:app.distance,age:s.age,time:t,
        cast,effect:app.effect,reduced:s.settings.reduced});
      this.drawFarmer(x,y,pose);
    }});
    queue.sort((a,b)=>a.y-b.y).forEach(entry=>entry.draw());
    if (app.effect && s.age<app.effect.until && app.effect.target && !['confirm','quest'].includes(app.effect.effect)) {
      if (app.effect.effect==='water') this.pour(app.effect,s,t);
      else this.feedback({target:app.effect.target,until:app.effect.until,kind:app.effect.effect},s.age,s.settings.reduced);
    }
    if (app.effect?.target?.type==='discover' && app.effect.until>s.age && t) {
      const {target,until}=app.effect, p=1-(until-s.age)/(app.effect.duration??650);
      if (target.id==='flower-clearing') {
        const bx=target.x+Math.sin(p*6.28)*29, by=target.y-17-p*37;
        oval(c,bx-2,by-3,3,2,'#eff7f0');oval(c,bx+2,by-3,3,2,'#eff7f0');
        oval(c,bx,by,4,2.7,'#ffcf68');oval(c,bx+1,by,1.4,2.6,'#624c41');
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
      const k=s.settings.reduced?1:1-(reward.until-s.age)/reward.duration;
      const [x,y]=reward.origin??[reward.target.x,reward.target.y];
      const progress=1-Math.pow(1-k,2);
      this.sprite(goods[reward.item].art??reward.item,x+(s.player.x-x)*progress,
        y+(s.player.y-y)*progress-37-Math.sin(Math.PI*progress)*60,37);
    }
    if (reward?.crop && reward.target && t && reward.until>s.age && reward.crop!=='wheat') {
      const progress=1-(reward.until-s.age)/reward.duration;
      if (progress>.33) {
        const k=(progress-.33)/.67;
        const target=reward.target;
        this.sprite(goods[reward.crop].art??reward.crop,target.x+(s.player.x-target.x)*k,
          target.y+(s.player.y-target.y)*k-37*Math.sin(k*Math.PI),22,25,Math.min(1,(1-k)*5));
      }
    }
    if (s.time<HOUR*12) this.dayAir(view,t,s.time);
    const showingAction=app.effect?.target?.id===focus?.id&&app.effect?.until>s.age;
    if (focus && !cast && !app.dialog.open && !showingAction) {
      const home=focus.type==='home'&&s.time<HOUR*14&&s.energy>0;
      if (!home) this.label(focus.type==='boat'?'Boat':app.label(focus),focus.x,focus.y-46,{size:14});
    }
    c.restore();
    if (app.guide && !app.dialog.open && !cast) this.drawGuide(app.guide,s,view,t);
    this.lighting(s,view,t);
  }
  cabinFarmer(app,time) {
    if (!app.insideReady) return;
    const c=this.ctx, {width,height}=app.view;
    const elapsed=Math.max(0,time-app.cabinStarted);
    const exit=app.cabinExit?Math.min(1,Math.max(0,(time-app.cabinExit)/1420)):0;
    const cross=Math.min(1,exit/.43), down=Math.max(0,(exit-.43)/.57);
    const x=width*(.30+.195*cross), y=height*(.49+.405*down);
    const tall=height*.15;
    this.shadow(x,y-3,tall*.63);
    if (exit) {
      const pose=farmerFrame({facing:cross<1?'east':'south',moving:true,distance:exit*270});
      this.drawFarmer(x,y,pose,tall/132);
    } else {
      const image=this.art.get('island-cabin-wake');
      const col=app.s.settings.reduced?3:Math.min(3,Math.floor(elapsed/170));
      c.drawImage(image,col*160,0,160,160,x-tall*.56,y-tall*151/160,tall*1.12,tall);
    }
  }
  dayAir(view,time,age) {
    const c=this.ctx, width=view.width, height=view.height, visible=visibleWorld(view);
    const glow=[[83,249],[96,239],[115,234],[121,255],[144,250],[193,168],[180,107],[387,137]];
    const warmth=1-Math.min(.67,age/(HOUR*19));
    for (const [tx,ty] of glow) {
      const x=tx*TILE,y=ty*TILE;
      if (!visible(x,y,240)) continue;
      const shift=time?Math.sin(time/3400+tx)*23:0;
      const glint=c.createRadialGradient(x+shift,y,6,x+shift,y,170);
      glint.addColorStop(0,'rgba(255,242,174,'+(.19*warmth)+')');
      glint.addColorStop(.55,'rgba(246,249,186,'+(.09*warmth)+')');
      glint.addColorStop(1,'#ddffd900');
      oval(c,x+shift,y,170,115,glint,.28);
      const startX=x-180+shift,startY=y-272;
      const beam=c.createLinearGradient(startX,startY,x+125,y+128);
      beam.addColorStop(0,'#fff0ae00');beam.addColorStop(.48,'rgba(255,248,190,'+(.086*warmth)+')');beam.addColorStop(1,'#fff0ae00');
      c.fillStyle=beam;c.beginPath();
      c.moveTo(startX-35,startY);c.lineTo(startX-4,startY);
      c.lineTo(x+124,y+127);c.lineTo(x+29,y+111);c.closePath();c.fill();
    }
    if (!time) return;
    // World-space pollen, so drifting motes don't stick to the camera.
    const step=145, left=Math.floor(view.x/step),top=Math.floor(view.y/step);
    let dots=0;
    for (let row=top;row<top+Math.ceil(height/step)+1;row++) for (let col=left;col<left+Math.ceil(width/step)+1;col++) {
      if (dots>=16||noise(row,col+5)<.56) continue;
      const phase=noise(col+8,row)*6.28;
      const x=(col+.2+noise(row-8,col)*.62)*step+Math.sin(time/1300+phase)*18;
      const y=(row+.16+noise(col,row-3)*.62)*step+Math.cos(time/1650+phase)*13;
      if (!visible(x,y,0)||regionAt(x,y)<0||isWater(x/TILE,y/TILE)) continue;
      const shine=.23+Math.sin(time/870+phase)*.19;
      oval(c,x,y,4.4,4.4,'rgba(255,247,177,'+(shine*.42)+')');
      oval(c,x,y,1.45,1.45,'rgba(255,253,208,'+shine+')');
      dots++;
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
    night.addColorStop(0,'rgba(39,46,103,'+(dusk*.40)+')');
    night.addColorStop(.65,'rgba(86,53,129,'+(dusk*.34)+')');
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
  drawFarmer(x,y,pose,scale=.52) {
    const {id,col,row,flip,stretch,shift}=pose;
    const c=this.ctx, sprite=this.art.get(id);
    c.save();
    c.translate(x,y);c.scale(flip?-scale:scale,scale*stretch);
    c.drawImage(sprite,col*160,row*160,160,160,-76+shift,-150,160,160);
    c.restore();
  }
  pour(effect,s,time) {
    if (!time) return;
    const c=this.ctx, p=1-(effect.until-s.age)/effect.duration;
    if (p<.24||p>.85) return;
    const {player}=s, {target}=effect, sign=player.facing.endsWith('west')?-1:1;
    const sx=player.x+sign*31, sy=player.y-17;
    for (let i=0;i<7;i++) {
      const k=(p*3.6+i/7)%1;
      const x=sx+(target.x-sx)*k+Math.sin(i*4.7)*k*6;
      const y=sy+(target.y+8-sy)*k*k;
      c.fillStyle='rgba(211,249,250,'+(.35+(1-k)*.55)+')';
      c.beginPath();c.ellipse(x,y,1.4,2.8,sign*.26,0,Math.PI*2);c.fill();
    }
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
    if (kind==='tree'||kind==='meadow') {
      // Leave the trunk or grass roots planted and bend the upper parts continuously.
      const root=Math.floor(img.height*(kind==='tree'?.64:.92));
      const amount=kind==='tree'?.105:.35;
      const shift=row=>sign*bend*w*amount*Math.max(0,1-row/root)**1.75;
      const rows=[0,Math.floor(root*.36),Math.floor(root*.69),root,img.height];
      for (let i=0;i<rows.length-1;i++) {
        const a=rows[i],b=rows[i+1], top=a*h/img.height-h, size=(b-a)*h/img.height;
        c.save();c.translate(shift(a),top);c.transform(1,0,(shift(b)-shift(a))/size,1,0,0);
        const overlap=i<rows.length-2?.45:0;
        c.drawImage(img,0,a,img.width,b-a,-w/2,0,w,size+overlap);
        c.restore();
      }
    } else {
      const shear=kind==='grass'?.25:kind==='understory'?.17:.105;
      c.transform(1,0,-sign*bend*shear*w/h,1,0,0);
      c.drawImage(img,-w/2,-h,w,h);
    }
    c.restore();
  }
  drawCast(cast,s,t) {
    const c=this.ctx, [endX,endY]=cast.point;
    const dir=s.player.facing.endsWith('west')?-1:1;
    const elapsed=s.age-cast.started;
    if (t&&elapsed<castRelease) return;
    const launch=t&&elapsed<castRelease+190;
    const startX=s.player.x+dir*(launch?44:41), startY=s.player.y-(launch?48:39);
    const flight=t?Math.min(1,(elapsed-castRelease)/280):1;
    const x=startX+(endX-startX)*flight;
    const y=startY+(endY-startY)*flight-Math.sin(Math.PI*flight)*43;
    const bite=s.age>=cast.bite, fight=cast.fight;
    const bob=t&&flight===1?Math.sin(t/170)*(bite?4:1.6):0;
    const [offsetX,offsetY]=t?fishOffset(cast,s.age):[0,0];
    const pull=fight?fight.progress*.77:0;
    const floatX=x+(s.player.x-x)*pull, floatY=y+(s.player.y-y)*pull+bob;
    const swimmerX=floatX+offsetX, swimmerY=floatY+offsetY;
    const body=waterBody(endX,endY);
    c.strokeStyle=fight?.tension>.68?'#ffbc91':'#fff7e6';c.lineWidth=1.8;c.beginPath();
    c.moveTo(startX,startY);
    c.quadraticCurveTo((startX+floatX)/2,Math.min(floatY,startY)-(fight?7:27),floatX,floatY);c.stroke();
    if (flight<1) {
      oval(c,floatX,floatY,4,5,'#ffb982');
      return;
    }
    if (cast.bite-s.age<1560 && waterBody(swimmerX,swimmerY)===body) {
      this.sprite(goods[cast.item].art,swimmerX,swimmerY+9,fight?37:31,24,fight?.94:.56,offsetX<0);
    }
    oval(c,floatX,floatY,5,6,bite?'#fff1a1':cast.depth==='deep'?'#d7afff':'#f07b54');
    if (bite||cast.nudge) {
      const ripple=t?(t%780)/780:.35;
      c.save();c.globalAlpha=1-ripple;c.strokeStyle=fight?.tugging?'#eac0ff':'#c4fffa';
      for (const [rx,ry] of [[8,4],[13,6]]) {
        c.beginPath();c.ellipse(floatX,floatY,rx+ripple*15,ry+ripple*5,0,0,Math.PI*2);c.stroke();
      }
      c.restore();
    }
    if (fight?.tugging) this.label('Let it swim',floatX,floatY-27,{size:14,background:'#5f4b8b'});
    else if (bite&&!fight) this.label('A bite!',floatX,floatY-27,{size:14,background:'#176368'});
  }
}
