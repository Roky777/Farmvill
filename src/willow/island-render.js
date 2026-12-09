import {Renderer} from './render.js?v=e8ea2ee6b74e';
import {noise} from './scenery.js?v=e8ea2ee6b74e';
import {farmerFrame,castRelease,farmerScale,farmerPoint,toolTip,toolContact} from './island-farmer.js?v=e8ea2ee6b74e';
import {TILE} from './content.js?v=e8ea2ee6b74e';
import {buildings, markers, markerById, signs, jetty, isWater, regionAt, regions, available, openRegion,fishingWaterBody,fieldSites,treeKey,
  farmCell,visibleFarmCells,farmTile,farmGround,farmStep,tutorialFarmId} from './island-map.js?v=e8ea2ee6b74e';
import {IslandTerrain, isFarmCover, paint, oval,steppingStones,meadowArt} from './island-terrain.js?v=e8ea2ee6b74e';
import {breeze,brushBend} from './island-breeze.js?v=e8ea2ee6b74e';
import {islandWeather} from './island-weather.js?v=e8ea2ee6b74e';
import {slopeLight} from './island-biomes.js?v=e8ea2ee6b74e';
import {fishOffset,wetReelPoint,movingSchool} from './island-angling.js?v=e8ea2ee6b74e';
import {baitRecipes,expeditionArt,offshore} from './island-expedition.js?v=e8ea2ee6b74e';
import {tractorArt,tractorPose,wheelTurn} from './island-tractor.js?v=e8ea2ee6b74e';
import {cabinView,cabinCamera,cabinStart,cabinPillow,wakeDuration,cabinFarmerScale,closeFixture,inCabin} from './island-cabin.js?v=e8ea2ee6b74e';
import {IslandWater} from './island-water.js?v=e8ea2ee6b74e';
import {goods,phase,HOUR,activityVisible,farmLesson,needsGrassClear} from './island-state.js?v=e8ea2ee6b74e';

const sceneArt=`island-room-morning island-farmer-sleeping island-farmer-bedside island-cabin-wake
  island-farmer-walk island-farmer-vertical-walk island-farmer-vertical-idle
  island-farmer-field island-farmer-garden-tools island-farmer-fishing island-farmer-shears island-farmer-wheat
  island-farmer-hands island-cove-house island-cove-shop island-cove-boat
  island-cove-flowerbox island-tide-basket island-cove-chime island-cel-grass island-cel-leaves
  island-cel-oak island-cel-canopy island-cel-blossom island-cel-fern island-cel-willow island-cel-palm
  island-cel-seedheads island-cel-reeds island-cel-lilies island-cel-rocks island-cel-jetty
  island-cel-sign island-cel-fence island-cel-bridge island-cel-seed-basket island-cel-driftwood
  island-cel-bramble island-cel-mira island-cel-flowers island-cel-berry-bush island-cel-produce
  island-cel-can island-cel-rod island-cel-bag island-cel-sprout island-tilled-bed-dry island-tilled-bed-wet
  island-ui-button-honey island-ui-button-shell island-ui-folded-map island-ui-lilac island-ui-coins
  island-tool-axe island-tool-hoe island-cel-shears island-tree-stump island-wood-stack island-wind-leaf island-wind-grass island-mint-grass island-dune-grass island-shore-shells island-fish-sign`;
