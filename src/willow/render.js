import {TILE,center,species} from './content.js?v=e8ea2ee6b74e';
import {maps,nodes,inside,footprint,mapRoute} from './maps.js?v=e8ea2ee6b74e';
import {availableQuests,canRing,cyclePhase,has,plotPhase,selectedGoal} from './game.js?v=e8ea2ee6b74e';
import {clamp,destination} from './engine.js?v=e8ea2ee6b74e';
import {noise,scenery,wind} from './scenery.js?v=e8ea2ee6b74e';
import {walkFrame,walkFacings,strideLength} from './avatar-motion.js?v=e8ea2ee6b74e';

const ink='#273641', cream='#fff0ca';
const shades={farm:'#a6cc68',village:'#acd589',river:'#8bcba5',grove:'#80bf85',orchard:'#c9dc79'};
const rect=([a,b,c,d])=>[a*TILE,b*TILE,(c-a+1)*TILE,(d-b+1)*TILE];
const sprites={miraStall:144,pipStall:142,fountain:83};
const petalsByArea={farm:'#fff2a0',village:'#fff6b6',river:'#baf8e7',grove:'#e5ffc1',orchard:'#ffd0e5'};
const exitLandmarks={
  farmEast:{art:'board',dx:-24,dy:69,w:35,h:47},
  villageEast:{art:'riverSign',dx:-26,dy:69,w:42,h:63},
  villageNorth:{art:'groveArch',dx:0,dy:55,w:113,h:86},
  riverEast:{art:'blossomSign',dx:-28,dy:65,w:46,h:64},
};
function pathShape(ctx,[x,y,w,h],index,spread) {
  const left=x-spread, top=y-spread, right=x+w+spread, bottom=y+h+spread;
  const points=[];
  const edge=(x1,y1,x2,y2,bias)=>{
    const n=Math.max(2,Math.round(Math.hypot(x2-x1,y2-y1)/38));
    const dx=x2-x1,dy=y2-y1,length=Math.hypot(dx,dy);
    for (let i=0;i<n;i++) {
      const delta=i===0?0:(noise(index*7+bias,i+15)-.5)*16+Math.sin(i*.86+index)*4;
      points.push([x1+dx*i/n-dy/length*delta,y1+dy*i/n+dx/length*delta]);
    }
  };
  edge(left,top,right,top,0);
  edge(right,top,right,bottom,1);
  edge(right,bottom,left,bottom,2);
  edge(left,bottom,left,top,3);
  const start=points.at(-1);
  ctx.moveTo((start[0]+points[0][0])/2,(start[1]+points[0][1])/2);
  for (const [i,p] of points.entries()) {
    const q=points[(i+1)%points.length];
    ctx.quadraticCurveTo(p[0],p[1],(p[0]+q[0])/2,(p[1]+q[1])/2);
  }
  ctx.closePath();
}
function canvasAt(width,height) {
  const canvas=document.createElement('canvas');
  canvas.width=width;
  canvas.height=height;
  return canvas;
}

