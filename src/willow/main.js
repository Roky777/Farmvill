import {TILE,HOME,center,crops,decor,items,recipes,species} from './content.js?v=c0cbeeb78831';
import {maps,nodes,canReach,validPlacement} from './maps.js?v=c0cbeeb78831';
import {
  availableQuests,canRing,count,cyclePhase,DEFAULT_SETTINGS,has,plotPhase,selectedGoal,startCast,validateContent,
} from './game.js?v=c0cbeeb78831';
import {FarmStore} from './save.js?v=c0cbeeb78831';
import {Art} from './art.js?v=c0cbeeb78831';
import {Renderer} from './render.js?v=c0cbeeb78831';
import {Sound} from './audio.js?v=c0cbeeb78831';
import {Camera,STEP,clamp,gateAt,joystick,movePlayer,resolveFocus,worldPoint} from './engine.js?v=c0cbeeb78831';
import {Panels,button,el,itemIcon,remaining} from './panels.js?v=c0cbeeb78831';
import {playtestPanel} from './playtest-panel.js?v=c0cbeeb78831';
import {runPlaytest} from './playtest.js?v=c0cbeeb78831';
import {advanceWalkDistance} from './avatar-motion.js?v=c0cbeeb78831';

const byId=id=>document.getElementById(id);
const movementKeys={
  arrowup:[0,-1],w:[0,-1],arrowleft:[-1,0],a:[-1,0],
  arrowdown:[0,1],s:[0,1],arrowright:[1,0],d:[1,0],
};
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const gateText={villageEast:'Finish The Morning Stall to open the river path.',
  villageNorth:'Finish The Morning Stall to enter the Grove.',riverEast:'Deliver jam and a sunnyfish to open the Orchard.'};

export class Willowbank {
  constructor() {
    this.playtest=new URLSearchParams(location.search).get('debug')==='1';
    this.title=byId('title-screen');
    this.hud=byId('hud');
    this.canvas=byId('world');
    this.sheet=byId('sheet');
    this.rotatePrompt=byId('rotate-prompt');
    this.sheetBody=byId('sheet-body');
    this.action=byId('action');
    this.stick=byId('joystick');
    this.art=new Art();
    this.renderer=new Renderer(this.canvas,this.art);
    this.sound=new Sound();
    this.camera=new Camera();
    this.panels=new Panels(this);
    this.preferences={...DEFAULT_SETTINGS,reduced:matchMedia('(prefers-reduced-motion: reduce)').matches};
    this.keys=new Set();
    this.ignored=new Set();
    this.stickInput=[0,0];
    this.nearby=[];
    this.focus=null;
    this.explicit=null;
    this.playing=false;
    this.pending=false;
    this.loading=false;
    this.lastAction=-Infinity;
    this.previousFrame=0;
    this.accumulator=0;
    this.nextUI=0;
    this.lastLocationSave=0;
    this.lastStep=0;
    this.walkDistance=0;
    this.toasts=[];
    this.seenRecipeFinishes=new Map();
    this.lifecycle();
    this.resize();
  }

  get state() { return this.store?.state; }
  now() { return this.store?.clock.now()??Date.now(); }
  async boot() {
    this.loading=true;
    this.showLoading('Opening Willowbank…');
    try {
      validateContent();
      const [store]=await Promise.all([FarmStore.open({playtest:this.playtest}),this.art.title(),
        document.fonts.load('600 16px Willow').catch(()=>{})]);
      this.store=store;
      this.blockedMessage=null;
      this.loading=false;
      this.recovered=store.recovered;
      this.renderTitle();
      this.prefetch(()=>this.art.scene(store.state?.player.mapId??'farm',store.state?.chapter??1,store.state?.look));
    } catch (error) {
      this.loading=false;
      if (error.store) this.store=error.store;
      this.renderTitle();
      this.saveIssue(error,()=>this.boot());
    } finally {
      this.hideLoading();
    }
  }

  showLoading(text) {
    byId('scene-loading-text').textContent=text;
    byId('scene-loading').hidden=false;
    byId('game-frame').setAttribute('aria-busy','true');
    const inside=byId('sheet-loading');
    inside.textContent=text;
    inside.hidden=!this.sheet.open;
  }

  hideLoading() {
    byId('scene-loading').hidden=true;
    byId('game-frame').removeAttribute('aria-busy');
    byId('sheet-loading').hidden=true;
  }

  async waitForArt(text,prepare,threshold=170) {
    this.clearInput();
    const indicator=setTimeout(()=>this.showLoading(text),threshold);
    try { return await prepare(); }
    finally {
      clearTimeout(indicator);
      this.hideLoading();
    }
  }

  prefetch(prepare) {
    const connection=navigator.connection;
    if (connection?.saveData || ['slow-2g','2g'].includes(connection?.effectiveType)) return;
    const warm=()=>{if (!document.hidden) prepare().catch(()=>{});};
    if (window.requestIdleCallback) window.requestIdleCallback(warm,{timeout:1600});
    else setTimeout(warm,300);
  }

  prefetchRoutes() {
    const {mapId}=this.player, chapter=this.state.chapter;
    this.prefetch(()=>Promise.all(maps[mapId].exits.filter(exit=>exit.chapter<=chapter)
      .map(exit=>this.art.region(exit.target))));
  }

