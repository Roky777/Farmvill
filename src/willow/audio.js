const base=new URL('../../assets/audio/',import.meta.url);
const audioURL=(path,relative=base)=>{
  const url=new URL(path,relative);
  url.search=new URL(import.meta.url).search;
  return url;
};
const files={plant:'seed',water:'water',harvest:'harvest',coin:'coins',feed:'animal-chicken',collect:'soft-impact',
  quest:'chime',splash:'water',reel:'chime',step:'step-a',confirm:'wood',back:'soft-impact'};
export class Sound {
  constructor({layered=false}={}) {
    this.layered=layered;
    this.started=false;
    this.area=null;
    this.music=[];
    this.effects={};
    this.fadeToken=0;
  }
  initialize() {
    if (this.music.length) return;
    for (const file of [audioURL('farm-theme.mp3'),audioURL('../../assets/willow/nature.mp3',import.meta.url)]) {
      const audio=new Audio(file);
      audio.loop=true;
      audio.preload='none';
      audio.volume=0;
      this.music.push(audio);
    }
  }
  unlock(settings,map) {
    if (!settings) return;
    this.initialize();
    if (!this.started) {
      this.started=true;
      this.sync(settings,map,true);
    }
  }
  setMuted(muted,settings,map) {
    this.muted=muted;
    this.sync(settings,map,true);
  }
  sync(settings,map,force=false) {
    if (!this.started || !settings) return;
    if (this.muted) settings={...settings,music:0};
    const next=map==='farm'||map==='village'?0:map?1:-1;
    if (!force && this.area===next && this.level===settings.music) return;
    this.area=next;
    this.level=settings.music;
    const token=++this.fadeToken, from=this.music.map(audio=>audio.volume), started=performance.now();
    const levels=this.music.map((_,i)=>i===next?settings.music*.55:
      this.layered&&next===0&&i===1?settings.music*.13:0);
    this.music.forEach((audio,i)=>{
      if (levels[i]&&audio.paused) audio.play().catch(()=>{});
    });
    const fade=now=>{
      if (token!==this.fadeToken) return;
      const t=Math.max(0,Math.min(1,(now-started)/360));
      this.music.forEach((audio,i)=>{
        const level=levels[i];
        audio.volume=from[i]+(level-from[i])*t;
        if (t===1 && !level) audio.pause();
      });
      if (t<1) requestAnimationFrame(fade);
    };
    requestAnimationFrame(fade);
  }
  play(id,settings) {
    if (!this.started || this.muted || !settings?.effects || !files[id]) return;
    const audio=this.effects[id]??=new Audio(audioURL(files[id]+'.mp3'));
    audio.volume=settings.effects*(id==='step'?.23:.42);
    audio.currentTime=0;
    audio.play().catch(()=>{});
  }
}