export class Renderer {
  constructor(canvas,art) {
    this.canvas=canvas;
    this.ctx=canvas.getContext('2d');
    this.art=art;
    this.grounds=new Map();
    this.avatars=new Map();
    this.foliageFrames=new Map();
    this.fieldPaint=new Map();
  }
  resize({width,height}) {
    const ratio=Math.min(window.devicePixelRatio||1,2,2304/Math.max(width,height));
    const pixelWidth=Math.round(width*ratio), pixelHeight=Math.round(height*ratio);
    if (this.canvas.width!==pixelWidth || this.canvas.height!==pixelHeight) {
      this.canvas.width=pixelWidth;
      this.canvas.height=pixelHeight;
    }
    this.ctx.setTransform(pixelWidth/width,0,0,pixelHeight/height,0,0);
  }
  ground(id) {
    const cached=this.grounds.get(id);
    if (cached) return cached;
    const [w,h]=maps[id].size.map(dim=>dim*TILE), image=canvasAt(w,h), ctx=image.getContext('2d');
    const plate=this.art.get('sprout-'+id);
    if (plate) ctx.drawImage(plate,0,0,w,h);
    else {
      ctx.fillStyle=shades[id];
      ctx.fillRect(0,0,w,h);
    }
    const {trees,patches}=scenery[id];
    for (const {x,y,w:width} of trees) {
      const shade=ctx.createRadialGradient(x+21,y+11,4,x+21,y+11,width*.73);
      shade.addColorStop(0,'#274c494f');
      shade.addColorStop(.46,'#375b5540');
      shade.addColorStop(1,'#375b5500');
      ctx.fillStyle=shade;
      ctx.fillRect(x-width*.65,y-width*.61,width*1.7,width*1.5);
    }
    for (const {x,y,w:width} of patches) {
      const shade=ctx.createRadialGradient(x+3,y,0,x+3,y,width*.66);
      shade.addColorStop(0,'#485b4833');
      shade.addColorStop(1,'#485b4800');
      ctx.fillStyle=shade;
      ctx.fillRect(x-width,y-width,width*2,width*2);
    }
    if (plate) this.grounds.set(id,image);
    return image;
  }
  label(text,x,y,{fill=cream,size=14,background=ink,weight=600}={}) {
    const c=this.ctx;
    c.font=weight+' '+size+'px Willow, system-ui';
    c.textAlign='center';
    c.textBaseline='middle';
    const w=c.measureText(text).width+16;
    c.fillStyle=background;
    c.beginPath();
    c.roundRect(x-w/2,y-size/2-4,w,size+8,7);
    c.fill();
    c.fillStyle=fill;
    c.fillText(text,x,y);
  }
  shadow(x,y,w,opacity=.23) {
    const c=this.ctx;
    c.fillStyle='rgba(35,55,50,'+opacity+')';
    c.beginPath();
    c.ellipse(x+4,y+1,w*.38,Math.max(3,w*.10),0,0,Math.PI*2);
    c.fill();
  }
  sprite(id,x,y,w,h=w,alpha=1,flip=false,source=null) {
    const img=source??this.art.get(id);
    if (!img) return false;
    const c=this.ctx, factor=Math.min(w/img.width,h/img.height);
    c.save();
    c.globalAlpha=alpha;
    c.translate(x,y);
    if (flip) c.scale(-1,1);
    c.drawImage(img,-img.width*factor/2,-img.height*factor,img.width*factor,img.height*factor);
    c.restore();
    return true;
  }
  foliageFrame(id,image,pose,strength) {
    if (!pose) return image;
    const key=id+':'+pose;
    if (this.foliageFrames.has(key)) return this.foliageFrames.get(key);
    const {width,height}=image;
    const margin=Math.ceil(width*strength)+1;
    const canvas=canvasAt(width+margin*2,height);
    const ctx=canvas.getContext('2d');
    // The top of a stem bends most. Each row moves a little less toward its root.
    for (let y=0;y<height;y+=3) {
      const depth=1-y/(height-1);
      const shift=pose/4*width*strength*depth*depth;
      const band=Math.min(3,height-y);
      ctx.drawImage(image,0,y,width,band,margin+shift,y,width,band);
    }
    this.foliageFrames.set(key,canvas);
    return canvas;
  }
  foliage(entry,animation,alpha=1) {
    const image=this.art.get(entry.id);
    if (!image) return;
    const c=this.ctx, w=entry.w,h=w*image.height/image.width;
    const gust=animation?wind(animation,entry.x,entry.y,entry.phase):0;
    const strength=entry.kind==='tree' ? .10 : entry.kind==='grass' ? .31 : .15;
    const pose=Math.round(clamp(gust,-1,1)*4);
    const frame=this.foliageFrame(entry.id,image,entry.flip?-pose:pose,strength);
    const width=w*frame.width/image.width;
    c.save();
    c.globalAlpha=alpha;
    c.translate(entry.x,entry.y);
    if (entry.flip) c.scale(-1,1);
    c.drawImage(frame,-width/2,-h,width,h);
    c.restore();
  }
  tintAvatar(base,key,look,frame=null) {
    if (this.avatars.has(key)) return this.avatars.get(key);
    const width=frame?base.width/4:base.width, height=frame?base.height/4:base.height;
    const cn=canvasAt(width,height), c=cn.getContext('2d');
    if (frame) c.drawImage(base,frame.column*width,frame.row*height,width,height,0,0,width,height);
    else c.drawImage(base,0,0);
    if (look.skin===1 && look.shirt===0) {
      this.avatars.set(key,cn);
      return cn;
    }
    const image=c.getImageData(0,0,width,height), pixels=image.data;
    const skinTones=[.25,0,-.22,-.40];
    const shirts=[[0,0,0],[32,-39,83],[-23,3,51],[78,-46,8]];
    for (let i=0;i<pixels.length;i+=4) {
      if (pixels[i+3]<40) continue;
      const x=(i/4%width)/width,y=Math.floor(i/4/width)/height;
      const r=pixels[i],g=pixels[i+1],b=pixels[i+2];
      if ((y>.12 && y<.40 || y>.48 && y<.64 && (x<.31||x>.69)) &&
        r>124 && r-g>17 && g-b<62 && g>b+8) {
        const change=skinTones[look.skin]*170;
        pixels[i]+=change;
        pixels[i+1]+=change*1.05;
        pixels[i+2]+=change*.73;
      } else if (y>.30 && y<.72 && g>70 && g>r+13 && g>b+18) {
        for (let k=0;k<3;k++) pixels[i+k]+=shirts[look.shirt][k];
      }
    }
    c.putImageData(image,0,0);
    this.avatars.set(key,cn);
    return cn;
  }
  avatar(facing,look) {
    const id=look.hair?facing+look.hair:facing;
    const base=this.art.get(id)??this.art.get(facing);
    if (!base) return null;
    return this.tintAvatar(base,['idle',id,look.skin,look.shirt].join('/'),look);
  }
  walkAvatar(facing,look,distance) {
    const base=this.art.get('willow-walk'+look.hair);
    if (!base) return this.avatar(facing,look);
    const frame=walkFrame(facing,distance);
    return this.tintAvatar(base,['walk',look.hair,look.skin,look.shirt,frame.row,frame.column].join('/'),look,frame);
  }