  renderTitle() {
    this.title.hidden=false;
    this.canvas.hidden=true;
    this.hud.hidden=true;
    const target=byId('title-actions');
    const recovery=this.recovered?el('p',{role:'status'},'Your backup farm was restored.'):null;
    byId('save-notice').replaceChildren(...(recovery?[recovery]:[]));
    const actions=[this.state?button('Continue',()=>this.enter(),{primary:true}):
      button('New farm',()=>this.show('look',{}),{primary:true,disabled:!!this.blockedMessage||this.loading}),
    button('Settings',()=>this.show('settings'))];
    if (this.playtest && this.store && !this.blockedMessage) actions.push(button('Playtest tools',()=>this.openPlaytest(),{className:'playtest-entry'}));
    if (this.blockedMessage) actions.push(button('Save help',()=>this.saveIssue(this.savedError)));
    target.replaceChildren(...actions);
  }

  openPlaytest() {
    if (!this.playtest || !this.store || this.loading || this.pending || this.transitioning || this.celebrating) return;
    if (this.blockedMessage) return this.saveIssue(this.savedError);
    if (this.modal?.type==='playtest') return this.close();
    if (this.editor) this.cancelDecoration();
    this.show('playtest');
  }

  async usePlaytest(command) {
    if (!this.playtest || this.pending || this.blockedMessage) return;
    this.pending=true;
    const tab=this.modal?.data.tab??'Tools';
    try {
      const result=await runPlaytest(this.store,command,this.playing?this.player:null,this.preferences);
      if (!result.ok) {
        this.notify(result.message);
        return;
      }
      this.lastLocationSave=performance.now();
      if (result.enter) await this.enter();
      else if (result.destination) {
        if (this.playing) {
          const oldMap=this.player.mapId;
          const newMap=this.state.player.mapId;
          await this.waitForArt('Opening '+maps[newMap].name+'…',()=>this.art.scene(newMap,this.state.chapter,this.state.look));
          this.resetPosition();
          this.camera.update(this.player,true);
          this.renderer.draw(this,performance.now(),this.now());
          if (newMap!==oldMap) this.sound.sync(this.state.settings,this.player.mapId);
          this.close();
          this.updateFocus(true);
          this.prefetchRoutes();
        } else await this.enter();
      } else {
        this.refresh();
        this.show('playtest',{tab,item:command.type==='item'?command.id:this.modal?.data.item});
      }
      this.notify(result.message);
    } catch (error) {
      this.saveIssue(error,error.code==='asset'?()=>this.enter():null);
    } finally {
      this.pending=false;
    }
  }

  async newFarm(look) {
    if (this.pending || !this.store || this.blockedMessage) return;
    this.pending=true;
    try {
      await this.store.start(look,this.preferences);
      await this.enter();
    } catch (error) { this.saveIssue(error); }
    finally { this.pending=false; }
  }

  async enter() {
    if (!this.state || this.loading) return;
    const {mapId}=this.state.player;
    this.loading=true;
    this.transitioning=true;
    try {
      await this.waitForArt('Opening '+maps[mapId].name+'…',()=>this.art.scene(mapId,this.state.chapter,this.state.look));
      this.blockedMessage=null;
      this.close();
      this.resetPosition();
      this.playing=true;
      this.enteredAt=performance.now();
      this.startedMoving=false;
      this.resize();
      this.renderer.prepareLook(this.state.look);
      this.camera.update(this.player,true,mapId==='farm');
      this.renderer.draw(this,performance.now(),this.now());
      this.title.hidden=true;
      this.canvas.hidden=false;
      this.hud.hidden=false;
      if (this.recovered) {
        this.notify('Your backup farm was restored.');
        this.recovered=false;
      }
      this.lastLocationSave=performance.now();
      this.seenRecipeFinishes.clear();
      const now=this.now();
      for (const [station,job] of Object.entries(this.state.jobs)) {
        if (job.readyAt<=now) this.seenRecipeFinishes.set(station,job.readyAt);
      }
      this.sound.unlock(this.state.settings,mapId);
      this.sound.sync(this.state.settings,mapId,true);
      this.prefetchRoutes();
    } catch (error) {
      this.saveIssue(error,()=>this.enter());
    } finally {
      this.loading=false;
      this.transitioning=false;
      if (this.playing) {
        this.updateFocus(true);
        this.refresh();
      }
    }
  }

  async toTitle() {
    await this.savePosition();
    this.close();
    this.clearInput();
    this.playing=false;
    this.editor=null;
    this.cast=null;
    this.sound.sync(this.state.settings,null,true);
    this.renderTitle();
  }

  resetPosition() {
    this.player={...this.state.player};
    this.walkDistance=0;
    this.camera.mapId=null;
    this.explicit=null;
    this.focus=null;
    this.arrow=null;
    this.cast=null;
    this.clearInput();
  }

  resize() {
    const upright=matchMedia('(orientation: portrait)').matches;
    if (this.upright!==upright) {
      this.upright=upright;
      this.previousFrame=0;
      this.accumulator=0;
      this.clearInput();
      this.cancelFishing();
      if (upright) {
        if (this.sheet.open) this.sheet.close();
        this.rotatePrompt.showModal();
      } else {
        this.rotatePrompt.close();
        if (this.modal && !this.sheet.open) this.sheet.showModal();
      }
    }
    if (!upright && this.playing) {
      this.renderer.resize(this.camera);
      if (this.editor) this.refreshEditor();
    }
  }

