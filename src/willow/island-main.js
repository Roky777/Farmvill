import {Art,artURL} from './art.js?v=e8ea2ee6b74e';
import {Sound} from './audio.js?v=e8ea2ee6b74e';
import {clamp,joystick,worldPoint} from './engine.js?v=e8ea2ee6b74e';
import {farmerHeading,straightenStick,stride,visualDuration,toolContact} from './island-farmer.js?v=e8ea2ee6b74e';
import {IslandRenderer,islandArt} from './island-render.js?v=e8ea2ee6b74e';
import {markers,markerById,start,regions,regionAt,openRegion,available,canInteract,walkable,isSand,fishingWaterBody,ISLAND_WIDTH,ISLAND_HEIGHT,WALK_SPEED,fieldSites,treeKey,
  farmCell,farmTile,farmGround} from './island-map.js?v=e8ea2ee6b74e';
import {aimCast,findCast,hookFish,workLine,movingSchool,castAccuracy,timedAim,wetReelPoint} from './island-angling.js?v=e8ea2ee6b74e';
import {requestStatus,requests} from './island-requests.js?v=e8ea2ee6b74e';
import {cabinCamera,cabinStart,cabinWalkable,closeFixture,tappedFixture,inCabin,wakeDuration} from './island-cabin.js?v=e8ea2ee6b74e';
import {islandWeather} from './island-weather.js?v=e8ea2ee6b74e';
import {bindOverviewControls,drawOverview} from './island-overview.js?v=e8ea2ee6b74e';
import {islandMissions} from './island-missions.js?v=e8ea2ee6b74e';
import {tractorWalkable,tractorStep,TRACTOR_SPEED,nearTractor} from './island-tractor.js?v=e8ea2ee6b74e';
import {baitRecipes,expeditionRequests,boatWalkable} from './island-expedition.js?v=e8ea2ee6b74e';
import {walkTo} from './island-walk.js?v=e8ea2ee6b74e';
import {SAVE,HOUR,BEDTIME,MIDNIGHT,crops,cropRegion,goods,phase,bedSeed,fieldWork,newIsland,readIsland,castFromShore,reel,interact,completeRequest,returnToBed,hoeAction,workFarm,clearFarmGround,plotAction,collectLogs,claimIslandMission,farmLesson,
  trade,eat,enterCabin,restInCabin,moveChestStack,canRecoverSeeds,recoverSeeds,toggleTractor,tick,releaseCatch,firstSaleFish,activityVisible,cabinRewards,boatPrice,soundscapes,isFish,makeBait,chopTree,dockUpgrade,sailExpedition,turnInExpedition} from './island-state.js?v=e8ea2ee6b74e';

const byId=id=>document.getElementById(id);
const movement={w:[0,-1],arrowup:[0,-1],s:[0,1],arrowdown:[0,1],a:[-1,0],arrowleft:[-1,0],d:[1,0],arrowright:[1,0]};
const tools={seed:'Seeds',can:'Watering can',rod:'Fishing rod',axe:'Axe',hoe:'Hoe',shears:'Shears'};
const facingVector={north:[0,-1],south:[0,1],east:[1,0],west:[-1,0],
  northeast:[.71,-.71],northwest:[-.71,-.71],southeast:[.71,.71],southwest:[-.71,.71]};
function el(tag,attributes={},text='') {
  const node=document.createElement(tag);
  for (const [name,value] of Object.entries(attributes)) node.setAttribute(name,value);
  node.textContent=text;
  return node;
}
function button(label,click,cls='') {
  const node=el('button',{type:'button',class:cls},label);
  node.addEventListener('click',click);
  return node;
}
const artAliases={seed:'island-cel-seed',can:'island-cel-can',rod:'island-cel-rod',axe:'island-tool-axe',hoe:'island-tool-hoe',shears:'island-cel-shears',bag:'island-cel-bag'};
const lessonActions={grass:'Clear grass',till:'Till soil',water:'Water'};
const careTools=['hoe','shears'];
const icon=(id,alt='')=>el('img',{src:artURL(goods[id]?.art??artAliases[id]??id),alt,draggable:'false'});