  prepareLook(look) {
    for (const facing of walkFacings) {
      this.avatar(facing,look);
      for (let i=0;i<4;i++) this.walkAvatar(facing,look,i*strideLength/4);
    }
  }

  draw(app,frameTime,now) {
    const {player,state,camera,focus,editor,cast}=app;
    const id=player.mapId,map=maps[id], c=this.ctx,reduced=state.settings.reduced;
    const animation=reduced?0:frameTime;
    c.clearRect(0,0,camera.width,camera.height);
    c.fillStyle='#3c6660';
    c.fillRect(0,0,camera.width,camera.height);
    c.save();
    c.translate(-Math.round(camera.x),-Math.round(camera.y));
    c.drawImage(this.ground(id),0,0);
    if (id==='farm') this.drawFields(state.chapter);
    const queue=[];
    const visible=(x,y,w=70)=>x+w>=camera.x-32 && x-w<=camera.x+camera.width+32 &&
      y+w>=camera.y-32 && y-w<=camera.y+camera.height+32;
    const enqueue=(x,y,w,draw)=>{if (visible(x,y,w)) queue.push({y,draw});};
    const inspect=(x,y,w,h)=> {
      if (state.settings.reduced) return;
      const c=this.ctx;
      const pulse=.5+.5*Math.sin(animation/145);
      c.strokeStyle='rgba(255,230,125,'+(.40+pulse*.42)+')';
      c.lineWidth=1.7;
      c.beginPath();
      c.ellipse(x,y,w+pulse*2,h+pulse,0,0,Math.PI*2);
      c.stroke();
    };
    const interact=(n,icon,note)=> {
      enqueue(n.x,n.y+8,45,()=>{
        this.shadow(n.x,n.y+8,31,.13);
        if (!this.sprite(icon,n.x,n.y+7,36,42, note?.dim?.45:1)) this.label(note?.mark??'◆',n.x,n.y, {size:13});
        if (note?.text) this.label(note.text,n.x,n.y-28,{size:11});
      });
    };
    if (id==='river') {
      const [x,y,w,h]=rect(map.bridge);
      c.fillStyle='#916744';
      c.fillRect(x,y+5,w,h-10);
      c.fillStyle='#c5955b';
      for (let i=0;i<w;i+=12) c.fillRect(x+i,y+9,10,h-18);
      const bridge=this.art.get('bridge');
      if (bridge) c.drawImage(bridge,x-7,y-12,w+14,h+25);
      if (state.done.includes('ribbons')) {
        for (let i=0;i<7;i++) this.sprite('pennant',x+16+i*37,y+31,15,21);
      }
      if (!reduced) {
        c.strokeStyle='#cff4d0ac';
        for (let i=0;i<13;i++) {
          const px=(14.7+noise(i,6)*6.1)*TILE,py=(i*62+animation*.02)% (map.size[1]*TILE);
          if (py>=y-8 && py<=y+h) continue;
          c.beginPath();
          c.ellipse(px,py,7+noise(i,9)*7,1.7,.1,0,Math.PI*2);
          c.stroke();
        }
      }
    }
    for (const p of map.props) {
      const [x,y,w,h]=rect(p.rect), mid=x+w/2, base=y+h-1;
      const linked=map.nodes.find(n=>n.id===p.art);
      if (linked && linked.chapter>state.chapter && (linked.type==='station' || linked.id==='barn')) continue;
      const scale=p.scale??sprites[p.art]??Math.max(w+16,h+22);
      const closed=p.art==='miraStall' && !state.done.includes('miraCarrot')?'emptyMira':
        p.art==='pipStall' && !state.done.includes('pipBread')?'closedPip':null;
      const art=closed && this.art.get(closed)?closed:p.art;
      const resident=Object.values(state.animals).find(a=>species[a.species].pen===p.art && cyclePhase(a,now)==='ready');
      const job=state.jobs[p.art];
      enqueue(mid,base,scale,()=>{
        this.shadow(mid,base,scale);
        const over=player.y<base && player.y>base-scale*.7 && Math.abs(player.x-mid)<scale*.33 && player.y>y-30;
        if (!this.sprite(art,mid,base,scale,scale,over?.42:1)) this.label(p.art,mid,base-12,{size:12});
        if (p.art==='fountain' && animation) {
          const c=this.ctx, t=(animation%980)/980;
          for (let i=0;i<2;i++) {
            const ripple=(t+i*.5)%1;
            c.strokeStyle='rgba(212,253,255,'+(.65*(1-ripple))+')';
            c.lineWidth=1.35;
            c.beginPath();
            c.ellipse(mid,base-29,9+ripple*15,3+ripple*6,0,0,Math.PI*2);
            c.stroke();
          }
        }
        if (resident) {
          this.label('✓',mid-11,base-25,{size:13,background:'#46614d'});
          this.sprite(species[resident.species].product,mid+9,base-13,23);
        } else if (cyclePhase(job,now)==='ready') this.label('✓ Ready',mid,base-34,{size:12,background:'#46614d'});
      });
    }
    if (id==='farm') for (const [tx,ty] of [[3,10],[4.3,10],[10.8,10],[12.05,10],[27.3,10.5],[30.8,10.5],[33.3,10.5],[36.7,10.5]]) {
      const {x,y}=center([tx,ty]);
      enqueue(x,y,50,()=>this.sprite(tx<12.2?'blossomFence':'fence',x,y,47,27));
    }
    for (const tree of scenery[id].trees) {
      const {x,y,w}=tree;
      enqueue(x,y,w,()=>{
        const above=player.y<y && player.y>y-w*.96 && Math.abs(player.x-x)<w*.44;
        this.shadow(x,y,w,.18);
        this.foliage(tree,animation,above?.4:1);
      });
    }
    for (const patch of scenery[id].patches) {
      const {x,y,w}=patch;
      enqueue(x,y,w,()=>this.foliage(patch,patch.kind==='still'?0:animation,.98));
    }
    for (const raw of map.nodes) {
      const n=nodes[raw.id];
      if (n.chapter>state.chapter || !visible(n.x,n.y,120)) continue;
      if (n.type==='plot') {
        const plot=state.plots[n.id], phase=plotPhase(plot,now);
        if (!this.sprite(phase==='growing' || phase==='ready'?'wet':'soil',n.x,n.y+13,34,22)) {
          c.fillStyle=phase==='growing'?'#635044':'#8f613d';
          c.beginPath();
          c.ellipse(n.x,n.y+4,15,10,-.14,0,Math.PI*2);
          c.fill();
        }
        if (plot) enqueue(n.x,n.y+5,45,()=>{
          if (phase==='dry') this.sprite('seed',n.x,n.y+8,18,15);
          else {
            const progress=(now-plot.wateredAt)/(plot.readyAt-plot.wateredAt);
            const stage=progress>=.70?2:progress>=.35?1:0;
            const sway=Math.sin(animation/440+n.x)*1.2;
            if (!this.sprite(phase==='ready'?plot.crop:plot.crop+stage,n.x+sway,n.y+10,34,38)) {
              this.sprite(plot.crop,n.x,n.y+9,22+stage*5,25+stage*5);
            }
          }
          if (phase==='dry') {
            const c=this.ctx;
            c.fillStyle='#318cc8';
            c.strokeStyle='#fff4cc';
            c.lineWidth=1.5;
            c.beginPath();
            c.moveTo(n.x+12,n.y-20);
            c.quadraticCurveTo(n.x+23,n.y-10,n.x+12,n.y-8);
            c.quadraticCurveTo(n.x+2,n.y-10,n.x+12,n.y-20);
            c.fill();
            c.stroke();
          }
          if (phase==='ready') {
            inspect(n.x,n.y+9,13,5);
            this.label('✓',n.x+13,n.y-16,{size:11,background:'#2e724a'});
          }
        });
      } else if (n.type==='npc') {
        enqueue(n.x,n.y+10,65,()=>{
          this.shadow(n.x,n.y+8,40);
          this.sprite(n.id,n.x,n.y+9+Math.sin(animation/700+n.x)*.7,44,60);
          const quest=availableQuests(state).find(q=>q.target===n.id);
          this.label(quest?(has(state,quest.needs)?'✓ '+n.name:'! '+n.name):n.name,n.x,n.y-52,{size:12});
        });
      } else if (n.type==='gather') {
        const dim=(state.gather[n.id]??0)>now;
        if (n.item==='apple') {
          enqueue(n.x,n.y+8,130,()=>{
            this.shadow(n.x,n.y+3,92);
            this.sprite('appleTree',n.x,n.y+10,96,100,player.y<n.y&&player.y>n.y-70&&Math.abs(player.x-n.x)<32?.4:1);
            if (!dim) this.sprite('apple',n.x+10,n.y-18,22);
          });
        } else if (n.item==='berry') {
          enqueue(n.x,n.y+8,42,()=>{
            this.sprite('shrub',n.x,n.y+9,41,33);
            if (!dim) this.sprite('berry',n.x+6,n.y-6,23);
          });
        } else interact(n,n.item,{dim,mark:'◇'});
      } else if (n.type==='fish') {
        interact(n,'sunnyfish',{mark:'≈',text:['A','B','C'][Number(n.id.at(-1))]});
      } else if (n.type==='animal') {
        for (const [i,[animalId,a]] of Object.entries(state.animals).filter(([,a])=>a.species===n.species).entries()) {
          const reaction=app.petReaction?.target===n.id && app.petReaction.index===i && now<app.petReaction.until;
          const rhythm=animation/1400+i*2.4;
          const step=animation ? 11*Math.sin(rhythm) : 0;
          const x=n.x+46+i*32+step;
          const y=n.y-22-(i%2)*27;
          enqueue(x,y,68,()=>{
            this.shadow(x,y,42);
            const feeding=app.worldEffect?.target?.id===n.id && app.worldEffect.kind==='feed' &&
              app.worldEffect.animal===animalId && now<app.worldEffect.until;
            const pose=reaction?a.species+'Happy':feeding?a.species+'FeedPose':a.species;
            const art=this.art.get(pose)?pose:a.species;
            this.sprite(art,x,y-(reaction&&!reduced?4:0),a.species==='cow'?53:36,51,1,!!animation && Math.cos(rhythm)<0);
            if (reaction) this.label('♥',x,y-55,{size:13,background:'#98513e'});
            if (cyclePhase(a,now)==='ready') this.sprite(species[a.species].product,x,y-44,20);
          });
        }
      } else if (['board','feed','bell','sign','discovery','annex'].includes(n.type)) {
        const icon={sign:'board',annex:'arch',discovery:n.id==='acornStone'?'acorn':'bouquet'}[n.type]??n.type;
        interact(n,icon,{mark:n.type==='bell'?'♪':'◆'});
      }
    }

    if (id==='village') {
      const changes=[
        ['miraWheat','pennant',16,10],['miraCarrot','carrot',20,10],['pipBread','bread',24,10],
        ['riverDelivery','flowerStall',25,16],['gatherTable','picnicTable',23,16],['grower','pumpkin',16,17],
        ['baker','bread',18,17],['riverside','lantern',21,17],
      ];
      for (const [needed,art,tx,ty] of changes) if (state.done.includes(needed)) {
        const {x,y}=center([tx,ty]);
        enqueue(x,y,75,()=>this.sprite(art,x,y,['picnicTable','flowerStall'].includes(art)?76:41));
      }
      for (const [i,key] of ['grower','baker','riverside'].entries()) if (state.done.includes(key)) {
        const {x,y}=center([15+i*3,16]);
        enqueue(x,y,56,()=>this.sprite(['dev','mira','pip'][i],x,y,35,49));
      }
      if (state.flags.restored) for (let i=0;i<6;i++) {
        const {x,y}=center([13+i*2,9]);
        enqueue(x,y,60,()=>this.sprite('pennant',x,y,29+(animation?Math.sin(animation/230+i)*3:0),59));
      }
    }
    if (id==='farm') {
      for (const piece of state.decorations) {
        if (editor?.selected?.id===piece.id) continue;
        const [x,y,w,h]=rect(footprint(piece));
        enqueue(x+w/2,y+h,85,()=>{
          this.shadow(x+w/2,y+h,piece.item==='bench'?60:35);
          this.sprite(piece.item,x+w/2,y+h-2,piece.item==='arch'?82:Math.min(w+10,75),piece.item==='arch'?88:66);
        });
      }
    }
    if (focus && !editor) {
      c.strokeStyle='#fff1b3';
      c.lineWidth=2.8;
      c.beginPath();
      c.ellipse(focus.x,focus.y+6,21,12,0,0,Math.PI*2);
      c.stroke();
    }
    this.markers(app,now,animation);
    enqueue(player.x,player.y,46,()=>{
      this.shadow(player.x,player.y,30);
      const image=app.moving && !reduced?this.walkAvatar(player.facing,state.look,app.walkDistance):this.avatar(player.facing,state.look);
      if (!this.sprite(player.facing,player.x,player.y,52,58,1,false,image)) this.label('●',player.x,player.y-22,{size:20});
    });
    queue.sort((a,b)=>a.y-b.y).forEach(entry=>entry.draw());
    if (focus && !editor && !cast && !app.modal) {
      this.label(app.actionLabel(focus,now),focus.x,focus.y-(focus.type==='npc'?73:49),{size:12});
    }
    if (cast) this.fishing(app,now,animation);
    if (editor) this.placement(app);
    if (animation && !editor) this.air(id,camera,animation,player);
    if (app.worldEffect && now<app.worldEffect.until) this.feedback(app.worldEffect,now,reduced);
    c.restore();
  }