  clearInput() {
    this.keys.forEach(key=>this.ignored.add(key));
    this.keys.clear();
    if (this.movePointer!=null && this.stick.hasPointerCapture(this.movePointer)) this.stick.releasePointerCapture(this.movePointer);
    this.movePointer=null;
    if (this.actionPointer!=null && this.action.hasPointerCapture(this.actionPointer)) this.action.releasePointerCapture(this.actionPointer);
    this.actionPointer=null;
    this.stickInput=[0,0];
    byId('thumb').style.transform='';
    this.moving=false;
  }

  lifecycle() {
    byId('bag').onclick=()=>this.show('bag');
    byId('journal').onclick=byId('objective').onclick=()=>this.show('journal');
    byId('pause').onclick=()=>this.show('pause');
    byId('playtest-launch').hidden=!this.playtest;
    byId('playtest-launch').onclick=()=>this.openPlaytest();
    byId('seed-chip').onclick=()=>this.show('seeds',{});
    byId('detail').onclick=()=>{
      if (!this.focus) return;
      if (this.focus.type==='fish') this.fish(this.focus,true);
      else this.show('target',{id:this.focus.id});
    };
    byId('skip-celebration').onclick=()=>this.endCelebration();
    byId('close-sheet').onclick=()=>this.close();
    this.rotatePrompt.addEventListener('cancel',event=>event.preventDefault());
    this.sheet.addEventListener('cancel',e=>{e.preventDefault();this.close();});
    this.sheet.addEventListener('click',event=>{
      if (event.target!==this.sheet) return;
      const b=this.sheet.getBoundingClientRect();
      if (event.clientX<b.left || event.clientX>b.right || event.clientY<b.top || event.clientY>b.bottom) this.close();
    });
    window.addEventListener('resize',()=>this.resize());
    window.addEventListener('blur',()=>{this.clearInput();this.ignored.clear();this.cancelFishing();});
    window.addEventListener('pagehide',()=>this.savePosition());
    document.addEventListener('visibilitychange',()=>{
      this.previousFrame=0;
      this.accumulator=0;
      this.now();
      if (document.hidden) {
        this.clearInput();
        this.ignored.clear();
        this.cancelFishing();
        this.savePosition();
      } else this.refresh();
    });
    window.addEventListener('keydown',e=>this.keydown(e));
    window.addEventListener('keyup',e=>{this.keys.delete(e.key.toLowerCase());this.ignored.delete(e.key.toLowerCase());});
    window.addEventListener('message',event=>{
      if (event.origin!==location.origin || event.source!==window.parent || event.data?.source!=='little-world-hub') return;
      if (event.data.type==='menu') this.playing?this.show('pause'):this.show('settings');
      if (event.data.type==='mute') this.sound.setMuted(Boolean(event.data.muted),this.state?.settings??this.preferences,this.playing?this.player.mapId:null);
    });
    if (window.parent!==window) window.parent.postMessage({source:'little-world-game',type:'layout',wide:true},location.origin);
    this.stick.addEventListener('pointerdown',event=>{
      if (!this.playing || this.upright || this.modal || this.editor || this.transitioning || this.cast || this.movePointer!=null) return;
      event.preventDefault();
      this.stick.classList.remove('key-input');
      this.movePointer=event.pointerId;
      this.stick.setPointerCapture(event.pointerId);
      this.moveStick(event);
    });
    this.stick.addEventListener('pointermove',event=>{if (event.pointerId===this.movePointer) this.moveStick(event);});
    for (const type of ['pointerup','pointercancel','lostpointercapture']) {
      this.stick.addEventListener(type,event=>{if (event.pointerId===this.movePointer) {
        this.movePointer=null;
        this.stickInput=[0,0];
        byId('thumb').style.transform='';
      }});
    }
    this.action.addEventListener('pointerdown',event=>{
      if (this.actionPointer!=null || event.button!==0) return;
      this.actionPointer=event.pointerId;
      this.action.setPointerCapture(event.pointerId);
    });
    this.action.addEventListener('pointerup',event=>{
      if (this.actionPointer!==event.pointerId) return;
      this.actionPointer=null;
      const bounds=this.action.getBoundingClientRect();
      if (event.clientX>=bounds.left && event.clientX<=bounds.right &&
          event.clientY>=bounds.top && event.clientY<=bounds.bottom) this.act();
    });
    for (const type of ['pointercancel','lostpointercapture']) this.action.addEventListener(type,event=>{
      if (this.actionPointer===event.pointerId) this.actionPointer=null;
    });
    this.action.onclick=event=>{if (event.detail===0) this.act();};
    this.canvas.addEventListener('pointerup',event=>this.worldClick(event));
    for (const gesture of ['pointerdown','keydown']) window.addEventListener(gesture,()=>
      this.sound.unlock(this.state?.settings??this.preferences,this.playing?this.player.mapId:null),{passive:true});
    requestAnimationFrame(time=>this.frame(time));
  }

  moveStick(event) {
    const b=this.stick.getBoundingClientRect(), radius=Math.min(46,b.width*.44);
    this.stickInput=joystick(event.clientX-b.left-b.width/2,event.clientY-b.top-b.height/2,radius);
    byId('thumb').style.transform='translate('+this.stickInput.map(n=>n*(radius-9)+'px').join(',')+')';
  }

