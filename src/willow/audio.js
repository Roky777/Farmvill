const base=new URL('../../assets/audio/',import.meta.url);
const audioURL=(path,relative=base)=>{
  const url=new URL(path,relative);
  url.search=new URL(import.meta.url).search;
  return url;
};
const files={plant:'seed',water:'water',harvest:'harvest',coin:'coins',feed:'animal-chicken',collect:'soft-impact',
  quest:'chime',splash:'water',reel:'chime',step:'step-a',chop:'wood',confirm:'wood',back:'soft-impact',eat:'soft-impact'};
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
    const local=name=>audioURL('../../assets/willow/'+name+'.mp3',import.meta.url);
    const tracks=this.layered?[local('island-first-light'),local('nature'),local('island-shore')]:
      [audioURL('farm-theme.mp3'),local('nature')];
    for (const file of tracks) {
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
    if (muted) {
      this.fadeToken++;
      for (const track of this.music) { track.pause();track.volume=0; }
      for (const effect of Object.values(this.effects)) effect.pause();
      this.rain?.pause();
      return;
    }
    this.sync(settings,map,true);
  }
  sync(settings,map,force=false) {
    if (!this.started || !settings) return;
    if (this.muted) settings={...settings,music:0};
    const next=this.layered&&map==='shore'?2:map==='farm'||map==='village'?0:map?1:-1;
    const soundscape=this.layered?settings.soundscape:undefined;
    if (!force && this.area===next && this.level===settings.music && this.soundscape===soundscape) return;
    this.area=next;
    this.level=settings.music;
    this.soundscape=soundscape;
    const token=++this.fadeToken, from=this.music.map(audio=>audio.volume), started=performance.now();
    const areaMix=[[.79,.14,0],[.32,.52,0],[.41,0,.72]][next];
    const mix=!this.layered?null:soundscape==='music'?[.78,0,0]:soundscape==='shore'?[0,0,.74]:areaMix;
    const levels=this.music.map((_,i)=>settings.music*(mix?mix[i]:i===next?.55:0));
    this.music.forEach((audio,i)=>{
      if (levels[i]&&audio.paused) audio.play().catch(()=>{});
    });
    const fade=now=>{
      if (token!==this.fadeToken) return;
      const t=Math.max(0,Math.min(1,(now-started)/(this.layered?1350:360)));
      this.music.forEach((audio,i)=>{
        const level=levels[i];
        audio.volume=from[i]+(level-from[i])*t;
        if (t===1 && !level) audio.pause();
      });
      if (t<1) requestAnimationFrame(fade);
    };
    requestAnimationFrame(fade);
  }
  weather(strength,settings) {
    if (!this.started||!this.layered) return;
    const gain=this.muted?0:strength*settings.effects*.47;
    if (gain<.004) { this.rain?.pause();return; }
    if (!this.rain) {
      this.rain=new Audio(audioURL('../../assets/willow/island-rain.mp3',import.meta.url));
      this.rain.loop=true;
    }
    this.rain.volume=gain;
    if (this.rain.paused&&!this.rainStarting&&performance.now()>=(this.rainRetryAt??0)) {
      this.rainStarting=true;
      this.rain.play().catch(()=>{this.rainRetryAt=performance.now()+1000;})
        .finally(()=>{this.rainStarting=false;});
    }
  }
  play(id,settings) {
    if (!this.started || this.muted || !settings?.effects || !files[id]) return;
    const audio=this.effects[id]??=new Audio(audioURL(files[id]+'.mp3'));
    audio.volume=settings.effects*(id==='step'?.23:.42);
    audio.currentTime=0;
    audio.play().catch(()=>{});
  }
}