  drawFields(chapter) {
    const c=this.ctx, size=chapter>=3?3:chapter;
    if (!this.fieldPaint.has(size)) {
      const image=canvasAt(480,142), ctx=image.getContext('2d');
      const patches=[[14,15,chapter===1?99:131,chapter===1?66:99]];
      if (chapter>=3) patches.push([238,15,131,99]);
      for (const [x,y,w,h] of patches) {
        const soil=ctx.createLinearGradient(x,y,x+w*.4,y+h);
        soil.addColorStop(0,'#d9ae70');
        soil.addColorStop(.47,'#bd854d');
        soil.addColorStop(1,'#98673f');
        for (const [spread,color] of [[7,'#836a4844'],[4,'#a48a54b0'],[0,soil]]) {
          ctx.beginPath();
          pathShape(ctx,[x,y,w,h],3,spread);
          ctx.fillStyle=color;
          ctx.fill();
        }
        ctx.save();
        ctx.beginPath();
        pathShape(ctx,[x,y,w,h],3,0);
        ctx.clip();
        for (let i=0;i<155;i++) {
          const px=x+noise(i,11)*w,py=y+noise(i,19)*h;
          ctx.fillStyle=i%3===0?'#80523356':'#fae2a22e';
          ctx.beginPath();
          ctx.ellipse(px,py,1.3+noise(i,35)*2.2,.95,-.4,0,Math.PI*2);
          ctx.fill();
        }
        ctx.restore();
      }
      this.fieldPaint.set(size,image);
    }
    c.drawImage(this.fieldPaint.get(size),13*TILE-16,6*TILE-14);
  }