  keydown(event) {
    const key=event.key.toLowerCase();
    if (this.upright) {
      if (movementKeys[key]) this.ignored.add(key);
      return;
    }
    if (key==='f2' && this.playtest) {
      event.preventDefault();
      if (!event.repeat) this.openPlaytest();
      return;
    }
    if (this.celebrating) {
      if (key==='escape') this.endCelebration();
      return;
    }
    if (this.modal) {
      if (movementKeys[key]) this.ignored.add(key);
      return;
    }
    if (!this.playing || this.transitioning) {
      if (movementKeys[key] && this.transitioning) this.ignored.add(key);
      return;
    }
    if (this.editor) {
      if (key==='escape') this.cancelDecoration();
      else if (key==='r') this.rotateDecoration();
      else if (key==='enter' && event.target.tagName!=='BUTTON') this.placeDecoration();
      else if (movementKeys[key]) {
        const selected=this.editor.selected;
        const [dx,dy]=movementKeys[key];
        selected.x=clamp(selected.x+dx,0,39);
        selected.y=clamp(selected.y+dy,0,27);
        this.refreshEditor();
      } else return;
      event.preventDefault();
      return;
    }
    if (movementKeys[key]) {
      event.preventDefault();
      if (this.ignored.has(key) || this.cast || event.repeat && !this.keys.has(key)) return;
      this.stick.classList.add('key-input');
      this.keys.add(key);
    } else if (key==='escape') {
      event.preventDefault();
      this.show('pause');
    } else if (!event.repeat && key==='j') {
      event.preventDefault();
      this.show('journal');
    } else if (!event.repeat && key==='i') {
      event.preventDefault();
      this.show('bag');
    } else if (!event.repeat && key==='q' && this.nearby.length>1 && !this.cast) {
      event.preventDefault();
      const index=this.nearby.findIndex(node=>node.id===this.focus?.id);
      this.explicit=this.nearby[(index+1)%this.nearby.length].id;
      this.updateFocus(true);
    } else if (!event.repeat && (key==='e' || (key===' ' && event.target.tagName!=='BUTTON'))) {
      event.preventDefault();
      this.act();
    }
  }

  frame(time) {
    requestAnimationFrame(next=>this.frame(next));
    if (!this.playing || this.upright || document.hidden || !this.state) return;
    const elapsed=this.previousFrame?Math.min(.0834,(time-this.previousFrame)/1000):0;
    this.previousFrame=time;
    this.accumulator+=elapsed;
    const now=this.now();
    let steps=0;
    while (this.accumulator>=STEP && steps<5) {
      this.accumulator-=STEP;
      this.update(time,now);
      steps++;
    }
    if (!this.editor) {
      this.camera.update(this.player,this.state.settings.reduced,this.player.mapId==='farm' && !this.startedMoving);
    }
    this.renderer.draw(this,time,now);
    if (time>=this.nextUI) {
      this.nextUI=time+240;
      this.refresh(now);
      this.announceRecipeReady(now);
    }
  }

  announceRecipeReady(now) {
    if (this.player.mapId!=='farm' || this.transitioning || this.modal) return;
    const {x,y,width,height}=this.camera;
    const visible=Object.entries(this.state.jobs).filter(([id,job])=>{
      const station=nodes[id];
      return job.readyAt<=now && this.seenRecipeFinishes.get(id)!==job.readyAt &&
        station.x>=x && station.x<=x+width && station.y>=y && station.y<=y+height;
    });
    for (const [id,job] of visible) this.seenRecipeFinishes.set(id,job.readyAt);
    if (visible.length) this.sound.play('quest',this.state.settings);
  }

  update(time,now) {
    if (this.cast) {
      if (now>=this.cast.bite && !this.cast.splashed) {
        this.cast.splashed=true;
        this.sound.play('splash',this.state.settings);
        this.refresh(now);
      }
      if (now>this.cast.end) {
        this.cast=null;
        this.notify('Try again.');
        this.refresh(now);
      }
    }
    if (this.modal || this.editor || this.transitioning || this.pending || this.cast || this.celebrating) {
      this.moving=false;
      return;
    }
    const input=[...this.stickInput], facing=this.player.facing;
    for (const key of this.keys) {
      input[0]+=movementKeys[key][0];
      input[1]+=movementKeys[key][1];
    }
    const beforeX=this.player.x,beforeY=this.player.y;
    if (input[0] || input[1]) movePlayer(this.player,input,this.state.decorations);
    this.moving=this.player.x!==beforeX || this.player.y!==beforeY;
    if (this.moving) {
      this.walkDistance=advanceWalkDistance(this.walkDistance,{x:beforeX,y:beforeY},this.player);
      this.startedMoving=true;
      if (time>=this.lastStep+310) {
        this.sound.play('step',this.state.settings);
        this.lastStep=time;
      }
    }
    this.updateFocus(facing!==this.player.facing,now);
    const exit=gateAt(this.player,...input);
    if (exit) {
      if (this.state.chapter>=exit.chapter) this.travel(exit);
      else if (this.lockHint!==exit.id || now>this.lockUntil) {
        this.lockHint=exit.id;
        this.lockUntil=now+2000;
        this.notify(gateText[exit.id]??'This path opens in Chapter '+exit.chapter+'.');
      }
      return;
    }
    if (this.moving) for (const raw of maps[this.player.mapId].nodes) {
      const n=nodes[raw.id];
      if (n.type==='discovery' && !this.state.discoveries.includes(n.id) &&
        Math.hypot(n.x-this.player.x,n.y-this.player.y)<=64) {
        this.run({type:'discover',target:n.id});
        break;
      }
    }
    if (time-this.lastLocationSave>=4000) this.savePosition();
  }

