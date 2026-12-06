import {TILE,center,species} from './content.js?v=f03178427169';
import {maps,nodes,inside,footprint,mapRoute} from './maps.js?v=f03178427169';
import {availableQuests,canRing,cyclePhase,has,plotPhase,selectedGoal} from './game.js?v=f03178427169';
import {clamp,destination} from './engine.js?v=f03178427169';
import {noise,scenery,wind} from './scenery.js?v=f03178427169';
import {walkFrame,walkFacings,strideLength} from './avatar-motion.js?v=f03178427169';

const ink='#273641', cream='#fff0ca';
const shades={farm:'#a6cc68',village:'#acd589',river:'#8bcba5',grove:'#80bf85',orchard:'#c9dc79'};
const rect=([a,b,c,d])=>[a*TILE,b*TILE,(c-a+1)*TILE,(d-b+1)*TILE];
const sprites={miraStall:144,pipStall:142,fountain:83};
const petalsByArea={farm:'#fff2a0',village:'#fff6b6',river:'#baf8e7',grove:'#e5ffc1',orchard:'#ffd0e5'};
function paintedRoad(road,area) {
  const [x,y,w,h]=rect(road);
  if (area==='village') return [x,y,w,h];
  const inset=area==='farm'?10:13;
  return w>=h?[x,y+inset,w,h-inset*2]:[x+inset,y,w-inset*2,h];
}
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
    const map=maps[id], grass=this.art.get('dream-ground-'+id), path=this.art.get(id==='village'?'dream-ground-village':'dream-ground-path'), water=this.art.get('dream-ground-water');
    const banks=id==='river'?['bankW','bankE'].flatMap(side=>[0,1,2,3].map(i=>this.art.get(side+i))):[];
    const version=[grass,path,id==='river'?water:null,...banks];
    const cached=this.grounds.get(id);
    if (cached?.version.every((v,i)=>v===version[i])) return cached.image;
    const [w,h]=map.size.map(dim=>dim*TILE), image=canvasAt(w,h), ctx=image.getContext('2d');
    const paint=(texture,color)=>{ctx.fillStyle=texture?ctx.createPattern(texture,'repeat'):color;};
    paint(grass,shades[id]);
    ctx.fillRect(0,0,w,h);
    const {trees,patches}=scenery[id];
    const roads=map.roads.map(road=>paintedRoad(road,id));
    for (const [i,{x,y,w:width}] of trees.entries()) {
      const shade=ctx.createRadialGradient(x+14,y+9,5,x+14,y+9,width*.82);
      shade.addColorStop(0,'#2d654e49');
      shade.addColorStop(.55,'#48674420');
      shade.addColorStop(1,'#48674400');
      ctx.fillStyle=shade;
      ctx.fillRect(x-width,y-width,width*2.3,width*2.25);
      if (i%3===0) {
        const light=ctx.createRadialGradient(x-42,y-8,7,x-42,y-8,width);
        light.addColorStop(0,'#fff9b84a');
        light.addColorStop(1,'#fff1ad00');
        ctx.fillStyle=light;
        ctx.fillRect(x-width*1.5,y-width*1.2,width*2.5,width*2.4);
      }
    }
    for (const {x,y,w:width} of patches) {
      const stain=ctx.createRadialGradient(x,y,0,x,y,width*.76);
      stain.addColorStop(0,'#48795320');
      stain.addColorStop(1,'#45614700');
      ctx.fillStyle=stain;
      ctx.fillRect(x-width,y-width,width*2,width*2);
    }
    for (const [expand,color] of [[14,'#dfdc912b'],[8,'#e0c78760'],[3,'#c3a8747c'],[0,null]]) {
      ctx.beginPath();
      roads.forEach((road,i)=>pathShape(ctx,road,i,expand));
      paint(color?null:path,color??'#d8b980');
      ctx.fill();
    }
    ctx.save();
    ctx.beginPath();
    roads.forEach((road,i)=>pathShape(ctx,road,i,0));
    ctx.clip();
    for (let i=0;i<800;i++) {
      const x=noise(i,91)*w,y=noise(i+19,23)*h,r=1+noise(i+6,29)*2.6;
      ctx.fillStyle=noise(i,8)>.56?'#8a6c4f2c':'#fff7d879';
      ctx.beginPath();
      ctx.ellipse(x,y,r,r*.51,noise(i,77)*Math.PI,0,Math.PI*2);
      ctx.fill();
    }
    ctx.restore();
    if (map.water) {
      const [x,y,rw,rh]=rect(map.water);
      ctx.fillStyle='#cbb182';
      ctx.fillRect(x-13,y,rw+26,rh);
      ctx.fillStyle='#f9edc6';
      ctx.fillRect(x-5,y,rw+10,rh);
      paint(water,'#429995');
      ctx.fillRect(x,y,rw,rh);
      for (const [index,edge] of [x,x+rw].entries()) {
        const north=y+map.bridge[1]*TILE;
        const south=y+(map.bridge[3]+1)*TILE;
        for (const [from,to] of [[y,north],[south,y+rh]]) {
          const length=(to-from)/3;
          for (let i=0;i<3;i++) {
            const bank=banks[index*4+((i+(from===y?0:1))%4)];
            if (bank) ctx.drawImage(bank,edge-(index?29:17),from+i*length,46,length+1);
          }
        }
      }
      for (let row=0;row<h;row+=13) {
        const delta=Math.sin(row*.052)*3.5;
        ctx.strokeStyle=row%2?'#e2f3c695':'#32808a80';
        ctx.lineWidth=1.4;
        for (const bank of [x+22,x+rw-22]) {
          ctx.beginPath();
          ctx.moveTo(bank+delta,row);
          ctx.quadraticCurveTo(bank+delta+4,row+5,bank+delta,row+11);
          ctx.stroke();
        }
      }
    }
    for (let i=0;i<7;i++) {
      const x=noise(i+9,id.length)*w,y=noise(i+63,id.charCodeAt(0))*h,r=95+noise(i,18)*195;
      const light=ctx.createRadialGradient(x,y,0,x,y,r);
      light.addColorStop(0,i%2?'#fff6ab36':'#fffde747');
      light.addColorStop(.48,'#fff2b321');
      light.addColorStop(1,'#fff4ab00');
      ctx.fillStyle=light;
      ctx.fillRect(x-r,y-r,r*2,r*2);
    }
    this.grounds.set(id,{image,version});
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
    const shirts=[[0,0,0],[-69,-16,52],[-92,9,22],[18,-52,-11]];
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
      } else if (y>.38 && y<.79 && r>105 && r-g>15 && g-b>22 && g>r*.52) {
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
    c.fillStyle='#416f60';
    c.fillRect(0,0,camera.width,camera.height);
    c.save();
    c.translate(-Math.round(camera.x),-Math.round(camera.y));
    c.drawImage(this.ground(id),0,0);
    if (id==='farm') this.drawFields(state.chapter);
    const queue=[];
    const visible=(x,y,w=70)=>x+w>=camera.x-32 && x-w<=camera.x+camera.width+32 &&
      y+w>=camera.y-32 && y-w<=camera.y+camera.height+32;
    const enqueue=(x,y,w,draw)=>{if (visible(x,y,w)) queue.push({y,draw});};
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
          if (phase==='dry' || phase==='ready') this.label(phase==='dry'?'♦':'✓',n.x+13,n.y-16,
            {size:11,background:phase==='dry'?'#377f91':'#46614d'});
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
            this.sprite('dreamCherry',n.x,n.y+10,96,100,player.y<n.y&&player.y>n.y-70&&Math.abs(player.x-n.x)<32?.4:1);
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
        const x=n.x+46+i*32+(reduced?0:10*Math.sin(animation/1200+i*2));
          const y=n.y-22-(i%2)*27;
          enqueue(x,y,68,()=>{
            this.shadow(x,y,42);
            const feeding=app.worldEffect?.target?.id===n.id && app.worldEffect.kind==='feed' &&
              app.worldEffect.animal===animalId && now<app.worldEffect.until;
            const pose=reaction?a.species+'Happy':feeding?a.species+'FeedPose':a.species;
            const art=this.art.get(pose)?pose:a.species;
            this.sprite(art,x,y-(reaction&&!reduced?4:0),a.species==='cow'?53:36,51,1,Math.cos(animation/1200+i*2)<0);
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
        enqueue(x,y,60,()=>this.sprite('pennant',x,y,29,59));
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
      const phase=time/480+i, wing=Math.max(.7,Math.abs(Math.sin(time/64+i))*4.6);
      const x=plant.x+Math.sin(phase*.62)*34,y=plant.y-15+Math.cos(phase*.83)*12;
      if (!visible(x,y)) continue;
      c.save();
      c.translate(x,y);
      c.rotate(Math.sin(phase)*.55);
      c.fillStyle=['#ffb94b','#ee82ba','#e5cbff'][i%3];
      c.globalAlpha=.82;
      c.beginPath();
      c.ellipse(-wing*.64,0,wing,2.5,.38,0,Math.PI*2);
      c.ellipse(wing*.64,0,wing,2.5,-.38,0,Math.PI*2);
      c.fill();
      c.restore();
    }
    c.restore();
  }

  markers(app,now,animation) {
    const {player,state,camera,editor}=app, c=this.ctx, m=maps[player.mapId];
    for (const exit of m.exits) {
      const to=destination(player.mapId,exit), locked=state.chapter<exit.chapter;
      const glyph={east:'→',west:'←',north:'↑',south:'↓'}[exit.side];
      const icon={villageNorth:'youngBlossom',villageEast:'board',riverEast:'youngBlossom',farmEast:'board'}[exit.id];
      if (icon) {
        const sx=to.x+(exit.side==='east'?-32:exit.side==='north'?-53:30);
        const sy=to.y+(exit.side==='north'?70:83);
        this.sprite(icon,sx,sy,icon==='board'?32:51,icon==='board'?49:71,locked?.73:1);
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