  air(id,camera,time,player) {
    const c=this.ctx, [w,h]=maps[id].size.map(n=>n*TILE);
    const color=petalsByArea[id];
    const visible=(x,y)=>x>camera.x && y>camera.y && x<camera.x+camera.width && y<camera.y+camera.height &&
      Math.hypot(x-player.x,y-player.y+24)>28;
    c.save();
    for (let i=0;i<50;i++) {
      const pace=.013+noise(i,6)*.025;
      const x=(i*411+time*pace)%(w+60)-30+Math.sin(time/1300+i)*7;
      const y=(i*123+time*(.006+noise(i,2)*.009))%(h+50)-25+Math.sin(time/760+i)*10;
      if (!visible(x,y)) continue;
      const pulse=.5+.5*Math.sin(time/370+i*3.1);
      const petal=i%4===0 || id==='orchard' && i%2===0;
      c.fillStyle=petal?color:'#fff8d7';
      c.globalAlpha=(petal?.35:.18)+pulse*(petal?.49:.53);
      c.beginPath();
      c.ellipse(x,y,petal?3.4:1.7,petal?1.7:1.45,Math.sin(time/380+i)*1.3,0,Math.PI*2);
      c.fill();
      if (!petal && pulse>.83 && i%3===0) {
        c.globalAlpha=(pulse-.83)*2.5;
        c.fillRect(x-4,y-.45,8,.9);
        c.fillRect(x-.45,y-4,.9,8);
      }
    }
    for (const [i,plant] of scenery[id].butterflies.entries()) {
      const phase=time/480+i;
      const x=plant.x+Math.sin(phase*.62)*34,y=plant.y-15+Math.cos(phase*.83)*12;
      if (!visible(x,y)) continue;
      this.sprite('bee',x,y,17,15,.92,Math.cos(phase*.62)<0);
    }
    if (id==='farm' || id==='grove') {
      const t=(time%16000)/16000;
      const x=64+t*(w-128),y=h*.26+Math.sin(t*6.28)*30;
      if (visible(x,y) && t>.1 && t<.87) this.sprite('bird',x,y,24,20,Math.min(1,(t-.1)*18,(.87-t)*18));
    }
    c.restore();
  }