  updateFocus(facingChanged=false,now=this.now()) {
    if (!this.player || this.transitioning) return;
    const {target,list}=resolveFocus(this.player,this.state,this.focus?.id,this.explicit,facingChanged);
    if (!list.some(n=>n.id===this.explicit)) this.explicit=null;
    const changed=target?.id!==this.focus?.id || this.previousList!==list.map(n=>n.id).join(',');
    this.focus=target;
    this.nearby=list;
    this.previousList=list.map(n=>n.id).join(',');
    if (changed) this.refresh(now);
  }

  actionLabel(n,now) {
    if (!n) return 'Walk closer';
    if (n.type==='plot') {
      const phase=plotPhase(this.state.plots[n.id],now);
      if (phase==='empty') return count(this.state,crops[this.state.selectedCrop].seed)?'Plant '+crops[this.state.selectedCrop].name:'Choose seeds';
      return {dry:'Water',growing:remaining(this.state.plots[n.id].readyAt,now),ready:'Harvest'}[phase];
    }
    if (n.type==='gather') return (this.state.gather[n.id]??0)>now?'Growing back':'Gather '+items[n.item].name.toLowerCase();
    if (n.type==='animal') return Object.values(this.state.animals).some(a=>a.species===n.species && cyclePhase(a,now)==='ready')?
      'Collect':n.species==='chicken'?'Visit coop':'Visit barn';
    if (n.type==='station') return cyclePhase(this.state.jobs[n.id],now)==='ready'?'Collect':n.name;
    if (n.type==='npc') return 'Talk to '+n.name;
    return {fish:'Cast',board:'Open board',shop:'Shop',house:'Farmhouse',feed:'Make feed',bell:canRing(this.state)?'Ring bell':'Market bell',annex:'Farm annex',
      sign:'Read sign',landmark:'Look'}[n.type]??n.name;
  }

  objective() {
    if (!this.state) return '';
    const s=this.state, plot=s.plots[s.tutorialPlot];
    if (!s.pin && s.tutorial==='plant') return 'Walk to the soil';
    if (!s.pin && s.tutorial==='water') return 'Water your wheat';
    if (!s.pin && s.tutorial==='wait') return plotPhase(plot,this.now())==='ready'?'Harvest your wheat':s.flags.flower?'Your wheat is growing':'Pick up a flower at the sign';
    if (!s.pin && s.tutorial==='deliver') return 'Bring 2 wheat to Mira';
    return selectedGoal(s)?.title??'Enjoy Willowbank';
  }

  refresh(now=this.now()) {
    if (!this.state || !this.playing) return;
    const s=this.state, n=this.focus;
    const plot=n?.type==='plot'?plotPhase(s.plots[n.id],now):null;
    const action=this.cast?(now>=this.cast.bite?'Reel!':'Wait for the splash'):this.actionLabel(n,now);
    const text=(id,value)=>{const element=byId(id);if (element.textContent!==String(value)) element.textContent=value;};
    const currentCrop=s.plots[n?.id]?.crop??s.selectedCrop;
    const icon=this.cast || n?.type==='fish'?'sunnyfish':
      plot==='dry'?'can':plot==='empty'?crops[currentCrop].seed:plot==='ready'?currentCrop:
      n?.type==='gather'?n.item:({board:'board',shop:'bag',feed:'feed',bell:'bell',sign:'board'}[n?.type]??null);
    const signature=action+'|'+icon;
    if (this.currentAction!==signature) {
      this.action.replaceChildren(icon?itemIcon(icon):el('span',{'aria-hidden':'true'},'✦'),el('span',{},action));
      this.currentAction=signature;
    }
    this.action.disabled=(!this.cast && (!n || plot==='growing'))||this.transitioning||!!this.editor;
    text('coins',s.coins);
    text('objective',this.objective());
    text('location',maps[this.player.mapId].name);
    const detail=byId('detail'), fishing=n?.type==='fish';
    detail.hidden=!!this.cast || (!fishing && plot!=='dry' && !(plot && s.chapter>=3));
    text('detail',fishing?'Practice':'Plot options');
    byId('seed-chip').hidden=!!this.cast || plot!=='empty' ||
      !Object.values(crops).some(crop=>crop.id!==s.selectedCrop && crop.chapter<=s.chapter && count(s,crop.seed)>0);
    if (this.seedLabel!==s.selectedCrop) {
      this.seedLabel=s.selectedCrop;
      byId('seed-chip').replaceChildren(itemIcon(crops[s.selectedCrop].seed),crops[s.selectedCrop].name);
    }
    this.stick.classList.toggle('hint-pulse',s.tutorial==='plant' && s.settings.help && !s.settings.reduced &&
      !this.startedMoving && performance.now()-this.enteredAt>=12000);
    this.sheetBody.querySelectorAll('[data-due]').forEach(node=>{
      const label=remaining(Number(node.dataset.due),now);
      if (node.textContent===label) return;
      node.textContent=label;
      if (label==='Ready' && this.modal?.type==='target' && !this.pending) {
        this.refreshPanel();
      }
    });
  }