export const islandArt=[...new Set([...sceneArt.split(/\s+/),...tractorArt,...tractorArt.map(id=>id.replace('tractor-','tractor-rider-')),...expeditionArt,...steppingStones,...meadowArt,...Object.values(goods).map(item=>item.art)])];
const carryArt={
  seed:[31,.416,.49],can:[43,.46,.17,true],rod:[54,.18,.84],axe:[65,.20,.78,false,'island-tool-axe'],
  hoe:[65,.26,.70,false,'island-tool-hoe'],
  shears:[39,.31,.70,false,'island-cel-shears'],
};
const scale=point=>point.map(n=>n*TILE);
const regionBounds=regions.map(({shape})=>{
  const xs=shape.map(([x])=>x*TILE), ys=shape.map(([,y])=>y*TILE);
  return [Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)];
});
function visibleWorld(view) {
  return (x,y,pad=80)=>x>=view.x-pad&&x<=view.x+view.width+pad&&y>=view.y-pad&&y<=view.y+view.height+pad;
}
export class IslandRenderer extends Renderer {
  constructor(canvas,art) {
    super(canvas,art);
    this.terrain=new IslandTerrain(art);
    this.water=new IslandWater(this.terrain);
    this.meadowTints=new Map();
  }
  drawIsland(app,time) {
    const {ctx:c}=this, {s,view,focus,cast}=app;
    const t=s.settings.reduced?0:time;
    const camera=inCabin(s)?cabinCamera(view):view;
    const {width:w,height:h}=camera;
    c.setTransform(this.canvas.width/w,0,0,this.canvas.height/h,0,0);
    c.clearRect(0,0,w,h);
    if (inCabin(s)) {
      c.save();
      c.translate(-camera.x,-camera.y);
      this.drawCabin(app,t,camera);
      c.restore();
      return;
    }
    c.fillStyle='#386db6';c.fillRect(0,0,w,h);
    c.save();c.translate(-view.x,-view.y);
    const tiles=this.terrain.prepare(view), visible=visibleWorld(view);
    // Align shared tile edges to the same physical pixels at fractional zoom.
    const sx=this.canvas.width/w, sy=this.canvas.height/h;
    for (const tile of tiles) {
      if (tile.x>view.x+w||tile.x+tile.image.width<view.x||
          tile.y>view.y+h||tile.y+tile.image.height<view.y) continue;
      const x=view.x+Math.round((tile.x-view.x)*sx)/sx;
      const y=view.y+Math.round((tile.y-view.y)*sy)/sy;
      const right=view.x+Math.round((tile.x+tile.image.width-view.x)*sx)/sx;
      const bottom=view.y+Math.round((tile.y+tile.image.height-view.y)*sy)/sy;
      c.drawImage(tile.image,x,y,right-x,bottom-y);
    }
    this.water.draw(c,view,t,tiles,(...args)=>this.sprite(...args),cast?.target,s.sold);
    if (s.afloat) this.drawMoonwater(view,t);
    if (app.parkedCast) this.drawParkedRod(app.parkedCast,s,t);
    this.drawSchools(s,view,t);
    if (app.fishingAim && !cast && !app.dialog.open) {
      const [x,y]=app.fishingAim.point, pulse=t?(t%1250)/1250:.5;
      const body=fishingWaterBody(x,y);
      if (body!==null) {
        c.save();this.water.clipFishingSurface(c,body);
        c.globalAlpha=.7-pulse*.28;c.strokeStyle='#e1fff0';c.lineWidth=2;
        c.beginPath();c.ellipse(x,y,10+pulse*14,5+pulse*7,0,0,Math.PI*2);c.stroke();c.restore();
      }
    }
    const [lx,,rx,bottom]=jetty, jx=(lx+rx)*TILE/2,jy=(bottom+.48)*TILE;
    if (visible(jx,jy)) this.sprite('island-cel-jetty',jx,jy,89,114);
    const open=openRegion(s.flags);
    const weather=islandWeather(s.day,s.time);
    for (let i=open+1;i<this.terrain.regions.length;i++) {
      const [left,top,right,bottom]=regionBounds[i];
      if (left>view.x+w||right<view.x||top>view.y+h||bottom<view.y) continue;
      c.save();c.clip(this.terrain.land);paint(c,this.terrain.regions[i],'#245269a1');c.restore();
    }
    const queue=[];
    const effect=app.effect;
    const actionAge=effect?(s.age-(effect.until-effect.duration))/effect.duration:1;
    const stillCutting=effect?.effect==='clear'&&!effect.interrupted&&!s.settings.reduced&&actionAge<toolContact(effect);
    for (const tile of tiles) for (const p of tile.plants) if (visible(p.x,p.y,Math.max(100,p.w*1.4))) {
      const hidden=p.region>open;
      if (hidden && !['tree','understory'].includes(p.kind)) continue;
      if (p.field&&s.fields[p.field]&&!(stillCutting&&effect.target?.id===p.field)) continue;
      const isTree=p.kind==='tree', key=isTree?treeKey(p):null;
      if ((isTree||p.kind==='rock')&&s.groundCleared[treeKey(p)]) continue;
      const farm=farmTile(p.x,p.y);
      if (farm&&s.farm[farm.id]&&(isFarmCover(p)||isTree&&s.treeCuts[key]===3&&s.farm[farm.id]==='tilled')) continue;
      const chopped=isTree&&s.treeCuts[key]===3;
      const chopping=app.effect?.effect==='chop'&&app.effect.target?.key===key&&s.age<app.effect.until;
      const progress=chopping?1-(app.effect.until-s.age)/app.effect.duration:1;
      if (chopped&&(!chopping||!t)) {
        queue.push({y:p.y,draw:()=>this.sprite('island-tree-stump',p.x,p.y+3,Math.min(54,p.w*.44))});
        continue;
      }
      if (isTree) oval(c,p.x+6,p.y+2,p.w*.34,p.w*.09,'#35563838');
      queue.push({y:p.y,draw:()=>{
        const canopy=p.kind==='tree'||p.kind==='understory'||p.kind==='tall-grass';
        const overhead=canopy&&Math.abs(s.player.x-p.x)<p.w*.53&&s.player.y<p.y&&s.player.y>p.y-p.w*1.2;
        if (p.kind==='crab') {
          const step=t?Math.sin(t/980+p.phase)*11:0;
          this.sprite(goods.shorecrab.art,p.x+step,p.y,p.w,p.w,1,step<0);
        } else {
          const touch=['grass','meadow','tall-grass'].includes(p.kind)?brushBend(s.player,p,app.moving):0;
          if (chopped && progress>.56) {
            const fall=Math.min(1,(progress-.56)/.44);
            this.sprite('island-tree-stump',p.x,p.y+3,Math.min(54,p.w*.44));
            c.save();c.translate(p.x,p.y);c.rotate(fall*1.16);
            this.sprite(p.id,0,0,p.w,Infinity,1-fall,p.flip);
            c.restore();
          } else this.windPlant(p,['rock','shell'].includes(p.kind)?0:t,hidden?.61:overhead?.32:1,
            touch+(chopping?Math.sin(progress*36)*.9:0),weather.gust);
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
    for (const [tx,ty,id,w] of [
      [119.8,256.35,'island-cel-reeds',40],[116.1,259.6,'island-cel-reeds',65],[123.2,259.65,'island-cel-reeds',58],
      [125.1,260.25,'island-cel-reeds',61],[130.1,262.4,'island-cel-reeds',54],[140.2,253.25,'island-cel-produce',60],
      [56.95,147.75,'island-cel-reeds',58],[61.4,148,'island-cel-reeds',63],[179,108.15,'island-cel-reeds',59],
      [154.9,80,'island-cel-reeds',50],[122.6,356.2,'island-cel-driftwood',79],
      [474.2,332.4,'island-fish-sign',50],[114,355.5,'island-cel-rocks',52],[125,362,'island-cel-fern',55],[113.7,354.8,'island-cel-fern',42],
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
    const customBeds=[], grid=[];
    const grassLesson=farmLesson(s)==='grass', showGrid=!s.tractor.riding&&!s.afloat;
    const showCuts=showGrid&&(app.activeTool==='shears'||grassLesson);
    for (const cell of visibleFarmCells(view,65)) {
      const {x,y,id}=cell;
      if (!visible(x,y,65) || !farmGround(cell,s.flags)) continue;
      const drawTuft=cell.wild||cell===app.hoeTarget;
      const hasCover=!s.farm[id]&&(drawTuft||showCuts)&&this.terrain.hasFarmCover(cell);
      const cuttable=needsGrassClear(s,cell,hasCover);
      if (showGrid&&app.activeTool==='hoe'||showCuts&&cuttable) grid.push(cell);
      if (s.farm[id]==='tilled') customBeds.push(cell);
      if (cuttable&&!hasCover&&drawTuft) {
        const grass={x,y:y+12,w:id===tutorialFarmId?55:35,id:'island-wind-grass',kind:'meadow',phase:x*.03,flip:x%3===0};
        queue.push({y:y+12,draw:()=>this.windPlant(grass,t,1,0,weather.gust)});
      }
    }
    for (const m of [...markers,...customBeds]) if (activityVisible(s,m)&&visible(m.x,m.y)&&
        (available(m,s.flags)||stillCutting&&m===effect.target)) {
      const {x,y}=m;
      if (m.type==='plot') {
        const wild=fieldSites[m.id]&&(!s.fields[m.id]||stillCutting&&effect.target?.id===m.id);
        if (wild) {
          for (const [dx,dy,w,id] of [[-22,16,47,'island-wind-grass'],[17,5,55,'island-cel-seedheads'],[11,23,38,'island-mint-grass']]) {
            const grass={x:x+dx,y:y+dy,w,id,kind:'meadow',phase:dx,flip:dx<0};
            queue.push({y:grass.y,draw:()=>this.windPlant(grass,t,1,0,weather.gust)});
          }
          continue;
        }
        const p=phase(s,m.id), bed=s.beds[m.id];
        const wet=s.wetSoil[m.id]||p==='growing'||p==='ready';
        const custom=m.id.startsWith('farm:');
        const width=custom?60:fieldSites[m.id]?79:70;
        oval(c,x,y+10,width*.51,13,'#49633b28');
        this.sprite(wet?'island-tilled-bed-wet':'island-tilled-bed-dry',x,y+20,width);
        if (!custom) this.sprite('island-cel-flowers',x+width*.47,y+17,15);
        if (bed) queue.push({y,draw:()=>{
          const progress=(s.age-bed.start)/(bed.ready-bed.start), stage=progress>.7?2:progress>.35?1:0;
          const crop=goods[bed.crop].art??bed.crop;
          const young=p==='growing'&&stage<2;
          this.sprite(p==='dry'?'island-cel-seed':young?'island-cel-sprout':crop,x,y+7,
            p==='dry'?18:young?21+stage*7:38,40);
          if (p==='ready') oval(c,x+12,y-20,3,3,'#fff3a8');
        }});
        else if (!custom && !fieldSites[m.id] && m.crop && !s.harvested) this.sprite(goods[m.crop].art??m.crop,x,y+2,18,18,.55);
      } else if (m.type==='seeds') {
        if (!s.seedsGiven) queue.push({y,draw:()=>{
          this.sprite('island-cel-seed-basket',x,y+8,45);
        }});
      } else if (m.type==='shop') queue.push({y,draw:()=>this.sprite('island-cel-mira',x,y+4,37,49)});
      else if (m.type==='workshop') queue.push({y,draw:()=>{
        this.sprite('island-expedition-bench',x-32,y+5,91,77);
        this.sprite('island-expedition-nori',x+7,y+7,41,51);
        this.label('Nori’s dock',x-23,y-75,{size:14,background:'#27576a'});
      }});
      else if (m.type==='berry') queue.push({y,draw:()=>{
        this.sprite('island-cel-berry-bush',x,y+9,43);
        if ((s.berries[m.id]??0)<=s.age) this.sprite(goods.berry.art,x+5,y-4,16);
      }});
      else if (m.type==='fish' && m.id!==cast?.target && m.id!==app.parkedCast?.target) queue.push({y,draw:()=>{
        this.sprite(s.buckets[m.id]?'island-cel-bag':'island-cel-rod',x+19,y-3,26,33);
        if (!s.buckets[m.id] && ['pond-fish','cove-fish','lily-fish'].includes(m.id)) this.label(m.name,x,y+24,{size:12,background:'#527c72'});
        if (s.buckets[m.id]) this.sprite(goods[s.buckets[m.id]].art??s.buckets[m.id],x+18,y-22,17);
      }});
      else if (m.type==='shell') queue.push({y,draw:()=>{
        this.sprite('island-shore-shells',x,y+5,33);
        if (t) oval(c,x+4,y-7-Math.sin(t/470)*4,2,2,'#fff0ce');
      }});
      else if (m.type==='basket') queue.push({y,draw:()=>{
        this.sprite('island-tide-basket',x,y+5,43);
        if (s.basket!==null && s.basket<=s.age) this.sprite(goods.sandfish.art,x,y-21,24);
        else if (s.basket!==null) oval(c,x,y-17,3,3,'#f8e4a0');
      }});
      else if (m.type==='boat') queue.push({y,draw:()=>{
        const drift=t?Math.sin(t/850)*2.2:0;
        this.sprite('island-cove-boat',x-26,y+29+drift,86);
        if (s.gear.pennant) this.sprite('island-expedition-pennant',x-48,y+2+drift,19,27);
      }});
      else if (m.type==='clear') queue.push({y,draw:()=>{
        this.sprite('island-cel-bramble',x,y+7,53);
        this.sprite('island-cel-bramble',x+22,y+2,28,30,1,true);
      }});
      else if (m.type==='discover') this.sprite(m.art??(m.id==='fallen-log'?'island-cel-driftwood':'island-cove-chime'),x,y+7,m.id==='shore-lookout'?68:32);
    }
    if (grid.length) {
      for (const cell of grid) {
        const picked=cell===app.hoeTarget;
        const blocked=picked&&['tree','tractor','bed'].includes(this.terrain.farmObstruction(cell,s)?.kind);
        const x=cell.x-farmStep.x/2,y=cell.y-farmStep.y/2;
        c.beginPath();c.roundRect(x+2,y+2,farmStep.x-4,farmStep.y-4,5);
        if (picked) {c.fillStyle=blocked?'#c163473e':'#ffd87645';c.fill();}
        c.strokeStyle=picked?blocked?'#e28a5c':'#ffe294':'#ffffde66';c.lineWidth=picked?2.7:1;
        c.stroke();
      }
    }
    if (focus && focus.type!=='hoe' && !cast) {
      c.strokeStyle='#fff4b8';c.lineWidth=2.5;
      c.beginPath();c.ellipse(focus.x,focus.y+7,22,12,0,0,Math.PI*2);c.stroke();
    }
    for (const key of Object.keys(s.logDrops)) {
      const [x,y]=key.split(',').map(Number);
      if (visible(x,y)&&regionAt(x,y)<=open) queue.push({y:y+13,draw:()=>this.sprite('island-wood-stack',x+8,y+13,27)});
    }
    const {x,y,facing}=s.player;
    const pose=farmerFrame({facing,moving:app.moving,distance:app.distance,age:s.age,time:t,
      cast,effect,reduced:s.settings.reduced,tool:app.activeTool});
    const parked=s.tractor;
    if (!parked.riding && visible(parked.x,parked.y,105)) {
      queue.push({y:parked.y,draw:()=>this.drawTractor(parked,false,0,app.tractorTravel)});
    }
    queue.push({y,draw:()=>{
      if (parked.riding) {
        const bump=t?this.terrain.tractorBump(s.player.x,s.player.y,s.groundCleared):0;
        this.drawTractor(s.player,true,t&&app.moving?t:0,app.tractorTravel,bump);
      }
      else if (s.afloat) {
        const bob=t?Math.sin(t/660)*2:0;
        if (app.moving) {
          const wake=c.createRadialGradient(x-26,y+23,2,x-26,y+23,64);
          wake.addColorStop(0,'#cdf6eb83');wake.addColorStop(1,'#e3fff000');
          oval(c,x-26,y+23,64,15,wake);
        }
        this.sprite('island-cove-boat',x,y+27+bob,135,89);
        if (!cast && !app.moving) this.label(s.boatName,x,y-67,{size:14,background:'#236380'});
        this.drawFarmer(x-13,y-4+bob,pose,.48);
        if (s.gear.pennant) this.sprite('island-expedition-pennant',x-48,y-5+bob,20,33);
      } else {
        this.shadow(x,y,36);
        this.drawFarmer(x,y,pose);
      }
    }});
    queue.sort((a,b)=>a.y-b.y).forEach(entry=>entry.draw());
    if (effect?.target && !effect.interrupted && actionAge<1 && t) {
      if (effect.effect==='water') this.pour(effect,s.player,pose,actionAge);
      else if (effect.effect==='clear') this.clippings(s.player,pose,actionAge);
      else if (effect.effect==='till'&&actionAge>=.56) {
        const p=(actionAge-.56)/.44;
        for (let i=0;i<5;i++) {
          oval(c,effect.target.x+(i-2)*8*p,effect.target.y+6-Math.sin(p*Math.PI)*(5+i*2),
            2.3-i*.18,1.2,'rgba(194,135,77,'+(.64*(1-p))+')');
        }
      }
      else if (effect.effect==='chop') {
        if (actionAge>.55&&actionAge<.97) for (let i=0;i<5;i++) {
          const k=(actionAge-.55)/.42;
          oval(c,effect.target.x+(i-2)*9*k,effect.target.y-14-Math.sin(k*Math.PI)*(14+i*4),3,1.4,'#ffd098',i*.6);
        }
      } else if (effect.effect==='plant') this.dropSeeds(effect,s.player,pose,actionAge);
      else if (!['confirm','quest'].includes(effect.effect)) {
        this.feedback({target:effect.target,until:effect.until,kind:effect.effect},s.age,s.settings.reduced);
      }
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
    if (cast) this.drawCast(cast,s,t,pose);
    const reward=app.effect;
    if (reward?.item && reward.target && s.age<reward.until) {
      const k=s.settings.reduced?1:1-(reward.until-s.age)/reward.duration;
      const [x,y]=reward.origin??[reward.target.x,reward.target.y];
      const progress=1-Math.pow(1-k,2);
      const px=x+(s.player.x-x)*progress, py=y+(s.player.y-y)*progress-37-Math.sin(Math.PI*progress)*60;
      const water=reward.effect==='reel'?fishingWaterBody(x,y):null;
      if (t&&k<.65&&water!==null) {
        c.save();this.water.clipFishingSurface(c,water);
        c.strokeStyle='rgba(225,255,246,'+(.78*(1-k/.65))+')';c.lineWidth=2;
        c.beginPath();c.ellipse(x,y,7+k*38,3+k*12,0,0,Math.PI*2);c.stroke();
        for (let i=0;i<5;i++) {
          const angle=i*Math.PI*.4;
          oval(c,x+(8+k*30)*Math.cos(angle),y+(4+k*15)*Math.sin(angle)-Math.sin(k*Math.PI)*15,1.7,1.7,
            'rgba(255,238,178,'+(.78*(1-k/.65))+')');
        }
        c.restore();
      }
      this.sprite(goods[reward.item].art??reward.item,px,py,33+Math.sin(progress*Math.PI)*7);
    }
    if (s.time<HOUR*13) this.dayAir(view,t,s.time);
    const showingAction=app.effect?.target?.id===focus?.id&&app.effect?.until>s.age;
    if (focus && !cast && !app.dialog.open && !showingAction) {
      const home=focus.type==='home'&&s.time<HOUR*14&&s.energy>0;
      const labelY=Math.abs(focus.x-x)<64 ? Math.min(focus.y-46,y-78) : focus.y-46;
      if (!home) this.label(focus.type==='boat'?'Boat':app.label(focus),focus.x,labelY,{size:14});
    }
    c.restore();
    if (app.guide?.target && !app.dialog.open && !cast) this.drawGuide(app.guide,s,view,t);
    this.lighting(s,view,t);
    if (t) this.drawWeather(view,t,weather);
    if (cast) this.drawUnderwater(cast,s,view,t);
  }
  drawSchools(s,view,time) {
    const {ctx:c}=this, visible=visibleWorld(view);
    for (const marker of Object.values(markerById)) {
      if (marker.type!=='fish' || (marker.id==='offshore-fish'?!s.afloat:!available(marker,s.flags))) continue;
      const {x,y}=movingSchool(marker,s.age);
      if (!visible(x,y,40)) continue;
      const body=fishingWaterBody(x,y);
      if (body===null) continue;
      c.save();this.water.clipFishingSurface(c,body);
      const crab=marker.id==='shell-fish';
      for (let i=0;i<4;i++) {
        const phase=time?(time/1800+i*.25)%1:i*.21+.1;
        const a=i*2.6, px=x+Math.cos(a)*13, py=y+Math.sin(a)*9;
        const rise=Math.sin(Math.PI*phase);
        oval(c,px-3,py+4,6,2.4,crab?'#7d4e5380':'#15445b78',a);
        c.strokeStyle=(crab?'rgba(255,221,141,':'rgba(190,255,234,')+(.72*rise)+')';
        c.lineWidth=1.7;c.beginPath();
        c.ellipse(px,py,4+phase*10,2+phase*4,0,0,Math.PI*2);c.stroke();
        if (crab && i===0) this.sprite(goods.shorecrab.art,x,y-13,17,16,.8);
      }
      c.restore();
    }
  }
  drawParkedRod(cast,s,time) {
    const {ctx:c}=this, {x,y}=cast.site, [fx,fy]=cast.point, bite=s.age>=cast.bite;
    const body=fishingWaterBody(fx,fy);
    if (body===null) return;
    this.sprite('island-cel-rod',x,y,34,42);
    c.strokeStyle='#d8f3e3b3';c.lineWidth=1.1;c.beginPath();c.moveTo(x+12,y-31);
    c.quadraticCurveTo(x+(fx-x)*.48,Math.min(y-31,fy)-15,fx,fy);c.stroke();
    c.save();this.water.clipFishingSurface(c,body);
    oval(c,fx,fy,4.6,4.6,bite?'#ffd676':'#e18068');
    if (bite) {
      const k=time?(time%850)/850:.4;
      c.strokeStyle='rgba(247,233,169,'+(.85*(1-k))+')';c.lineWidth=2.2;c.beginPath();
      c.ellipse(fx,fy,7+k*19,4+k*8,0,0,Math.PI*2);c.stroke();
    }
    c.restore();
    if (bite) this.label('Bite!',x,y-51,{size:13,background:'#17576a'});
  }
  drawWeather(view,time,{rain,gust}) {
    const {ctx:c}=this,{width:w,height:h}=view;
    if (rain>.02) {
      const clouds=c.createLinearGradient(0,0,w,h*.65);
      clouds.addColorStop(0,'rgba(43,68,112,'+rain*.41+')');
      clouds.addColorStop(1,'rgba(70,106,129,'+rain*.09+')');
      c.fillStyle=clouds;c.fillRect(0,0,w,h);
    }
    for (let i=0;i<8;i++) {
      const px=(noise(i,628)*w+time*.021*gust)%w, py=noise(i,739)*h;
      const lift=Math.sin(time/520+i)*10;
      this.sprite('island-wind-leaf',px,py+lift,6+i%4*2,8,.38,i%2===0);
    }
    if (rain<.02) return;
    c.lineCap='round';c.lineWidth=1.25;
    c.strokeStyle='rgba(222,246,255,'+(.47*rain)+')';
    c.beginPath();
    for (let i=0;i<66;i++) {
      const x=(noise(i,215)*w+time*(.019+noise(i,22)*.014)*gust)%w;
      const y=(noise(i,33)*h+time*(.16+noise(i,842)*.18))%h;
      const len=9+noise(i,999)*15;
      c.moveTo(x,y);c.lineTo(x-5*gust,y-len);
    }
    c.stroke();
    for (let i=0;i<12;i++) {
      const phase=(time/840+noise(i,42))%1;
      c.strokeStyle='rgba(213,245,238,'+(.27*rain*(1-phase))+')';
      c.beginPath();c.ellipse(noise(i,98)*w,noise(i,61)*h,2+phase*9,1+phase*3,0,0,Math.PI*2);c.stroke();
    }
  }
  drawMoonwater(view,time) {
    const {ctx:c}=this, visible=visibleWorld(view);
    const shoals=[[-285,-95,179],[-140,224,141],[188,-164,166],[216,158,112],[-468,191,100]];
    for (const [dx,dy,width] of shoals) {
      const x=offshore.x+dx,y=offshore.y+dy;
      if (!visible(x,y,width)) continue;
      const tint=c.createRadialGradient(x,y,5,x,y,width);
      tint.addColorStop(0,dx>0?'#c1add94d':'#62d4d65c');
      tint.addColorStop(1,'#a0e8e200');
      oval(c,x,y,width,width*.60,tint,-.24);
      for (let i=0;i<7;i++) {
        const bx=x+(noise(dx,i)-.5)*width*1.35, by=y+(noise(i,dy)-.5)*width*.61;
        const sway=time?Math.sin(time/1260+i)*4:0;
        oval(c,bx+sway,by,5+i%3*4,2.3,'#1d588b43',.2);
        if (i%2===0) oval(c,bx+sway+3,by-4,1.5,1.25,'#d3fee772');
      }
      if (time) for (let i=0;i<2;i++) {
        const phase=(time/4300+i*.45+noise(dx,dy))%1;
        const px=x+(phase-.5)*width*.83, py=y-8+i*17;
        c.strokeStyle='rgba(215,255,234,'+(Math.sin(phase*Math.PI)*.48)+')';
        c.lineWidth=1.4;
        c.beginPath();c.ellipse(px,py,5+phase*25,2.3+phase*4,0,0,Math.PI*2);c.stroke();
      }
    }
  }
  drawUnderwater(cast,s,view,time) {
    const c=this.ctx, x=17,y=154,w=Math.min(306,view.width*.31),h=154;
    const deep=cast.depth==='deep', hooked=!!cast.fight;
    const tint=c.createLinearGradient(x,y,x,y+h);
    tint.addColorStop(0,deep?'#368cba':'#65cbbb');
    tint.addColorStop(.31,deep?'#23628e':'#2f92ac');
    tint.addColorStop(1,deep?'#152943':'#17475b');
    c.save();
    c.beginPath();c.roundRect(x,y,w,h,14);c.clip();
    c.fillStyle=tint;c.fillRect(x,y,w,h);
    const phase=time?time/430:0;
    for (let i=0;i<3;i++) {
      c.strokeStyle='rgba(209,255,238,'+(.13-i*.035)+')';c.lineWidth=2;
      c.beginPath();c.moveTo(x,y+11+i*6);
      c.quadraticCurveTo(x+w*.54,y+9+i*6+Math.sin(phase+i)*4,x+w,y+12+i*6);
      c.stroke();
    }
    for (let i=0;i<6;i++) {
      const px=x+12+i*(w-24)/5, rise=time?(time/31+i*19)%114:i*17;
      oval(c,px+Math.sin(phase*.3+i)*4,y+h-rise,1+i%2,1+i%2,'#c0f5e85c');
    }
    this.sprite('island-cel-reeds',x+18,y+h+7,38,46,.40);
    this.sprite('island-cel-rocks',x+w-20,y+h+10,49,34,.50);
    const wobble=time&&cast.lastNudge?Math.max(0,1-(s.age-cast.lastNudge)/520)*Math.sin(phase*8)*20:0;
    const sink=Math.max(0,Math.min(1,(s.age-cast.started-370)/850));
    const lureX=x+w*.52+wobble, lureY=y+34+sink*(deep?84:59)-(cast.fight?.progress??0)*33;
    c.strokeStyle='#e4ffeda8';c.lineWidth=1.3;c.beginPath();c.moveTo(x+w*.51,y);
    c.quadraticCurveTo(x+w*.48,lureY*.60+y*.4,lureX,lureY);c.stroke();
    oval(c,lureX,lureY,4.3,4.3,baitRecipes[cast.bait]?.color??'#ffd17e');
    const progress=Math.max(0,Math.min(1,(cast.bite-s.age)/1650));
    if (s.age>=cast.bite-1770) {
      const fishX=lureX+(w*.46-13)*progress+Math.sin(phase*2)*5;
      const fishY=lureY+9+progress*12;
      this.sprite(goods[cast.item].art,fishX,fishY,45,32,hooked?1:.89);
    }
    c.restore();
    c.strokeStyle='#b7f2dedc';c.lineWidth=2;
    c.beginPath();c.roundRect(x,y,w,h,14);c.stroke();
    this.label(deep?'Deep water':'Near the surface',x+w/2,y+h-12,{size:13,background:'#1e4663'});
  }
  drawTractor(point,riding,time=0,travel=0,bump=0) {
    const {x,y,facing}=point,c=this.ctx;
    const steering=tractorPose(point), art=this.art.get(steering.id);
    const factor=Math.min(90/art.width,81/art.height);
    const w=art.width*factor;
    const bounce=time?Math.sin(time/68)*1.1:0;
    this.shadow(x,y,w*.95,.22);
    if (time) for (let i=0;i<3;i++) {
      const k=(time/480+i/3)%1;
      const back=facing.endsWith('west')?1:facing.endsWith('east')?-1:0;
      const trail=facing.startsWith('north')?1:facing.startsWith('south')?-1:0;
      oval(c,x+back*(23+28*k)+(i-1)*7,y+trail*(8+16*k)-2*k,2+4*k,1.4+2*k,
        'rgba(238,218,180,'+(.33*(1-k))+')');
    }
    c.save();
    c.translate(x,y+bounce-bump);c.scale(steering.flip?-factor:factor,factor);
    c.translate(-art.width/2,-art.height);
    c.drawImage(art,0,0);
    if (riding) {
      const driver=this.art.get(steering.riderId);
      const [seatX,seatY,size]=steering.rider;
      const width=size*driver.width/driver.height;
      c.drawImage(driver,seatX-width/2,seatY-size,width,size);
      for (const layer of [steering.front,steering.steering]) {
        if (!layer) continue;
        c.save();c.beginPath();c.moveTo(...layer[0]);
        for (const point of layer.slice(1)) c.lineTo(...point);
        c.closePath();c.clip();c.drawImage(art,0,0);c.restore();
      }
    }
    for (const wheel of steering.wheels) this.drawTractorWheel(wheel,travel,factor);
    c.restore();
  }
  drawTractorWheel(wheel,travel,factor) {
    const {ctx:c}=this,{x,y,rx,ry,hub,tilt=0,treadDirection=1}=wheel;
    const phase=wheelTurn(travel,ry*factor);
    c.save();c.translate(x,y);c.rotate(tilt);c.scale(rx,ry);
    c.beginPath();c.arc(0,0,.94,0,Math.PI*2);c.clip();
    if (hub) {
      c.rotate(phase);
      for (let i=0;i<8;i++) {
        const angle=i*Math.PI/4;
        const px=Math.cos(angle),py=Math.sin(angle);
        c.strokeStyle='#86818cbd';c.lineWidth=.057;c.lineCap='round';
        c.beginPath();c.moveTo(px*.80-py*.10,py*.80+px*.10);
        c.lineTo(px*.91,py*.91);c.stroke();
      }
      for (let i=0;i<5;i++) {
        const angle=i*Math.PI*.4;
        oval(c,Math.cos(angle)*hub*.68,Math.sin(angle)*hub*.68,.039,.039,'#8c6647');
      }
    } else {
      const steps=phase*7/Math.PI*treadDirection;
      const slide=steps-Math.floor(steps);
      for (let i=0;i<7;i++) {
        const y=(i+slide)*.33-1.13;
        c.strokeStyle='#87828e8c';c.lineWidth=.067;c.beginPath();
        c.moveTo(-.79,y-.09);c.lineTo(.08,y+.04);c.lineTo(.75,y-.01);c.stroke();
      }
    }
    c.restore();
  }
  drawCabin(app,time,camera) {
    const {ctx:c}=this,{s}=app,{width:w,height:h}=cabinView;
    c.fillStyle='#01323e';
    c.fillRect(camera.x,camera.y,camera.width,camera.height);
    c.drawImage(this.art.get('island-room-morning'),0,0,w,h);
    if (s.decor.flowerbox) this.sprite('island-cove-flowerbox',238,115,62);
    if (s.decor.chime) this.sprite('island-cove-chime',424,123,25);
    const night=Math.max(0,Math.min(1,(s.time/HOUR-10)/4));
    if (night || !s.windowOpen) {
      c.fillStyle='rgba(28,34,81,'+(.32*night+(s.windowOpen?0:.12))+')';
      c.fillRect(camera.x,camera.y,camera.width,camera.height);
      const glow=c.createRadialGradient(140,370,4,140,370,154);
      glow.addColorStop(0,'rgba(255,197,106,'+(.19+night*.24)+')');
      glow.addColorStop(1,'#ffcb7000');
      oval(c,140,370,154,118,glow);
    }
    if (s.windowOpen && night<1) {
      const light=c.createRadialGradient(330,177,6,330,177,147);
      light.addColorStop(0,'rgba(255,249,177,'+(.26*(1-night))+')');
      light.addColorStop(1,'#fff6ad00');
      oval(c,333,180,147,106,light);
      if (time) for (let i=0;i<7;i++) {
        const phase=(time*.00011+i*.151)%1;
        const x=302+i*9+Math.sin(phase*Math.PI*2+i)*13;
        const y=186-phase*68+Math.cos(i*9)*22;
        oval(c,x,y,1.35,1.35,'rgba(255,250,196,'+(Math.sin(phase*Math.PI)*.7*(1-night))+')');
      }
    }
    if (!s.windowOpen) {
      c.fillStyle='#496a91';c.fillRect(323,49,64,58);
      c.strokeStyle='#8aabc6';c.lineWidth=1.4;
      for (let y=54;y<103;y+=8) { c.beginPath();c.moveTo(326,y);c.lineTo(384,y);c.stroke(); }
      c.fillStyle='#bfa978';c.fillRect(353,49,3,58);
    }
    if (s.wake) {
      this.drawCabinWake(app.waking,time);
      return;
    }
    const {x,y,facing}=s.room;
    this.shadow(x,y,54);
    this.drawFarmer(x,y,farmerFrame({facing,moving:app.moving,distance:app.distance,
      time,reduced:s.settings.reduced}),cabinFarmerScale);
    const fixture=closeFixture(s.room);
    if (fixture && !app.dialog.open) {
      c.strokeStyle='#ffe6a9';c.lineWidth=2;
      c.beginPath();c.ellipse(fixture.x,fixture.y+4,19,7,0,0,Math.PI*2);c.stroke();
    } else if (!app.dialog.open) {
      const doorY=477;
      c.fillStyle='#ffe3a5';c.beginPath();c.moveTo(490,doorY-7);c.lineTo(500,doorY-7);c.lineTo(495,doorY);c.closePath();c.fill();
    }
  }
  drawCabinWake(elapsed=0,time) {
    const {x,y}=cabinPillow;
    if (elapsed<220) {
      const bob=time?Math.sin(time/480)*.7:0;
      oval(this.ctx,x,y+8,24,13,'#92583332');
      this.sprite('island-farmer-sleeping',x,y+25+bob,54,53);
      return;
    }
    if (elapsed<480) {
      this.shadow(280,252,46,.15);
      this.sprite('island-farmer-bedside',264,253,69,111);
      return;
    }
    const progress=Math.min(1,(elapsed-480)/(wakeDuration-480));
    const feetX=cabinStart.x-21*(1-progress)**2;
    const slide=Math.min(1,progress*2.6);
    const feetY=cabinStart.y-19*(1-slide)-4*Math.sin(Math.PI*slide);
    const col=progress<.20?0:progress<.44?1:progress<.75?2:3;
    this.shadow(feetX,feetY,54);
    this.drawFarmer(feetX,feetY,{id:'island-cabin-wake',col,row:0,stretch:1,shift:0},cabinFarmerScale);
  }
  dayAir(view,time,age) {
    const c=this.ctx, width=view.width, height=view.height, visible=visibleWorld(view);
    const glow=[[87,246],[96,239],[116,233],[121,255],[146,249],[193,168],[180,107],[387,137]];
    const warmth=1-Math.min(.87,age/(HOUR*14));
    for (const [tx,ty] of glow) {
      const x=tx*TILE,y=ty*TILE;
      if (!visible(x,y,240)) continue;
      const shift=time?Math.sin(time/5200+tx)*27:0;
      const glint=c.createRadialGradient(x+shift,y,6,x+shift,y,170);
      glint.addColorStop(0,'rgba(255,242,174,'+(.30*warmth)+')');
      glint.addColorStop(.55,'rgba(246,249,186,'+(.13*warmth)+')');
      glint.addColorStop(1,'#ddffd900');
      oval(c,x+shift,y,170,115,glint,.28);
      const startX=x-180+shift,startY=y-272;
      const beam=c.createLinearGradient(startX,startY,x+125,y+128);
      beam.addColorStop(0,'#fff0ae00');beam.addColorStop(.48,'rgba(255,248,190,'+(.11*warmth)+')');beam.addColorStop(1,'#fff0ae00');
      c.fillStyle=beam;c.beginPath();
      c.moveTo(startX-35,startY);c.lineTo(startX-4,startY);
      c.lineTo(x+124,y+127);c.lineTo(x+29,y+111);c.closePath();c.fill();
    }
    const pockets=[[88,247],[118,236],[180,103],[205,171],[382,145],[445,314]];
    for (const [tx,ty] of pockets) {
      const x=tx*TILE+(time?Math.sin(time/5600+tx)*32:0), y=ty*TILE;
      if (!visible(x,y,190)) continue;
      const fog=c.createRadialGradient(x,y,3,x,y,137);
      fog.addColorStop(0,'rgba(207,248,214,'+(.19*warmth)+')');
      fog.addColorStop(1,'#bdffde00');
      oval(c,x,y,154,48,fog,-.18);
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
    const dusk=Math.max(0,Math.min(1,(hour-17.5)/4.5));
    const sunset=Math.max(0,1-Math.abs(hour-18.8)/2.5);
    if (sunset) {
      const apricot=c.createLinearGradient(0,0,width,height);
      apricot.addColorStop(0,'rgba(255,184,136,'+(.32*sunset)+')');
      apricot.addColorStop(.6,'rgba(223,160,164,'+(.13*sunset)+')');
      apricot.addColorStop(1,'#ebaaa300');
      c.fillStyle=apricot;c.fillRect(0,0,width,height);
    }
    if (dusk===0) {
      const light=.045+Math.max(0,1-s.time/(HOUR*4))*.05;
      const sunlight=c.createLinearGradient(0,0,width,height);
      sunlight.addColorStop(0,'rgba(255,224,162,'+light+')');
      sunlight.addColorStop(1,'#ffe9b800');
      c.fillStyle=sunlight;c.fillRect(0,0,width,height);
      return;
    }
    const night=c.createLinearGradient(0,0,width,height);
    night.addColorStop(0,'rgba(24,39,97,'+(dusk*.48)+')');
    night.addColorStop(.65,'rgba(62,52,121,'+(dusk*.38)+')');
    night.addColorStop(1,'rgba(31,48,98,'+(dusk*.45)+')');
    c.fillStyle=night;c.fillRect(0,0,width,height);
    const visible=visibleWorld(view);
    for (const id of ['cabin','mira-shop']) {
      const {x,y}=markerById[id];
      if (!visible(x,y)) continue;
      const px=x-view.x+24,py=y-view.y-72;
      const glow=c.createRadialGradient(px,py,2,px,py,102);
      glow.addColorStop(0,'rgba(255,207,119,'+(dusk*.44)+')');
      glow.addColorStop(1,'#ffe19a00');
      oval(c,px,py,102,79,glow);
      const bulbs=id==='cabin'?[[-44,-131],[36,-107]]:[[-42,-95],[43,-89]];
      for (const [dx,dy] of bulbs) {
        const lx=x-view.x+dx, ly=y-view.y+dy;
        const lamp=c.createRadialGradient(lx,ly,0,lx,ly,34);
        lamp.addColorStop(0,'rgba(255,223,144,'+(.66*dusk)+')');
        lamp.addColorStop(1,'#ffbf7400');
        oval(c,lx,ly,32,36,lamp);
      }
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
    const m=guide.target&&(markerById[guide.target]??farmCell(guide.target)), c=this.ctx;
    if (!m) return;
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
  drawFarmer(x,y,pose,scale=farmerScale) {
    const {id,col,row,flip,stretch,shift,held}=pose;
    const c=this.ctx, sprite=this.art.get(id);
    c.save();
    c.translate(x,y);c.scale(flip?-scale:scale,scale*stretch);
    c.drawImage(sprite,col*160,row*160,160,160,-76+shift,-150,160,160);
    if (held) {
      this.drawHeldTool(held,shift);
      // Lay a small patch of the drawn hand over the handle to keep the grip visible.
      const [handX,handY]=held.hand, size=11;
      c.drawImage(sprite,col*160+handX-size/2,row*160+handY-size/2,size,size,
        handX-size/2-76+shift,handY-size/2-150,size,size);
    }
    c.restore();
  }
  drawHeldTool(held,shift) {
    const {kind,hand:[x,y],angle}=held;
    const [width,gripX,gripY,mirror,art]=carryArt[kind]??[38,.47,.75];
    const image=this.art.get(art??goods[kind]?.art??'island-cel-'+kind);
    const height=width*image.height/image.width, c=this.ctx;
    c.save();c.translate(x-76+shift,y-150);c.rotate(angle);
    if (mirror) c.scale(-1,1);
    c.drawImage(image,-width*gripX,-height*gripY,width,height);
    c.restore();
  }
  pour(effect,player,pose,p) {
    const tip=toolTip(pose);
    if (!tip || pose.col!==2 || p<.36 || p>.82) return;
    const c=this.ctx, {target}=effect;
    const [sx,sy]=farmerPoint(player,pose,tip);
    for (let i=0;i<9;i++) {
      const k=(p*6+i/9)%1;
      const x=sx+(target.x-sx)*k+Math.sin(i*4.7)*k*5;
      const y=sy+(target.y+5-sy)*k*k-Math.sin(Math.PI*k)*5;
      oval(c,x,y,1.4,2.5,'rgba(190,250,251,'+(.45+(1-k)*.50)+')');
    }
    for (let i=0;i<3;i++) {
      const k=(p*7+i/3)%1;
      oval(c,target.x+(i-1)*7,target.y+4-k*4,2+k,1,'rgba(216,255,244,'+(1-k)+')');
    }
  }
  clippings(player,pose,progress) {
    const tip=toolTip(pose);
    if (!tip || pose.col!==2) return;
    const [x,y]=farmerPoint(player,pose,tip);
    const phase=(progress*6)%1, sign=pose.flip?-1:1;
    for (let i=0;i<5;i++) {
      const bend=phase*(i-2)*5;
      oval(this.ctx,x+sign*(phase*(8+i*3)),y-5+bend-phase*12,3.2,1.5,
        i%2?'#d5e87c':'#83b766',bend*.16);
    }
  }
  dropSeeds(effect,player,pose,progress) {
    if (progress<.44||progress>.74) return;
    const k=(progress-.44)/.30, {x,y}=effect.target;
    const [sx,sy]=farmerPoint(player,pose,[96,133]);
    for (let i=0;i<3;i++) {
      const p=Math.max(0,Math.min(1,k-i*.10));
      oval(this.ctx,sx+(x-sx+(i-1)*8)*p,sy+(y-sy+4)*p*p,2,1.6,'#ffe2a4',.3*i);
    }
  }
  windPlant(plant,time,alpha=1,touch=0,gust=1) {
    const {id,x,y,w,kind,flip}=plant;
    const img=meadowArt.includes(id)?this.meadowTint(id,x,y):this.art.get(id);
    if (!img) return;
    if (!time) {
      this.sprite(id,x,y,w,Infinity,alpha,flip,img);
      return;
    }
    const c=this.ctx,h=w*img.height/img.width;
    const bend=breeze(time,plant,kind)*gust+touch;
    const sign=flip?-1:1;
    c.save();c.translate(x,y);c.scale(sign,1);c.globalAlpha=alpha;
    if (kind==='tree'||kind==='meadow'||kind==='tall-grass') {
      // Leave the trunk or grass roots planted and bend the upper parts continuously.
      const root=Math.floor(img.height*(kind==='tree'?.64:.92));
      const amount=kind==='tree'?.105:kind==='tall-grass'?.42:.31;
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
  meadowTint(id,x,y) {
    const sun=slopeLight(x,y);
    const grade=sun<.30?0:sun<.62?1:2;
    const key=id+grade;
    if (this.meadowTints.has(key)) return this.meadowTints.get(key);
    const original=this.art.get(id);
    if (!original) return null;
    const sprite=document.createElement('canvas');
    sprite.width=original.width;sprite.height=original.height;
    const c=sprite.getContext('2d');
    c.drawImage(original,0,0);
    c.globalCompositeOperation='source-atop';
    c.fillStyle=['#124d427a','#4683433f','#e3d71b2f'][grade];
    c.fillRect(0,0,sprite.width,sprite.height);
    this.meadowTints.set(key,sprite);
    return sprite;
  }
  drawCast(cast,s,t,pose) {
    const c=this.ctx, [endX,endY]=cast.point;
    const elapsed=s.age-cast.started, body=fishingWaterBody(endX,endY);
    if (body===null || t&&elapsed<castRelease) return;
    const {x:playerX,y:playerY}=s.player;
    const point=s.afloat?{x:playerX-13,y:playerY-4+(t?Math.sin(t/660)*2:0)}:s.player;
    const [startX,startY]=farmerPoint(point,pose,toolTip(pose),s.afloat?.48:farmerScale);
    const flight=t?Math.min(1,(elapsed-castRelease)/280):1;
    const x=startX+(endX-startX)*flight;
    const y=startY+(endY-startY)*flight-Math.sin(Math.PI*flight)*43;
    const bite=s.age>=cast.bite, fight=cast.fight;
    const bob=t&&flight===1?Math.sin(t/170)*(bite?4:1.6):0;
    const [offsetX,offsetY]=t?fishOffset(cast,s.age):[0,0];
    const pull=fight?fight.progress*.77:0;
    const [floatX,floatY]=flight===1?wetReelPoint([endX,endY],
      [x+(s.player.x-x)*pull,y+(s.player.y-y)*pull+bob],fishingWaterBody):[x,y];
    c.strokeStyle=fight?.tension>.68?'#ffbc91':'#fff7e6';c.lineWidth=1.8;c.beginPath();
    c.moveTo(startX,startY);
    c.quadraticCurveTo((startX+floatX)/2,Math.min(floatY,startY)-(fight?7:27),floatX,floatY);c.stroke();
    if (flight<1) {
      oval(c,floatX,floatY,4,5,'#ffb982');
      return;
    }
    c.save();this.water.clipFishingSurface(c,body);
    if (cast.bite-s.age<1560) {
      const [swimmerX,swimmerY]=wetReelPoint([floatX,floatY],[floatX+offsetX,floatY+offsetY],fishingWaterBody);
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
    c.restore();
    if (fight?.tugging) this.label('Let it swim',floatX,floatY-27,{size:14,background:'#5f4b8b'});
    else if (bite&&!fight) this.label('A bite!',floatX,floatY-27,{size:14,background:'#176368'});
  }
}