  markers(app,now,animation) {
    const {player,state,camera,editor}=app, c=this.ctx, m=maps[player.mapId];
    for (const exit of m.exits) {
      const to=destination(player.mapId,exit), locked=state.chapter<exit.chapter;
      const glyph={east:'→',west:'←',north:'↑',south:'↓'}[exit.side];
      const landmark=exitLandmarks[exit.id];
      if (landmark) {
        const {art,dx,dy,w,h}=landmark;
        this.shadow(to.x+dx,to.y+dy,w,.16);
        this.sprite(art,to.x+dx,to.y+dy,w,h,locked ? .78 : 1);
      }
      this.label(exit.name+' '+(locked?'◆':glyph),to.x+(exit.side==='west'?45:exit.side==='east'?-45:0),
        to.y+(exit.side==='north'?43:exit.side==='south'?-24:-22),{size:13,background:locked?'#5b5e55':'#3c614d'});
    }
    if (editor) return;
    const goal=selectedGoal(state);
    let target=nodes[goal?.target];
    if (!state.pin && state.tutorial!=='done' && state.tutorial!=='deliver') {
      const waiting=state.tutorial==='wait' && plotPhase(state.plots[state.tutorialPlot],now)==='growing';
      target=waiting && !state.flags.flower?nodes.sign:state.tutorialPlot?nodes[state.tutorialPlot]:nodes['plot-13-7'];
      if (player.mapId==='farm' && state.settings.help && state.tutorial==='plant') {
        c.strokeStyle='#fff1b8dc';
        c.setLineDash([2,15]);
        c.lineWidth=5;
        c.lineCap='round';
        c.beginPath();
        c.moveTo(272,474);c.lineTo(435,474);c.lineTo(435,279);
        c.stroke();
        c.setLineDash([]);
      }
    }
    if (target && target.mapId!==player.mapId) {
      const exit=mapRoute(player.mapId,target.mapId,state.chapter)[0];
      target=exit?destination(player.mapId,exit):null;
    }
    if (app.arrow && now<app.arrow.until) target=app.arrow;
    if (!target) return;
    const x=clamp(target.x,camera.x+38,camera.x+camera.width-38),
      y=clamp(target.y-48,camera.y+75,camera.y+camera.height-70);
    const rotation=x!==target.x || Math.abs(y-(target.y-48))>1?Math.atan2(target.y-y,target.x-x)+Math.PI/2:Math.PI;
    c.save();
    c.translate(x,y+(animation?Math.sin(animation/240)*3:0));
    c.rotate(rotation);
    c.fillStyle='#f8d778';
    c.strokeStyle=ink;
    c.lineWidth=2;
    c.beginPath();
    c.moveTo(0,-10);c.lineTo(9,5);c.lineTo(-9,5);c.closePath();
    c.fill();c.stroke();c.restore();
    if (goal?.needs && has(state,goal.needs) && target.id===goal.target) this.label('✓ Parcel ready',x,y-20,{size:12});
    if (target.id==='bell' && canRing(state)) this.label('Market Day',x,y+25,{size:13});
  }