  worldClick(event) {
    if (!this.playing || this.upright || this.modal || this.transitioning) return;
    const point=worldPoint(this.canvas,this.camera,event);
    if (this.editor) {
      this.editor.selected.x=Math.floor(point.x/TILE);
      this.editor.selected.y=Math.floor(point.y/TILE);
      this.refreshEditor();
      return;
    }
    if (this.cast) {
      if (event.pointerType==='touch') this.act();
      return;
    }
    const list=maps[this.player.mapId].nodes.map(n=>nodes[n.id]).filter(n=>n.type!=='discovery' && n.chapter<=this.state.chapter)
      .map(n=>({n,d:Math.min(Math.hypot(n.x-point.x,n.y-point.y),
        ['npc','animal','station','house'].includes(n.type)?Math.hypot(n.x-point.x,n.y-25-point.y):Infinity)}))
      .filter(entry=>entry.d<=27).sort((a,b)=>a.d-b.d);
    const n=list[0]?.n;
    if (!n) return;
    if (canReach(this.player,n,this.state.decorations)) {
      this.explicit=n.id;
      this.focus=n;
      this.updateFocus(true);
      this.act(n);
    } else {
      this.arrow={...n,until:this.now()+1800};
      this.notify('Walk a little closer.');
    }
  }

  act(target=this.focus) {
    const stamp=performance.now();
    if (!this.playing || this.upright || this.pending || this.transitioning || this.editor || this.celebrating || stamp-this.lastAction<180) return;
    this.lastAction=stamp;
    if (this.cast) return this.reel();
    if (!target || !canReach(this.player,target,this.state.decorations)) return;
    const id=target.id;
    switch (target.type) {
      case 'plot': {
        const phase=plotPhase(this.state.plots[id],this.now());
        if (phase==='empty' && !count(this.state,crops[this.state.selectedCrop].seed)) return this.show('seeds',{target:id});
        if (phase==='growing') return;
        return this.run({type:{empty:'plant',dry:'water',ready:'harvest'}[phase],target:id},{then:()=>this.close()});
      }
      case 'gather':
        if ((this.state.gather[id]??0)<=this.now()) return this.run({type:'gather',target:id});
        break;
      case 'fish': return this.fish(target);
      case 'station':
        if (cyclePhase(this.state.jobs[id],this.now())==='ready') return this.run({type:'collectJob',target:id});
        break;
      case 'animal': {
        const residents=Object.entries(this.state.animals).filter(([,a])=>a.species===target.species);
        if (residents.length===1 && cyclePhase(residents[0][1],this.now())==='ready') {
          return this.run({type:'collectAnimal',target:id,animal:residents[0][0]});
        }
        break;
      }
      case 'shop': return this.show('shop',{});
      case 'npc':
        if (!this.state.introduced.includes(id)) return this.run({type:'talk',target:id},{then:()=>this.show('target',{id})});
        break;
      case 'bell':
        if (canRing(this.state)) return this.ring();
        break;
    }
    this.show('target',{id});
  }

  source(id) {
    if (crops[id]) {
      return this.state.chapter>=2 && !count(this.state,crops[id].seed) && id!=='wheat'?'shop':'plot-13-7';
    }
    const recipe=Object.values(recipes).find(r=>r.output===id);
    if (recipe) return recipe.station;
    const animal=Object.values(species).find(a=>a.product===id);
    if (animal) return animal.pen;
    const gather=Object.values(nodes).find(n=>n.item===id || n.catches?.includes(id));
    return gather?.id;
  }

  async run(command,{then=null,quiet=false,position=true}={}) {
    if (this.pending || !this.state) return null;
    if (this.blockedMessage) {
      if (!quiet) this.saveIssue(this.savedError);
      return null;
    }
    if (!quiet && command.type!=='discover') {
      const signature=JSON.stringify(command), time=performance.now();
      if (this.lastCommand?.signature===signature && time-this.lastCommand.time<180) return null;
      this.lastCommand={signature,time};
    }
    this.pending=true;
    const previous=this.modal;
    const map=this.player?.mapId;
    try {
      const chapter=this.state.chapter;
      const tasks=availableQuests(this.state);
      const final=tasks.length===1?tasks[0]:null;
      const unlocking=command.type==='deliver' && chapter<5 && final?.id===command.order && has(this.state,final.needs);
      if (unlocking) await this.waitForArt('The market is getting ready…',()=>this.art.chapter(chapter+1));
      if (command.type==='home') await this.waitForArt('Returning to Willow Farm…',()=>this.art.scene('farm',chapter,this.state.look));
      if (command.type==='look') await this.waitForArt('Getting your farmer ready…',()=>this.art.look(command.look));
      const answer=await this.store.command(command,position && this.playing?this.player:null);
      if (answer.confirm) {
        this.show('confirm',{title:'Use these items?',text:answer.message,label:'Use items',
          confirm:()=>this.run({...command,confirmed:true},{then:result=>{
            if (then) then(result);
            else if (previous) this.show(previous.type,previous.data);
            else this.close();
          }}),
          back:()=>previous?this.show(previous.type,previous.data):this.close()});
        return answer;
      }
      if (!answer.ok) {
        if (!quiet) this.notify(answer.message);
        if (command.type==='cancelJob' && previous?.type==='confirm') this.show('target',{id:command.target});
        return answer;
      }
      if (this.playing && this.state.player.mapId!==map) this.resetPosition();
      if (!quiet) {
        if (answer.message) this.notify(answer.message);
        this.sound.play(answer.effect,this.state.settings);
      }
      this.lastLocationSave=performance.now();
      if (unlocking && this.playing) this.prefetchRoutes();
      if (command.type==='look') this.renderer.prepareLook(this.state.look);
      if (!quiet && nodes[command.target] && ['water','plant','harvest','feed','collect','quest'].includes(answer.effect)) {
        this.worldEffect={target:nodes[command.target],kind:answer.effect,animal:command.animal,until:this.now()+950};
      }
      this.refresh();
      if (then) then(answer);
      else if (this.modal && this.modal===previous) this.refreshPanel();
      return answer;
    } catch (error) {
      if (error.code==='asset') this.notify(command.type==='home'?'Willow Farm could not load. Try again.':
        command.type==='look'?'The new look could not load. Try again.':'The next chapter could not load. Try the delivery again.');
      else this.saveIssue(error);
      return null;
    } finally { this.pending=false; }
  }