export class IslandGame {
  constructor() {
    this.frame=byId('game-frame');
    this.canvas=byId('world');
    this.hud=byId('hud');
    this.dialog=byId('sheet');
    this.body=byId('sheet-body');
    this.rotate=byId('rotate-prompt');
    this.joystick=byId('joystick');
    this.hud.append(this.joystick);
    this.stick=byId('thumb');
    this.action=byId('action');
    this.sound=new Sound({layered:true});
    this.art=new Art();
    this.renderer=new IslandRenderer(this.canvas,this.art);
    this.view={x:0,y:0,width:1152,height:648};
    this.s=readIsland({getItem:key=>localStorage.getItem(key)});
    this.keys=new Set();
    this.input=[0,0];
    this.route=[];
    this.distance=0;
    this.tractorTravel=0;
    this.stepDistance=0;
    this.lastSave=0;
    this.lastFrame=0;
    this.lookAhead={x:0,y:0};
    this.debug=new URLSearchParams(location.search).has('playtest');
  }
  async boot() {
    this.frame.classList.add('island-game');
    this.orientation=matchMedia('(orientation: portrait)');
    this.rotate.addEventListener('cancel',event=>event.preventDefault());
    this.syncOrientation();
    byId('balance').after(this.status=el('div',{class:'island-status'}));
    byId('balance').querySelector('.coin').replaceWith(icon('island-ui-coins'));
    byId('objective').replaceWith(this.hint=el('p',{class:'island-hint',role:'status'}));
    byId('bag').querySelector('img').src=artURL('island-cel-bag');
    byId('bag').setAttribute('aria-haspopup','dialog');
    byId('journal').hidden=true;
    byId('pause').hidden=true;
    this.frame.append(this.wake=button('Wake up',()=>this.wakeUp(),'island-wake primary'));
    this.wake.prepend(icon('island-cel-sprout'));
    this.wake.hidden=true;
    this.wake.inert=this.hud.inert=true;
    this.action.before(this.deepCast=button('Cast farther',()=>{
      if (this.cast) this.nudgeLure();
      else this.armCast(this.shoreAim(true)??this.schoolAim());
    },'island-deep-cast'));
    this.action.after(this.actionStatus=el('p',{class:'island-action-status',role:'status',hidden:''}));
    const nav=this.hud.querySelector('.hud-nav');
    const shortcut=(label,art,action)=>{
      const control=button('',action,'small');
      control.append(icon(art),el('span',{},label));
      return control;
    };
    this.tackleButton=shortcut('Tackle','island-tide-basket',()=>this.show('tackle'));
    this.tackleButton.setAttribute('aria-haspopup','dialog');
    this.returnBoat=shortcut('Sail back','island-cove-boat',()=>this.travelMoonwater());
    this.rodRest=shortcut('Set down','island-cel-rod',()=>this.parkRod());
    this.rodRest.setAttribute('aria-label','Set rod down');
    const mapButton=shortcut('Map','island-ui-folded-map',()=>this.show('map'));
    mapButton.setAttribute('aria-label','Map (M)');
    mapButton.setAttribute('aria-haspopup','dialog');
    nav.prepend(this.rodRest,this.returnBoat,this.tackleButton,mapButton);
    this.rodRest.hidden=true;this.tackleButton.hidden=true;this.returnBoat.hidden=true;
    this.action.before(this.castMeter=el('div',{class:'island-cast-meter',role:'meter','aria-label':'Casting power',
      'aria-valuemin':'0','aria-valuemax':'100'}));
    this.castNeedle=el('i');
    this.castMeter.append(el('b'),this.castNeedle);
    this.castMeter.hidden=true;
    this.fightFill=el('i');
    const gauge=el('span',{class:'island-line-track'});
    gauge.append(this.fightFill);
    this.action.before(this.fightStatus=el('div',{class:'island-line-meter',role:'progressbar','aria-label':'Fish reeled in','aria-valuemin':'0','aria-valuemax':'100'}));
    this.tensionFill=el('i');
    const tension=el('span',{class:'island-line-track island-tension'});
    tension.append(this.tensionFill);
    this.fightStatus.append(gauge,tension);
    this.fightStatus.hidden=true;
    this.deepCast.hidden=true;
    this.cabinTarget=null;
    this.tray=el('div',{class:'island-tray','aria-label':'Tools'});
    this.hud.querySelector('.bottom-bar').append(this.tray);
    this.joystick.hidden=true;
    this.canvas.setAttribute('aria-label','Willowbank Island. Move with arrows or drag on the left.');
    this.renderTools();
    if (this.debug) {
      byId('playtest-launch').hidden=false;
      byId('playtest-launch').onclick=()=>this.show('playtest');
    }
    this.bind();
    await this.prepareLaunch();
  }
  async prepareLaunch() {
    const launch=byId('island-launch'), loading=byId('island-loading');
    const meter=byId('island-load-progress'), label=byId('island-loading-label');
    const percent=byId('island-load-percent'), retry=byId('island-load-retry');
    const images=[...launch.querySelectorAll('img')];
    const total=islandArt.length+images.length+2;
    let completed=0;
    const advance=()=>{
      const value=Math.floor(++completed*100/total);
      if (meter.value===value) return;
      meter.value=value;
      percent.textContent=value+'%';
    };
    try {
      const launchArt=images.map(async image=>{
        image.loading='eager';
        await image.decode();
        advance();
      });
      await Promise.all([
        ...launchArt,
        this.art.require(islandArt,[],advance),
        document.fonts.load('600 16px Willow').then(advance),
      ]);
      // Let the illustrated loading view paint before preparing the first game frame.
      await new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)));
      this.resize();
      this.updateView(true);
      let firstOutside=this.view;
      if (inCabin(this.s)) {
        const {width,height}=this.view;
        firstOutside={x:start.x-width*.5,y:start.y-height*.52,width,height};
      }
      await this.renderer.terrain.warm(firstOutside);
      this.stepFocus();
      this.refresh();
      this.renderer.drawIsland(this,0);
      advance();
    } catch {
      label.textContent='The island couldn’t load.';
      meter.parentElement.hidden=true;
      retry.hidden=false;
      retry.onclick=()=>location.reload();
      return;
    }
    loading.hidden=true;
    byId('island-play-wrap').hidden=false;
    byId('island-play').addEventListener('click',()=>{
      this.started=true;
      this.wake.inert=this.hud.inert=false;
      this.sound.unlock(this.s.settings,this.area());
      this.canvas.hidden=false;
      this.canvas.focus({preventScroll:true});
      launch.inert=true;
      launch.classList.add('island-launch-leaving');
      setTimeout(()=>{launch.hidden=true;},250);
      requestAnimationFrame(time=>this.animate(time));
    },{once:true});
  }
  bind() {
    this.frame.addEventListener('click',event=>{
      if (this.triedFullscreen||this.upright||!event.isTrusted||event.detail===0) return;
      this.triedFullscreen=true;
      const root=document.documentElement;
      if (document.fullscreenElement||document.webkitFullscreenElement) return;
      try {
        const request=root.requestFullscreen??root.webkitRequestFullscreen;
        Promise.resolve(request?.call(root)).catch(()=>{});
      } catch {
        // The embedded browser can leave the game at its normal edge-to-edge viewport.
      }
    },true);
    this.frame.addEventListener('contextmenu',event=>{
      if (!event.target.closest('input,textarea,select')) event.preventDefault();
    });
    this.action.onclick=event=>{
      if ((!this.lineGesture&&(!this.cast?.fight||this.drift))||event.detail===0) this.act();
      this.lineGesture=false;
    };
    this.action.onpointerdown=event=>{
      this.lineGesture=!!this.cast?.fight&&!this.drift&&event.button===0;
      if (!this.lineGesture) return;
      this.action.setPointerCapture(event.pointerId);
      this.holdLine(true);
    };
    for (const type of ['pointerup','pointercancel','lostpointercapture']) {
      this.action.addEventListener(type,()=>this.holdLine(false));
    }
    byId('bag').onclick=()=>this.dialog.open?this.dialog.close():this.show('bag');
    byId('close-sheet').onclick=()=>this.dialog.close();
    this.dialog.addEventListener('close',()=>{
      if (this.dialog.open) return;
      this.menu=null;
      this.dialog.classList.remove('island-map-sheet');
      this.canvas.focus({preventScroll:true});
      this.refresh();
    });
    window.addEventListener('resize',()=>this.resize());
    this.orientation.addEventListener?.('change',()=>this.resize());
    window.visualViewport?.addEventListener('resize',()=>this.resize());
    window.addEventListener('blur',()=>this.resetInput());
    document.addEventListener('visibilitychange',()=>{
      this.lastFrame=0;
      this.resetInput();
      if (this.started) this.save();
      this.sound.setMuted(document.hidden||this.upright,this.s.settings,this.area());
    });
    window.addEventListener('pagehide',()=>{if (this.started) this.save();});
    window.addEventListener('keydown',event=>{
      if (!this.started) return;
      const key=event.key.toLowerCase();
      if (!event.repeat&&key==='m'&&!this.upright&&!this.s.wake&&(!this.dialog.open||this.menu?.menu==='map')) {
        event.preventDefault();
        if (this.dialog.open) this.dialog.close();
        else this.show('map');
        return;
      }
      if (this.upright || this.dialog.open) return;
      if (this.debug && key==='f2') { event.preventDefault();this.show('playtest');return; }
      if (this.s.wake) return;
      if (movement[key]) {
        event.preventDefault();
        if (event.repeat && !this.keys.has(key)) return;
        this.keys.add(key);
        this.route=[];
        this.cabinTarget=null;
        this.rodApproach=false;
        this.cancelFarmAction();
        this.cast=null;this.drift=null;this.casting=null;
      } else if (key==='escape' && (this.cast||this.casting)) {
        event.preventDefault();this.cast=null;this.drift=null;this.casting=null;
      } else if (!event.repeat && key==='f' && this.cast && !this.cast.fight) {
        event.preventDefault();this.nudgeLure();
      } else if (!event.repeat && key==='i') {
        event.preventDefault();this.show('bag');
      } else if (key==='e'||key===' '&&(this.cast?.fight||event.target.tagName!=='BUTTON') ||
          key==='enter'&&this.cast?.fight&&event.target===this.action) {
        event.preventDefault();
        if (!event.repeat) {
          if (this.cast?.fight&&!this.drift) this.holdLine(true);
          else this.act();
        }
      } else if (/^[1-6]$/.test(key)) {
        this.selectTool(this.s.tools[Number(key)-1]);
      } else if (key==='h'&&!event.repeat) {
        this.selectTool('hoe');
      } else if (key==='g'&&!event.repeat) {
        this.selectTool('shears');
      }
    });
    window.addEventListener('keyup',event=>{
      this.keys.delete(event.key.toLowerCase());
      if (['e',' ','enter'].includes(event.key.toLowerCase())) this.holdLine(false);
    });
    this.canvas.addEventListener('pointerdown',event=>this.pointerDown(event));
    this.canvas.addEventListener('pointermove',event=>this.pointerMove(event));
    for (const event of ['pointerup','pointercancel','lostpointercapture']) {
      this.canvas.addEventListener(event,e=>{
        if (this.pointer?.id!==e.pointerId) return;
        const tap=event==='pointerup'&&!this.pointer.moved;
        this.releaseStick();
        if (tap) this.tapWorld(e);
      });
    }
  }
  area() {
    const {x,y}=this.s.player;
    if (inCabin(this.s)) return 'farm';
    if (this.s.afloat||isSand(x/32,y/32)) return 'shore';
    return regionAt(x,y)===0?'farm':'island';
  }
  resize() {
    this.syncOrientation();
    const width=this.frame.clientWidth,height=this.frame.clientHeight;
    if (this.upright||!width||!height) return;
    const aspect=width/height;
    this.aspect=aspect;
    const compact=clamp((height-320)/220,0,1);
    this.wideView=(530+110*compact)*aspect;
    this.baseView=(435+125*compact)*aspect;
    this.updateView(true);
    this.renderer.resize({width:Math.min(width,1440),height:Math.min(width,1440)/aspect});
  }
  syncOrientation() {
    const upright=this.orientation.matches;
    if (this.upright===upright) return;
    this.upright=upright;
    this.lastFrame=0;
    this.resetInput();
    this.frame.inert=upright;
    if (upright && !this.rotate.open) this.rotate.showModal();
    if (!upright && this.rotate.open) this.rotate.close();
    this.sound.setMuted(upright||document.hidden,this.s.settings,this.area());
  }
  resetInput() {
    this.cancelFarmAction();
    this.holdLine(false);
    this.keys.clear();
    this.route=[];
    this.cabinTarget=null;
    this.rodApproach=false;
    this.moving=false;
    this.releaseStick();
  }
  releaseStick() {
    this.input=[0,0];
    this.pointer=null;
    this.joystick.hidden=true;
  }
  pointerDown(e) {
    if (this.s.wake || this.upright || this.dialog.open || this.pointer || e.button!==0) return;
    this.sound.unlock(this.s.settings,this.area());
    const box=this.canvas.getBoundingClientRect();
    if (e.pointerType==='mouse' || e.clientX-box.left>box.width/2) {
      this.tapWorld(e);
      return;
    }
    this.route=[];
    this.cabinTarget=null;
    this.rodApproach=false;
    this.pointer={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};
    this.canvas.setPointerCapture(e.pointerId);
    this.pointerMove(e);
  }
  pointerMove(e) {
    const p=this.pointer;
    if (p?.id!==e.pointerId) return;
    let dx=e.clientX-p.x,dy=e.clientY-p.y;
    const r=44,length=Math.hypot(dx,dy);
    if (length>8) { p.moved=true;this.cast=null;this.drift=null;this.casting=null;this.cancelFarmAction(); }
    if (length>r) {
      p.x+=dx*(1-r/length);
      p.y+=dy*(1-r/length);
      dx=e.clientX-p.x;dy=e.clientY-p.y;
    }
    const bounds=this.frame.getBoundingClientRect();
    this.joystick.hidden=false;
    this.joystick.style.left=(p.x-bounds.left)+'px';
    this.joystick.style.top=(p.y-bounds.top)+'px';
    this.stick.style.transform='translate('+dx+'px,'+dy+'px)';
    this.input=straightenStick(joystick(dx,dy,r));
  }
  tapWorld(event) {
    this.rodApproach=false;
    this.route=[];
    if (inCabin(this.s)) {
      const point=worldPoint(this.canvas,cabinCamera(this.view),event), fixture=tappedFixture(point);
      if (fixture && closeFixture(this.s.room)===fixture) return this.useFixture(fixture);
      this.route=walkTo(this.s.room,fixture??point,null,cabinWalkable);
      this.cabinTarget=this.route.length?fixture:null;
      return;
    }
    const point=worldPoint(this.canvas,this.view,event), {x,y}=point;
    const {tractor,player,flags}=this.s;
    if (this.s.afloat) {
      if (this.cast) return;
      const aim=aimCast(this.s,point);
      if (aim) this.armCast(aim);
      else this.route=walkTo(player,point,flags,boatWalkable);
      return;
    }
    this.drift=null;
    if (tractor.riding) {
      this.route=walkTo(player,point,flags,this.landCollision(true));
      return;
    }
    if (!this.cast && Math.hypot(x-tractor.x,y-tractor.y+18)<47) {
      if (nearTractor(player,tractor,flags)) return this.useTractor();
      // Approach the parked tractor just short of its wheels.
      const dx=player.x-tractor.x,dy=player.y-tractor.y,d=Math.hypot(dx,dy);
      const approach={x:tractor.x+dx/d*37,y:tractor.y+dy/d*37};
      this.route=walkTo(player,approach,flags,this.landCollision());
      return;
    }
    if (this.parkedCast?.site && Math.hypot(x-this.parkedCast.site.x,y-this.parkedCast.site.y+23)<43) {
      return this.resumeRod();
    }
    const nearby=markers.filter(m=>activityVisible(this.s,m)&&(m.type!=='seeds'||!this.s.seedsGiven)&&canInteract(this.s.player,m,this.s.flags)&&Math.hypot(x-m.x,y-m.y)<29)
      .sort((a,b)=>Math.hypot(x-a.x,y-a.y)-Math.hypot(x-b.x,y-b.y));
    const tree=!this.cast&&!this.casting&&this.nearbyTree(point);
    if (tree) return this.act(tree);
    const logs=!this.cast&&!this.casting&&this.nearbyLogs(point);
    if (logs) return this.act(logs);
    if (!this.cast&&nearby[0]?.type==='plot'&&fieldWork(this.s,nearby[0].id)==='grass') return this.act(nearby[0]);
    const cell=farmTile(x,y);
    if (this.isLessonSquare(cell,true)&&!this.cast&&canInteract(player,cell,flags)) {
      return this.act({...cell,type:'lesson'});
    }
    if (careTools.includes(this.activeTool)&&farmGround(cell,flags)&&canInteract(player,cell,flags)) {
      if (this.s.farm[cell.id]!=='tilled') return this.useHoe(cell);
      return;
    }
    if (cell&&this.s.farm[cell.id]==='tilled'&&canInteract(player,cell,flags)) return this.act(cell);
    const aim=!this.cast&&aimCast(this.s,{x,y});
    if (aim && !this.s.buckets[aim.target]) this.armCast(aim);
    else if (nearby.length && !this.cast) this.act(nearby[0]);
    else {
      const route=walkTo(this.s.player,{x,y},this.s.flags,this.landCollision());
      if (route.length) { this.cancelFarmAction();this.cast=null;this.casting=null;this.route=route; }
    }
  }
  wakeUp() {
    if (!this.s.wake||this.upright||this.waking!==undefined) return;
    this.sound.unlock(this.s.settings,'farm');
    this.sound.play('quest',this.s.settings);
    if (this.s.settings.reduced||matchMedia('(prefers-reduced-motion: reduce)').matches) return this.finishWaking();
    this.waking=0;
    this.refresh();
  }
  finishWaking() {
    this.waking=undefined;
    this.s.wake=false;
    this.s.indoors=true;
    this.s.room={...cabinStart};
    this.canvas.focus({preventScroll:true});
    this.save();
    this.refresh();
  }
  openCabin() {
    enterCabin(this.s);
    this.cast=null;this.casting=null;this.effect=null;
    this.resetInput();
    this.updateView(true);
    this.sound.sync(this.s.settings,'farm');
    this.flashScene();
    this.save();
    this.refresh();
  }
  leaveCabin() {
    this.resetInput();
    this.s.indoors=false;
    this.s.player={...start,facing:'south'};
    this.sound.sync(this.s.settings,this.area());
    this.flashScene();
    this.updateView(true);
    this.stepFocus();
    this.save();
    this.refresh();
  }
  flashScene() {
    this.frame.classList.remove('island-awake');
    void this.canvas.offsetWidth;
    this.frame.classList.add('island-awake');
  }
  useFixture(fixture=closeFixture(this.s.room)) {
    if (!fixture || !inCabin(this.s) || this.s.wake || this.dialog.open) return;
    this.route=[];this.cabinTarget=null;
    if (fixture.id==='door') return this.leaveCabin();
    if (fixture.id==='chest') return this.show('chest');
    if (fixture.id==='bed') {
      const result=restInCabin(this.s);
      if (this.s.wake) { this.resetInput();this.flashScene(); }
      return this.accept(result);
    }
    this.s.windowOpen=!this.s.windowOpen;
    this.sound.play('confirm',this.s.settings);
    this.save();
    this.refresh();
  }
  updateView(snap=false,delta=16.7) {
    const {player}=this.s, v=this.view;
    if (snap) this.lookAhead={x:0,y:0};
    const direction=player.facing, drift=1-Math.exp(-delta/220);
    const dx=this.moving&&!this.s.settings.reduced?(direction.endsWith('east')?54:direction.endsWith('west')?-54:0):0;
    const dy=this.moving&&!this.s.settings.reduced?(direction.startsWith('south')?37:direction.startsWith('north')?-37:0):0;
    this.lookAhead.x+=(dx-this.lookAhead.x)*drift;
    this.lookAhead.y+=(dy-this.lookAhead.y)*drift;
    const [floatX,floatY]=this.cast?.point??[player.x,player.y];
    const dxToFloat=floatX-player.x, dyToFloat=floatY-player.y;
    const blend=snap||this.s.settings.reduced?1:1-Math.exp(-delta/110);
    const castWidth=clamp((Math.hypot(dxToFloat,dyToFloat)-155)/135,0,1);
    const base=this.baseView??1024, wide=this.wideView??1152;
    v.width+=(base+(wide-base)*castWidth-v.width)*blend;
    v.height=v.width/(this.aspect??16/9);
    const x=clamp(player.x-v.width*.50+this.lookAhead.x+dxToFloat*.25,0,ISLAND_WIDTH*32-v.width);
    const floatShift=dyToFloat-clamp(dyToFloat,-v.height*.35,v.height*.23);
    const y=clamp(player.y-v.height*.52+this.lookAhead.y+floatShift,0,ISLAND_HEIGHT*32-v.height);
    v.x+=(x-v.x)*blend;v.y+=(y-v.y)*blend;
  }
  animate(time) {
    requestAnimationFrame(next=>this.animate(next));
    const delta=this.lastFrame?Math.min(50,time-this.lastFrame):0;
    this.lastFrame=time;
    if (this.upright || document.hidden) return;
    if (this.waking!==undefined) {
      this.waking+=delta;
      if (this.waking>=wakeDuration) this.finishWaking();
    } else if (!this.s.wake && !this.dialog.open) {
      const result=tick(this.s,delta);
      if (result) {
        this.cast=null;this.parkedCast=null;this.drift=null;this.casting=null;this.resetInput();this.accept(result);
      } else {
        this.moving=false;
        this.finishFarmAction();
        if (this.effect?.waitForChop&&!this.toolAnimationBusy()) {
          this.sound.play('chop',this.s.settings);
          this.effect.waitForChop=false;
        }
        this.checkParkedRod();
        if (this.s.time>=MIDNIGHT) { this.cast=null;this.drift=null;this.casting=null; }
        else if (this.cast) this.fishFrame(delta);
        if (this.drift && !this.cast && this.s.age>=this.drift.again) {
          this.startCast(this.drift.aim);
          if (!this.cast) this.drift=null;
        }
        if (!this.cast && delta>0) this.move(delta);
        if (this.rodApproach && !this.route.length) {
          this.rodApproach=false;
          this.pickUpRod();
        }
        if (inCabin(this.s)) {
          if (this.cabinTarget && closeFixture(this.s.room)===this.cabinTarget && this.route.length===0) {
            this.useFixture(this.cabinTarget);
          }
        } else {
          this.updateView(false,delta);
          this.stepFocus();
        }
      }
    }
    if (time-this.lastSave>3000 && !this.s.wake && !this.dialog.open) {
      this.lastSave=time;
      this.save();
    }
    this.sound.weather(inCabin(this.s)?0:islandWeather(this.s.day,this.s.time).rain,this.s.settings);
    this.renderer.drawIsland(this,time);
    this.refresh();
  }
  toolAnimationBusy() {
    const {effect,s}=this;
    return !!(effect&&!effect.interrupted&&!s.settings.reduced&&
      s.age<effect.until-effect.duration*(1-toolContact(effect)));
  }
  cancelFarmAction() {
    if (!this.farmAction) return;
    this.farmAction=null;
    this.effect=null;
  }
  queueFarmAction(effect,target,commit) {
    if (this.toolAnimationBusy() || this.s.time>=MIDNIGHT) return;
    this.resetInput();
    const {player,settings}=this.s;
    const dx=target.x-player.x,dy=target.y-player.y;
    if (Math.hypot(dx,dy)>8) player.facing=farmerHeading(dx,dy,player.facing);
    const duration=visualDuration(effect);
    this.effect={effect,target,duration,until:this.s.age+duration};
    this.hoeTarget=farmCell(target.id);
    this.focus=careTools.includes(this.activeTool)&&this.hoeTarget?{...target,type:'hoe'}:target;
    this.farmAction={commit,contact:this.s.age+duration*toolContact(this.effect)};
    if (settings.reduced) this.finishFarmAction(true);
    this.refresh();
  }
  finishFarmAction(immediate=false) {
    const pending=this.farmAction;
    if (!pending || !immediate&&this.s.age<pending.contact) return;
    this.farmAction=null;
    const result=pending.commit();
    if (result.ok) {
      Object.assign(this.effect,{crop:result.crop,item:result.item});
      const sound={till:'plant',clear:'chop'}[result.effect]??result.effect;
      this.sound.play(sound,this.s.settings);
      this.save();
    } else this.effect=null;
    this.notify(result.message);
    this.stepFocus();
  }
  landCollision(vehicle=false) {
    const base=vehicle?tractorWalkable:walkable;
    const {player,tractor,treeCuts,fields,groundCleared}=this.s;
    const parkedDistance=(x,y)=>((x-tractor.x)/24)**2+((y-tractor.y+5)/17)**2;
    return (x,y,flags)=>base(x,y,flags)&&!this.renderer.terrain.blocks(x,y,treeCuts,vehicle,player,fields,groundCleared)&&
      (tractor.riding||parkedDistance(x,y)>=1||parkedDistance(x,y)>=parkedDistance(player.x,player.y));
  }
  nearbyTree(tap) {
    const {player,flags,treeCuts}=this.s;
    const trees=this.renderer.terrain.nearbyObstacles(player.x,player.y,63)
      .filter(p=>p.kind==='tree'&&p.region<=openRegion(flags)&&treeCuts[treeKey(p)]!==3&&
        (!p.field||fieldWork(this.s,p.field)&&available(markerById[p.field],flags))&&
        (!tap||(p.field||this.activeTool==='axe')&&Math.hypot(p.x-tap.x,(p.y-tap.y)*.72)<36)&&
        [.25,.5,.75].every(k=>walkable(player.x+(p.x-player.x)*k,player.y+(p.y-player.y)*k,flags)));
    const origin=tap??player;
    const distance=p=>Math.hypot(p.x-origin.x,p.y-origin.y);
    const tree=trees.sort((a,b)=>distance(a)-distance(b))[0];
    if (tree) return {...tree,type:'tree',id:treeKey(tree),key:treeKey(tree)};
    return null;
  }
  nearbyLogs(tap) {
    const {player,logDrops,flags}=this.s;
    for (const key of Object.keys(logDrops)) {
      const [x,y]=key.split(',').map(Number);
      const region=regionAt(x,y);
      if (region>openRegion(flags)||Math.hypot(x-player.x,y-player.y)>63||
          tap&&Math.hypot(x-tap.x,y-tap.y)>27) continue;
      if (![.25,.5,.75].every(k=>walkable(player.x+(x-player.x)*k,player.y+(y-player.y)*k,flags))) continue;
      return {id:key,key,x,y,region,type:'logs'};
    }
    return null;
  }
  move(delta) {
    const down=(a,b)=>Number(this.keys.has(a)||this.keys.has(b));
    let dx=clamp(this.input[0]+down('d','arrowright')-down('a','arrowleft'),-1,1);
    let dy=clamp(this.input[1]+down('s','arrowdown')-down('w','arrowup'),-1,1);
    const indoors=inCabin(this.s), p=indoors?this.s.room:this.s.player;
    const driving=!indoors&&this.s.tractor.riding;
    const canWalk=indoors?cabinWalkable:this.s.afloat?boatWalkable:this.landCollision(driving);
    let stepLimit=Infinity;
    if (!dx && !dy) {
      while (this.route.length&&Math.hypot(this.route[0].x-p.x,this.route[0].y-p.y)<2) this.route.shift();
      if (this.route.length) {
        const [point]=this.route;
        const x=point.x-p.x,y=point.y-p.y,distance=Math.hypot(x,y);
        dx=x/distance;dy=y/distance;stepLimit=distance;
      }
    }
    if (!dx&&!dy) { this.driveSpeed=0;return; }
    const effect=this.effect;
    if (this.toolAnimationBusy()) return;
    if (driving) this.driveSpeed=(this.driveSpeed??0)+(TRACTOR_SPEED-(this.driveSpeed??0))*(1-Math.exp(-delta/110));
    const speed=indoors?190:this.s.afloat?155:driving?this.driveSpeed:WALK_SPEED;
    const before={x:p.x,y:p.y}, factor=Math.min(stepLimit,delta*speed/1000/Math.max(1,Math.hypot(dx,dy)));
    const x=p.x+dx*factor,y=p.y+dy*factor;
    if (driving) {
      const next=tractorStep(before,dx*factor,dy*factor,
        (px,py)=>canWalk(px,py,this.s.flags),stepLimit===Infinity);
      p.x=next.x;p.y=next.y;
    } else if (canWalk(x,y,this.s.flags)) { p.x=x;p.y=y; }
    else {
      if (canWalk(x,p.y,this.s.flags)) p.x=x;
      if (canWalk(p.x,y,this.s.flags)) p.y=y;
    }
    const movedX=p.x-before.x,movedY=p.y-before.y;
    this.moving=movedX!==0||movedY!==0;
    p.facing=this.moving&&!driving?farmerHeading(movedX,movedY,p.facing):farmerHeading(dx,dy,p.facing);
    if (!this.moving) { this.route=[];this.driveSpeed=0; }
    else {
      if (effect) effect.interrupted=true;
      const travelled=Math.hypot(movedX,movedY);
      this.distance=(this.distance+travelled)%stride;
      if (driving) this.tractorTravel+=travelled;
      if (!driving&&!this.s.afloat) this.stepDistance+=travelled;
      if (!driving&&!this.s.afloat && this.stepDistance>=stride/2) {
        this.stepDistance%=stride/2;
        this.sound.play('step',this.s.settings);
      }
      this.sound.sync(this.s.settings,this.area());
    }
  }
  stepFocus() {
    const {player,flags,tractor}=this.s;
    if (tractor.riding || this.s.afloat) { this.focus=null;this.hoeTarget=null;return; }
    if (this.farmAction) return;
    const previous=this.focus;
    const [dx,dy]=facingVector[player.facing];
    const here=farmTile(player.x,player.y), ahead=farmTile(player.x+dx*36,player.y+dy*36);
    const reach=cell=>cell&&canInteract(player,cell,flags);
    const nearby=[...new Set([ahead,here,...[-42,0,42].flatMap(x=>[-32,0,32].map(y=>farmTile(player.x+x,player.y+y)))])].filter(reach);
    const teaching=nearby.find(cell=>cell.id===this.s.lessonPlot&&this.isLessonSquare(cell))??
      nearby.find(cell=>this.isLessonSquare(cell));
    if (teaching) {
      this.hoeTarget=teaching;
      this.focus={...teaching,type:'lesson'};
      return;
    }
    const fieldGrass=this.activeTool==='shears'&&markers.find(marker=>
      marker.type==='plot'&&fieldWork(this.s,marker.id)==='grass'&&canInteract(player,marker,flags));
    if (fieldGrass) { this.hoeTarget=null;this.focus=fieldGrass;return; }
    if (careTools.includes(this.activeTool)) {
      this.hoeTarget=nearby.find(cell=>farmGround(cell,flags)&&
        (this.activeTool==='hoe'||this.farmToolAction(cell)==='Clear grass'));
      if (this.hoeTarget) {this.focus={...this.hoeTarget,type:'hoe'};return;}
    } else this.hoeTarget=null;
    const beds=nearby.filter(cell=>this.s.farm[cell.id]==='tilled'&&!careTools.includes(this.activeTool));
    const targets=[...markers,...beds].filter(m=>activityVisible(this.s,m)&&(m.type!=='seeds'||!this.s.seedsGiven)&&canInteract(player,m,flags)).sort((a,b)=>
      Math.hypot(a.x-player.x,a.y-player.y)-Math.hypot(b.x-player.x,b.y-player.y));
    const distance=m=>Math.hypot(m.x-player.x,m.y-player.y);
    const pickup=targets.find(m=>m.type==='seeds');
    const watering=this.manualCan&&targets.find(m=>m.type==='plot'&&plotAction(this.s,m.id,'can')==='water');
    this.focus=pickup||watering||(previous && targets.includes(previous) && distance(previous)-distance(targets[0])<8?previous:targets[0]);
    if (!this.focus && this.activeTool==='axe') this.focus=this.nearbyTree();
    if (!this.focus) this.focus=this.nearbyLogs();
    if (this.parkedCast && Math.hypot(this.parkedCast.site.x-player.x,this.parkedCast.site.y-player.y)<51) {
      this.focus={...this.parkedCast.site,id:'parked-rod',type:'parked-rod'};
    }
    if (nearTractor(player,tractor,flags) && (!this.focus || this.focus.type!=='seeds'&&distance(tractor)<distance(this.focus))) {
      this.focus={...tractor,id:'tractor',type:'tractor'};
    }
  }
  isLessonSquare(cell,allowNew=false) {
    if (!cell||!farmLesson(this.s)) return false;
    if (!farmGround(cell,this.s.flags)) return false;
    if (this.s.farm[cell.id]==='tilled') return true;
    if (this.s.lessonPlot===cell.id) return true;
    if (this.s.lessonPlot&&!(allowNew&&this.activeTool==='shears'&&this.farmToolAction(cell)==='Clear grass')) return false;
    return !this.s.farm[cell.id]&&farmGround(cell,this.s.flags)&&!this.renderer.terrain.farmBlocked(cell,this.s);
  }
  preferredCrop(m) {
    return bedSeed(this.s,m,this.manualSeed);
  }
  label(m) {
    const s=this.s;
    switch (m.type) {
      case 'home': return 'Enter cabin';
      case 'tractor': return 'Hop on';
      case 'lesson': return lessonActions[farmLesson(s,m.id)]??
        (this.hasSeeds()?'Sow '+crops[this.preferredCrop(m)].name:'Find seeds');
      case 'hoe': {
        const action=this.farmToolAction(m);
        if (this.activeTool==='shears') return action==='Clear grass'?'Clear grass':'Use hoe';
        if (action==='Clear grass') return 'Use shears';
        const obstruction=this.renderer.terrain.farmObstruction(m,s);
        return {rock:'Move stone',stump:'Pull stump',tree:'Tree in the way',tractor:'Tractor in the way',bed:'Bed in the way'}[obstruction?.kind]??
          action??'Crop planted';
      }
      case 'tree': return 'Chop';
      case 'logs': return 'Pick up logs';
      case 'parked-rod': return s.age>=(this.parkedCast?.bite??Infinity)?'Hook fish':'Pick up rod';
      case 'workshop': return 'Talk to Nori';
      case 'boat': return m.id==='shell-boat'&&s.gear.rig?'Boat trips':m.name;
      case 'plot': {
        const work=fieldWork(s,m.id);
        if (work) return this.manualCan?'Needs clearing':work==='tree'?'Chop tree':'Clear grass';
        const action=plotAction(s,m.id,this.manualCan?'can':undefined);
        return {plant:'Sow '+crops[this.preferredCrop(m)].name,water:'Water',harvest:'Harvest'}[action]??
          ({growing:'Growing',ready:'Crop ready',empty:'Soil watered'}[phase(s,m.id)]);
      }
      case 'fish': return s.buckets[m.id]?'Collect catch':'Cast';
      case 'basket': return s.basket===null?'Set tide basket':s.age<s.basket?'Basket soaking':'Check basket';
      case 'seeds': return 'Take seeds';
      case 'shop': return firstSaleFish(s)?'Sell fish · +'+goods[firstSaleFish(s)].price:'Trade with Mira';
      case 'clear': return 'Clear · '+m.cost+' coins';
      case 'berry': return 'Pick berries';
      case 'shell': return 'Pick up shell';
      default: return m.name;
    }
  }
  guidance() {
    const s=this.s;
    if (this.casting) return {text:'Tap in gold for a long cast.',icon:'rod'};
    if (this.cast || this.dialog.open || s.afloat || inCabin(s)) return null;
    if (s.time>=BEDTIME) return {target:'cabin',text:'Head home to sleep.',icon:'bag'};
    const lesson=farmLesson(s,this.focus?.type==='lesson'?this.focus.id:s.lessonPlot);
    if (lesson) {
      if (lesson==='sow'&&!this.hasSeeds()) {
        const atCabin=canRecoverSeeds(s)||Object.keys(crops).some(id=>s.chest[id+'Seed']);
        return {target:atCabin?'cabin':'mira-shop',text:atCabin?'Find seeds in your cabin chest.':'Get a seed packet from Mira.',icon:'seed'};
      }
      const [text,icon]={grass:['Choose a grassy square and cut it with shears.','shears'],till:['Use the hoe to till the cleared ground.','hoe'],
        sow:['Sow your first seed.','seed'],water:['Water your seed. It needs time to grow.','can']}[lesson];
      if (this.focus?.type==='lesson') return {text:{
        grass:'Tap Clear grass to choose this square.',till:'Tap Till soil to make your bed.',
        sow:'Tap Sow to plant a seed.',water:'Tap Water, then give your seed time to grow.',
      }[farmLesson(s,this.focus.id)],icon};
      return {target:s.lessonPlot,text,icon};
    }
    if (careTools.includes(this.activeTool)&&!s.tractor.riding&&this.focus?.type!=='plot') {
      return {text:this.hoeTarget?'Choose a square to work.':'Find open ground to work.',icon:this.activeTool};
    }
    if (!s.seedsGiven && !s.sold) return {target:'seed-basket',text:'Pick up the seed basket.',icon:'seed'};
    if (!s.watered && !s.sold) {
      const dry=Object.keys(s.beds).find(id=>phase(s,id)==='dry');
      if (dry) return {target:dry,text:'Water the soil.',icon:'can'};
      if (canRecoverSeeds(s)) return {target:'cabin',text:'Find spare seeds in your cabin chest.',icon:'seed'};
      return {text:'Till some grassland and plant a seed.',icon:'seed'};
    }
    if (!s.sold) return firstSaleFish(s)?{target:'mira-shop',text:'Take your fish to Mira.',icon:firstSaleFish(s)}:
      {target:'pond-fish',text:'Follow the pond path and cast from the bank.',icon:'rod'};
    if (!s.flags['first-brush']) {
      return fieldWork(s,'extra-bed')==='tree'?
        {target:'extra-bed',text:'Chop the tree for a new bed.',icon:'axe'}:
        {target:'extra-bed',text:'Clear the grass with shears.',icon:'shears'};
    }
    const status=requestStatus(s);
    if (!status) return null;
    const {request,gate,found,ready}=status;
    if (ready) return {target:'mira-shop',text:'Bring your catch and supplies to Mira.',icon:request.catch};
    if (gate) {
      const missing=Math.max(0,markerById[gate].cost-s.coins);
      return {target:missing?'mira-shop':gate,text:missing?'Sell fish or crops for '+missing+' more coins.':
        'Clear the path to '+markerById[gate].name+'.',icon:missing?'bag':'axe'};
    }
    const crop=Object.keys(request.items).find(id=>crops[id]&&!s.bag[id]);
    if (found && crop) {
      const planted=Object.keys(s.beds).find(id=>s.beds[id].crop===crop);
      const empty=Object.keys(s.farm).find(id=>s.farm[id]==='tilled'&&!s.beds[id]);
      return {target:planted??(s.bag[crop+'Seed']?empty:'mira-shop'),
        text:'Grow '+goods[crop].name+' for Mira.',icon:crop};
    }
    return {target:request.spot,text:request.catch==='shorecrab'?'Tide pools · Cast into gold bubbles':request.hint,icon:request.catch};
  }
  hasSeeds() {
    return Object.keys(crops).some(id=>this.s.bag[id+'Seed']);
  }
  shoreAim(deep=false) {
    const {s}=this, {x,y}=s.player;
    const key=[x,y,s.sold,s.request,s.afloat,s.gear.rod,openRegion(s.flags)].join(':');
    if (this.shoreKey!==key) { this.shoreKey=key;this.shoreSpots={}; }
    if (!(deep in this.shoreSpots)) this.shoreSpots[deep]=findCast(s,deep);
    return this.shoreSpots[deep];
  }
  schoolAim() {
    const s=this.s;
    if (!s.sold) return null;
    const wanted=requestStatus(s)?.request.catch;
    let best=null, bestRange=Infinity;
    for (const marker of Object.values(markerById)) {
      if (marker.type!=='fish') continue;
      const point=movingSchool(marker,s.age);
      const aim=aimCast(s,point);
      if (aim?.target!==marker.id) continue;
      const range=Math.hypot(point.x-s.player.x,point.y-s.player.y);
      if (marker.id==='shell-fish' && wanted==='shorecrab') return aim;
      if (range<bestRange) { best=aim;bestRange=range; }
    }
    return best;
  }
  armCast(aim) {
    if (!aim || this.casting || this.cast || this.s.tractor.riding || this.toolAnimationBusy()) return;
    if (this.parkedCast) return this.notify('Pick up your other rod first.');
    if (!this.s.sold && !Object.values(this.s.catches).some(Boolean)) return this.startCast(aim);
    this.resetInput();
    this.casting={aim,started:this.s.age};
    this.activeTool='rod';
    this.refresh();
  }
  finishAim() {
    const pending=this.casting;
    this.casting=null;
    const accuracy=this.s.settings.assist?.98:castAccuracy(this.s.age-pending.started);
    const aim=timedAim(this.s,pending.aim,accuracy);
    if (!aim) return this.notify('Cast again when the pointer reaches gold.');
    this.startCast(aim,true);
  }
  parkRod() {
    if (!this.cast || this.cast.fight || this.s.afloat || this.drift) return;
    const cast=this.cast;
    cast.bite=Math.max(cast.bite,this.s.age+6200);
    cast.end=cast.bite+45_000;
    cast.site={...this.s.player};
    this.parkedCast=cast;
    this.cast=null;
    this.activeTool=null;
    this.teach('park','Come back when the bobber splashes.');
    this.stepFocus();
  }
  checkParkedRod() {
    const cast=this.parkedCast;
    if (!cast) return;
    if (this.s.age>=cast.end||this.s.time>=MIDNIGHT) { this.parkedCast=null;return; }
    if (!cast.splash&&this.s.age>=cast.bite) {
      cast.splash=true;
      this.sound.play('splash',this.s.settings);
      this.notify('Your rod has a bite!');
    }
  }
  resumeRod() {
    const site=this.parkedCast?.site;
    if (!site || this.cast || this.casting || this.s.tractor.riding || this.s.time>=MIDNIGHT) return;
    if (this.pickUpRod()) return;
    this.route=walkTo(this.s.player,site,this.s.flags,this.landCollision());
    this.rodApproach=this.route.length>0;
  }
  pickUpRod() {
    const placed=this.parkedCast;
    if (!placed||Math.hypot(this.s.player.x-placed.site.x,this.s.player.y-placed.site.y)>=3) return false;
    this.resetInput();
    this.s.player.facing=placed.site.facing;
    this.cast=placed;
    this.parkedCast=null;
    this.activeTool='rod';
    if (placed.splash && hookFish(this.s,placed)) {
      this.sound.play('collect',this.s.settings);
      this.teach('reel','Hold to reel. Let go when it tugs.');
      if (this.s.settings.assist) { placed.fight.progress=1;this.fishFrame(0); }
    }
    return true;
  }
  startCast(aim,timed=false) {
    if (this.cast || this.s.tractor.riding || this.dialog.open || this.upright || this.toolAnimationBusy()) return;
    if (aim && this.s.buckets[aim.target]) {
      this.notify('Collect the catch at the fishing post first.');return;
    }
    const cast=castFromShore(this.s,aim,{timed});
    if (!cast) {
      if (this.s.energy<3) this.notify('Eat something to get your energy back.');
      else if (aim) this.notify('Head home to sleep.');
      return;
    }
    this.resetInput();
    this.cast=cast;
    this.effect=null;
    this.activeTool='rod';
    this.sound.unlock(this.s.settings,this.area());
    const {x,y,facing}=this.s.player;
    this.s.player.facing=farmerHeading(cast.point[0]-x,cast.point[1]-y,facing);
    this.refresh();
  }
  holdLine(holding) {
    if (this.cast?.fight) this.cast.fight.holding=holding;
  }
  nudgeLure() {
    const cast=this.cast;
    if (!cast || cast.fight || cast.splash || this.s.age>=cast.bite || this.s.age<(cast.lastNudge??0)+450) return;
    cast.lastNudge=this.s.age;
    const earlier=Math.min(240,Math.max(0,cast.bite-this.s.age-340));
    cast.bite-=earlier;
    cast.end-=earlier;
    this.sound.play('splash',this.s.settings);
  }
  startDrift(deep) {
    const aim=this.shoreAim(deep);
    if (!aim || this.s.buckets[aim.target] || this.s.energy<3) return this.notify('Find clear water and make room for a catch.');
    this.dialog.close();
    this.drift={aim,again:this.s.age};
    this.refresh();
  }
  travelMoonwater() {
    this.cast=null;this.casting=null;this.drift=null;
    const result=sailExpedition(this.s);
    if (result.ok && this.dialog.open) this.dialog.close();
    this.accept(result);
  }
  fishFrame(delta) {
    const cast=this.cast;
    if (this.drift && !cast.fight && this.s.age>=cast.bite+430 && hookFish(this.s,cast)) cast.fight.gentle=true;
    if (cast.fight) {
      if (this.drift) cast.fight.holding=!cast.fight.tugging;
      const wasTugging=cast.fight.tugging;
      const outcome=workLine(this.s,cast,delta);
      if (!wasTugging && cast.fight.tugging) this.sound.play('splash',this.s.settings);
      if (outcome) {
        this.cast=null;
        if (outcome==='landed') {
          const [x,y]=cast.point, pull=.77, player=this.s.player;
          cast.landing=wetReelPoint(cast.point,[x+(player.x-x)*pull,y+(player.y-y)*pull],fishingWaterBody);
          this.accept(reel(this.s,cast,{sell:!!this.drift&&this.s.settings.sellDrift}),markerById[cast.target]);
          if (this.drift) {
            if (this.s.energy<3 || this.s.buckets[cast.target]) this.drift=null;
            else this.drift.again=this.s.age+1500;
          }
        } else {
          this.drift=null;
          this.notify('It got away. Give the line a little slack next time.');
        }
      }
    } else if (this.s.age>cast.end) {
      this.cast=null;this.notify('The fish swam off. Try another cast.');
    } else if (!cast.splash && this.s.age>=cast.bite) {
      cast.splash=true;this.sound.play('splash',this.s.settings);
    } else if (!cast.nudge && this.s.age>=cast.bite-620) {
      cast.nudge=true;this.sound.play('collect',this.s.settings);
    }
  }
  refresh() {
    const {s,focus}=this;
    const indoors=inCabin(s);
    this.hud.hidden=s.wake;
    this.wake.hidden=!s.wake||this.waking!==undefined;
    this.frame.classList.toggle('island-indoors',indoors);
    this.frame.classList.toggle('island-driving',s.tractor.riding);
    this.frame.classList.toggle('island-afloat',s.afloat);
    if (s.wake) { this.moving=false;return; }
    const hour=(8+Math.floor(s.time/HOUR))%24;
    const coast=s.afloat?'Moonwater':regions[regionAt(s.player.x,s.player.y)]?.name??regions[0].name;
    const status=String(hour).padStart(2,'0')+':00  '+(hour>=18||hour<5?'☾':'☀');
    const key=status+'|'+Math.ceil(s.energy/25);
    if (this.statusKey!==key) {
      this.statusKey=key;
      const meter=el('span',{class:'island-energy','aria-label':'Energy '+Math.ceil(s.energy)+'%'});
      for (let i=0;i<4;i++) meter.append(el('i',{class:i<Math.ceil(s.energy/25)?'full':''}));
      this.status.replaceChildren(el('time',{},status),meter);
    }
    if (this.coinCount!==s.coins) { this.coinCount=s.coins;byId('coins').textContent=s.coins; }
    if (this.coast!==coast) { this.coast=coast;byId('location').textContent=coast; }
    if (indoors) {
      this.guide=null;
      const firstMorning=s.day===1&&!s.seedsGiven&&!this.dialog.open;
      this.hint.hidden=!firstMorning;
      if (firstMorning && this.hintText!=='Walk to the steps to go outside.') {
        this.hintText='Walk to the steps to go outside.';
        this.hint.textContent=this.hintText;
      }
      this.deepCast.hidden=true;
      this.fightStatus.hidden=true;
      this.action.classList.remove('line-tugging');
      const found=closeFixture(s.room);
      const label=found?this.fixtureLabel(found):'Look around';
      if (this.actionKey!==label) { this.actionKey=label;this.action.textContent=label; }
      this.action.disabled=!found||this.dialog.open;
      this.action.hidden=!found;
      this.actionStatus.hidden=true;
      this.tackleButton.hidden=true;this.returnBoat.hidden=true;this.rodRest.hidden=true;this.castMeter.hidden=true;
      return;
    }
    this.guide=this.guidance();
    this.hint.hidden=!this.guide;
    if (this.guide && this.hintText!==this.guide.text) {
      this.hintText=this.guide.text;
      this.hint.replaceChildren(icon(this.guide.icon),document.createTextNode(this.guide.text));
    }
    const fight=this.cast?.fight;
    const paused=this.cast && s.age<this.cast.bite;
    const driving=s.tractor.riding;
    const shore=!driving&&!this.moving&&!this.cast&&!this.dialog.open&&s.time<MIDNIGHT&&(!focus||focus.type==='fish')&&this.shoreAim();
    this.fishingAim=shore&&!this.s.buckets[shore.target]?shore:null;
    const offshoreCatch=s.afloat&&s.buckets['offshore-fish'];
    const bedtime=this.canReturnToBed(shore);
    const label=bedtime?'Return to bed':this.casting?'Cast now':this.drift?'Stop drift line':
      offshoreCatch?'Collect catch':driving?'Hop off':fight?(fight.tugging?'Release to rest':'Hold to reel'):
      this.cast?(paused?'Watch the bobber':'Hook fish'):
      focus?this.label(focus):shore?'Cast':'Explore';
    const contextTool=this.cast?'rod':focus?.type==='clear'||focus?.type==='tree'?'axe':focus?.type==='fish'?'rod':
      focus?.type==='plot'?fieldWork(s,focus.id)?'axe':label==='Water'?'can':'seed':this.activeTool;
    const picture=bedtime?'bag':label==='Clear grass'?'island-cel-shears':label==='Till soil'?'hoe':focus?.type==='lesson'?(label==='Water'?'can':'seed'):label==='Pick up logs'?'wood':
      this.casting||focus?.type==='parked-rod'?'rod':focus?.type==='tree'?'axe':focus?.type==='hoe'?'hoe':driving||focus?.type==='tractor'?'island-tractor-southeast':label==='Cast'?'rod':label==='Explore'||label==='Growing'?null:
      this.cast?'rod':focus?.type==='seeds'?'island-cel-seed-basket':focus?.type==='shop'?(firstSaleFish(s)||'bag'):
      focus?.type==='basket'?'island-tide-basket':focus?.type==='boat'?'island-cove-boat':
      focus?.type==='shell'?'shell':focus?.type==='berry'?'berry':focus?.type==='plot'||focus?.type==='clear'||focus?.type==='fish'?contextTool:null;
    const actionKey=label+':'+picture;
    if (this.actionKey!==actionKey) {
      this.actionKey=actionKey;
      this.action.replaceChildren(...(picture?[icon(picture)]:[]),document.createTextNode(label));
    }
    const passive=['Explore','Growing','Soil watered','Crop ready','Crop planted','Needs clearing','Tree in the way','Tractor in the way','Bed in the way','Basket soaking','Use hoe','Use shears'].includes(label);
    this.action.hidden=passive;
    this.action.disabled=passive||this.dialog.open||this.toolAnimationBusy();
    this.actionStatus.hidden=!passive||label==='Explore';
    if (!this.actionStatus.hidden&&this.actionStatus.textContent!==label) this.actionStatus.textContent=label;
    const canNudge=!!(this.cast&&s.request>0&&!this.cast.fight&&s.age<this.cast.bite&&!this.drift);
    const secondary=canNudge?'Nudge lure':'Cast farther';
    if (this.deepCast.textContent!==secondary) this.deepCast.textContent=secondary;
    this.deepCast.hidden=!!this.casting||!canNudge&&!(s.sold && shore && !this.drift && !this.parkedCast && !s.buckets[shore.target] && (this.schoolAim()||this.shoreAim(true)));
    this.rodRest.hidden=!this.cast||!!this.cast.fight||s.afloat||!!this.drift||this.dialog.open;
    this.castMeter.hidden=!this.casting;
    if (this.casting) {
      const power=castAccuracy(s.age-this.casting.started);
      this.castNeedle.style.left=(power*100)+'%';
      this.castMeter.setAttribute('aria-valuenow',Math.round(power*100));
    }
    this.returnBoat.hidden=!s.afloat||this.dialog.open;
    this.tackleButton.hidden=!s.request||!shore||!!this.drift||s.time>=MIDNIGHT;
    this.fightStatus.hidden=!fight;
    this.action.classList.toggle('line-tugging',!!fight?.tugging);
    if (fight) {
      this.fightFill.style.width=(fight.progress*100)+'%';
      this.tensionFill.style.width=(fight.tension*100)+'%';
      this.fightStatus.dataset.strain=fight.tension>.68?'high':'low';
      this.fightStatus.setAttribute('aria-valuenow',Math.floor(fight.progress*100));
    }
    this.tray.querySelectorAll('button').forEach(b=>{
      const pressed=String(b.dataset.tool===this.activeTool);
      if (b.getAttribute('aria-pressed')!==pressed) b.setAttribute('aria-pressed',pressed);
    });
  }
  canReturnToBed(shore) {
    const {s}=this;
    return s.time>=MIDNIGHT || (!s.energy||s.time>=BEDTIME&&!shore)&&
      !this.focus&&!s.tractor.riding&&!s.afloat&&!this.cast&&!this.casting;
  }
  act(target=this.focus) {
    if (this.s.wake || this.upright || this.dialog.open || this.toolAnimationBusy()) return;
    if (inCabin(this.s)) return this.useFixture();
    if (this.canReturnToBed(this.fishingAim)) {
      this.cast=null;this.parkedCast=null;this.drift=null;this.casting=null;
      this.resetInput();this.flashScene();
      return this.accept(returnToBed(this.s));
    }
    if (this.casting) return this.finishAim();
    if (!this.cast&&target?.type==='lesson') {
      const lesson=farmLesson(this.s,target.id), cell=farmCell(target.id);
      if (!lesson||!this.isLessonSquare(cell,true)||!canInteract(this.s.player,cell,this.s.flags)) return;
      this.manualCan=false;
      this.activeTool={grass:'shears',till:'hoe',sow:'seed',water:'can'}[lesson];
      if (lesson==='grass'||lesson==='till') return this.useHoe(cell);
      target=cell;
    }
    if (target?.type==='hoe') {
      const cell=farmCell(target.id);
      if (this.activeTool==='hoe'&&cell&&this.farmToolAction(cell)==='Flatten bed') return this.show('flatten',cell);
      return this.useHoe(cell);
    }
    if (target?.type==='parked-rod') return this.resumeRod();
    if (!this.cast&&target?.type==='tree') return this.queueFarmAction('chop',target,()=>chopTree(this.s,target));
    if (!this.cast&&target?.type==='logs') return this.accept(collectLogs(this.s,target),target);
    if (this.drift) {
      this.cast=null;this.drift=null;
      this.refresh();return;
    }
    if (this.s.afloat&&this.s.buckets['offshore-fish']) return this.show('catch',markerById['offshore-fish']);
    if (this.s.tractor.riding || !this.cast&&target?.type==='tractor') return this.useTractor();
    this.sound.unlock(this.s.settings,this.area());
    this.route=[];
    if (target?.type==='home' && canInteract(this.s.player,target,this.s.flags)) return this.openCabin();
    if (this.s.time>=MIDNIGHT) return;
    if (this.cast) {
      const cast=this.cast;
      if (cast.fight) {
        if (this.s.settings.assist) { cast.fight.progress=1;this.fishFrame(0); }
        else cast.fight.holding=!cast.fight.holding;
      } else if (hookFish(this.s,cast)) {
        this.sound.play('collect',this.s.settings);
        this.teach('reel','Hold to reel. Let go when it tugs.');
        if (this.s.settings.assist) { cast.fight.progress=1;this.fishFrame(0); }
      } else if (this.s.age<cast.bite) this.notify('Wait for the splash.');
      return;
    }
    if (!target) return this.armCast(this.schoolAim()??this.shoreAim());
    if (!activityVisible(this.s,target) || !canInteract(this.s.player,target,this.s.flags)) return;
    if (target.type==='shop') {
      const fish=firstSaleFish(this.s);
      if (fish) {
        const result=trade(this.s,'sell',fish);
        this.accept(result,target);
        if (result.ok) this.show('shop');
        return;
      }
      return this.show('shop');
    }
    if (target.type==='clear') return this.show('clear',target);
    if (target.type==='workshop') return this.show('workshop');
    if (target.id==='shell-boat'&&this.s.gear.rig) return this.show('sailing',target);
    if (target.type==='fish'&&this.s.buckets[target.id]) return this.show('catch',target);
    if (target.type==='fish') {
      const aim=this.shoreAim();
      if (!aim) return this.notify('Step closer to the water to cast.');
      return this.armCast(this.schoolAim()??aim);
    }
    if (target.type==='plot') {
      const action=plotAction(this.s,target.id,this.manualCan?'can':undefined);
      if (!action) return;
      if (careTools.includes(this.activeTool)&&target.id.startsWith('farm:')) return;
      const crop=this.preferredCrop(target);
      if (action==='plant'&&!this.s.bag[crop+'Seed']) return this.show('bag');
      if (action==='chop') return this.queueFarmAction('chop',fieldSites[target.id],()=>interact(this.s,target.id,undefined,'chop'));
      return this.queueFarmAction(action,target,()=>interact(this.s,target.id,crop,action));
    }
    this.accept(interact(this.s,target.id),target);
  }
  farmToolAction(cell) {
    return hoeAction(this.s,cell,!this.s.farm[cell.id]&&this.renderer.terrain.hasFarmCover(cell));
  }
  useHoe(cell) {
    const tool=this.activeTool;
    if (!cell || this.toolAnimationBusy() || !careTools.includes(tool)) return;
    const hasCover=!this.s.farm[cell.id]&&this.renderer.terrain.hasFarmCover(cell);
    const action=hoeAction(this.s,cell,hasCover);
    if (tool==='shears'&&action!=='Clear grass') return this.notify('Use the hoe to till cleared land.');
    if (tool==='hoe'&&action==='Clear grass') return this.notify('Use shears to clear this square first.');
    this.route=[];
    this.sound.unlock(this.s.settings,this.area());
    if (tool==='shears') return this.queueFarmAction('clear',cell,
      ()=>workFarm(this.s,cell.id,false,{expected:action,tool,hasCover}));
    const obstacle=this.renderer.terrain.farmObstruction(cell,this.s);
    if (obstacle?.kind==='rock'||obstacle?.kind==='stump') {
      return this.queueFarmAction('lift',cell,()=>clearFarmGround(this.s,cell.id,obstacle));
    }
    if (obstacle) return this.notify({tree:'Chop the tree first.',tractor:'Move the tractor first.',bed:'Choose a square away from the old bed.'}[obstacle.kind]);
    if (!action) return this.notify('A crop is growing here.');
    this.queueFarmAction('till',cell,
      ()=>workFarm(this.s,cell.id,this.renderer.terrain.farmBlocked(cell,this.s),{expected:action,tool,hasCover}));
  }
  useTractor() {
    if (this.cast || this.toolAnimationBusy()) return;
    this.sound.unlock(this.s.settings,this.area());
    const result=toggleTractor(this.s,this.landCollision());
    if (result.ok) {
      this.resetInput();
      this.driveSpeed=0;this.moving=false;this.effect=null;
      this.stepFocus();
    }
    this.accept(result);
  }
  teach(key,message) {
    if (this.s.taught[key]) return;
    this.s.taught[key]=true;
    this.notify(message);
    this.save();
  }
  notify(message) {
    if (!message) return;
    const target=this.dialog.open?this.dialogMessage:byId('announcements');
    if (!target) return;
    target.hidden=false;
    target.replaceChildren(el('p',{class:'toast'},message));
    clearTimeout(this.toastTimer);
    this.toastTimer=setTimeout(()=>target.replaceChildren(),2600);
  }
  accept(result,target) {
    if (result.ok) {
      if (result.travel) {
        this.resetInput();this.updateView(true);this.stepFocus();
      }
      if (target && !result.travel && result.effect!=='reel') {
        const {player}=this.s;
        const dx=target.x-player.x,dy=target.y-player.y;
        if (Math.hypot(dx,dy)>8) player.facing=farmerHeading(dx,dy,player.facing);
      }
      const effect=target?.type==='clear'?'clear':result.effect;
      const duration=visualDuration(effect);
      const used={plant:'seed',water:'can',clear:'axe',chop:'axe',reel:'rod',till:'hoe'}[effect];
      if (used) this.activeTool=used;
      this.effect={effect,target:result.travel?undefined:target,item:result.item,origin:result.origin,crop:result.crop,duration,until:this.s.age+duration};
      if (effect==='chop') this.effect.waitForChop=true;
      else this.sound.play(effect==='till'?'plant':result.effect,this.s.settings);
      this.save();
    }
    this.notify(result.message);
    this.refresh();
  }
  save() {
    try { localStorage.setItem(SAVE,JSON.stringify(this.s)); }
    catch {
      if (!this.saveError) { this.saveError=true;this.notify('This browser could not save your island.'); }
    }
  }
  renderTools() {
    this.tray.replaceChildren(...this.s.tools.map(tool=>{
      const node=button('',()=>this.selectTool(tool));
      node.dataset.tool=tool;
      node.setAttribute('aria-label',tools[tool]);
      node.append(icon(tool));
      return node;
    }));
  }
  selectTool(tool) {
    if (inCabin(this.s) || this.s.tractor.riding) return;
    this.cancelFarmAction();
    if (this.toolAnimationBusy()) return;
    this.manualCan=tool==='can'&&(!this.manualCan||this.activeTool!==tool);
    if (this.activeTool===tool&&!(tool==='can'&&this.manualCan)) {
      this.activeTool=null;
      if (tool==='rod') { this.cast=null;this.casting=null;this.drift=null; }
      this.stepFocus();this.refresh();return;
    }
    if (tool!=='rod'&&(this.cast||this.casting||this.drift)) {
      this.cast=null;this.casting=null;this.drift=null;
    }
    this.activeTool=tool;
    if (tool==='seed') this.show('bag');
    else if (tool==='rod') {
      if (!this.cast&&!this.casting) this.armCast(this.schoolAim()??this.shoreAim());
    } else if (tool==='axe'&&this.focus?.type==='clear') this.act();
    if (tool==='axe') {
      this.stepFocus();
      this.teach('axe','Walk to a tree. Three chops cut it.');
    }
    if (tool==='hoe') {
      this.stepFocus();
      this.teach('hoe','Tap a grid square nearby to till.');
    }
    if (tool==='shears') {
      this.stepFocus();
      this.teach('shears','Cut a highlighted square, then till it with the hoe.');
    }
    this.refresh();
  }
  show(menu,target) {
    if (this.upright) return;
    this.resetInput();
    if (!['bag','settings','journal','map','missions'].includes(menu)) {
      this.cast=null;this.casting=null;this.drift=null;
    }
    if (menu==='shop' && this.menu?.menu!=='shop') this.shopTab=null;
    this.menu={menu,target};
    if (!this.dialog.open) this.dialog.showModal();
    this.renderMenu();
  }
  renderMenu() {
    const {menu,target}=this.menu;
    this.dialog.classList.toggle('island-map-sheet',menu==='map');
    const title={map:'Willowbank Island',missions:'Island missions',bag:'Bag',shop:'Mira’s shop',clear:target?.name,flatten:'Flatten this bed?',catch:'Fishing bucket',chest:'Cabin chest',tackle:'Fishing tackle',journal:'Fish album',workshop:'Nori’s dock',sailing:'Boat trips',settings:'Settings',playtest:'Island playtest'}[menu];
    byId('sheet-title').textContent=title;
    this.body.replaceChildren();
    if (menu==='map') this.map();
    if (menu==='missions') this.missions();
    if (menu==='bag') this.bag();
    if (menu==='chest') this.chest();
    if (menu==='tackle') this.tackle();
    if (menu==='journal') this.fishAlbum();
    if (menu==='workshop') this.workshop();
    if (menu==='sailing') {
      this.body.append(button('Sail to Moonwater',()=>this.travelMoonwater(),'primary'),
        button('Sail to Starter Cove',()=>{
          const result=interact(this.s,target.id);
          if (result.ok) this.dialog.close();
          this.accept(result,target);
        }));
    }
    if (menu==='shop') this.shop();
    if (menu==='flatten') this.body.append(button('Flatten',()=>{
      this.dialog.close();
      this.useHoe(target);
    },'primary'));
    if (menu==='clear') this.body.append(el('p',{},'Clear the brambles for '+target.cost+' coins.'),
      button('Clear',()=>{
        const result=interact(this.s,target.id);
        if (result.ok) this.dialog.close();
        this.accept(result,target);
      },'primary'));
    if (menu==='catch') {
      const id=this.s.buckets[target.id], choice=el('div',{class:'actions'});
      choice.append(icon(id),el('span',{},goods[id].name));
      for (const [label,commit] of [['Collect',interact],['Release',releaseCatch]]) {
        choice.append(button(label,()=>{
          const result=commit(this.s,target.id);
          if (result.ok) this.dialog.close();
          this.accept(result,target);
        },label==='Collect'?'primary':''));
      }
      this.body.append(choice);
    }
    if (menu==='settings') this.settings();
    if (menu==='playtest') this.playtest();
    this.body.append(this.dialogMessage=el('div',{role:'status'}));
  }
  missions() {
    const list=el('div',{class:'island-missions'});
    for (const mission of islandMissions) {
      const claimed=this.s.missionClaims[mission.id];
      const progress=claimed?mission.goal:Math.min(mission.goal,mission.progress(this.s));
      const card=el('article',{class:'island-mission'});
      const description=el('div');
      description.append(el('h3',{},mission.name),el('p',{},mission.task));
      const status=el('div',{class:'island-mission-status'},claimed?'Complete':progress+' / '+mission.goal+' · '+mission.coins+' coins');
      if (!claimed&&progress>=mission.goal) status.append(button('Claim '+mission.coins+' coins',()=>{
        this.accept(claimIslandMission(this.s,mission.id));
        this.renderMenu();
      },'primary'));
      card.append(icon(mission.art),description,status);
      list.append(card);
    }
    this.body.append(list,button('Back to bag',()=>this.show('bag')));
  }
  map() {
    const panel=el('div',{class:'island-overview'});
    const viewport=el('div',{class:'island-map-viewport',tabindex:'0',role:'group',
      'aria-label':'Map view. Use plus and minus to zoom, arrow keys to pan, and zero to reset.'});
    const canvas=el('canvas',{role:'img',class:'island-overview-map'});
    const position=drawOverview(canvas,this.s);
    canvas.setAttribute('aria-label','Whole island map. You are here: '+position.name+'.');
    const key=el('div',{class:'island-overview-key'});
    const location=el('p',{class:'island-overview-position'});
    location.append(el('span',{},'You are here'),el('strong',{},position.name));
    const bar=el('div',{class:'island-map-zoom',role:'group','aria-label':'Map zoom'});
    const controls={};
    for (const [id,text,label] of [['out','−','Zoom out'],['in','+','Zoom in'],['reset','Fit','Fit whole island']]) {
      const control=el('button',{type:'button','aria-label':label},text);
      controls[id]=control;
      bar.append(control);
    }
    const list=el('ul',{'aria-label':'Island regions'});
    for (const [i,{name}] of regions.entries()) {
      const locked=i>openRegion(this.s.flags);
      const item=el('li',{class:locked?'locked':''},name);
      if (locked) item.append(el('span',{},'Locked'));
      list.append(item);
    }
    key.append(location,bar,list);
    viewport.append(canvas);
    panel.append(viewport,key);
    this.body.append(panel);
    bindOverviewControls(viewport,canvas,controls,position);
  }
  tile(id,n,action) {
    const tile=button('',action,'island-slot');
    tile.setAttribute('aria-label',goods[id].name+', '+n);
    tile.title=goods[id].name;
    tile.append(icon(id),el('b',{},n));
    return tile;
  }
  bag() {
    const grid=el('div',{class:'island-slots'}), detail=el('div',{class:'island-bag-detail'},'Choose seeds or food.');
    for (const [id,n] of Object.entries(this.s.bag)) {
      grid.append(this.tile(id,n,()=>{
        if (id.endsWith('Seed')) {
          this.s.seed=id.slice(0,-4);this.manualSeed=true;this.manualCan=false;this.activeTool='seed';
          this.dialog.close();this.stepFocus();this.save();this.notify(goods[id].name+' selected.');
        } else if (goods[id].energy) {
          const eatButton=button('Eat '+goods[id].name,()=>{
            const result=eat(this.s,id);
            if (result.ok) this.dialog.close();
            this.accept(result);
          },'primary');
          detail.replaceChildren(eatButton);
          eatButton.focus({preventScroll:true});
        } else detail.textContent=goods[id].name+' · '+goods[id].price+' coins at Mira’s shop';
      }));
    }
    for (let i=grid.children.length;i<12;i++) grid.append(el('div',{class:'island-slot vacant','aria-hidden':'true'}));
    const row=el('div',{class:'island-bag-tools'}), controls=el('div',{class:'island-bag-footer'});
    let pending=null;
    this.s.tools.forEach((tool,i)=>{
      const slot=button('',()=>{
        if (pending===null) {
          pending=i;slot.setAttribute('aria-pressed','true');detail.textContent='Tap another tool slot to swap.';
        } else {
          [this.s.tools[pending],this.s.tools[i]]=[this.s.tools[i],this.s.tools[pending]];
          this.renderTools();this.save();this.renderMenu();
        }
      });
      slot.setAttribute('aria-label',tools[tool]);
      slot.setAttribute('aria-pressed','false');
      slot.append(icon(tool));row.append(slot);
    });
    controls.append(row,button('⚙',()=>this.show('settings'),'island-settings'));
    controls.lastElementChild.setAttribute('aria-label','Settings');
    this.body.append(grid,detail,controls);
    const shortcuts=el('div',{class:'actions'});
    shortcuts.append(button('Island missions',()=>this.show('missions')));
    if (farmLesson(this.s)&&this.s.lessonPlot) shortcuts.append(button('Choose another plot',()=>{
      this.s.lessonPlot=null;
      this.dialog.close();
      this.stepFocus();
      this.save();
      this.refresh();
    }));
    if (this.s.sold) shortcuts.append(button('Fish album',()=>this.show('journal')));
    this.body.append(shortcuts);
  }
  fixtureLabel(fixture) {
    const s=this.s;
    if (fixture.id==='bed') return s.time>=BEDTIME||!s.energy?'Sleep':'Rest';
    if (fixture.id==='window') return s.windowOpen?'Close shutters':'Open shutters';
    if (fixture.id==='chest') return 'Open chest';
    return fixture.name;
  }
  chest() {
    const s=this.s;
    for (const [title,source,toChest] of [['Bag',s.bag,true],['Chest',s.chest,false]]) {
      const row=el('div',{class:'island-shop-row'});
      for (const [id,count] of Object.entries(source)) {
        const tile=this.tile(id,count,()=>{
          const result=moveChestStack(s,id,toChest);
          if (result.ok) this.renderMenu();
          this.accept(result);
        });
        tile.setAttribute('aria-label',(toChest?'Store ':'Take ')+goods[id].name+', '+count);
        row.append(tile);
      }
      this.body.append(el('h3',{},title),row);
      if (!row.childElementCount) row.append(el('span',{class:'island-bag-detail'},'Empty'));
    }
    if (s.seedsGiven && canRecoverSeeds(s)) this.body.append(button('Find spare seeds',()=>{
      const result=recoverSeeds(s);
      if (result.ok) this.renderMenu();
      this.accept(result);
    }));
  }
  tackle() {
    const s=this.s, row=el('div',{class:'island-shop-row'});
    for (const id of [null,...Object.keys(baitRecipes).filter(id=>s.bag[id])]) {
      const label=id?goods[id].name+' · '+s.bag[id]:'Basic bait';
      const pick=button(label,()=>{s.bait=id;this.save();this.renderMenu();});
      pick.setAttribute('aria-pressed',String(s.bait===id));
      row.append(pick);
    }
    this.body.append(row);
    if (s.bait) this.body.append(el('p',{},'Attracts '+baitRecipes[s.bait].attracts.map(id=>goods[id].name).join(', ')+'.'));
    if (this.shoreAim()) {
      this.body.append(el('p',{},'A drift line fishes here while you relax. It stops when you move or run out of energy.'));
      const sell=el('label',{class:'field'},'Sell drift catches');
      const checkbox=el('input',{type:'checkbox'});
      checkbox.checked=s.settings.sellDrift;
      checkbox.onchange=()=>{s.settings.sellDrift=checkbox.checked;this.save();};
      sell.append(checkbox);
      this.body.append(sell);
      const controls=el('div',{class:'actions'});
      controls.append(button('Drift line',()=>this.startDrift(false),'primary'));
      if (this.shoreAim(true)) controls.append(button('Deep drift line',()=>this.startDrift(true)));
      this.body.append(controls);
    }
  }
  fishAlbum() {
    const s=this.s, collection=el('div',{class:'island-album'});
    for (const [id,fish] of Object.entries(goods).filter(([id])=>isFish(id))) {
      const habitats=Object.values(markerById).filter(m=>m.type==='fish'&&
        (m.catches.includes(id)||m.deep.catches.includes(id)));
      const found=Object.keys(s.fieldCatches).some(spot=>s.fieldCatches[spot][id]);
      const best=s.records[id];
      const bait=Object.values(baitRecipes).find(recipe=>recipe.attracts.includes(id));
      const line=el('article');
      line.append(icon(id),el('strong',{},fish.name),el('span',{},best?'Best · '+best+' cm':found?'Found':'Yet to catch'),
        el('small',{},habitats.slice(0,3).map(m=>m.name).join(' · ')+(bait?' · '+bait.name:'')));
      collection.append(line);
    }
    this.body.append(collection,button('Back to bag',()=>this.show('bag')));
  }
  baitBench() {
    const s=this.s, row=el('div',{class:'island-shop-row'});
    for (const [id,recipe] of Object.entries(baitRecipes)) {
      const tile=button(recipe.name+' ×3 · 1 '+goods[recipe.crop].name,()=>{
        const result=makeBait(s,id);
        if (result.ok) this.renderMenu();
        this.accept(result);
      },'island-shop-buy');
      tile.prepend(icon(id));
      row.append(tile);
    }
    this.body.append(el('h3',{},'Make bait'),row);
  }
  workshop() {
    const s=this.s, task=expeditionRequests[s.expedition];
    this.body.append(el('p',{},s.coins+' coins'));
    if (task) {
      const card=el('section',{class:'island-request'});
      card.append(el('h3',{},task.title),el('p',{},s.gear.rig?task.hint:'Give your boat a sea rig first. Then sail from Shell Beach.'));
      if (s.fieldCatches['offshore-fish']?.[task.fish]&&s.bag[task.fish]) {
        card.append(button('Give to Nori',()=>{
          const result=turnInExpedition(s);
          if (result.ok) this.renderMenu();
          this.accept(result);
        },'primary'));
      }
      this.body.append(card);
    } else this.body.append(el('p',{},'Nori’s mural is complete. Your boat flies the star pennant.'));
    const options=el('div',{class:'island-shop-row'});
    for (const [id,label] of [['rod','Longer rod · 38 coins'],['line','Soft line · 25 coins'],['rig','Sea rig · 30 coins']]) {
      if (s.gear[id] || id==='rig'&&!s.boat) continue;
      options.append(button(label,()=>{
        const result=dockUpgrade(s,id);
        if (result.ok) this.renderMenu();
        this.accept(result);
      }));
    }
    this.body.append(options);
    if (s.boat) {
      const label=el('label',{class:'field'},'Boat name');
      const input=el('input',{value:s.boatName,maxlength:'18'});
      const rename=button('Save boat name',()=>{
        const name=input.value.trim();
        if (!name) return this.notify('Give your boat a name.');
        s.boatName=name.slice(0,18);
        this.save();this.notify('Boat named '+s.boatName+'.');
      });
      label.append(input);
      this.body.append(label,rename);
    }
    if (s.request>0) this.baitBench();
  }
  shop() {
    const s=this.s, tradeAction=(type,id)=>{
      const result=trade(s,type,id);
      if (result.ok) this.renderMenu();
      this.accept(result);
    };
    const open=Object.entries(s.bag).filter(([id])=>goods[id].price);
    const delivery=requestStatus(s);
    const tab=this.shopTab??(delivery?'order':open.length?'sell':'buy');
    const header=el('div',{class:'island-market-head'});
    const balance=el('b',{class:'island-market-count','aria-label':s.coins+' coins'},String(s.coins));
    balance.prepend(icon('island-ui-coins'));
    const tabs=el('div',{class:'island-market-tabs'});
    for (const [id,name] of [['order','Order'],['sell','Sell'],['buy','Buy'],['extras','Extras']]) {
      if (id==='order'&&!delivery) continue;
      const pick=button(name,()=>{this.shopTab=id;this.renderMenu();});
      pick.setAttribute('aria-pressed',String(tab===id));
      tabs.append(pick);
    }
    header.append(tabs,balance);
    this.body.append(header);
    if (tab==='order'&&delivery) {
      const {request,found,ready}=delivery;
      const card=el('section',{class:'island-request island-market-order'});
      const items=el('div',{class:'island-shop-row'});
      for (const [id,n] of Object.entries(request.items)) {
        const chip=el('span',{class:'island-request-item',title:goods[id].name},Math.min(n,s.bag[id]??0)+'/'+n);
        chip.append(icon(id));
        chip.setAttribute('aria-label',goods[id].name+' '+Math.min(n,s.bag[id]??0)+' of '+n);
        items.append(chip);
      }
      card.append(items,el('span',{class:'island-market-count'},request.coins+' coins'));
      if (!found) card.append(el('p',{class:'island-request-clue'},request.catch==='shorecrab'?
        'Tide pools · gold bubbles':markerById[request.spot].name+' · '+goods[request.catch].name));
      if (ready) card.append(button('Give to Mira',()=>{
        const result=completeRequest(s);
        if (result.ok) {this.shopTab=null;this.renderMenu();}
        this.accept(result);
      },'primary'));
      const clue=el('details');
      clue.append(el('summary',{},'Hint'),el('p',{},request.hint));
      card.append(clue);
      this.body.append(card);
      return;
    }
    if (tab==='buy'||tab==='sell') {
      const grid=el('div',{class:'island-market-grid'});
      const ids=tab==='buy'?['bread',...Object.keys(crops).filter(id=>cropRegion[id]<=openRegion(s.flags)).map(id=>id+'Seed')]:
        open.map(([id])=>id);
      for (const id of ids) {
        const item=goods[id], price=tab==='buy'?item.cost:item.price;
        const node=button('',()=>tradeAction(tab,id),'island-market-item');
        node.setAttribute('aria-label',(tab==='buy'?'Buy ':'Sell ')+item.name+' for '+price+' coins');
        node.title=item.name;
        const caption=el('span',{},(tab==='sell'?'+':'')+price);
        caption.prepend(icon('island-ui-coins'));
        const product=id.endsWith('Seed')?goods[id.slice(0,-4)].art:id;
        node.append(icon(product),caption);
        if (tab==='sell') node.append(el('b',{class:'island-market-stock'},s.bag[id]));
        grid.append(node);
      }
      this.body.append(grid);
      if (ids.length===0) this.body.append(el('p',{},'Bag is empty.'));
      if (tab==='buy'&&s.energy<=15&&!s.bag.berry&&!s.bag.bread&&s.breadDay!==s.day) this.body.append(button('Free bread',()=>tradeAction('bread')));
      return;
    }
    const upgrades=el('div',{class:'island-shop-row'});
    for (const [id,reward] of Object.entries(cabinRewards)) {
      if (s.decor[id] || !s.bag[reward.fish]) continue;
      const tile=button(reward.name,()=>tradeAction('decorate',id),'island-shop-buy');
      tile.prepend(icon(reward.art));
      upgrades.append(tile);
    }
    if (s.flags['shell-path']&&!s.boat) {
      const boat=button('Beach boat · '+boatPrice+' coins',()=>tradeAction('boat'),'island-shop-buy');
      boat.prepend(icon('island-cove-boat'));
      upgrades.append(boat);
    }
    this.body.append(upgrades);
    if (s.request>0) this.baitBench();
  }
  settings() {
    const soundscape=el('select');
    for (const [id,title] of Object.entries(soundscapes)) soundscape.append(el('option',{value:id},title));
    soundscape.value=this.s.settings.soundscape;
    soundscape.onchange=()=>{
      this.s.settings.soundscape=soundscape.value;
      this.sound.unlock(this.s.settings,this.area());
      this.sound.sync(this.s.settings,this.area());
      this.save();
    };
    const soundtrack=el('label',{class:'field'},'Soundtrack');
    soundtrack.append(soundscape);
    this.body.append(soundtrack);
    for (const [id,title] of [['music','Music'],['effects','Sound effects'],['assist','Skip the reel challenge'],['reduced','Reduced motion']]) {
      const label=el('label',{class:'field'},title);
      const range=id==='music'||id==='effects';
      const input=el('input',range?{type:'range',min:'0',max:'1',step:'.05',value:this.s.settings[id]}:{type:'checkbox'});
      if (!range) input.checked=this.s.settings[id];
      input.oninput=()=>{
        this.sound.unlock(this.s.settings,this.area());
        this.s.settings[id]=range?Number(input.value):input.checked;
        this.sound.sync(this.s.settings,this.area());
        this.save();
      };
      label.append(input);this.body.append(label);
    }
    this.body.append(el('p',{},'Drag on the left to move. Tap the gold button when you reach something.'),
      button('Back to bag',()=>this.show('bag')));
  }
  playtest() {
    const update=callback=>()=>{callback();this.dialog.close();this.updateView(true);this.stepFocus();this.save();this.refresh();};
    const jumps=el('div',{class:'actions'});
    for (const id of ['cove-fish','pond-fish','lily-fish','far-field','mira-shop','extra-bed','fern-path','river-path',
      'shell-path','shell-fish']) {
      const m=markerById[id];
      if (!available(m,this.s.flags)) continue;
      jumps.append(button(m.name,update(()=>{
        if (this.s.tractor.riding) toggleTractor(this.s);
        this.s.player={x:m.x,y:m.y,facing:'south'};
        this.s.wake=false;this.s.indoors=false;this.s.afloat=false;
        this.parkedCast=null;
      })));
    }
    this.body.append(el('h3',{},'Jump to'),jumps,el('h3',{},'Change the island'),
      button('Add 100 coins',update(()=>this.s.coins+=100)),
      button('Restore energy',update(()=>this.s.energy=100)),
      button('Ripen watered crops',update(()=>{
        for (const bed of Object.values(this.s.beds)) if (bed.ready!==null) {
          bed.start=Math.min(bed.start,this.s.age-1);bed.ready=this.s.age;
        }
      })),
      button('Rain shower',update(()=>{this.s.time=(this.s.day%3===0?8:this.s.day%3===1?7:12)*HOUR;this.s.wake=false;})),
      button('Jump to 23:45',update(()=>{this.s.time=MIDNIGHT-HOUR/4;this.s.wake=false;})),
      button('Open all paths',update(()=>Object.assign(this.s.flags,{'first-brush':true,'fern-path':true,'river-path':true,'shell-path':true}))),
      button('Restart island',()=>{
        this.body.replaceChildren(el('p',{},'Start over with an empty island save?'),
          button('Restart',update(()=>{this.s=newIsland();this.renderTools();}),'danger'),
          button('Cancel',()=>this.renderMenu()));
      }));
  }
}