  fishing(app,now,animation) {
    const {cast,player}=app,c=this.ctx,{x,y}=center(nodes[cast.target].float), bite=now>=cast.bite && now<=cast.end;
    c.strokeStyle=cream;
    c.lineWidth=1.7;
    c.beginPath();
    c.moveTo(player.x+8,player.y-27);
    c.quadraticCurveTo((player.x+x)/2,Math.min(player.y,y)-35,x,y);
    c.stroke();
    c.fillStyle=bite?'#fff1b4':'#d6653e';
    c.beginPath();c.arc(x,y,6,0,Math.PI*2);c.fill();
    if (bite) {
      c.lineWidth=3;
      for (const r of [13,21]) {
        c.beginPath();c.arc(x,y,r+(animation?Math.sin(animation/75)*2:0),0,Math.PI*2);c.stroke();
      }
    }
    this.label(bite?'Reel!':'Wait for the splash',x,y-37,{size:15});
  }

  feedback(effect,now,reduced) {
    const {target,kind,until}=effect,c=this.ctx, progress=clamp(1-(until-now)/950,0,1);
    if (kind==='water') {
      if (!this.sprite('can',target.x+15,target.y-11,31,34)) return;
      c.fillStyle='#c8f7f3';
    } else c.fillStyle=kind==='feed'?'#ffc99c':'#fff4bd';
    if (reduced) return;
    c.save();
    c.globalAlpha=1-progress;
    for (let i=0;i<6;i++) {
      const angle=i*Math.PI/3, radius=8+progress*22;
      const x=target.x+Math.cos(angle)*radius,y=target.y-6+Math.sin(angle)*radius*.6;
      c.beginPath();
      c.arc(x,y,2.9-progress,0,Math.PI*2);
      c.fill();
    }
    c.restore();
  }