  async savePosition() {
    if (!this.playing || this.transitioning || this.pending || this.blockedMessage || !this.player) return;
    const p=this.state.player;
    if (this.player.x===p.x && this.player.y===p.y && this.player.facing===p.facing) {
      this.lastLocationSave=performance.now();
      return;
    }
    await this.run({type:'move',player:{...this.player}},{quiet:true,position:false});
  }

  async travel(exit) {
    if (this.transitioning || this.pending || this.blockedMessage) return;
    this.transitioning=true;
    this.clearInput();
    const fade=byId('fade');
    const wait=this.state.settings.reduced?0:120;
    try {
      await this.waitForArt('Opening '+exit.name+'…',()=>this.art.region(exit.target));
      if (wait) {
        fade.classList.add('active');
        await delay(wait);
      }
      const answer=await this.run({type:'travel',exit:exit.id});
      if (answer?.ok) {
        this.camera.update(this.player,true);
        this.renderer.draw(this,performance.now(),this.now());
        this.sound.sync(this.state.settings,this.player.mapId);
        this.prefetchRoutes();
      } else this.safeGateStep(exit);
    } catch {
      this.safeGateStep(exit);
      this.notify('Try the path again.');
    } finally {
      fade.classList.remove('active');
      await delay(wait);
      this.transitioning=false;
      this.updateFocus(true);
      this.refresh();
    }
  }

  safeGateStep(exit) {
    const [w,h]=maps[this.player.mapId].size;
    if (exit.side==='east') this.player.x=(w-1.4)*TILE;
    if (exit.side==='west') this.player.x=1.4*TILE;
    if (exit.side==='north') this.player.y=1.4*TILE;
    if (exit.side==='south') this.player.y=(h-1.4)*TILE;
  }

  fish(target,practice=false) {
    const cast=startCast({...this.state,player:this.player},target,this.now(),practice);
    if (!cast) return this.notify('Move a little closer.');
    this.close();
    this.clearInput();
    this.cast=cast;
    this.refresh();
  }
  cancelFishing() {
    if (!this.cast) return;
    this.cast=null;
    this.refresh();
  }
  reel() {
    const cast=this.cast, now=this.now();
    if (now<cast.bite) return this.notify('Wait for the splash.');
    this.cast=null;
    if (now>cast.end) return this.notify('Try again.');
    this.run({type:'reel',target:cast.target,cast,pressedAt:now});
  }

  beginDecoration(piece) {
    if (this.player.mapId!=='farm') return;
    this.close();
    this.clearInput();
    const tile=piece.x===undefined?{x:6,y:18}:{x:piece.x,y:piece.y};
    this.editor={selected:{...piece,...tile}};
    this.refreshEditor();
    this.canvas.focus();
  }
  refreshEditor() {
    if (!this.editor) return;
    const selected=this.editor.selected;
    this.hud.classList.add('editing');
    this.placementValid=validPlacement({...this.state,player:this.player},selected);
    const at=center([selected.x,selected.y]);
    this.camera.update({...this.player,...at},true);
    const panel=byId('editor-bar');
    const label=el('span',{class:'editor-name'},decor[selected.item].name);
    const rotate=button('Rotate',()=>this.rotateDecoration(),{disabled:!decor[selected.item].rotate});
    const place=button(this.placementValid?'Place':'Pick an open spot',()=>this.placeDecoration(),{primary:true,disabled:!this.placementValid});
    const cancel=button('Cancel',()=>this.cancelDecoration());
    if (!this.editor.controls) {
      panel.replaceChildren(label,rotate,place,cancel);
      this.editor.controls={place,rotate};
    } else {
      this.editor.controls.place.textContent=place.textContent;
      this.editor.controls.place.disabled=place.disabled;
    }
    panel.hidden=false;
  }
  rotateDecoration() {
    if (!this.editor || !decor[this.editor.selected.item].rotate) return;
    this.editor.selected.rotation=1-this.editor.selected.rotation;
    this.refreshEditor();
  }
  placeDecoration() {
    if (!this.editor || !this.placementValid) return this.notify('Pick an open spot.');
    this.run({type:'place',piece:{...this.editor.selected}},{then:()=>this.cancelDecoration()});
  }
  cancelDecoration() {
    this.editor=null;
    this.hud.classList.remove('editing');
    byId('editor-bar').hidden=true;
    this.camera.mapId=null;
    this.updateFocus(true);
  }

  pet(n,index) {
    this.petReaction={target:n.id,index,until:this.now()+1000};
    this.notify(n.species==='chicken'?'Happy cluck!':'Happy moo!');
    this.sound.play('feed',this.state.settings);
  }
  ring() {
    this.run({type:'ring',target:'bell'},{then:()=>{
      this.close();
      this.clearInput();
      this.celebrating=true;
      this.hud.hidden=true;
      byId('celebration').hidden=false;
      byId('skip-celebration').focus();
      this.celebrationTimer=setTimeout(()=>this.endCelebration(),this.state.settings.reduced?1500:3800);
    }});
  }
  endCelebration() {
    if (!this.celebrating) return;
    this.celebrating=false;
    clearTimeout(this.celebrationTimer);
    byId('celebration').hidden=true;
    this.hud.hidden=false;
    this.show('credits');
  }

  show(type,data={}) {
    this.cancelFishing();
    this.clearInput();
    if (!this.sheet.open) this.opener=document.activeElement;
    this.modal={type,data};
    this.sheet.querySelector('.dialog-toast')?.remove();
    this.refreshPanel();
    if (!this.upright && !this.sheet.open) this.sheet.showModal();
  }
  refreshPanel() {
    if (!this.modal) return;
    const previous=document.activeElement;
    const previousLabel=previous?.getAttribute('aria-label')??previous?.textContent;
    const scrolling=this.sheetBody.scrollTop;
    const panel=this.modal.type==='playtest' && this.playtest?playtestPanel(this,this.modal.data.tab,this.modal.data.item):
      this.panels.render(this.modal.type,this.modal.data);
    const [heading,body]=panel;
    this.sheet.classList.toggle('playtest-sheet',this.modal.type==='playtest');
    byId('sheet-title').textContent=heading;
    this.sheetBody.replaceChildren(...body.flat().filter(v=>v!==false && v!==null && v!==undefined));
    this.sheetBody.scrollTop=scrolling;
    if (previous?.tagName==='BUTTON' && !previous.isConnected) {
      const match=[...this.sheetBody.querySelectorAll('button')].find(b=>(b.getAttribute('aria-label')??b.textContent)===previousLabel && !b.disabled);
      (match??this.sheetBody.querySelector('button:not(:disabled)')??byId('close-sheet')).focus();
    }
  }
  close() {
    if (!this.modal) return;
    this.modal=null;
    this.sheet.querySelector('.dialog-toast')?.remove();
    if (this.sheet.open) this.sheet.close();
    if (this.opener?.isConnected && !this.opener.disabled) this.opener.focus({preventScroll:true});
    this.opener=null;
    this.sound.play('back',this.state?.settings??this.preferences);
  }

  notify(message) {
    const now=performance.now(), last=this.toasts.at(-1);
    if (last?.message===message && now-last.at<1000) {
      last.at=now;
      last.times++;
      const gain=/^\+(\d+) (.+)$/.exec(message);
      last.node.textContent=gain?'+'+Number(gain[1])*last.times+' '+gain[2]:message;
      return;
    }
    const node=el('div',{class:'toast'},message);
    const entry={node,at:now,message,times:1};
    this.toasts.push(entry);
    byId('announcements').append(node);
    if (this.toasts.length>2) this.toasts.shift().node.remove();
    if (this.sheet.open) {
      let status=this.sheet.querySelector('.dialog-toast');
      if (!status) {status=el('p',{class:'dialog-toast',role:'status'});this.sheet.append(status);}
      status.textContent=message;
      setTimeout(()=>{if (status.textContent===message) status.remove();},2700);
    }
    const remove=()=>{
      const wait=2850-(performance.now()-entry.at);
      if (wait>0) return setTimeout(remove,wait);
      node.remove();
      this.toasts=this.toasts.filter(item=>item!==entry);
    };
    setTimeout(remove,2850);
  }

  changeSettings(draft) {
    this.preferences=draft;
    if (this.state) this.run({type:'settings',settings:draft},{then:()=>{
      this.sound.sync(draft,this.playing?this.player.mapId:null,true);
      this.close();
    }});
    else {
      this.sound.sync(draft,null,true);
      this.close();
    }
  }
  saveIssue(error,retry=null) {
    const code=error?.code??'storage';
    const message=code==='storage'?'Couldn’t save. Check that this browser allows site storage and try again.':
      error?.message??'This farm could not be saved.';
    this.savedError=error;
    this.blockedMessage=message;
    this.show('save',{title:code==='future'?'Newer farm save':code==='reset'?'Farm save needs attention':code==='asset'?'Willowbank couldn’t open':'Couldn’t save',
      message,code,retry:retry??(async()=>{
        if (!this.store || !this.state) return this.boot();
        try {
          await this.store.checkWritable();
          this.blockedMessage=null;
          this.savedError=null;
          this.close();
          this.notify('Saving is available. Try your action again.');
        } catch (err) { this.saveIssue(err); }
      })});
    if (!this.playing) this.renderTitle();
  }
  async restart(corrupt) {
    if (!this.store) return;
    try {
      await this.store.restart(corrupt);
      this.blockedMessage=null;
      this.savedError=null;
      this.playing=false;
      this.sound.sync(this.preferences,null,true);
      this.close();
      this.renderTitle();
    } catch (error) { this.saveIssue(error); }
  }
}