  placement(app) {
    const {editor,placementValid}=app,c=this.ctx;
    for (const area of [[5,17,10,23],...(app.state.flags.annex?[[28,17,36,24]]:[])]) {
      const [x,y,w,h]=rect(area);
      c.fillStyle='#fff3bc45';c.fillRect(x,y,w,h);
      c.strokeStyle='#fff5c499';c.lineWidth=1;
      for (let a=x;a<=x+w;a+=TILE) {c.beginPath();c.moveTo(a,y);c.lineTo(a,y+h);c.stroke();}
      for (let b=y;b<=y+h;b+=TILE) {c.beginPath();c.moveTo(x,b);c.lineTo(x+w,b);c.stroke();}
    }
    if (!editor.selected) return;
    const [x,y,w,h]=rect(footprint(editor.selected));
    c.fillStyle=placementValid?'#6ce4a65a':'#ee735d65';
    c.fillRect(x,y,w,h);
    c.strokeStyle=placementValid?'#d9ffae':'#ffe1af';
    c.lineWidth=3;
    if (!placementValid) c.setLineDash([5,4]);
    c.strokeRect(x,y,w,h);
    c.setLineDash([]);
    this.sprite(editor.selected.item,x+w/2,y+h,70,83,.65);
    this.label(placementValid?'✓':'×',x+w/2,y+h+12,{size:16});
  }
}
